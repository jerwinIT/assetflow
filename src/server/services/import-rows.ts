import "server-only";

import {
  ASSET_CATEGORIES,
  ASSET_STATUSES,
  CATEGORY_LABEL,
  STATUS_LABEL,
  type AssetCategoryValue,
  type AssetStatusValue,
} from "@/lib/assets";
import { z } from "zod";

import { ASSET_NAME_MAX, assetInputSchema, normalizeDomain } from "@/lib/validation/asset";
import type { ImportInvalidRow, ImportPreviewData, ImportValidRow } from "@/lib/import";

import { MESSAGES } from "./asset.service";
import type { CsvDataRow } from "./import-csv";

// Row validation for CSV import (Task 3.2). Pure: the service passes in what it read from the
// database. Each row goes through the SAME assetInputSchema as manual create, plus the same link
// rules the asset service applies (assignee must be a member; domain unique per organization,
// archived included). A domain repeated within the file is flagged on its later rows.

export type ImportMember = { id: string; name: string; email: string };
// Normalized domain → whether the asset using it is archived (this organization only).
export type ExistingDomains = Map<string, { archived: boolean }>;

export const ROW_MESSAGES = {
  categoryRequired: "Category is required.",
  category: `Category must be one of: ${ASSET_CATEGORIES.map((c) => CATEGORY_LABEL[c]).join(", ")}.`,
  status: `Status must be one of: ${ASSET_STATUSES.map((s) => STATUS_LABEL[s]).join(", ")} (empty means Active).`,
  assigneeNotMember: (email: string) => `Assignee "${email}" isn't a member of this workspace.`,
  duplicateInFile: (rowNumber: number) => `Same domain as row ${rowNumber}.`,
  extraValues: "The row has more values than the header has columns.",
  assigneeLeft: "The assignee is no longer a member of this workspace.",
} as const;

// Domains a file uses, normalized, for the service's single "which already exist" query.
export function collectDomains(rows: CsvDataRow[]): string[] {
  const domains = new Set<string>();
  for (const row of rows) {
    const domain = normalizeDomain(row.cells.domain);
    if (domain) domains.add(domain);
  }
  return [...domains];
}

export function validateImportRows(
  rows: CsvDataRow[],
  { members, existingDomains }: { members: ImportMember[]; existingDomains: ExistingDomains },
): ImportPreviewData {
  const membersByEmail = new Map(members.map((m) => [m.email.trim().toLowerCase(), m]));
  const firstRowByDomain = new Map<string, number>();
  const valid: ImportValidRow[] = [];
  const invalid: ImportInvalidRow[] = [];

  for (const row of rows) {
    const { cells } = row;
    const reasons: string[] = [];

    if (row.extraValues > 0) reasons.push(ROW_MESSAGES.extraValues);

    const category = matchOption(cells.category, ASSET_CATEGORIES, CATEGORY_LABEL);
    if (cells.category.trim() === "") reasons.push(ROW_MESSAGES.categoryRequired);
    else if (!category) reasons.push(ROW_MESSAGES.category);

    const status: AssetStatusValue | null =
      cells.status.trim() === "" ? "ACTIVE" : matchOption(cells.status, ASSET_STATUSES, STATUS_LABEL);
    if (!status) reasons.push(ROW_MESSAGES.status);

    const assigneeEmail = cells.assignee.trim().toLowerCase();
    const assignee = assigneeEmail ? membersByEmail.get(assigneeEmail) : undefined;
    if (assigneeEmail && !assignee) reasons.push(ROW_MESSAGES.assigneeNotMember(cells.assignee.trim()));

    // Same schema as the asset form. Category/status are checked above with CSV-specific messages,
    // so valid placeholders stand in when they failed (their errors are already recorded).
    const parsed = assetInputSchema.safeParse({
      name: cells.name,
      domain: cells.domain,
      category: category ?? "OTHER",
      status: status ?? "ACTIVE",
      assigneeId: assignee?.id ?? "",
      notes: cells.notes,
    });
    if (!parsed.success) {
      for (const issue of parsed.error.issues) reasons.push(issue.message);
    }

    const domain = parsed.success ? parsed.data.domain : null;
    if (domain) {
      const existing = existingDomains.get(domain);
      const firstRow = firstRowByDomain.get(domain);
      if (existing) reasons.push(existing.archived ? MESSAGES.domainTakenArchived : MESSAGES.domainTaken);
      else if (firstRow !== undefined) reasons.push(ROW_MESSAGES.duplicateInFile(firstRow));
      else firstRowByDomain.set(domain, row.rowNumber);
    }

    if (parsed.success && reasons.length === 0) {
      valid.push({ rowNumber: row.rowNumber, values: parsed.data, assigneeName: assignee?.name ?? null });
    } else {
      const name = cells.name.trim();
      invalid.push({ rowNumber: row.rowNumber, name: name === "" ? null : name.slice(0, ASSET_NAME_MAX), reasons });
    }
  }

  return { valid, invalid };
}

// Accepts the enum value or its label, ignoring case and treating spaces/hyphens as underscores:
// "SOCIAL_ACCOUNT", "Social account" and "social-account" all match.
function matchOption<T extends AssetCategoryValue | AssetStatusValue>(
  raw: string,
  options: readonly T[],
  labels: Record<T, string>,
): T | null {
  const key = (value: string) => value.trim().toUpperCase().replace(/[\s-]+/g, "_");
  const wanted = key(raw);
  return options.find((option) => option === wanted || key(labels[option]) === wanted) ?? null;
}

// --- Confirm (Task 3.3) --------------------------------------------------------------------------

const storedValidRowSchema = z.object({
  rowNumber: z.number().int().positive(),
  values: z.object({
    name: z.string(),
    domain: z.string().nullable(),
    category: z.string(),
    status: z.string(),
    assigneeId: z.string().nullable(),
    notes: z.string().nullable(),
  }),
  assigneeName: z.string().nullable(),
});

// Reads the valid rows a preview stored in ImportJob.preview. The values go through
// assetInputSchema again (stored JSON is still input to a write). Returns null if anything is
// malformed, so a damaged job saves nothing.
export function readStoredValidRows(preview: unknown): ImportValidRow[] | null {
  const stored = z.object({ valid: z.array(storedValidRowSchema) }).safeParse(preview);
  if (!stored.success) return null;

  const rows: ImportValidRow[] = [];
  for (const { rowNumber, values, assigneeName } of stored.data.valid) {
    const parsed = assetInputSchema.safeParse({
      ...values,
      domain: values.domain ?? "",
      assigneeId: values.assigneeId ?? "",
      notes: values.notes ?? "",
    });
    if (!parsed.success) return null;
    rows.push({ rowNumber, values: parsed.data, assigneeName });
  }
  return rows;
}

// Rows that were valid at preview but not any more, because the workspace changed in between:
// the domain is now used by an asset (archived included), or the assignee left the workspace.
// Confirm saves nothing when this list is not empty (all or nothing; CLAUDE.md → Decisions).
export function findStaleRows(
  rows: ImportValidRow[],
  { memberIds, existingDomains }: { memberIds: Set<string>; existingDomains: ExistingDomains },
): ImportInvalidRow[] {
  const stale: ImportInvalidRow[] = [];
  for (const { rowNumber, values } of rows) {
    const reasons: string[] = [];
    const existing = values.domain ? existingDomains.get(values.domain) : undefined;
    if (existing) reasons.push(existing.archived ? MESSAGES.domainTakenArchived : MESSAGES.domainTaken);
    if (values.assigneeId && !memberIds.has(values.assigneeId)) reasons.push(ROW_MESSAGES.assigneeLeft);
    if (reasons.length > 0) stale.push({ rowNumber, name: values.name, reasons });
  }
  return stale;
}
