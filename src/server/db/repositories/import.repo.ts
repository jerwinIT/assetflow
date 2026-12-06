import "server-only";

import type { ImportPreviewData } from "@/lib/import";
import type { OrgContext } from "@/server/context";

import { db } from "../client";
import type { DbClient } from "../transaction";

export type ImportJobCreateData = {
  fileName: string;
  totalRows: number;
  preview: ImportPreviewData;
};

// Organization-scoped import jobs. organizationId and createdById come from ctx only; another
// organization's job behaves like a missing one (null).
export function importRepo(ctx: OrgContext, client: DbClient = db) {
  const scope = { organizationId: ctx.organizationId };

  return {
    // Preview (Task 3.2): status defaults to PREVIEWED. Counts are derived from the preview so
    // they always match it.
    create: ({ fileName, totalRows, preview }: ImportJobCreateData) =>
      client.importJob.create({
        data: {
          fileName,
          totalRows,
          validRows: preview.valid.length,
          invalidRows: preview.invalid.length,
          preview,
          createdById: ctx.userId,
          ...scope,
        },
        select: { id: true },
      }),

    findById: (id: string) => client.importJob.findFirst({ where: { id, ...scope } }),

    // Confirm (Task 3.3): PREVIEWED -> CONFIRMED in one conditional UPDATE. Returns false when the
    // job is missing, in another organization, or no longer PREVIEWED. Inside the confirm
    // transaction the row lock makes a concurrent second confirm wait, then find nothing to update.
    markConfirmed: async (id: string) =>
      (
        await client.importJob.updateMany({
          where: { id, status: "PREVIEWED", ...scope },
          data: { status: "CONFIRMED", confirmedById: ctx.userId, confirmedAt: new Date() },
        })
      ).count === 1,

    // A confirm that saved nothing (stale rows or an error). Only a PREVIEWED job can fail.
    markFailed: (id: string) =>
      client.importJob.updateMany({ where: { id, status: "PREVIEWED", ...scope }, data: { status: "FAILED" } }),
  };
}
