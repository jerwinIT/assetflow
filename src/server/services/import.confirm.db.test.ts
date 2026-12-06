import { afterAll, beforeAll, describe, expect, it } from "vitest";

import type { OrgContext } from "@/server/context";
import { assetRepo } from "@/server/db/repositories/asset.repo";
import { addMember, cleanupRun, createOrgWithMember, createRunTag, testDb } from "@/server/db/testing/fixtures";

import { MESSAGES } from "./asset.service";
import { ROW_MESSAGES } from "./import-rows";
import { confirmImport, IMPORT_MESSAGES, previewImport } from "./import.service";

// Task 3.3: CSV import confirm against the TEST database. Valid rows are saved in one transaction,
// each with a CREATED activity tagged with the job; a job is confirmed at most once and only within
// its organization; rows that went stale since the preview save nothing (all or nothing).
describe("confirmImport", () => {
  const tag = createRunTag();
  let admin: OrgContext;
  let member: OrgContext;
  let otherOrg: OrgContext;
  let assignee: OrgContext;

  const file = (text: string) => ({ fileName: "assets.csv", bytes: new TextEncoder().encode(text) });
  const scope = (ctx: OrgContext) => ({ where: { organizationId: ctx.organizationId } });
  const assetCount = (ctx: OrgContext) => testDb.asset.count(scope(ctx));
  const activityCount = (ctx: OrgContext) => testDb.assetActivity.count(scope(ctx));
  const jobStatus = async (id: string) => (await testDb.importJob.findUniqueOrThrow({ where: { id } })).status;

  // Unique domains per test, so tests don't collide on the per-organization rule.
  let n = 0;
  const domain = (label: string) => `${label}-${tag}-${++n}.example`;

  async function preview(ctx: OrgContext, text: string) {
    const result = await previewImport(ctx, file(text));
    if (!result.ok) throw new Error(`preview failed: ${result.message}`);
    return result.data;
  }

  beforeAll(async () => {
    admin = await createOrgWithMember(tag, "admin");
    member = await addMember(tag, "member", admin);
    assignee = await addMember(tag, "assignee", admin);
    otherOrg = await createOrgWithMember(tag, "other");
  });

  afterAll(async () => {
    await cleanupRun(tag);
  });

  it("saves every valid row with a CREATED activity tagged with the job, and marks it CONFIRMED", async () => {
    const [d1, d2] = [domain("main"), domain("blog")];
    const job = await preview(
      admin,
      `name,domain,category,status,assignee,notes\n` +
        `Main site,https://www.${d1}/,Website,Needs attention,${tag}-member@assetflow.test,Renew\n` +
        `Blog,${d2},Website,,,\n` +
        `,bad,Server,,,\n`,
    );
    const [assetsBefore, activitiesBefore] = [await assetCount(admin), await activityCount(admin)];

    const result = await confirmImport(admin, job.importJobId);

    expect(result).toEqual({
      ok: true,
      data: { importJobId: job.importJobId, fileName: "assets.csv", imported: 2, skipped: 1 },
    });
    expect(await assetCount(admin)).toBe(assetsBefore + 2);
    expect(await activityCount(admin)).toBe(activitiesBefore + 2);

    const saved = await testDb.asset.findMany({
      where: { organizationId: admin.organizationId, domain: { in: [d1, d2] } },
      include: { activities: true },
      orderBy: { name: "asc" },
    });
    expect(saved.map((a) => [a.name, a.domain, a.category, a.status, a.assigneeId, a.notes, a.createdById])).toEqual([
      ["Blog", d2, "WEBSITE", "ACTIVE", null, null, admin.userId],
      ["Main site", d1, "WEBSITE", "NEEDS_ATTENTION", member.userId, "Renew", admin.userId],
    ]);
    for (const asset of saved) {
      expect(asset.activities).toHaveLength(1);
      expect(asset.activities[0]).toMatchObject({
        action: "CREATED",
        actorId: admin.userId,
        importJobId: job.importJobId,
        changes: expect.objectContaining({ name: asset.name, domain: asset.domain }),
      });
    }

    const stored = await testDb.importJob.findUniqueOrThrow({ where: { id: job.importJobId } });
    expect(stored).toMatchObject({ status: "CONFIRMED", confirmedById: admin.userId });
    expect(stored.confirmedAt).toBeInstanceOf(Date);
  });

  it("cannot be confirmed twice", async () => {
    const job = await preview(admin, `name,domain,category\nOnce,${domain("once")},Domain\n`);
    expect((await confirmImport(admin, job.importJobId)).ok).toBe(true);
    const assetsAfterFirst = await assetCount(admin);

    expect(await confirmImport(admin, job.importJobId)).toMatchObject({
      ok: false,
      code: "CONFLICT",
      message: IMPORT_MESSAGES.alreadyConfirmed,
    });
    expect(await assetCount(admin)).toBe(assetsAfterFirst);
    expect(await jobStatus(job.importJobId)).toBe("CONFIRMED");
  });

  it("saves the rows once when two confirms run at the same time", async () => {
    const d = domain("race");
    const job = await preview(admin, `name,domain,category\nRace,${d},Domain\nNo domain,,Other\n`);
    const before = await assetCount(admin);

    const results = await Promise.all([confirmImport(admin, job.importJobId), confirmImport(admin, job.importJobId)]);

    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(results.find((r) => !r.ok)).toMatchObject({ code: "CONFLICT", message: IMPORT_MESSAGES.alreadyConfirmed });
    expect(await assetCount(admin)).toBe(before + 2);
    expect(await jobStatus(job.importJobId)).toBe("CONFIRMED");
  });

  it("treats another organization's job as not found and saves nothing", async () => {
    const job = await preview(admin, `name,domain,category\nMine,${domain("mine")},Domain\n`);
    const otherBefore = await assetCount(otherOrg);

    expect(await confirmImport(otherOrg, job.importJobId)).toMatchObject({
      ok: false,
      code: "NOT_FOUND",
      message: IMPORT_MESSAGES.notFound,
    });
    expect(await assetCount(otherOrg)).toBe(otherBefore);
    // Untouched: the owner can still confirm it.
    expect(await jobStatus(job.importJobId)).toBe("PREVIEWED");
    expect((await confirmImport(admin, job.importJobId)).ok).toBe(true);
  });

  it("refuses a member (admins only) and an unknown job", async () => {
    const job = await preview(admin, `name,category\nMember try,Other\n`);
    expect(await confirmImport(member, job.importJobId)).toMatchObject({ ok: false, code: "FORBIDDEN" });
    expect(await jobStatus(job.importJobId)).toBe("PREVIEWED");
    expect(await confirmImport(admin, "does-not-exist")).toMatchObject({ ok: false, code: "NOT_FOUND" });
  });

  it("refuses a job with no valid rows without changing it", async () => {
    const job = await preview(admin, `name,category\n,Other\n`);
    expect(await confirmImport(admin, job.importJobId)).toMatchObject({
      ok: false,
      code: "VALIDATION",
      message: IMPORT_MESSAGES.noValidRows,
    });
    expect(await jobStatus(job.importJobId)).toBe("PREVIEWED");
  });

  it("saves nothing when a domain was taken after the preview, archived assets included, and marks the job FAILED", async () => {
    const [free, takenLive, takenArchived] = [domain("free"), domain("live"), domain("arch")];
    const job = await preview(
      admin,
      `name,domain,category\nFree,${free},Domain\nLive,${takenLive},Domain\nArch,${takenArchived},Domain\n`,
    );
    // Between preview and confirm, someone adds (and archives) assets with two of the domains.
    const repo = assetRepo(admin);
    await repo.create({ name: "Manual", domain: takenLive, category: "DOMAIN" });
    await repo.archive((await repo.create({ name: "Manual old", domain: takenArchived, category: "DOMAIN" })).id);
    const before = await assetCount(admin);

    const result = await confirmImport(admin, job.importJobId);

    expect(result).toEqual({
      ok: false,
      code: "CONFLICT",
      message: IMPORT_MESSAGES.stale,
      staleRows: [
        { rowNumber: 3, name: "Live", reasons: [MESSAGES.domainTaken] },
        { rowNumber: 4, name: "Arch", reasons: [MESSAGES.domainTakenArchived] },
      ],
    });
    expect(await assetCount(admin)).toBe(before); // not even the still-valid "Free" row
    expect(await jobStatus(job.importJobId)).toBe("FAILED");
    expect(await confirmImport(admin, job.importJobId)).toMatchObject({ message: IMPORT_MESSAGES.failedEarlier });
  });

  it("saves nothing when an assignee left the workspace after the preview", async () => {
    const job = await preview(
      admin,
      `name,category,assignee\nKept,Other,\nAssigned,Other,${tag}-assignee@assetflow.test\n`,
    );
    await testDb.membership.deleteMany({ where: { userId: assignee.userId, organizationId: admin.organizationId } });
    const before = await assetCount(admin);

    const result = await confirmImport(admin, job.importJobId);

    expect(result).toMatchObject({
      ok: false,
      code: "CONFLICT",
      staleRows: [{ rowNumber: 3, name: "Assigned", reasons: [ROW_MESSAGES.assigneeLeft] }],
    });
    expect(await assetCount(admin)).toBe(before);
    expect(await jobStatus(job.importJobId)).toBe("FAILED");
  });
});
