import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import type { OrgContext } from "@/server/context";
import { cleanupRun, createOrgWithMember, createRunTag, testDb } from "@/server/db/testing/fixtures";

// Task 3.5: the race the stale-row check can't see. Another asset takes a domain AFTER confirm's
// re-check but BEFORE its insert; the unique constraint (organizationId, domain) then fails the
// insert. Simulated by making the re-check see no existing domains while the domain is taken.
// Expected: nothing saved, job FAILED, and the "domain was just used" message.
vi.mock("@/server/db/repositories/asset.repo", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/server/db/repositories/asset.repo")>();
  return {
    assetRepo: (...args: Parameters<typeof original.assetRepo>) => {
      const repo = original.assetRepo(...args);
      return { ...repo, findDomainsIn: async () => [] };
    },
  };
});

const { confirmImport, IMPORT_MESSAGES, previewImport } = await import("./import.service");

describe("import confirm: domain taken during the transaction", () => {
  const tag = createRunTag();
  let ctx: OrgContext;

  beforeAll(async () => {
    ctx = await createOrgWithMember(tag, "race", "ADMIN");
  });

  afterAll(async () => {
    await cleanupRun(tag);
  });

  it("saves nothing, marks the job FAILED and explains the race", async () => {
    const taken = `taken-${tag}.example`;
    const preview = await previewImport(ctx, {
      fileName: "assets.csv",
      bytes: new TextEncoder().encode(`name,domain,category\nA,a-${tag}.example,Domain\nB,${taken},Website\n`),
    });
    if (!preview.ok) throw new Error(preview.message);
    expect(preview.data.valid).toHaveLength(2);

    // Another asset takes the domain after the preview (and the mocked re-check won't notice).
    await testDb.asset.create({
      data: { name: "Taken", domain: taken, category: "WEBSITE", organizationId: ctx.organizationId, createdById: ctx.userId },
    });

    const result = await confirmImport(ctx, preview.data.importJobId);
    expect(result).toMatchObject({ ok: false, code: "CONFLICT", message: IMPORT_MESSAGES.domainRace });

    expect(await testDb.asset.count({ where: { organizationId: ctx.organizationId } })).toBe(1);
    const job = await testDb.importJob.findUniqueOrThrow({ where: { id: preview.data.importJobId } });
    expect(job).toMatchObject({ status: "FAILED", confirmedById: null, confirmedAt: null });
  });
});
