import "server-only";

import { assetInputSchema, ASSET_FORM_FIELDS, type AssetInput } from "@/lib/validation/asset";
import { isAssistantEnabled } from "@/server/ai/model-client";
import type { OrgContext } from "@/server/context";
import { assetRepo } from "@/server/db/repositories/asset.repo";
import { assistantProposalRepo } from "@/server/db/repositories/assistant-proposal.repo";
import { isUniqueConstraintError, runInTransaction, type Tx } from "@/server/db/transaction";
import type { AssistantAction } from "@/server/db/types";
import { fail, logServerEvent, ok, type ServiceFailure, type ServiceResult } from "@/server/errors";
import { can, type Action } from "@/server/permissions";

import {
  archiveAssetInTx,
  createAssetInTx,
  MESSAGES as ASSET_MESSAGES,
  restoreAssetInTx,
  updateAssetInTx,
} from "./asset.service";
import { ASSISTANT_MESSAGES } from "./assistant.service";

// AI assistant, confirm and cancel (Task 4.3; decisions in CLAUDE.md → AI assistant: confirm).
// Only the proposal id comes from the client. Order: flag → can("assistant:use") → the proposal,
// read inside ctx's organization and only for its requester → can() for its asset action (the role
// is re-read by requireOrgContext()) → stored input re-parsed with assetInputSchema → one
// transaction: claim (PROPOSED → CONFIRMED, once only, before expiresAt) → lock the asset and apply
// the stale-data rule → the asset service's transaction core (its own can(), link checks and the
// activity entry, tagged with the proposal id). Any failure inside rolls everything back, and the
// proposal is then marked FAILED (best effort): nothing was saved, so the user asks again.

export const CONFIRM_MESSAGES = {
  notFound: "This proposal doesn't exist or isn't yours.",
  alreadyConfirmed: "This change was already confirmed.",
  cancelled: "This proposal was cancelled. Ask the assistant again if you still want the change.",
  expired: "This proposal expired (proposals last 15 minutes). Ask the assistant again.",
  failedEarlier: "This proposal couldn't be saved earlier. Ask the assistant again.",
  notConfirmable: "This proposal can't be confirmed.",
  stale: "The asset changed after the assistant made this proposal, so nothing was saved. Ask the assistant again.",
  domainTaken: `${ASSET_MESSAGES.domainTaken} Nothing was saved.`,
} as const;

const PERMISSION: Record<Exclude<AssistantAction, "NONE">, { action: Action; message: string }> = {
  CREATE: { action: "asset:create", message: ASSET_MESSAGES.forbidden },
  UPDATE: { action: "asset:edit", message: ASSET_MESSAGES.forbidden },
  ARCHIVE: { action: "asset:archive", message: ASSET_MESSAGES.forbiddenArchive },
  RESTORE: { action: "asset:restore", message: ASSET_MESSAGES.forbiddenRestore },
};

export type ConfirmedProposal = {
  proposalId: string;
  action: Exclude<AssistantAction, "NONE">;
  assetId: string; // for CREATE, the new asset
};

type Proposal = NonNullable<Awaited<ReturnType<ReturnType<typeof assistantProposalRepo>["findById"]>>>;

// Thrown inside the transaction to roll it back. `failure` null = the claim found nothing (another
// confirm won, or the proposal expired just now): re-read to say why, and don't mark it FAILED.
class ConfirmAbort extends Error {
  constructor(readonly failure: ServiceFailure | null) {
    super("Assistant confirm aborted");
  }
}

export async function confirmAssistantProposal(
  ctx: OrgContext,
  proposalId: string,
  now: Date = new Date(),
): Promise<ServiceResult<ConfirmedProposal>> {
  if (!isAssistantEnabled()) return fail("FORBIDDEN", ASSISTANT_MESSAGES.disabled);
  if (!can(ctx, "assistant:use")) return fail("FORBIDDEN", ASSISTANT_MESSAGES.forbidden);

  const proposals = assistantProposalRepo(ctx);
  const proposal = await proposals.findById(proposalId);
  if (!proposal || proposal.createdById !== ctx.userId) return fail("NOT_FOUND", CONFIRM_MESSAGES.notFound);

  const unavailable = whyNotConfirmable(proposal, now);
  if (unavailable) return unavailable;
  const action = proposal.action;
  if (!action || action === "NONE") return fail("CONFLICT", CONFIRM_MESSAGES.notConfirmable);

  // Before anything else: nothing was saved, and this proposal can't be confirmed any more.
  const failBefore = async (failure: ServiceFailure) => {
    await markFailedQuietly(ctx, proposalId, failure);
    return failure;
  };

  // The role may have changed since the proposal (requireOrgContext() re-read it).
  const permission = PERMISSION[action];
  if (!can(ctx, permission.action)) return failBefore(fail("FORBIDDEN", permission.message));

  let input: AssetInput | null = null;
  if (action === "CREATE" || action === "UPDATE") {
    input = readStoredInput(proposal.input);
    if (!input) return failBefore(fail("VALIDATION", CONFIRM_MESSAGES.stale));
  }

  try {
    const confirmed = await runInTransaction((tx) => execute(ctx, tx, proposal, action, input, now));
    return ok(confirmed);
  } catch (error) {
    if (error instanceof ConfirmAbort) {
      if (error.failure) return failBefore(error.failure);
      const latest = await proposals.findById(proposalId);
      return (latest && whyNotConfirmable(latest, now)) ?? fail("CONFLICT", CONFIRM_MESSAGES.alreadyConfirmed);
    }
    if (isUniqueConstraintError(error)) return failBefore(fail("CONFLICT", CONFIRM_MESSAGES.domainTaken));
    await markFailedQuietly(ctx, proposalId, fail("UNEXPECTED", "Unexpected error while confirming."));
    throw error;
  }
}

async function execute(
  ctx: OrgContext,
  tx: Tx,
  proposal: Proposal,
  action: Exclude<AssistantAction, "NONE">,
  input: AssetInput | null,
  now: Date,
): Promise<ConfirmedProposal> {
  // Once only: takes the proposal's row lock; a concurrent confirm waits here, then claims nothing.
  if (!(await assistantProposalRepo(ctx, tx).claim(proposal.id, now))) throw new ConfirmAbort(null);

  const options = { proposalId: proposal.id };
  const done = (result: ServiceResult<{ id: string; changed?: boolean }>): ConfirmedProposal => {
    if (!result.ok) throw new ConfirmAbort(readable(result));
    // The stale check makes "nothing to change" impossible; treat it as stale anyway.
    if (result.data.changed === false) throw new ConfirmAbort(fail("CONFLICT", CONFIRM_MESSAGES.stale));
    return { proposalId: proposal.id, action, assetId: result.data.id };
  };

  if (action === "CREATE") return done(await createAssetInTx(ctx, tx, input!, options));

  // Stale-data rule: the target must be exactly as it was when the proposal was made. The row lock
  // holds it that way until this transaction ends.
  const assetId = proposal.assetId;
  const locked = assetId ? await assetRepo(ctx, tx).lockById(assetId) : null;
  const wantArchived = action === "RESTORE";
  if (
    !assetId ||
    !locked ||
    !proposal.assetUpdatedAt ||
    locked.updatedAt.getTime() !== proposal.assetUpdatedAt.getTime() ||
    (locked.archivedAt !== null) !== wantArchived
  ) {
    throw new ConfirmAbort(fail("CONFLICT", CONFIRM_MESSAGES.stale));
  }

  if (action === "UPDATE") return done(await updateAssetInTx(ctx, tx, assetId, input!, options));
  if (action === "ARCHIVE") return done(await archiveAssetInTx(ctx, tx, assetId, options));
  return done(await restoreAssetInTx(ctx, tx, assetId, options));
}

export async function cancelAssistantProposal(
  ctx: OrgContext,
  proposalId: string,
): Promise<ServiceResult<{ proposalId: string }>> {
  if (!isAssistantEnabled()) return fail("FORBIDDEN", ASSISTANT_MESSAGES.disabled);
  if (!can(ctx, "assistant:use")) return fail("FORBIDDEN", ASSISTANT_MESSAGES.forbidden);

  const proposals = assistantProposalRepo(ctx);
  if (await proposals.cancel(proposalId)) return ok({ proposalId });

  const proposal = await proposals.findById(proposalId);
  if (!proposal || proposal.createdById !== ctx.userId) return fail("NOT_FOUND", CONFIRM_MESSAGES.notFound);
  // Cancelling twice (a second tab) is fine.
  if (proposal.status === "CANCELLED") return ok({ proposalId });
  return whyNotConfirmable(proposal, new Date()) ?? fail("CONFLICT", CONFIRM_MESSAGES.notConfirmable);
}

// Why a proposal can't be confirmed now, or null if it can.
function whyNotConfirmable(proposal: Proposal, now: Date): ServiceFailure | null {
  switch (proposal.status) {
    case "PROPOSED":
      return proposal.expiresAt.getTime() <= now.getTime() ? fail("CONFLICT", CONFIRM_MESSAGES.expired) : null;
    case "CONFIRMED":
      return fail("CONFLICT", CONFIRM_MESSAGES.alreadyConfirmed);
    case "CANCELLED":
      return fail("CONFLICT", CONFIRM_MESSAGES.cancelled);
    case "FAILED":
      return fail("CONFLICT", CONFIRM_MESSAGES.failedEarlier);
    default:
      return fail("CONFLICT", CONFIRM_MESSAGES.notConfirmable);
  }
}

// The stored AssetInput (JSON) back through assetInputSchema, as the forms' values. null = unusable.
function readStoredInput(json: unknown): AssetInput | null {
  if (typeof json !== "object" || json === null || Array.isArray(json)) return null;
  const record = json as Record<string, unknown>;
  const values: Record<string, string> = {};
  for (const field of ASSET_FORM_FIELDS) {
    const value = record[field];
    if (value !== null && typeof value !== "string") return null;
    values[field] = value ?? "";
  }
  const parsed = assetInputSchema.safeParse(values);
  return parsed.success ? parsed.data : null;
}

// A validation failure's field messages, since the assistant screen has no fields to highlight.
function readable(failure: ServiceFailure): ServiceFailure {
  if (!failure.fieldErrors) return failure;
  return fail(failure.code, [...new Set(Object.values(failure.fieldErrors))].join(" "));
}

// Best effort: failing to record FAILED must not hide the original outcome. Only a PROPOSED row
// changes, so a proposal another confirm already claimed is left alone.
async function markFailedQuietly(ctx: OrgContext, proposalId: string, failure: ServiceFailure) {
  logServerEvent("assistant.confirm", { proposal: proposalId, code: failure.code });
  try {
    await assistantProposalRepo(ctx).markFailed(proposalId, { errorCode: failure.code, problem: failure.message });
  } catch {
    // The proposal stays PROPOSED; a later confirm re-checks everything anyway.
  }
}
