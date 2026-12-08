import "server-only";

import { assetInputSchema, normalizeDomain, type AssetInput } from "@/lib/validation/asset";
import { assistantRequestSchema } from "@/lib/validation/assistant";
import { parseModelOutput, type AssetTarget, type AssistantModelAction } from "@/server/ai/action-schema";
import {
  getModelClient,
  isAssistantEnabled,
  type ModelClient,
  type ModelErrorCode,
  type ModelUsage,
} from "@/server/ai/model-client";
import type { OrgContext } from "@/server/context";
import { assetRepo } from "@/server/db/repositories/asset.repo";
import {
  assistantProposalRepo,
  assistantUsageRepo,
  type DailyLimitCode,
  type ProposalOutcome,
  type ProposalValues,
} from "@/server/db/repositories/assistant-proposal.repo";
import { orgMembersRepo } from "@/server/db/repositories/membership.repo";
import type { AssistantAction } from "@/server/db/types";
import { fail, logServerError, logServerEvent, ok, type ServiceFailure, type ServiceResult } from "@/server/errors";
import { can, type Action } from "@/server/permissions";

import { checkAssetLinks, MESSAGES as ASSET_MESSAGES } from "./asset.service";
import {
  describeAssets,
  describePeople,
  displayAll,
  displayChanges,
  matchPerson,
  MAX_CANDIDATES,
  toFormValues,
  type AssetValues,
  type Member,
} from "./assistant-resolve";

// AI assistant, propose step (Task 4.2; decisions in CLAUDE.md → AI assistant). Order:
// flag → can("assistant:use") → request text (zod) → daily caps (Task 4.4) → PENDING row → model → strict parse of the
// output → resolve references inside ctx's organization → can() for the asset action → full
// AssetInput through assetInputSchema + the asset service's link checks → PROPOSED or BLOCKED.
// Nothing here writes Asset or AssetActivity: confirming is Task 4.3.

export const ASSISTANT_MESSAGES = {
  disabled: "The assistant is turned off.",
  forbidden: "You don't have permission to use the assistant.",
  invalidOutput: "The assistant's answer couldn't be used. Try again, or rephrase the request as one change to one asset.",
  nothingToChange: "That asset already has these values, so there is nothing to change.",
  noAction: "The assistant couldn't turn that into one change to one asset.",
  userLimit: "You've used today's assistant requests. The limit resets at midnight UTC.",
  globalLimit: "The assistant has reached its daily limit. Please try again tomorrow.",
} as const;

// Daily caps (CLAUDE.md → AI assistant: limits): counted from AssistantProposal rows per UTC day,
// before the model call. Concurrent requests can overshoot by the number in flight (accepted).
// ASSISTANT_DAILY_USER_CAP / ASSISTANT_DAILY_GLOBAL_CAP (server env) override the defaults; only
// the test setups raise them, since tests share one test database. A bad value keeps the default.
export const DAILY_CAPS = { perUser: 20, global: 200 } as const;
export type DailyCaps = { perUser: number; global: number };

export function dailyCaps(): DailyCaps {
  const read = (name: string, fallback: number) => {
    const value = process.env[name];
    return value && /^\d{1,9}$/.test(value) ? Number(value) : fallback;
  };
  return {
    perUser: read("ASSISTANT_DAILY_USER_CAP", DAILY_CAPS.perUser),
    global: read("ASSISTANT_DAILY_GLOBAL_CAP", DAILY_CAPS.global),
  };
}

export function startOfUtcDay(now: Date): Date {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

// Test seams only: the Server Action passes none of these.
export type ProposeOptions = { caps?: DailyCaps; now?: Date };

const MODEL_MESSAGES: Record<ModelErrorCode, string> = {
  MODEL_NOT_CONFIGURED: "The assistant isn't set up on this server.",
  MODEL_TIMEOUT: "The assistant took too long to answer. Please try again.",
  MODEL_REFUSED: "The assistant can't help with that request. Try rephrasing it as one change to one asset.",
  MODEL_EMPTY: ASSISTANT_MESSAGES.invalidOutput,
  MODEL_TRUNCATED: ASSISTANT_MESSAGES.invalidOutput,
  MODEL_ERROR: "The assistant couldn't answer just now. Please try again in a moment.",
};

// What the entry point returns to the UI. `before`/`after` are display values keyed by field.
export type ProposalView = {
  id: string;
  status: "PROPOSED" | "BLOCKED" | "ERROR";
  action: AssistantAction | null;
  assetId: string | null;
  assetName: string | null;
  before: ProposalValues | null;
  after: ProposalValues | null;
  problem: string | null;
  expiresAt: Date;
};

// The resolve step's result before usage metadata is added.
type Resolution = Omit<ProposalOutcome, "model" | "inputTokens" | "outputTokens" | "latencyMs"> & {
  assetName?: string | null;
};

export async function proposeAssistantAction(
  ctx: OrgContext,
  requestText: unknown,
  modelClient?: ModelClient,
  options: ProposeOptions = {},
): Promise<ServiceResult<ProposalView>> {
  if (!isAssistantEnabled()) return fail("FORBIDDEN", ASSISTANT_MESSAGES.disabled);
  if (!can(ctx, "assistant:use")) return fail("FORBIDDEN", ASSISTANT_MESSAGES.forbidden);

  const text = assistantRequestSchema.safeParse(requestText);
  if (!text.success) {
    const message = text.error.issues[0]?.message ?? "Type a request for the assistant.";
    return fail("VALIDATION", message, { request: message });
  }

  const proposals = assistantProposalRepo(ctx);
  const now = options.now ?? new Date();

  // Caps are checked before anything is sent to the model. A refused request is still logged
  // (ERROR + its code), and such rows never count toward a cap.
  const limit = await dailyLimitReached(ctx, options.caps ?? dailyCaps(), startOfUtcDay(now));
  if (limit) {
    const message = limit === "DAILY_LIMIT_USER" ? ASSISTANT_MESSAGES.userLimit : ASSISTANT_MESSAGES.globalLimit;
    const refused = await proposals.createRefused(text.data, limit, message, now);
    logServerEvent("assistant.propose", { proposal: refused.id, code: limit });
    return fail("FORBIDDEN", message);
  }

  const pending = await proposals.createPending(text.data, now);

  const finish = async (resolution: Resolution, usage: ModelUsage | null) => {
    const { assetName = null, ...outcome } = resolution;
    await proposals.finish(pending.id, { ...outcome, ...usageFields(usage) });
    // Server logs: the proposal id and code only, never the request text.
    if (outcome.status === "ERROR") logServerEvent("assistant.propose", { proposal: pending.id, code: outcome.errorCode });
    return ok<ProposalView>({
      id: pending.id,
      status: outcome.status,
      action: outcome.action ?? null,
      assetId: outcome.assetId ?? null,
      assetName,
      before: outcome.before ?? null,
      after: outcome.after ?? null,
      problem: outcome.problem ?? null,
      expiresAt: pending.expiresAt,
    });
  };

  try {
    const result = await (modelClient ?? getModelClient()).propose(text.data);
    if (!result.ok) {
      return finish({ status: "ERROR", errorCode: result.code, problem: MODEL_MESSAGES[result.code] }, result.usage);
    }

    // Untrusted output: strict parse first; nothing else runs on output that fails it.
    const action = parseModelOutput(result.raw);
    if (!action) {
      return finish(
        { status: "ERROR", errorCode: "MODEL_INVALID_OUTPUT", problem: ASSISTANT_MESSAGES.invalidOutput },
        result.usage,
      );
    }

    return finish(await resolveAction(ctx, action), result.usage);
  } catch (error) {
    // Best effort: the row records that this request failed; the entry point shows the generic message.
    await proposals.finish(pending.id, { status: "ERROR", errorCode: "UNEXPECTED" }).catch(() => false);
    logServerError("assistant.propose", error, { proposal: pending.id, code: "UNEXPECTED" });
    throw error;
  }
}

async function dailyLimitReached(ctx: OrgContext, caps: DailyCaps, since: Date): Promise<DailyLimitCode | null> {
  if ((await assistantProposalRepo(ctx).countByUserSince(since)) >= caps.perUser) return "DAILY_LIMIT_USER";
  if ((await assistantUsageRepo().countAllSince(since)) >= caps.global) return "DAILY_LIMIT_GLOBAL";
  return null;
}

function usageFields(usage: ModelUsage | null) {
  if (!usage) return {};
  return {
    model: usage.model,
    inputTokens: usage.inputTokens,
    outputTokens: usage.outputTokens,
    latencyMs: usage.latencyMs,
  };
}

// --- Resolution ----------------------------------------------------------------------------------

const PERMISSION: Record<Exclude<AssistantModelAction["action"], "none">, Action> = {
  create: "asset:create",
  update: "asset:edit",
  archive: "asset:archive",
  restore: "asset:restore",
};

const FORBIDDEN_MESSAGE: Record<keyof typeof PERMISSION, string> = {
  create: ASSET_MESSAGES.forbidden,
  update: ASSET_MESSAGES.forbidden,
  archive: ASSET_MESSAGES.forbiddenArchive,
  restore: ASSET_MESSAGES.forbiddenRestore,
};

const ACTION_ENUM: Record<AssistantModelAction["action"], AssistantAction> = {
  create: "CREATE",
  update: "UPDATE",
  archive: "ARCHIVE",
  restore: "RESTORE",
  none: "NONE",
};

async function resolveAction(ctx: OrgContext, action: AssistantModelAction): Promise<Resolution> {
  const actionEnum = ACTION_ENUM[action.action];
  const blocked = (problem: string, extra: Partial<Resolution> = {}): Resolution => ({
    status: "BLOCKED",
    action: actionEnum,
    problem,
    ...extra,
  });

  if (action.action === "none") return blocked(`${ASSISTANT_MESSAGES.noAction} ${action.reason}`);

  let members: Member[] | null = null;
  const loadMembers = async () => (members ??= await orgMembersRepo(ctx).list());

  // Resolves the person reference to a member id (null = unassigned).
  const resolvePerson = async (reference: string | null): Promise<{ id: string | null } | { problem: string }> => {
    if (reference === null) return { id: null };
    const match = matchPerson(await loadMembers(), reference);
    if (match.kind === "one") return { id: match.value.id };
    if (match.kind === "many") {
      return {
        problem: `Several people in this workspace match "${reference}": ${describePeople(match.candidates)}. Ask again using their email.`,
      };
    }
    return { problem: `No one in this workspace matches "${reference}". Ask again using their email.` };
  };

  // Builds and validates the full AssetInput exactly as the forms would (assetInputSchema), then
  // runs the asset service's link checks (assignee membership, domain taken, archived included).
  const validate = async (
    values: Record<keyof AssetValues, string>,
    update?: { excludeAssetId: string; before: { domain: string | null; assigneeId: string | null } },
  ): Promise<{ input: AssetInput } | { problem: string }> => {
    const parsed = assetInputSchema.safeParse(values);
    if (!parsed.success) return { problem: uniqueMessages(parsed.error.issues.map((issue) => issue.message)) };
    const linkProblem = await checkAssetLinks(ctx, parsed.data, update);
    if (linkProblem) return { problem: failureMessage(linkProblem) };
    return { input: parsed.data };
  };

  if (action.action === "create") {
    const person = await resolvePerson(action.assignee);
    if ("problem" in person) return blocked(person.problem);
    if (!can(ctx, PERMISSION.create)) return blocked(FORBIDDEN_MESSAGE.create);

    const result = await validate({
      name: action.name,
      domain: action.domain ?? "",
      category: action.category,
      status: action.status ?? "ACTIVE",
      assigneeId: person.id ?? "",
      notes: action.notes ?? "",
    });
    if ("problem" in result) return blocked(result.problem);

    return {
      status: "PROPOSED",
      action: actionEnum,
      input: result.input,
      before: null,
      after: displayAll(result.input, await loadMembers()),
      assetName: result.input.name,
    };
  }

  // update / archive / restore: find the one target asset in this organization.
  const want = action.action === "restore" ? "archived" : "active";
  const target = await findTarget(ctx, action.target, want, action.action);
  if ("problem" in target) return blocked(target.problem);
  const asset = target.asset;
  const onAsset = { assetId: asset.id, assetName: asset.name, assetUpdatedAt: asset.updatedAt };

  if (!can(ctx, PERMISSION[action.action])) return blocked(FORBIDDEN_MESSAGE[action.action], onAsset);

  if (action.action === "archive" || action.action === "restore") {
    const archiving = action.action === "archive";
    return {
      status: "PROPOSED",
      action: actionEnum,
      ...onAsset,
      before: { archived: archiving ? "No" : "Yes" },
      after: { archived: archiving ? "Yes" : "No" },
    };
  }

  // update: the current values merged with the requested changes.
  const current: AssetValues = {
    name: asset.name,
    domain: asset.domain,
    category: asset.category,
    status: asset.status,
    assigneeId: asset.assigneeId,
    notes: asset.notes,
  };
  const { assignee, ...changes } = action.changes;
  let assigneeId = current.assigneeId;
  if (assignee !== undefined) {
    const person = await resolvePerson(assignee);
    if ("problem" in person) return blocked(person.problem, onAsset);
    assigneeId = person.id;
  }

  const result = await validate(toFormValues({ ...current, ...changes, assigneeId }), {
    excludeAssetId: asset.id,
    before: { domain: asset.domain, assigneeId: asset.assigneeId },
  });
  if ("problem" in result) return blocked(result.problem, onAsset);

  const display = displayChanges(current, result.input, await loadMembers());
  if (!display.changed) return blocked(ASSISTANT_MESSAGES.nothingToChange, onAsset);

  return {
    status: "PROPOSED",
    action: actionEnum,
    ...onAsset,
    input: result.input,
    before: display.before,
    after: display.after,
  };
}

type TargetAsset = NonNullable<Awaited<ReturnType<ReturnType<typeof assetRepo>["findOneByDomain"]>>>;

// Exact match by normalized domain or by name (case-insensitive), inside ctx's organization only:
// another organization's asset is simply not found. Update and archive need an active asset,
// restore an archived one; a match in the other state gets a plain explanation.
async function findTarget(
  ctx: OrgContext,
  target: AssetTarget,
  want: "active" | "archived",
  verb: "update" | "archive" | "restore",
): Promise<{ asset: TargetAsset } | { problem: string }> {
  const assets = assetRepo(ctx);
  let matches: TargetAsset[];
  let notFound: string;

  if (target.by === "domain") {
    const domain = normalizeDomain(target.value);
    const found = domain ? await assets.findOneByDomain(domain) : null;
    matches = found ? [found] : [];
    notFound = `No asset in this workspace uses the domain ${domain ?? target.value}.`;
  } else {
    matches = await assets.findManyByName(target.value, MAX_CANDIDATES + 1);
    notFound = `No asset in this workspace is named "${target.value}".`;
  }

  const inState = matches.filter((asset) => (want === "active" ? !asset.archivedAt : asset.archivedAt));
  if (inState.length === 1) return { asset: inState[0] };
  if (inState.length > 1) {
    return {
      problem: `Several assets are named "${target.value}": ${describeAssets(inState)}. Ask again using the asset's domain.`,
    };
  }
  if (matches.length === 0) return { problem: notFound };

  const name = matches[0].name;
  if (verb === "update") return { problem: `"${name}" is archived and can't be edited. An admin can restore it first.` };
  if (verb === "archive") return { problem: `"${name}" is already archived.` };
  return { problem: `"${name}" isn't archived, so there is nothing to restore.` };
}

function failureMessage(failure: ServiceFailure): string {
  return failure.fieldErrors ? uniqueMessages(Object.values(failure.fieldErrors)) : failure.message;
}

function uniqueMessages(messages: string[]): string {
  return [...new Set(messages)].join(" ");
}
