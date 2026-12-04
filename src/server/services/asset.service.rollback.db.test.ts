import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { assetInputSchema } from "@/lib/validation/asset";
import type { OrgContext } from "@/server/context";
import { cleanupRun, createOrgWithMember, createRunTag, testDb } from "@/server/db/testing/fixtures";

// Proves the change and its activity share ONE transaction: if writing the activity fails, the
// asset change is rolled back too. The activity repository is replaced with one that throws.
vi.mock("@/server/db/repositories/activity.repo", () => ({
  activityRepo: () => ({
    create: () => Promise.reject(new Error("activity write failed")),
  }),
}));

const { archiveAsset, createAsset, updateAsset } = await import("./asset.service");

describe("asset service transactions", () => {
  const tag = createRunTag();
  let ctx: OrgContext;

  const input = (name: string) =>
    assetInputSchema.parse({ name, domain: "", category: "OTHER", status: "ACTIVE", assigneeId: "", notes: "" });

  beforeAll(async () => {
    ctx = await createOrgWithMember(tag, "tx", "ADMIN");
  });

  afterAll(async () => {
    await cleanupRun(tag);
  });

  it("rolls back a create when the activity write fails", async () => {
    await expect(createAsset(ctx, input("Rolled back"))).rejects.toThrow("activity write failed");
    expect(await testDb.asset.count({ where: { organizationId: ctx.organizationId } })).toBe(0);
  });

  it("rolls back an edit and an archive when the activity write fails", async () => {
    const asset = await testDb.asset.create({
      data: { name: "Original", category: "OTHER", organizationId: ctx.organizationId, createdById: ctx.userId },
    });

    await expect(updateAsset(ctx, asset.id, input("Changed"))).rejects.toThrow("activity write failed");
    await expect(archiveAsset(ctx, asset.id)).rejects.toThrow("activity write failed");

    const after = await testDb.asset.findUniqueOrThrow({ where: { id: asset.id } });
    expect(after.name).toBe("Original");
    expect(after.archivedAt).toBeNull();
  });
});
