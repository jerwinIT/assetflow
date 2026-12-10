import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { assetInputSchema, type AssetInput } from "@/lib/validation/asset";
import type { OrgContext } from "@/server/context";
import { assetRepo } from "@/server/db/repositories/asset.repo";
import { addMember, cleanupRun, createOrgWithMember, createRunTag } from "@/server/db/testing/fixtures";

import type { DashboardSummary } from "./dashboard";
import { archiveAsset, createAsset, updateAsset } from "./asset.service";
import {
  getDashboardOverview,
  getDashboardSummary,
  NEEDS_ATTENTION_LIMIT,
  RECENT_ACTIVITY_LIMIT,
} from "./dashboard.service";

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

// Task 7.2: the attention-first overview (needs attention, unassigned, recent activity).
describe("getDashboardOverview", () => {
  const tag = createRunTag();
  let admin: OrgContext;
  let member: OrgContext;
  let other: OrgContext;
  const ids: Record<string, string> = {};

  const input = (overrides: Partial<Record<keyof AssetInput, string>>): AssetInput =>
    assetInputSchema.parse({
      name: "Asset",
      domain: "",
      category: "WEBSITE",
      status: "ACTIVE",
      assigneeId: "",
      notes: "",
      ...overrides,
    });

  const create = async (ctx: OrgContext, overrides: Partial<Record<keyof AssetInput, string>>) => {
    const result = await createAsset(ctx, input(overrides));
    if (!result.ok) throw new Error(result.message);
    return result.data.id;
  };

  beforeAll(async () => {
    admin = await createOrgWithMember(tag, "ov-a");
    member = await addMember(tag, "ov-m", admin);
    other = await createOrgWithMember(tag, "ov-b");

    // Created oldest first, so "Attention 9" is the most recently updated.
    for (let i = 0; i < 10; i++) {
      ids[`attention${i}`] = await create(admin, {
        name: `Attention ${i}`,
        status: "NEEDS_ATTENTION",
        assigneeId: i % 2 === 0 ? member.userId : "",
      });
    }
    ids.assigned = await create(admin, { name: "Assigned site", assigneeId: member.userId });
    ids.archived = await create(admin, { name: "Archived attention", status: "NEEDS_ATTENTION" });
    const archived = await archiveAsset(admin, ids.archived);
    if (!archived.ok) throw new Error(archived.message);

    // Another organization's unassigned asset that needs attention: never visible to admin.
    ids.otherOrg = await create(other, { name: "Other org attention", status: "NEEDS_ATTENTION" });

    // An edit by the member, which should be the newest activity.
    const edited = await updateAsset(member, ids.assigned, input({ name: "Assigned site", status: "PENDING", assigneeId: member.userId }));
    if (!edited.ok) throw new Error(edited.message);
  });

  afterAll(async () => {
    await cleanupRun(tag);
  });

  it("lists active assets that need attention, newest first, at most 8, with the full total", async () => {
    const overview = await getDashboardOverview(admin);
    expect(overview.needsAttention.map((a) => a.name)).toEqual(
      [9, 8, 7, 6, 5, 4, 3, 2].map((i) => `Attention ${i}`),
    );
    expect(overview.needsAttention).toHaveLength(NEEDS_ATTENTION_LIMIT);
    expect(overview.needsAttentionTotal).toBe(10);
    expect(overview.needsAttention[1].assigneeName).not.toBeNull(); // "Attention 8" is assigned
    expect(overview.needsAttention[0].assigneeName).toBeNull(); // "Attention 9" is not
  });

  it("counts active unassigned assets only (archived and other organizations excluded)", async () => {
    // Attention 1, 3, 5, 7, 9 are unassigned; the archived one and the other org's are not counted.
    expect((await getDashboardOverview(admin)).unassigned).toBe(5);
    expect((await getDashboardOverview(other)).unassigned).toBe(1);
  });

  it("shows the organization's latest changes, newest first, at most 10", async () => {
    const { recentActivity } = await getDashboardOverview(admin);
    expect(recentActivity).toHaveLength(RECENT_ACTIVITY_LIMIT);
    expect(recentActivity[0]).toMatchObject({
      action: "UPDATED",
      asset: { id: ids.assigned, name: "Assigned site" },
      changedFields: ["Status"],
    });
    expect(recentActivity[1]).toMatchObject({ action: "ARCHIVED", asset: { id: ids.archived } });
    expect(recentActivity.some((a) => a.asset.id === ids.otherOrg)).toBe(false);

    const otherFeed = (await getDashboardOverview(other)).recentActivity;
    expect(otherFeed.map((a) => a.asset.id)).toEqual([ids.otherOrg]);
  });

  it("shows members the same overview as admins", async () => {
    const [forAdmin, forMember] = await Promise.all([getDashboardOverview(admin), getDashboardOverview(member)]);
    expect(forMember.needsAttention.map((a) => a.id)).toEqual(forAdmin.needsAttention.map((a) => a.id));
    expect(forMember.unassigned).toBe(forAdmin.unassigned);
    expect(forMember.recentActivity.map((a) => a.id)).toEqual(forAdmin.recentActivity.map((a) => a.id));
  });
});
