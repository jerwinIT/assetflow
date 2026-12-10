import "server-only";

import type { AssetListQuery } from "@/lib/validation/asset-list";
import type { OrgContext } from "@/server/context";

import { db } from "../client";
import { Prisma } from "../generated/prisma/client";
import type { AssetCategory, AssetStatus } from "../generated/prisma/enums";
import type { DbClient } from "../transaction";
import { toAssetListOrderBy, toAssetListPage, toAssetListWhere } from "./asset-query";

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

    // Assistant confirm (Task 4.3): locks the asset's row until the transaction ends (call it with
    // a transaction client), so a form edit or another confirm can't change it between the
    // stale-data check and the write; they wait and then see the new values. Null when the asset
    // is not in this organization.
    lockById: async (id: string) => {
      const rows = await client.$queryRaw<{ id: string; updatedAt: Date; archivedAt: Date | null }[]>`
        SELECT "id", "updatedAt", "archivedAt" FROM "Asset"
        WHERE "id" = ${id} AND "organizationId" = ${ctx.organizationId}
        FOR UPDATE`;
      return rows[0] ?? null;
    },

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

    // AI assistant (Task 4.2): reference resolution, archived included (the service decides which
    // state the action needs and explains a mismatch). Exact matches only, no fuzzy search.
    findOneByDomain: (domain: string) => client.asset.findFirst({ where: { domain, ...scope } }),

    // Exact name, case-insensitive (names are stored trimmed). `take` bounds an ambiguous match.
    findManyByName: (name: string, take: number) =>
      client.asset.findMany({
        where: { name: { equals: name, mode: "insensitive" }, ...scope },
        orderBy: [{ updatedAt: "desc" }, { id: "asc" }],
        take,
      }),

    // CSV import (Task 3.2): which of these (normalized) domains this organization already uses,
    // archived included, in one query.
    findDomainsIn: (domains: string[]) =>
      client.asset.findMany({
        where: { domain: { in: domains }, ...scope },
        select: { domain: true, archivedAt: true },
      }),

    // Asset list (Task 2.2): one page of active assets matching the query, plus the total match
    // count. The two reads run in parallel without a shared snapshot; under concurrent writes the
    // total can be off by one for a moment, which the page tolerates.
    list: async (query: AssetListQuery) => {
      const where = toAssetListWhere(query, ctx.organizationId);
      const [items, total] = await Promise.all([
        client.asset.findMany({
          where,
          orderBy: toAssetListOrderBy(query),
          ...toAssetListPage(query.page),
          include: { assignee: personSelect },
        }),
        client.asset.count({ where }),
      ]);
      return { items, total };
    },

    // Dashboard (Task 3.1): active-asset counts per (status, category) pair, archived excluded.
    // One grouped query, so the total, status and category figures always agree with each other.
    countByStatusAndCategory: async () => {
      const groups = await client.asset.groupBy({
        by: ["status", "category"],
        where: { archivedAt: null, ...scope },
        _count: { _all: true },
      });
      return groups.map((g) => ({ status: g.status, category: g.category, count: g._count._all }));
    },

    // Dashboard (Task 7.2): active assets that need attention, most recently updated first.
    listNeedsAttention: (take: number) =>
      client.asset.findMany({
        where: { archivedAt: null, status: "NEEDS_ATTENTION", ...scope },
        orderBy: [{ updatedAt: "desc" }, { id: "asc" }],
        take,
        include: { assignee: personSelect },
      }),

    // Dashboard (Task 7.2): active assets with nobody responsible.
    countUnassigned: () => client.asset.count({ where: { archivedAt: null, assigneeId: null, ...scope } }),

    create: (data: AssetCreateData) =>
      client.asset.create({ data: { ...pickAssetFields(data), createdById: ctx.userId, ...scope } }),

    // Returns null when the asset does not exist in this organization.
    update: (id: string, data: AssetUpdateData) =>
      // `where` is the unique id plus the org filter (Prisma's extended unique filter): the row
      // is only updated if it belongs to ctx's organization.
      nullIfNotFound(client.asset.update({ where: { id, ...scope }, data: pickAssetFields(data) })),

    // CSV import confirm (Task 3.3): one INSERT for every row, returning the created assets (the
    // service builds their activity snapshots from these). Same field whitelist and scope as create.
    createMany: (rows: AssetCreateData[]) =>
      client.asset.createManyAndReturn({
        data: rows.map((data) => ({ ...pickAssetFields(data), createdById: ctx.userId, ...scope })),
      }),

    // Soft delete. Returns null when the asset does not exist in this organization.
    archive: (id: string, at: Date = new Date()) =>
      nullIfNotFound(client.asset.update({ where: { id, ...scope }, data: { archivedAt: at } })),

    // Undo archive. Returns null when the asset does not exist in this organization.
    restore: (id: string) =>
      nullIfNotFound(client.asset.update({ where: { id, ...scope }, data: { archivedAt: null } })),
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
