import { describe, expect, it } from "vitest";

import { ASSET_LIST_PAGE_SIZE, parseAssetListQuery } from "@/lib/validation/asset-list";

import { escapeLike, toAssetListOrderBy, toAssetListPage, toAssetListWhere } from "./asset-query";

const ORG = "org_1";

describe("toAssetListWhere", () => {
  it("scopes to the organization and hides archived assets by default", () => {
    expect(toAssetListWhere(parseAssetListQuery({}), ORG)).toEqual({ archivedAt: null, organizationId: ORG });
  });

  it("lists only archived assets in the archived view, still scoped and filtered", () => {
    expect(toAssetListWhere(parseAssetListQuery({ view: "archived", status: "INACTIVE" }), ORG)).toEqual({
      archivedAt: { not: null },
      status: "INACTIVE",
      organizationId: ORG,
    });
  });

  it("adds status, category and assignee filters", () => {
    const where = toAssetListWhere(
      parseAssetListQuery({ status: "PENDING", category: "WEBSITE", assignee: "user_1" }),
      ORG,
    );
    expect(where).toMatchObject({ status: "PENDING", category: "WEBSITE", assigneeId: "user_1" });
  });

  it("maps the unassigned filter to assigneeId null", () => {
    expect(toAssetListWhere(parseAssetListQuery({ assignee: "unassigned" }), ORG).assigneeId).toBeNull();
  });

  it("searches the name as typed and the domain normalized", () => {
    const where = toAssetListWhere(parseAssetListQuery({ q: "https://www.Northwind.EXAMPLE/" }), ORG);
    expect(where.OR).toEqual([
      { name: { contains: "https://www.Northwind.EXAMPLE/", mode: "insensitive" } },
      { domain: { contains: "northwind.example", mode: "insensitive" } },
    ]);
  });

  it("escapes LIKE wildcards and backslashes in the search text", () => {
    expect(escapeLike(String.raw`100%_off\x`)).toBe(String.raw`100\%\_off\\x`);
    const where = toAssetListWhere(parseAssetListQuery({ q: "a_b" }), ORG);
    expect(where.OR?.[0]).toEqual({ name: { contains: String.raw`a\_b`, mode: "insensitive" } });
  });

  it("always applies the caller's organization, whatever the query carries", () => {
    const forged = { ...parseAssetListQuery({}), organizationId: "org_other" } as never;
    expect(toAssetListWhere(forged, ORG).organizationId).toBe(ORG);
  });
});

describe("toAssetListOrderBy", () => {
  it("sorts by the chosen column with id as a stable tie-breaker", () => {
    expect(toAssetListOrderBy(parseAssetListQuery({}))).toEqual([{ updatedAt: "desc" }, { id: "asc" }]);
    expect(toAssetListOrderBy(parseAssetListQuery({ sort: "name" }))).toEqual([{ name: "asc" }, { id: "asc" }]);
    expect(toAssetListOrderBy(parseAssetListQuery({ sort: "name", dir: "desc" }))).toEqual([
      { name: "desc" },
      { id: "asc" },
    ]);
  });
});

describe("toAssetListPage", () => {
  it("turns a page number into skip/take", () => {
    expect(toAssetListPage(1)).toEqual({ skip: 0, take: ASSET_LIST_PAGE_SIZE });
    expect(toAssetListPage(3)).toEqual({ skip: 2 * ASSET_LIST_PAGE_SIZE, take: ASSET_LIST_PAGE_SIZE });
  });
});
