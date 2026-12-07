import "server-only";

import type { AssetCategoryValue, AssetStatusValue } from "@/lib/assets";
import type { AssetInput } from "@/lib/validation/asset";
import { ASSET_LIST_PAGE_SIZE, type AssetListQuery } from "@/lib/validation/asset-list";
import type { OrgContext } from "@/server/context";
import { activityRepo } from "@/server/db/repositories/activity.repo";
import { assetRepo } from "@/server/db/repositories/asset.repo";
import { orgMembersRepo } from "@/server/db/repositories/membership.repo";
import { isUniqueConstraintError, runInTransaction, type DbClient, type Tx } from "@/server/db/transaction";
import type { AssetCategory, AssetStatus } from "@/server/db/types";
import { fail, ok, type ServiceFailure, type ServiceResult } from "@/server/errors";
import { can } from "@/server/permissions";

import { diffChanges, snapshot } from "./asset-changes";
import { toHistoryEntries, type HistoryEntry } from "./asset-history";

// Compile-time check that the client-safe option lists (src/lib/assets.ts) match the Prisma enums.
type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : never) : never;
const enumsInSync: [Same<AssetCategoryValue, AssetCategory>, Same<AssetStatusValue, AssetStatus>] = [
  true,
  true,
];
void enumsInSync;

// Business rules for assets (CLAUDE.md → Decisions):
// - every create / edit / archive / restore writes an AssetActivity in the SAME transaction;
// - the assignee must be a member of the same organization;
// - domains are unique per organization, archived assets included (the clear message comes from
//   the check here; the unique constraint is the final guard against races);
// - archived assets are read-only until an admin restores them (restore can't conflict on the
//   domain, since archived assets keep theirs);
// - only roles allowed by permissions.ts may act.
// Input arrives already parsed by assetInputSchema (domain normalized).

export const MESSAGES = {
  notFound: "This asset doesn't exist or isn't in your workspace.",
  forbiddenArchive: "Only admins can archive assets.",
  forbiddenRestore: "Only admins can restore assets.",
  forbidden: "You don't have permission to do that.",
  archived: "This asset is archived and can't be edited.",
  domainTaken: "Another asset in this workspace already uses this domain.",
  domainTakenArchived: "This domain belongs to an archived asset in this workspace.",
  assigneeNotMember: "Choose someone from this workspace.",
  fixFields: "Please fix the highlighted fields.",
} as const;

// --- Reads -------------------------------------------------------------------------------------

// Asset list page (Task 2.2): active assets only (archived are hidden from list views).
export async function listAssets(ctx: OrgContext, query: AssetListQuery) {
  const pageSize = ASSET_LIST_PAGE_SIZE;
  if (!can(ctx, "asset:view")) return { items: [], total: 0, page: query.page, pageSize, pageCount: 0 };
  const { items, total } = await assetRepo(ctx).list(query);
  return { items, total, page: query.page, pageSize, pageCount: Math.ceil(total / pageSize) };
}

export type AssetListPage = Awaited<ReturnType<typeof listAssets>>;

export async function getAssetDetail(ctx: OrgContext, id: string) {
  if (!can(ctx, "asset:view")) return null;
  return assetRepo(ctx).findDetailById(id);
}

// Asset detail activity history (Task 2.3), oldest first. Scoped to ctx's organization by the
// repositories: another org's asset id yields an empty list. Assignee ids resolve to names of
// this organization's members only.
export async function getAssetHistory(ctx: OrgContext, assetId: string): Promise<HistoryEntry[]> {
  if (!can(ctx, "asset:view")) return [];
  const [activities, members] = await Promise.all([
    activityRepo(ctx).listForAsset(assetId),
    orgMembersRepo(ctx).list(),
  ]);
  return toHistoryEntries(activities, members);
}

export async function listAssignableMembers(ctx: OrgContext) {
  return orgMembersRepo(ctx).list();
}

// --- Writes ------------------------------------------------------------------------------------
// Each write has a transaction core (`*InTx`) that holds the rules: can(), the link checks and the
// activity entry. The public functions below wrap a core in its own transaction for the forms; the
// assistant's confirm (Task 4.3) calls the same cores inside its transaction with a proposalId, so
// validation and history come from the same code either way.

export type WriteOptions = { proposalId?: string };

export async function createAsset(ctx: OrgContext, input: AssetInput): Promise<ServiceResult<{ id: string }>> {
  try {
    return await runInTransaction((tx) => createAssetInTx(ctx, tx, input));
  } catch (error) {
    if (isUniqueConstraintError(error)) return domainTaken(MESSAGES.domainTaken);
    throw error;
  }
}

export async function createAssetInTx(
  ctx: OrgContext,
  tx: Tx,
  input: AssetInput,
  options: WriteOptions = {},
): Promise<ServiceResult<{ id: string }>> {
  if (!can(ctx, "asset:create")) return fail("FORBIDDEN", MESSAGES.forbidden);

  const problem = await checkLinks(ctx, tx, input);
  if (problem) return problem;

  const asset = await assetRepo(ctx, tx).create(input);
  await activityRepo(ctx, tx).create({
    assetId: asset.id,
    action: "CREATED",
    changes: snapshot(asset),
    proposalId: options.proposalId,
  });
  return ok({ id: asset.id });
}

export type UpdateOutcome = { id: string; changed: boolean };

export async function updateAsset(
  ctx: OrgContext,
  id: string,
  input: AssetInput,
): Promise<ServiceResult<UpdateOutcome>> {
  try {
    return await runInTransaction((tx) => updateAssetInTx(ctx, tx, id, input));
  } catch (error) {
    if (isUniqueConstraintError(error)) return domainTaken(MESSAGES.domainTaken);
    throw error;
  }
}

export async function updateAssetInTx(
  ctx: OrgContext,
  tx: Tx,
  id: string,
  input: AssetInput,
  options: WriteOptions = {},
): Promise<ServiceResult<UpdateOutcome>> {
  if (!can(ctx, "asset:edit")) return fail("FORBIDDEN", MESSAGES.forbidden);

  const assets = assetRepo(ctx, tx);
  const before = await assets.findById(id);
  if (!before) return fail("NOT_FOUND", MESSAGES.notFound);
  if (before.archivedAt) return fail("CONFLICT", MESSAGES.archived);

  const changes = diffChanges(before, { ...before, ...input });
  // Nothing changed: no write and no activity entry.
  if (Object.keys(changes).length === 0) return ok({ id, changed: false });

  const problem = await checkLinks(ctx, tx, input, { excludeAssetId: id, before });
  if (problem) return problem;

  const updated = await assets.update(id, input);
  if (!updated) return fail("NOT_FOUND", MESSAGES.notFound);
  await activityRepo(ctx, tx).create({ assetId: id, action: "UPDATED", changes, proposalId: options.proposalId });
  return ok({ id, changed: true });
}

export type StateOutcome = { id: string; changed: boolean };

export async function archiveAsset(ctx: OrgContext, id: string): Promise<ServiceResult<{ id: string }>> {
  const result = await runInTransaction((tx) => archiveAssetInTx(ctx, tx, id));
  return result.ok ? ok({ id }) : result;
}

export async function archiveAssetInTx(
  ctx: OrgContext,
  tx: Tx,
  id: string,
  options: WriteOptions = {},
): Promise<ServiceResult<StateOutcome>> {
  if (!can(ctx, "asset:archive")) return fail("FORBIDDEN", MESSAGES.forbiddenArchive);

  const assets = assetRepo(ctx, tx);
  const before = await assets.findById(id);
  if (!before) return fail("NOT_FOUND", MESSAGES.notFound);
  // Already archived (e.g. a second tab): nothing to do, and no duplicate activity entry.
  if (before.archivedAt) return ok({ id, changed: false });

  const archived = await assets.archive(id);
  if (!archived) return fail("NOT_FOUND", MESSAGES.notFound);
  await activityRepo(ctx, tx).create({ assetId: id, action: "ARCHIVED", proposalId: options.proposalId });
  return ok({ id, changed: true });
}

// Unarchive: the asset returns to the list and dashboard with its last values (assignee kept,
// as edit keeps an unchanged assignee).
export async function restoreAsset(ctx: OrgContext, id: string): Promise<ServiceResult<{ id: string }>> {
  const result = await runInTransaction((tx) => restoreAssetInTx(ctx, tx, id));
  return result.ok ? ok({ id }) : result;
}

export async function restoreAssetInTx(
  ctx: OrgContext,
  tx: Tx,
  id: string,
  options: WriteOptions = {},
): Promise<ServiceResult<StateOutcome>> {
  if (!can(ctx, "asset:restore")) return fail("FORBIDDEN", MESSAGES.forbiddenRestore);

  const assets = assetRepo(ctx, tx);
  const before = await assets.findById(id);
  if (!before) return fail("NOT_FOUND", MESSAGES.notFound);
  // Already active (e.g. a second tab): nothing to do, and no duplicate activity entry.
  if (!before.archivedAt) return ok({ id, changed: false });

  const restored = await assets.restore(id);
  if (!restored) return fail("NOT_FOUND", MESSAGES.notFound);
  await activityRepo(ctx, tx).create({ assetId: id, action: "RESTORED", proposalId: options.proposalId });
  return ok({ id, changed: true });
}

// --- Rules shared by create and update -----------------------------------------------------------

// AI assistant (Task 4.2): the same checks, read-only and outside a transaction, so a proposal is
// blocked with the forms' messages before anyone is asked to confirm it. Confirm runs them again
// inside its transaction through the *InTx cores (Task 4.3).
export function checkAssetLinks(
  ctx: OrgContext,
  input: AssetInput,
  update?: { excludeAssetId: string; before: { domain: string | null; assigneeId: string | null } },
): Promise<ServiceFailure | null> {
  return checkLinks(ctx, undefined, input, update);
}


// Checks the links the database can't enforce with a clear message: the assignee's membership and
// the domain's uniqueness. On update, unchanged values are not re-checked (an assignee who has
// since left the org may stay on an asset until someone changes it).
async function checkLinks(
  ctx: OrgContext,
  client: DbClient | undefined,
  input: AssetInput,
  update?: { excludeAssetId: string; before: { domain: string | null; assigneeId: string | null } },
): Promise<ServiceFailure | null> {
  const fieldErrors: Record<string, string> = {};

  if (input.assigneeId && input.assigneeId !== update?.before.assigneeId) {
    if (!(await orgMembersRepo(ctx, client).isMember(input.assigneeId))) {
      fieldErrors.assigneeId = MESSAGES.assigneeNotMember;
    }
  }

  if (input.domain && input.domain !== update?.before.domain) {
    const existing = await assetRepo(ctx, client).findByDomain(input.domain);
    if (existing && existing.id !== update?.excludeAssetId) {
      fieldErrors.domain = existing.archivedAt ? MESSAGES.domainTakenArchived : MESSAGES.domainTaken;
    }
  }

  return Object.keys(fieldErrors).length > 0 ? fail("VALIDATION", MESSAGES.fixFields, fieldErrors) : null;
}

function domainTaken(message: string): ServiceFailure {
  return fail("VALIDATION", MESSAGES.fixFields, { domain: message });
}
