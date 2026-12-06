import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { OrgContext } from "@/server/context";
import { assetRepo } from "@/server/db/repositories/asset.repo";
import { addMember, cleanupRun, createOrgWithMember, createRunTag } from "@/server/db/testing/fixtures";

import type { DashboardSummary } from "./dashboard";
import { getDashboardSummary } from "./dashboard.service";

// Task 3.1: dashboard values compared to seeded data, against the TEST database.
describe("getDashboardSummary", () => {
  const tag = createRunTag();
  let orgA: OrgContext;
  let memberA: OrgContext;
  let orgB: OrgContext;
  let emptyOrg: OrgContext;

  const counts = (summary: DashboardSummary) => ({
    total: summary.total,
    byStatus: Object.fromEntries(summary.byStatus.map((r) => [r.key, r.count])),
    byCategory: Object.fromEntries(summary.byCategory.map((r) => [r.key, r.count])),
  });

  beforeAll(async () => {
    orgA = await createOrgWithMember(tag, "a");
    memberA = await addMember(tag, "a2", orgA);
    orgB = await createOrgWithMember(tag, "b");
    emptyOrg = await createOrgWithMember(tag, "e");

    // Org A: 5 active assets + 2 archived ones (which must not be counted).
    const repoA = assetRepo(orgA);
    await repoA.create({ name: "Main site", category: "WEBSITE" });
    await repoA.create({ name: "Blog", category: "WEBSITE", status: "NEEDS_ATTENTION" });
    await repoA.create({ name: "Primary domain", category: "DOMAIN" });
    await repoA.create({ name: "Launch domain", category: "DOMAIN", status: "PENDING" });
    await repoA.create({ name: "Old host", category: "HOSTING", status: "INACTIVE" });
    for (const name of ["Archived site", "Archived account"]) {
      const asset = await repoA.create({
        name,
        category: name === "Archived site" ? "WEBSITE" : "SOCIAL_ACCOUNT",
        status: "NEEDS_ATTENTION",
      });
      await repoA.archive(asset.id);
    }

    // Org B: its own assets, which must never show up in org A's counts (or the reverse).
    const repoB = assetRepo(orgB);
    await repoB.create({ name: "B social", category: "SOCIAL_ACCOUNT" });
    await repoB.create({ name: "B other", category: "OTHER", status: "PENDING" });
  });

  afterAll(async () => {
    await cleanupRun(tag);
  });

  const expectedA = {
    total: 5,
    byStatus: { ACTIVE: 2, PENDING: 1, NEEDS_ATTENTION: 1, INACTIVE: 1 },
    byCategory: { DOMAIN: 2, WEBSITE: 2, HOSTING: 1, SOCIAL_ACCOUNT: 0, OTHER: 0 },
  };

  it("counts the organization's active assets by status and category, archived excluded", async () => {
    expect(counts(await getDashboardSummary(orgA))).toEqual(expectedA);
  });

  it("counts only the caller's organization", async () => {
    expect(counts(await getDashboardSummary(orgB))).toEqual({
      total: 2,
      byStatus: { ACTIVE: 1, PENDING: 1, NEEDS_ATTENTION: 0, INACTIVE: 0 },
      byCategory: { DOMAIN: 0, WEBSITE: 0, HOSTING: 0, SOCIAL_ACCOUNT: 1, OTHER: 1 },
    });
  });

  it("shows members the same counts as admins", async () => {
    expect(counts(await getDashboardSummary(memberA))).toEqual(expectedA);
  });

  it("returns zeros for an organization with no assets", async () => {
    const summary = await getDashboardSummary(emptyOrg);
    expect(summary.total).toBe(0);
    expect([...summary.byStatus, ...summary.byCategory].every((r) => r.count === 0)).toBe(true);
  });
});
