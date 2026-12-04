import "server-only";

import type { OrgContext } from "@/server/context";

import { db } from "../client";
import { Prisma } from "../generated/prisma/client";
import type { AssetCategory, AssetStatus } from "../generated/prisma/enums";

// Fields a caller may set. organizationId and createdById are NOT here: they come from ctx only.
export type AssetCreateData = {
  name: string;
  domain?: string | null;
  category: AssetCategory;
  status?: AssetStatus;
  assigneeId?: string | null;
  notes?: string | null;
};

export type AssetUpdateData = Partial<AssetCreateData>;

// Organization-scoped asset access. Every query adds { organizationId: ctx.organizationId },
// spread LAST so nothing in the caller's input can override it. A record in another
// organization behaves exactly like a missing one (null), so ids from other orgs leak nothing.
//
// Business rules (domain normalization, assignee membership, activity log) belong to the asset
// service (Task 2.x), not here.
export function assetRepo(ctx: OrgContext) {
  const scope = { organizationId: ctx.organizationId };

  return {
    findById: (id: string) => db.asset.findFirst({ where: { id, ...scope } }),

    list: ({ includeArchived = false }: { includeArchived?: boolean } = {}) =>
      db.asset.findMany({
        where: { ...(includeArchived ? {} : { archivedAt: null }), ...scope },
        orderBy: { updatedAt: "desc" },
      }),

    create: (data: AssetCreateData) =>
      db.asset.create({ data: { ...pickAssetFields(data), createdById: ctx.userId, ...scope } }),

    // Returns null when the asset does not exist in this organization.
    update: async (id: string, data: AssetUpdateData) => {
      try {
        // `where` is the unique id plus the org filter (Prisma's extended unique filter): the row
        // is only updated if it belongs to ctx's organization.
        return await db.asset.update({ where: { id, ...scope }, data: pickAssetFields(data) });
      } catch (error) {
        if (isRecordNotFound(error)) return null;
        throw error;
      }
    },
  };
}

// Copies only known fields, so an object carrying extra keys (organizationId, createdById,
// archivedAt…) at runtime cannot write them.
function pickAssetFields<T extends AssetUpdateData>(data: T): T {
  const { name, domain, category, status, assigneeId, notes } = data;
  return Object.fromEntries(
    Object.entries({ name, domain, category, status, assigneeId, notes }).filter(
      ([, value]) => value !== undefined,
    ),
  ) as T;
}

function isRecordNotFound(error: unknown) {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025";
}
