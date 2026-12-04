import "server-only";

import type { OrgContext } from "@/server/context";

import { db } from "../client";
import { Prisma } from "../generated/prisma/client";
import type { AssetCategory, AssetStatus } from "../generated/prisma/enums";
import type { DbClient } from "../transaction";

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

const personSelect = { select: { id: true, name: true, email: true } } as const;

// Organization-scoped asset access. Every query adds { organizationId: ctx.organizationId },
// spread LAST so nothing in the caller's input can override it. A record in another
// organization behaves exactly like a missing one (null), so ids from other orgs leak nothing.
//
// `client` is the shared client by default, or a transaction client from runInTransaction().
// Business rules (domain normalization, assignee membership, activity log) live in
// src/server/services/asset.service.ts, not here.
export function assetRepo(ctx: OrgContext, client: DbClient = db) {
  const scope = { organizationId: ctx.organizationId };

  return {
    findById: (id: string) => client.asset.findFirst({ where: { id, ...scope } }),

    // Detail page: the asset plus the people it points at.
    findDetailById: (id: string) =>
      client.asset.findFirst({
        where: { id, ...scope },
        include: { assignee: personSelect, createdBy: personSelect },
      }),

    // Archived assets included: a domain stays taken after archiving.
    findByDomain: (domain: string) =>
      client.asset.findFirst({
        where: { domain, ...scope },
        select: { id: true, archivedAt: true },
      }),

    list: ({ includeArchived = false }: { includeArchived?: boolean } = {}) =>
      client.asset.findMany({
        where: { ...(includeArchived ? {} : { archivedAt: null }), ...scope },
        orderBy: [{ updatedAt: "desc" }, { id: "asc" }],
        include: { assignee: personSelect },
      }),

    create: (data: AssetCreateData) =>
      client.asset.create({ data: { ...pickAssetFields(data), createdById: ctx.userId, ...scope } }),

    // Returns null when the asset does not exist in this organization.
    update: (id: string, data: AssetUpdateData) =>
      // `where` is the unique id plus the org filter (Prisma's extended unique filter): the row
      // is only updated if it belongs to ctx's organization.
      nullIfNotFound(client.asset.update({ where: { id, ...scope }, data: pickAssetFields(data) })),

    // Soft delete. Returns null when the asset does not exist in this organization.
    archive: (id: string, at: Date = new Date()) =>
      nullIfNotFound(client.asset.update({ where: { id, ...scope }, data: { archivedAt: at } })),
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

async function nullIfNotFound<T>(query: Promise<T>): Promise<T | null> {
  try {
    return await query;
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025") return null;
    throw error;
  }
}
