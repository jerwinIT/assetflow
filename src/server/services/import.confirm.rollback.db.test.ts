import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import type { OrgContext } from "@/server/context";
import { cleanupRun, createOrgWithMember, createRunTag, testDb } from "@/server/db/testing/fixtures";

// Proves the import confirm is ONE transaction: if writing the activities fails after the assets
// and the job status were written, all of it rolls back and the job is marked FAILED.
vi.mock("@/server/db/repositories/activity.repo", () => ({
  activityRepo: () => ({
    createMany: () => Promise.reject(new Error("activity write failed")),
  }),
}));

const { confirmImport, IMPORT_MESSAGES, previewImport } = await import("./import.service");

describe("import confirm transaction", () => {
  const tag = createRunTag();
  let ctx: OrgContext;

  beforeAll(async () => {
    ctx = await createOrgWithMember(tag, "tx", "ADMIN");
  });

  afterAll(async () => {
    await cleanupRun(tag);
  });

  it("rolls back every asset and the CONFIRMED status when a write fails, then marks the job FAILED", async () => {
    const preview = await previewImport(ctx, {
      fileName: "assets.csv",
      bytes: new TextEncoder().encode(`name,domain,category\nA,a-${tag}.example,Domain\nB,,Other\n`),
    });
    if (!preview.ok) throw new Error(preview.message);
    const id = preview.data.importJobId;

    await expect(confirmImport(ctx, id)).rejects.toThrow("activity write failed");

    expect(await testDb.asset.count({ where: { organizationId: ctx.organizationId } })).toBe(0);
    const job = await testDb.importJob.findUniqueOrThrow({ where: { id } });
    expect(job).toMatchObject({ status: "FAILED", confirmedById: null, confirmedAt: null });
    expect(await confirmImport(ctx, id)).toMatchObject({ ok: false, message: IMPORT_MESSAGES.failedEarlier });
  });
});
