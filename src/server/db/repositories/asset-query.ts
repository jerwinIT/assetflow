import "server-only";

import type { AssetListQuery } from "@/lib/validation/asset-list";
import { ASSET_LIST_PAGE_SIZE, UNASSIGNED } from "@/lib/validation/asset-list";
import { normalizeDomain } from "@/lib/validation/asset";

import type { Prisma } from "../generated/prisma/client";

// Pure builders for the asset list query (Task 2.2), kept apart from asset.repo.ts so they can be
// unit-tested without a database. The org scope is spread LAST so nothing in the query overrides it.

export function toAssetListWhere(query: AssetListQuery, organizationId: string): Prisma.AssetWhereInput {
  // Active view (default): archived assets never appear. Archived view: only archived ones.
  const where: Prisma.AssetWhereInput = { archivedAt: query.view === "archived" ? { not: null } : null };

  if (query.status) where.status = query.status;
  if (query.category) where.category = query.category;
  if (query.assignee) where.assigneeId = query.assignee === UNASSIGNED ? null : query.assignee;

  if (query.q) {
    // Name: case-insensitive substring. Domain: the search text normalized the same way stored
    // domains are, so "https://www.Example.com/" finds "example.com".
    const or: Prisma.AssetWhereInput[] = [{ name: { contains: escapeLike(query.q), mode: "insensitive" } }];
    const domain = normalizeDomain(query.q);
    if (domain) or.push({ domain: { contains: escapeLike(domain), mode: "insensitive" } });
    where.OR = or;
  }

  return { ...where, organizationId };
}

// Prisma's `contains` becomes (I)LIKE '%value%' WITHOUT escaping the value (verified by
// asset-list.db.test.ts), so "%" or "_" in a search would act as wildcards. Postgres's default LIKE
// escape character is the backslash.
export function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (char) => `\\${char}`);
}

// Every sort ends with id, so rows with equal names or timestamps keep one fixed order and pages
// never repeat or skip a row.
export function toAssetListOrderBy(query: AssetListQuery): Prisma.AssetOrderByWithRelationInput[] {
  const primary: Prisma.AssetOrderByWithRelationInput =
    query.sort === "name" ? { name: query.dir } : { updatedAt: query.dir };
  return [primary, { id: "asc" }];
}

export function toAssetListPage(page: number) {
  return { skip: (page - 1) * ASSET_LIST_PAGE_SIZE, take: ASSET_LIST_PAGE_SIZE };
}
