import "server-only";

import { IMPORT_FILE_NAME_MAX, type ImportPreview } from "@/lib/import";
import type { OrgContext } from "@/server/context";
import { assetRepo } from "@/server/db/repositories/asset.repo";
import { importRepo } from "@/server/db/repositories/import.repo";
import { orgMembersRepo } from "@/server/db/repositories/membership.repo";
import { fail, ok, type ServiceResult } from "@/server/errors";
import { can } from "@/server/permissions";

import { parseImportFile } from "./import-csv";
import { collectDomains, validateImportRows } from "./import-rows";

export const IMPORT_MESSAGES = {
  forbidden: "Only admins can import assets.",
} as const;

// CSV import preview (Task 3.2): parse and validate every row with the asset-create rules, record
// the result in an ImportJob (PREVIEWED), and save NO assets. A file that can't be read as an
// import (not CSV, too large, wrong header, no rows) is rejected without creating a job.
// Confirm (Task 3.3) re-checks domains and members inside its transaction, since data can change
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
  const existingDomains = new Map(
    existing.flatMap((a) => (a.domain ? [[a.domain, { archived: a.archivedAt !== null }] as const] : [])),
  );

  const preview = validateImportRows(parsed.rows, { members, existingDomains });
  const totalRows = parsed.rows.length;
  const job = await importRepo(ctx).create({ fileName, totalRows, preview });

  return ok({ importJobId: job.id, fileName, totalRows, ...preview });
}
