import { describe, expect, it } from "vitest";

import {
  ASSET_SEARCH_MAX,
  assetListHref,
  clearFiltersHref,
  hasActiveFilters,
  parseAssetListQuery,
  viewHref,
  sortHref,
} from "./asset-list";

describe("parseAssetListQuery", () => {
  it("uses the defaults for an empty URL: last updated, newest first, page 1", () => {
    expect(parseAssetListQuery({})).toEqual({
      view: "active",
      q: undefined,
      status: undefined,
      category: undefined,
      assignee: undefined,
      sort: "updated",
      dir: "desc",
      page: 1,
    });
  });

  it("reads every parameter", () => {
    expect(
      parseAssetListQuery({
        q: "  northwind ",
        status: "NEEDS_ATTENTION",
        category: "DOMAIN",
        assignee: "user_123",
        sort: "name",
        dir: "desc",
        page: "3",
        view: "archived",
      }),
    ).toEqual({
      view: "archived",
      q: "northwind",
      status: "NEEDS_ATTENTION",
      category: "DOMAIN",
      assignee: "user_123",
      sort: "name",
      dir: "desc",
      page: 3,
    });
  });

  it("defaults the direction per sort: name A→Z", () => {
    expect(parseAssetListQuery({ sort: "name" }).dir).toBe("asc");
  });

  it("falls back to defaults for invalid values instead of failing", () => {
    expect(
      parseAssetListQuery({ status: "FOO", category: "domain", sort: "price", dir: "up", page: "-2", view: "deleted" }),
    ).toMatchObject({ view: "active", status: undefined, category: undefined, sort: "updated", dir: "desc", page: 1 });
    expect(parseAssetListQuery({ page: "abc" }).page).toBe(1);
    expect(parseAssetListQuery({ page: "2.5" }).page).toBe(1);
  });

  it("treats empty and blank values as missing", () => {
    expect(parseAssetListQuery({ q: "   ", status: "", category: "", assignee: "" })).toMatchObject({
      q: undefined,
      status: undefined,
      category: undefined,
      assignee: undefined,
    });
  });

  it("truncates an overlong search", () => {
    expect(parseAssetListQuery({ q: "a".repeat(500) }).q).toHaveLength(ASSET_SEARCH_MAX);
  });

  it("takes the first value of a repeated parameter", () => {
    expect(parseAssetListQuery({ status: ["PENDING", "ACTIVE"] }).status).toBe("PENDING");
  });

  it("accepts URLSearchParams", () => {
    expect(parseAssetListQuery(new URLSearchParams("q=x&page=2")).page).toBe(2);
  });

  it("never carries an organizationId", () => {
    expect(parseAssetListQuery({ organizationId: "org_other" })).not.toHaveProperty("organizationId");
  });
});

describe("assetListHref", () => {
  const base = parseAssetListQuery({});

  it("leaves out default values", () => {
    expect(assetListHref(base)).toBe("/assets");
    expect(assetListHref(parseAssetListQuery({ sort: "name", dir: "asc" }))).toBe("/assets?sort=name");
  });

  it("round-trips through the parser", () => {
    const query = parseAssetListQuery({
      q: "north wind & co",
      status: "PENDING",
      category: "HOSTING",
      assignee: "unassigned",
      sort: "name",
      dir: "desc",
      page: "4",
      view: "archived",
    });
    const href = assetListHref(query);
    expect(parseAssetListQuery(new URLSearchParams(href.split("?")[1]))).toEqual(query);
  });

  it("applies overrides", () => {
    expect(assetListHref(base, { page: 2 })).toBe("/assets?page=2");
  });
});

describe("sortHref", () => {
  it("flips the direction on the active column and restarts paging", () => {
    const query = parseAssetListQuery({ sort: "name", page: "3", status: "ACTIVE" });
    expect(sortHref(query, "name")).toBe("/assets?status=ACTIVE&sort=name&dir=desc");
  });

  it("starts another column at its default direction", () => {
    const query = parseAssetListQuery({ sort: "name", dir: "desc" });
    expect(sortHref(query, "updated")).toBe("/assets");
    expect(sortHref(parseAssetListQuery({}), "name")).toBe("/assets?sort=name");
  });
});

describe("filters", () => {
  it("detects active filters (sort and page are not filters)", () => {
    expect(hasActiveFilters(parseAssetListQuery({ sort: "name", page: "2" }))).toBe(false);
    expect(hasActiveFilters(parseAssetListQuery({ assignee: "unassigned" }))).toBe(true);
  });

  it("clears filters but keeps the sort", () => {
    const query = parseAssetListQuery({ q: "x", status: "ACTIVE", sort: "name", page: "3" });
    expect(clearFiltersHref(query)).toBe("/assets?sort=name");
  });

  it("clears filters but stays in the archived view", () => {
    const query = parseAssetListQuery({ view: "archived", q: "x" });
    expect(clearFiltersHref(query)).toBe("/assets?view=archived");
  });
});

describe("viewHref", () => {
  it("switches view, keeping search, filters and sort and restarting paging", () => {
    const query = parseAssetListQuery({ q: "north", status: "ACTIVE", sort: "name", page: "3" });
    expect(viewHref(query, "archived")).toBe("/assets?view=archived&q=north&status=ACTIVE&sort=name");
    expect(viewHref(parseAssetListQuery({ view: "archived", page: "2" }), "active")).toBe("/assets");
  });
});
