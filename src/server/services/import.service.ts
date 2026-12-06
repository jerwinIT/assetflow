import "server-only";

import { IMPORT_FILE_NAME_MAX, type ImportConfirmed, type ImportInvalidRow, type ImportPreview } from "@/lib/import";
import type { OrgContext } from "@/server/context";
import { activityRepo } from "@/server/db/repositories/activity.repo";
import { assetRepo } from "@/server/db/repositories/asset.repo";
import { importRepo } from "@/server/db/repositories/import.repo";
import { orgMembersRepo } from "@/server/db/repositories/membership.repo";
import { isUniqueConstraintError, runInTransaction } from "@/server/db/transaction";
import { fail, ok, type ServiceFailure, type ServiceResult } from "@/server/errors";
import { can } from "@/server/permissions";

import { snapshot } from "./asset-changes";
import { parseImportFile } from "./import-csv";
import {
  collectDomains,
  findStaleRows,
  readStoredValidRows,
  validateImportRows,
  type ExistingDomains,
} from "./import-rows";

export const IMPORT_MESSAGES = {
  forbidden: "Only admins can import assets.",
  notFound: "This import doesn't exist or isn't in your workspace.",
  alreadyConfirmed: "This file was already imported.",
  failedEarlier: "This import didn't go through. Check the file again to start a new import.",
  noValidRows: "There are no valid rows to import.",
  stale: "Nothing was imported: some rows changed since the preview. Check the file again.",
  domainRace: "Nothing was imported: a domain in this file was just used by another asset. Check the file again.",
} as const;

// A 1,000-row import is two bulk INSERTs plus a few reads; 30 s leaves room on a slow connection
// (Prisma's default interactive-transaction timeout is 5 s).
const CONFIRM_TIMEOUT_MS = 30_000;

// CSV import preview (Task 3.2): parse and validate every row with the asset-create rules, record
// the result in an ImportJob (PREVIEWED), and save NO assets. A file that can't be read as an
// import (not CSV, too large, wrong header, no rows) is rejected without creating a job.
// Confirm (below) re-checks domains and members inside its transaction, since data can change
// between preview and confirm.
export async function previewImport(
  ctx: OrgContext,
  file: { fileName: string; bytes: Uint8Array },
): Promise<ServiceResult<ImportPreview>> {
  if (!can(ctx, "asset:import")) return fail("FORBIDDEN", IMPORT_MESSAGES.forbidden);

  const fileName = file.fileName.trim().slice(0, IMPORT_FILE_NAME_MAX);
  const parsed = parseImportFile(fileName, file.bytes);
  if (!parsed.ok) return fail("VALIDATION", parsed.message);

  const [members, existing] = await Promise.all([
    orgMembersRepo(ctx).list(),
    assetRepo(ctx).findDomainsIn(collectDomains(parsed.rows)),
  ]);

  const preview = validateImportRows(parsed.rows, { members, existingDomains: toExistingDomains(existing) });
  const totalRows = parsed.rows.length;
  const job = await importRepo(ctx).create({ fileName, totalRows, preview });

  return ok({ importJobId: job.id, fileName, totalRows, ...preview });
}

// A failure that may also list the rows that went stale between preview and confirm.
export type ImportConfirmFailure = ServiceFailure & { staleRows?: ImportInvalidRow[] };
export type ImportConfirmResult = { ok: true; data: ImportConfirmed } | ImportConfirmFailure;

// CSV import confirm (Task 3.3). Saves the valid rows of a PREVIEWED job, read from the job itself
// (never from the client), in ONE transaction: every asset plus its CREATED activity (tagged with
// importJobId), and the job becomes CONFIRMED.
// - Only ADMIN (asset:import); another organization's job behaves as not found.
// - A job is confirmed at most once: PREVIEWED -> CONFIRMED is a conditional update, so a second
//   or concurrent confirm finds nothing to update and saves nothing.
// - All or nothing: domains (archived included) and assignees are checked again. If any row went
//   stale since the preview, nothing is saved and the job becomes FAILED; the user checks the
//   file again. The unique constraint is the final guard against a domain taken meanwhile.
export async function confirmImport(ctx: OrgContext, importJobId: string): Promise<ImportConfirmResult> {
  if (!can(ctx, "asset:import")) return fail("FORBIDDEN", IMPORT_MESSAGES.forbidden);

  let result: ImportConfirmResult;
  try {
    result = await runInTransaction(
      async (tx): Promise<ImportConfirmResult> => {
        const jobs = importRepo(ctx, tx);
        const job = await jobs.findById(importJobId);
        if (!job) return fail("NOT_FOUND", IMPORT_MESSAGES.notFound);
        if (job.status === "CONFIRMED") return fail("CONFLICT", IMPORT_MESSAGES.alreadyConfirmed);
        if (job.status === "FAILED") return fail("CONFLICT", IMPORT_MESSAGES.failedEarlier);

        const rows = readStoredValidRows(job.preview);
        if (!rows) throw new Error("ImportJob.preview has an unexpected shape");
        if (rows.length === 0) return fail("VALIDATION", IMPORT_MESSAGES.noValidRows);

        const [members, existing] = await Promise.all([
          orgMembersRepo(ctx, tx).list(),
          assetRepo(ctx, tx).findDomainsIn(rows.flatMap((r) => (r.values.domain ? [r.values.domain] : []))),
        ]);
        const staleRows = findStaleRows(rows, {
          memberIds: new Set(members.map((m) => m.id)),
          existingDomains: toExistingDomains(existing),
        });
        // Nothing has been written yet, so returning commits nothing; the job is marked FAILED below.
        if (staleRows.length > 0) return { ...fail("CONFLICT", IMPORT_MESSAGES.stale), staleRows };

        // Takes the job's row lock: a concurrent confirm waits here, then finds it CONFIRMED.
        if (!(await jobs.markConfirmed(job.id))) return fail("CONFLICT", IMPORT_MESSAGES.alreadyConfirmed);

        const assets = await assetRepo(ctx, tx).createMany(rows.map((r) => r.values));
        await activityRepo(ctx, tx).createMany(
          assets.map((asset) => ({
            assetId: asset.id,
            action: "CREATED" as const,
            changes: snapshot(asset),
            importJobId: job.id,
          })),
        );

        return ok({ importJobId: job.id, fileName: job.fileName, imported: assets.length, skipped: job.invalidRows });
      },
      { timeoutMs: CONFIRM_TIMEOUT_MS },
    );
  } catch (error) {
    // The transaction rolled back, so the job is still PREVIEWED: record that the confirm failed.
    await markFailedQuietly(ctx, importJobId);
    if (isUniqueConstraintError(error)) return fail("CONFLICT", IMPORT_MESSAGES.domainRace);
    throw error;
  }

  if (!result.ok && result.staleRows) await markFailedQuietly(ctx, importJobId);
  return result;
}

// Normalized domain → archived?, from this organization's assets that use one of the domains.
function toExistingDomains(existing: { domain: string | null; archivedAt: Date | null }[]): ExistingDomains {
  return new Map(
    existing.flatMap((a) => (a.domain ? [[a.domain, { archived: a.archivedAt !== null }] as const] : [])),
  );
}

// Best effort: failing to record FAILED must not hide the original outcome.
async function markFailedQuietly(ctx: OrgContext, importJobId: string) {
  try {
    await importRepo(ctx).markFailed(importJobId);
  } catch {
    // The job stays PREVIEWED; a later confirm re-checks everything anyway.
  }
}
