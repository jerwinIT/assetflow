"use server";

import { z } from "zod";

import type { ImportConfirmState } from "@/lib/import";
import { requireOrgContext } from "@/server/context";
import { GENERIC_ERROR, logServerError } from "@/server/errors";
import { confirmImport, IMPORT_MESSAGES } from "@/server/services/import.service";

// CSV import confirm (Task 3.3). requireOrgContext() (session + membership) -> zod -> service
// (permission check, re-validation, one transaction). The client sends only the job id; the rows
// come from the ImportJob the preview stored, and the job must belong to the caller's organization.
const importJobIdSchema = z.string().trim().min(1).max(100);

export async function confirmImportAction(importJobId: unknown): Promise<ImportConfirmState> {
  const ctx = await requireOrgContext();

  const id = importJobIdSchema.safeParse(importJobId);
  if (!id.success) return { ok: false, error: IMPORT_MESSAGES.notFound };

  try {
    const result = await confirmImport(ctx, id.data);
    if (result.ok) return { ok: true, result: result.data };
    return { ok: false, error: result.message, ...(result.staleRows ? { staleRows: result.staleRows } : {}) };
  } catch (error) {
    logServerError("import.confirm", error);
    return { ok: false, error: GENERIC_ERROR };
  }
}
