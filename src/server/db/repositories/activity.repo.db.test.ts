import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { OrgContext } from "@/server/context";

import { cleanupRun, createOrgWithMember, createRunTag } from "../testing/fixtures";
import { activityRepo } from "./activity.repo";
import { assetRepo } from "./asset.repo";

// Organization isolation for the activity log (every repository has a cross-org test).
describe("activityRepo organization isolation", () => {
  const tag = createRunTag();
  let orgA: OrgContext;
  let orgB: OrgContext;
  let assetOfA: { id: string };

  beforeAll(async () => {
    orgA = await createOrgWithMember(tag, "a");
    orgB = await createOrgWithMember(tag, "b");
    assetOfA = await assetRepo(orgA).create({ name: "A asset", category: "DOMAIN" });
    await activityRepo(orgA).create({ assetId: assetOfA.id, action: "CREATED" });
  });

  afterAll(async () => {
    await cleanupRun(tag);
  });

  it("lists an asset's activity for its own organization only", async () => {
    expect(await activityRepo(orgA).listForAsset(assetOfA.id)).toHaveLength(1);
    expect(await activityRepo(orgB).listForAsset(assetOfA.id)).toEqual([]);
  });

  it("rejects (at the database) an activity that points at another organization's asset", async () => {
    // Composite FK (assetId, organizationId): org B cannot attach history to org A's asset.
    await expect(
      activityRepo(orgB).create({ assetId: assetOfA.id, action: "UPDATED", changes: { name: { from: "A", to: "B" } } }),
    ).rejects.toMatchObject({ code: "P2003" });
    expect(await activityRepo(orgA).listForAsset(assetOfA.id)).toHaveLength(1);
  });
});
