import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { ASSET_LIST_PAGE_SIZE, parseAssetListQuery, type RawSearchParams } from "@/lib/validation/asset-list";
import type { OrgContext } from "@/server/context";

import { addMember, cleanupRun, createOrgWithMember, createRunTag, testDb } from "../testing/fixtures";
import { assetRepo } from "./asset.repo";

// Task 2.2: asset list query logic (search, filters, sort, stable paging) and organization
// scoping, against the TEST database (tests/setup/vitest-db.ts).
describe("assetRepo.list", () => {
  const tag = createRunTag();
  let orgA: OrgContext;
  let memberA: OrgContext;
  let orgB: OrgContext;
  let paging: OrgContext;
  const ids: Record<string, string> = {};

  const list = (ctx: OrgContext, params: RawSearchParams = {}) => assetRepo(ctx).list(parseAssetListQuery(params));
  const names = async (ctx: OrgContext, params: RawSearchParams = {}) =>
    (await list(ctx, params)).items.map((a) => a.name);

  beforeAll(async () => {
    orgA = await createOrgWithMember(tag, "a");
    memberA = await addMember(tag, "a2", orgA);
    orgB = await createOrgWithMember(tag, "b");
    paging = await createOrgWithMember(tag, "p");

    const repoA = assetRepo(orgA);
    const make = async (key: string, data: Parameters<typeof repoA.create>[0]) => {
      ids[key] = (await repoA.create(data)).id;
    };
    // Created in this order, so updatedAt grows: alpha is oldest, delta newest.
    await make("alpha", { name: "Alpha site", domain: `alpha-${tag}.example`, category: "WEBSITE" });
    await make("bravo", {
      name: "bravo hosting",
      domain: `bravo-${tag}.example`,
      category: "HOSTING",
      status: "NEEDS_ATTENTION",
      assigneeId: memberA.userId,
    });
    await make("charlie", { name: "Charlie 100%_off", category: "OTHER", status: "PENDING" });
    await make("delta", { name: "Delta domain", domain: `northwind-${tag}.example`, category: "DOMAIN" });
    await make("archived", { name: "Alpha archived", category: "WEBSITE" });
    await repoA.archive(ids.archived);

    // Org B has look-alike data that must never show up for org A, and vice versa.
    await assetRepo(orgB).create({ name: "Alpha site", domain: `alpha-${tag}.example`, category: "WEBSITE" });

    // Paging org: more than two pages of assets with the SAME name (ties on the sort column).
    await testDb.asset.createMany({
      data: Array.from({ length: ASSET_LIST_PAGE_SIZE * 2 + 3 }, () => ({
        name: "Same name",
        category: "OTHER" as const,
        organizationId: paging.organizationId,
        createdById: paging.userId,
      })),
    });
  });

  afterAll(async () => {
    await cleanupRun(tag);
  });

  it("lists active assets, newest update first, and counts them", async () => {
    const result = await list(orgA);
    expect(result.items.map((a) => a.name)).toEqual(["Delta domain", "Charlie 100%_off", "bravo hosting", "Alpha site"]);
    expect(result.total).toBe(4);
  });

  it("sorts by name both ways, ignoring case", async () => {
    expect(await names(orgA, { sort: "name" })).toEqual(["Alpha site", "bravo hosting", "Charlie 100%_off", "Delta domain"]);
    expect(await names(orgA, { sort: "name", dir: "desc" })).toEqual([
      "Delta domain",
      "Charlie 100%_off",
      "bravo hosting",
      "Alpha site",
    ]);
  });

  it("sorts by last updated oldest first", async () => {
    expect(await names(orgA, { dir: "asc" })).toEqual(["Alpha site", "bravo hosting", "Charlie 100%_off", "Delta domain"]);
  });

  it("searches names case-insensitively", async () => {
    expect(await names(orgA, { q: "BRAVO" })).toEqual(["bravo hosting"]);
  });

  it("searches domains, normalizing the search text", async () => {
    expect(await names(orgA, { q: `https://www.Northwind-${tag}.example/` })).toEqual(["Delta domain"]);
    expect(await names(orgA, { q: `alpha-${tag}` })).toEqual(["Alpha site"]);
  });

  it("matches % and _ literally, not as wildcards", async () => {
    expect(await names(orgA, { q: "%" })).toEqual(["Charlie 100%_off"]);
    expect(await names(orgA, { q: "_" })).toEqual(["Charlie 100%_off"]);
    expect(await names(orgA, { q: "100%_" })).toEqual(["Charlie 100%_off"]);
    expect(await names(orgA, { q: "\\" })).toEqual([]);
  });

  it("filters by status, category and assignee", async () => {
    expect(await names(orgA, { status: "NEEDS_ATTENTION" })).toEqual(["bravo hosting"]);
    expect(await names(orgA, { category: "DOMAIN" })).toEqual(["Delta domain"]);
    expect(await names(orgA, { assignee: memberA.userId })).toEqual(["bravo hosting"]);
    expect(await names(orgA, { assignee: "unassigned", sort: "name" })).toEqual([
      "Alpha site",
      "Charlie 100%_off",
      "Delta domain",
    ]);
  });

  it("combines search and filters", async () => {
    expect(await names(orgA, { q: "a", category: "WEBSITE" })).toEqual(["Alpha site"]);
    expect(await list(orgA, { q: "alpha", status: "PENDING" })).toEqual({ items: [], total: 0 });
  });

  it("never lists archived assets", async () => {
    expect(await names(orgA, { q: "archived" })).toEqual([]);
  });

  it("pages with a stable order when sort values tie", async () => {
    const count = ASSET_LIST_PAGE_SIZE * 2 + 3;
    for (const sort of ["name", "updated"]) {
      const seen: string[] = [];
      for (let page = 1; page <= 3; page++) {
        const result = await list(paging, { sort, page: String(page) });
        expect(result.total).toBe(count);
        expect(result.items).toHaveLength(page < 3 ? ASSET_LIST_PAGE_SIZE : 3);
        seen.push(...result.items.map((a) => a.id));
      }
      expect(new Set(seen).size).toBe(count); // no repeats, nothing skipped
      expect(seen).toEqual([...seen].sort()); // ties broken by id
    }
  });

  it("returns an empty page past the end, with the real total", async () => {
    expect(await list(orgA, { page: "9" })).toEqual({ items: [], total: 4 });
  });

  describe("organization isolation", () => {
    it("keeps each organization's rows and totals apart", async () => {
      const b = await list(orgB, { q: "alpha" });
      expect(b.total).toBe(1);
      expect(b.items[0].organizationId).toBe(orgB.organizationId);
      expect((await list(orgA, { q: "alpha" })).items.map((a) => a.organizationId)).toEqual([orgA.organizationId]);
    });

    it("returns nothing when filtering by another organization's member", async () => {
      expect(await list(orgB, { assignee: memberA.userId })).toEqual({ items: [], total: 0 });
    });

    it("does not show another organization's assets in an unfiltered list", async () => {
      const b = await list(orgB);
      expect(b.items.map((a) => a.id)).not.toEqual(expect.arrayContaining([ids.alpha]));
      expect(b.total).toBe(1);
    });
  });
});
