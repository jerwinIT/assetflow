import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { IMPORT_MAX_BYTES } from "@/lib/import";
import type { OrgContext } from "@/server/context";
import { assetRepo } from "@/server/db/repositories/asset.repo";
import { importRepo } from "@/server/db/repositories/import.repo";
import { addMember, cleanupRun, createOrgWithMember, createRunTag, testDb } from "@/server/db/testing/fixtures";

import { MESSAGES } from "./asset.service";
import { FILE_MESSAGES } from "./import-csv";
import { ROW_MESSAGES } from "./import-rows";
import { IMPORT_MESSAGES, previewImport } from "./import.service";

// Task 3.2: CSV import preview against the TEST database. A preview saves no assets; a readable
// file records one PREVIEWED ImportJob; an unreadable one records nothing.
describe("previewImport", () => {
  const tag = createRunTag();
  let admin: OrgContext;
  let member: OrgContext;
  let otherOrg: OrgContext;

  const file = (text: string, fileName = "assets.csv") => ({ fileName, bytes: new TextEncoder().encode(text) });
  const assetCount = (ctx: OrgContext) => testDb.asset.count({ where: { organizationId: ctx.organizationId } });
  const jobCount = (ctx: OrgContext) => testDb.importJob.count({ where: { organizationId: ctx.organizationId } });

  beforeAll(async () => {
    admin = await createOrgWithMember(tag, "admin");
    member = await addMember(tag, "member", admin);
    otherOrg = await createOrgWithMember(tag, "other");

    const repo = assetRepo(admin);
    await repo.create({ name: "Existing", domain: "taken.com", category: "DOMAIN" });
    const archived = await repo.create({ name: "Old", domain: "old.com", category: "DOMAIN" });
    await repo.archive(archived.id);
    // Same domain in ANOTHER organization: not a duplicate for admin's org.
    await assetRepo(otherOrg).create({ name: "Theirs", domain: "theirs.com", category: "DOMAIN" });
  });

  afterAll(async () => {
    await cleanupRun(tag);
  });

  it("previews a valid file, records a PREVIEWED ImportJob and saves no assets", async () => {
    const assetsBefore = await assetCount(admin);
    const memberEmail = `${tag}-member@assetflow.test`;

    const result = await previewImport(
      admin,
      file(
        `name,domain,category,status,assignee,notes\n` +
          `Main site,https://www.main.example/,Website,Active,${memberEmail.toUpperCase()},"Renew, soon"\n` +
          `Theirs too,theirs.com,Domain,,,\n`,
        "  agency assets.csv ",
      ),
    );

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data).toMatchObject({ fileName: "agency assets.csv", totalRows: 2, invalid: [] });
    expect(result.data.valid.map((r) => [r.rowNumber, r.values.domain, r.values.assigneeId, r.assigneeName])).toEqual([
      [2, "main.example", member.userId, "Test member"],
      [3, "theirs.com", null, null],
    ]);

    expect(await assetCount(admin)).toBe(assetsBefore);
    const job = await importRepo(admin).findById(result.data.importJobId);
    expect(job).toMatchObject({
      status: "PREVIEWED",
      fileName: "agency assets.csv",
      totalRows: 2,
      validRows: 2,
      invalidRows: 0,
      createdById: admin.userId,
      confirmedById: null,
      confirmedAt: null,
    });
    expect(job?.preview).toEqual({ valid: result.data.valid, invalid: [] });
  });

  it("lists invalid rows with row numbers and reasons, using this workspace's domains and members", async () => {
    const result = await previewImport(
      admin,
      file(
        `name,domain,category,assignee\n` +
          `Good,new.example,Hosting,\n` +
          `Dup,TAKEN.com,Domain,\n` +
          `Archived dup,old.com,Domain,\n` +
          `,bad domain,Gadget,\n` +
          `Outsider,,Other,${tag}-other@assetflow.test\n`,
      ),
    );

    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.valid.map((r) => r.rowNumber)).toEqual([2]);
    expect(result.data.invalid).toEqual([
      { rowNumber: 3, name: "Dup", reasons: [MESSAGES.domainTaken] },
      { rowNumber: 4, name: "Archived dup", reasons: [MESSAGES.domainTakenArchived] },
      {
        rowNumber: 5,
        name: null,
        reasons: [ROW_MESSAGES.category, "Enter a name for the asset.", "Enter a domain like example.com, or leave it empty."],
      },
      { rowNumber: 6, name: "Outsider", reasons: [ROW_MESSAGES.assigneeNotMember(`${tag}-other@assetflow.test`)] },
    ]);

    const job = await importRepo(admin).findById(result.data.importJobId);
    expect(job).toMatchObject({ totalRows: 5, validRows: 1, invalidRows: 4 });
  });

  it("rejects empty, header-only, oversized and malformed files without creating a job", async () => {
    const jobsBefore = await jobCount(admin);
    const cases: [ReturnType<typeof file>, string][] = [
      [file(""), FILE_MESSAGES.empty],
      [file("name,category\n"), FILE_MESSAGES.noRows],
      [{ fileName: "big.csv", bytes: new Uint8Array(IMPORT_MAX_BYTES + 1).fill(0x61) }, FILE_MESSAGES.tooLarge],
      [file("name,category\nA,Domain", "assets.txt"), FILE_MESSAGES.notCsv],
      [file('name,category\n"A,Domain'), 'Row 2: a quoted value is never closed (missing ").'],
    ];

    for (const [input, message] of cases) {
      expect(await previewImport(admin, input)).toEqual({ ok: false, code: "VALIDATION", message });
    }
    expect(await jobCount(admin)).toBe(jobsBefore);
  });

  it("forbids a MEMBER and records nothing", async () => {
    const jobsBefore = await jobCount(admin);
    expect(await previewImport(member, file("name,category\nA,Domain\n"))).toEqual({
      ok: false,
      code: "FORBIDDEN",
      message: IMPORT_MESSAGES.forbidden,
    });
    expect(await jobCount(admin)).toBe(jobsBefore);
  });

  it("keeps import jobs inside their organization", async () => {
    const result = await previewImport(admin, file("name,category\nA,Domain\n"));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(await importRepo(otherOrg).findById(result.data.importJobId)).toBeNull();
    expect(await importRepo(admin).findById(result.data.importJobId)).not.toBeNull();
  });
});
