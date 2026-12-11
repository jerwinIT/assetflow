import "server-only";

import type { OrgContext } from "@/server/context";

import { db } from "../client";
import type { ActivityAction } from "../generated/prisma/enums";
import type { DbClient } from "../transaction";

// JSON stored in AssetActivity.changes. CREATED: snapshot of the initial values.
// UPDATED: { field: { from, to } } for the fields that changed. ARCHIVED / RESTORED: none.
export type ActivityChanges =
  | Record<string, string | null>
  | Record<string, { from: string | null; to: string | null }>;

export type ActivityCreateData = {
  assetId: string;
  action: ActivityAction;
  changes?: ActivityChanges;
  importJobId?: string; // CSV import (Task 3.3): the job whose confirm created the asset
  proposalId?: string; // AI assistant (Task 4.3): the proposal whose confirm made the change
};

// Organization-scoped activity log. organizationId and actorId come from ctx only. The composite
// FK (assetId, organizationId) makes the database reject an activity for another org's asset.
// Writes always run inside the service's transaction (pass the Tx as `client`).
export function activityRepo(ctx: OrgContext, client: DbClient = db) {
  const scope = { organizationId: ctx.organizationId };

  return {
    create: ({ assetId, action, changes, proposalId }: ActivityCreateData) =>
      client.assetActivity.create({
        data: { assetId, action, changes, proposalId, actorId: ctx.userId, ...scope },
      }),

    // CSV import confirm (Task 3.3): one INSERT for all the imported assets' CREATED entries.
    createMany: (rows: ActivityCreateData[]) =>
      client.assetActivity.createMany({
        data: rows.map(({ assetId, action, changes, importJobId }) => ({
          assetId,
          action,
          changes,
          importJobId,
          actorId: ctx.userId,
          ...scope,
        })),
      }),

    // Oldest first (chronological), with the actor's name for the history UI (Task 2.3).
    listForAsset: (assetId: string) =>
      client.assetActivity.findMany({
        where: { assetId, ...scope },
        orderBy: [{ createdAt: "asc" }, { id: "asc" }],
        include: { actor: { select: { id: true, name: true } } },
      }),

    // Dashboard (Task 7.2): the workspace's latest changes across all assets, newest first, with
    // the actor and the asset's current name. No index covers this order across assets; at
    // workspace sizes the organization filter keeps it small (an index would need a migration).
    listRecent: (take: number) =>
      client.assetActivity.findMany({
        where: scope,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        take,
        include: {
          actor: { select: { id: true, name: true } },
          asset: { select: { id: true, name: true } },
        },
      }),
  };
}
