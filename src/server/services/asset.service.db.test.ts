import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { assetInputSchema, type AssetInput } from "@/lib/validation/asset";
import { parseAssetListQuery } from "@/lib/validation/asset-list";
import type { OrgContext } from "@/server/context";
import { activityRepo } from "@/server/db/repositories/activity.repo";
import { addMember, cleanupRun, createOrgWithMember, createRunTag, testDb } from "@/server/db/testing/fixtures";

import {
  archiveAsset,
  createAsset,
  getAssetDetail,
  getAssetHistory,
  listAssets,
  MESSAGES,
  restoreAsset,
  updateAsset,
} from "./asset.service";

// Task 2.1 acceptance (+ restore, Milestone 3 close-out): create / edit / archive / restore each write an AssetActivity in the same
// transaction; assets always belong to the caller's organization; business rules hold.
// Runs against the TEST database (tests/setup/vitest-db.ts).

function input(overrides: Partial<Record<keyof AssetInput, string>> = {}): AssetInput {
  return assetInputSchema.parse({
    name: "Northwind main site",
    domain: "",
    category: "WEBSITE",
    status: "ACTIVE",
    assigneeId: "",
    notes: "",
    ...overrides,
  });
}

// Ids on the first list page for a name search (the list shows active assets only).
async function listedIds(ctx: OrgContext, q: string) {
  return (await listAssets(ctx, parseAssetListQuery({ q }))).items.map((a) => a.id);
}

function unwrap<T>(result: { ok: true; data: T } | { ok: false; message: string }): T {
  if (!result.ok) throw new Error(`Expected success, got: ${result.message}`);
  return result.data;
}

describe("asset service", () => {
  const tag = createRunTag();
  let admin: OrgContext;
  let member: OrgContext;
  let otherOrg: OrgContext;

  const domain = (label: string) => `${tag}-${label}.example`;

  beforeAll(async () => {
    admin = await createOrgWithMember(tag, "admin", "ADMIN");
    member = await addMember(tag, "member", admin, "MEMBER");
    otherOrg = await createOrgWithMember(tag, "other", "ADMIN");
  });

  afterAll(async () => {
    await cleanupRun(tag);
  });

  describe("create", () => {
    it("creates the asset in the caller's organization with a CREATED activity", async () => {
      const { id } = unwrap(
        await createAsset(member, input({ domain: `https://www.${domain("create")}/`, assigneeId: admin.userId })),
      );

      const asset = await testDb.asset.findUniqueOrThrow({ where: { id } });
      expect(asset).toMatchObject({
        organizationId: admin.organizationId,
        createdById: member.userId,
        domain: domain("create"),
        assigneeId: admin.userId,
      });

      const activities = await activityRepo(admin).listForAsset(id);
      expect(activities).toHaveLength(1);
      expect(activities[0]).toMatchObject({
        action: "CREATED",
        actorId: member.userId,
        organizationId: admin.organizationId,
        changes: {
          name: "Northwind main site",
          domain: domain("create"),
          category: "WEBSITE",
          status: "ACTIVE",
          assigneeId: admin.userId,
          notes: null,
        },
      });
    });

    it("rejects an assignee from another organization and saves nothing", async () => {
      const before = await testDb.asset.count({ where: { organizationId: admin.organizationId } });
      const result = await createAsset(admin, input({ name: "Cross-org assignee", assigneeId: otherOrg.userId }));
      expect(result).toMatchObject({ ok: false, code: "VALIDATION", fieldErrors: { assigneeId: MESSAGES.assigneeNotMember } });
      expect(await testDb.asset.count({ where: { organizationId: admin.organizationId } })).toBe(before);
    });

    it("rejects a duplicate domain in the same org (after normalizing) and writes no activity", async () => {
      unwrap(await createAsset(admin, input({ domain: domain("dup") })));
      const activitiesBefore = await testDb.assetActivity.count({ where: { organizationId: admin.organizationId } });

      const result = await createAsset(admin, input({ name: "Copy", domain: `HTTP://WWW.${domain("dup").toUpperCase()}` }));
      expect(result).toMatchObject({ ok: false, fieldErrors: { domain: MESSAGES.domainTaken } });
      expect(await testDb.assetActivity.count({ where: { organizationId: admin.organizationId } })).toBe(activitiesBefore);
    });

    it("allows the same domain in another organization", async () => {
      unwrap(await createAsset(admin, input({ domain: domain("shared") })));
      const { id } = unwrap(await createAsset(otherOrg, input({ domain: domain("shared") })));
      const asset = await testDb.asset.findUniqueOrThrow({ where: { id } });
      expect(asset.organizationId).toBe(otherOrg.organizationId);
    });

    it("allows any number of assets without a domain", async () => {
      unwrap(await createAsset(admin, input({ name: "No domain 1" })));
      unwrap(await createAsset(admin, input({ name: "No domain 2" })));
    });
  });

  describe("update", () => {
    it("writes an UPDATED activity with old and new values of the changed fields only", async () => {
      const { id } = unwrap(await createAsset(admin, input({ domain: domain("edit") })));

      const result = unwrap(
        await updateAsset(member, id, input({ domain: domain("edit"), status: "NEEDS_ATTENTION", assigneeId: member.userId, notes: "Renewal due" })),
      );
      expect(result).toEqual({ id, changed: true });

      const activities = await activityRepo(admin).listForAsset(id);
      expect(activities.map((a) => a.action)).toEqual(["CREATED", "UPDATED"]);
      expect(activities[1]).toMatchObject({
        actorId: member.userId,
        changes: {
          status: { from: "ACTIVE", to: "NEEDS_ATTENTION" },
          assigneeId: { from: null, to: member.userId },
          notes: { from: null, to: "Renewal due" },
        },
      });
    });

    it("writes nothing when no field changed", async () => {
      const { id } = unwrap(await createAsset(admin, input({ name: "Unchanged" })));
      expect(unwrap(await updateAsset(admin, id, input({ name: "Unchanged" })))).toEqual({ id, changed: false });
      expect(await activityRepo(admin).listForAsset(id)).toHaveLength(1);
    });

    it("lets an asset keep its own domain but not take another asset's", async () => {
      const { id } = unwrap(await createAsset(admin, input({ domain: domain("mine") })));
      unwrap(await createAsset(admin, input({ domain: domain("theirs") })));

      unwrap(await updateAsset(admin, id, input({ name: "Renamed", domain: domain("mine") })));
      const result = await updateAsset(admin, id, input({ domain: domain("theirs") }));
      expect(result).toMatchObject({ ok: false, fieldErrors: { domain: MESSAGES.domainTaken } });
    });

    it("does not let another organization edit the asset", async () => {
      const { id } = unwrap(await createAsset(admin, input({ name: "Protected" })));
      const result = await updateAsset(otherOrg, id, input({ name: "Taken over" }));
      expect(result).toMatchObject({ ok: false, code: "NOT_FOUND" });

      const asset = await testDb.asset.findUniqueOrThrow({ where: { id } });
      expect(asset.name).toBe("Protected");
      expect(await testDb.assetActivity.count({ where: { assetId: id } })).toBe(1);
    });

    it("refuses to edit an archived asset", async () => {
      const { id } = unwrap(await createAsset(admin, input({ name: "Old" })));
      unwrap(await archiveAsset(admin, id));
      const result = await updateAsset(admin, id, input({ name: "New" }));
      expect(result).toMatchObject({ ok: false, code: "CONFLICT", message: MESSAGES.archived });
    });
  });

  describe("archive", () => {
    it("archives (no hard delete) with an ARCHIVED activity and hides the asset from the default list", async () => {
      const { id } = unwrap(await createAsset(admin, input({ name: "To archive", status: "INACTIVE", domain: domain("archived") })));
      expect(await listedIds(admin, "To archive")).toContain(id);

      unwrap(await archiveAsset(admin, id));

      const asset = await testDb.asset.findUniqueOrThrow({ where: { id } });
      expect(asset.archivedAt).toBeInstanceOf(Date);
      expect(asset.status).toBe("INACTIVE"); // status is kept
      expect(await listedIds(admin, "To archive")).not.toContain(id);
      expect(await getAssetDetail(admin, id)).not.toBeNull(); // still viewable by direct link

      const activities = await activityRepo(admin).listForAsset(id);
      expect(activities.map((a) => a.action)).toEqual(["CREATED", "ARCHIVED"]);
      expect(activities[1].actorId).toBe(admin.userId);

      // Archiving again is a no-op: no second ARCHIVED entry.
      unwrap(await archiveAsset(admin, id));
      expect(await activityRepo(admin).listForAsset(id)).toHaveLength(2);

      // The archived asset's domain stays reserved, with a message that says so.
      const reuse = await createAsset(admin, input({ domain: domain("archived") }));
      expect(reuse).toMatchObject({ ok: false, fieldErrors: { domain: MESSAGES.domainTakenArchived } });
    });

    it("does not let a MEMBER archive", async () => {
      const { id } = unwrap(await createAsset(member, input({ name: "Member's asset" })));
      const result = await archiveAsset(member, id);
      expect(result).toMatchObject({ ok: false, code: "FORBIDDEN", message: MESSAGES.forbiddenArchive });
      expect((await testDb.asset.findUniqueOrThrow({ where: { id } })).archivedAt).toBeNull();
      expect((await activityRepo(admin).listForAsset(id)).map((a) => a.action)).toEqual(["CREATED"]);
    });

    it("does not let another organization archive or view the asset", async () => {
      const { id } = unwrap(await createAsset(admin, input({ name: "Not yours" })));
      expect(await archiveAsset(otherOrg, id)).toMatchObject({ ok: false, code: "NOT_FOUND" });
      expect(await getAssetDetail(otherOrg, id)).toBeNull();
      expect(await listedIds(otherOrg, "Not yours")).not.toContain(id);
      expect((await testDb.asset.findUniqueOrThrow({ where: { id } })).archivedAt).toBeNull();
    });
  });

  describe("restore", () => {
    const archivedIds = async (ctx: OrgContext, q: string) =>
      (await listAssets(ctx, parseAssetListQuery({ q, view: "archived" }))).items.map((a) => a.id);

    it("restores an archived asset with a RESTORED activity, back in the active list, values kept", async () => {
      const { id } = unwrap(
        await createAsset(admin, input({ name: "To restore", status: "PENDING", domain: domain("restore"), assigneeId: member.userId })),
      );
      unwrap(await archiveAsset(admin, id));
      expect(await archivedIds(admin, "To restore")).toEqual([id]);
      expect(await listedIds(admin, "To restore")).not.toContain(id);

      unwrap(await restoreAsset(admin, id));

      const asset = await testDb.asset.findUniqueOrThrow({ where: { id } });
      expect(asset.archivedAt).toBeNull();
      expect(asset).toMatchObject({ status: "PENDING", domain: domain("restore"), assigneeId: member.userId });
      expect(await listedIds(admin, "To restore")).toContain(id);
      expect(await archivedIds(admin, "To restore")).not.toContain(id);

      const activities = await activityRepo(admin).listForAsset(id);
      expect(activities.map((a) => a.action)).toEqual(["CREATED", "ARCHIVED", "RESTORED"]);
      expect(activities[2].actorId).toBe(admin.userId);

      // Editable again.
      expect(await updateAsset(admin, id, input({ name: "To restore", status: "ACTIVE", domain: domain("restore") }))).toMatchObject({ ok: true });
    });

    it("does nothing for an asset that is not archived", async () => {
      const { id } = unwrap(await createAsset(admin, input({ name: "Already active" })));
      expect(await restoreAsset(admin, id)).toMatchObject({ ok: true });
      expect((await activityRepo(admin).listForAsset(id)).map((a) => a.action)).toEqual(["CREATED"]);
    });

    it("does not let a MEMBER restore", async () => {
      const { id } = unwrap(await createAsset(admin, input({ name: "Member can't restore" })));
      unwrap(await archiveAsset(admin, id));
      expect(await restoreAsset(member, id)).toMatchObject({ ok: false, code: "FORBIDDEN", message: MESSAGES.forbiddenRestore });
      expect((await testDb.asset.findUniqueOrThrow({ where: { id } })).archivedAt).toBeInstanceOf(Date);
      // Members can still see archived assets in the archived view.
      expect(await archivedIds(member, "Member can't restore")).toEqual([id]);
    });

    it("does not let another organization restore or list the archived asset", async () => {
      const { id } = unwrap(await createAsset(admin, input({ name: "Archived, not yours" })));
      unwrap(await archiveAsset(admin, id));
      expect(await restoreAsset(otherOrg, id)).toMatchObject({ ok: false, code: "NOT_FOUND" });
      expect(await archivedIds(otherOrg, "Archived, not yours")).toEqual([]);
      expect((await testDb.asset.findUniqueOrThrow({ where: { id } })).archivedAt).toBeInstanceOf(Date);
    });
  });

  // Task 2.3 acceptance: the history shows who, when and what changed, in order, and only to the
  // asset's own organization.
  describe("history", () => {
    it("lists create, edit and archive entries in chronological order with old and new values", async () => {
      const { id } = unwrap(await createAsset(member, input({ name: "History site", status: "PENDING" })));
      unwrap(await updateAsset(member, id, input({ name: "History site", status: "ACTIVE", assigneeId: admin.userId })));
      unwrap(await archiveAsset(admin, id));

      const history = await getAssetHistory(admin, id);
      expect(history.map((e) => [e.action, e.actorName])).toEqual([
        ["CREATED", "Test member"],
        ["UPDATED", "Test member"],
        ["ARCHIVED", "Test admin"],
      ]);
      expect(history[0].changes).toEqual(
        expect.arrayContaining([
          { field: "name", label: "Name", from: null, to: "History site" },
          { field: "status", label: "Status", from: null, to: "Pending" },
        ]),
      );
      expect(history[1].changes).toEqual([
        { field: "status", label: "Status", from: "Pending", to: "Active" },
        { field: "assigneeId", label: "Assignee", from: null, to: "Test admin" },
      ]);
      expect(history[2].changes).toEqual([]);
      for (const entry of history) expect(entry.at).toBeInstanceOf(Date);
      expect(history[0].at.getTime()).toBeLessThanOrEqual(history[2].at.getTime());
    });

    it("an edit with no changes adds no entry", async () => {
      const { id } = unwrap(await createAsset(admin, input({ name: "Unchanged history" })));
      unwrap(await updateAsset(admin, id, input({ name: "Unchanged history" })));
      expect((await getAssetHistory(admin, id)).map((e) => e.action)).toEqual(["CREATED"]);
    });

    it("is not readable by another organization", async () => {
      const { id } = unwrap(await createAsset(admin, input({ name: "Private history" })));
      expect(await getAssetHistory(admin, id)).toHaveLength(1);
      expect(await getAssetHistory(otherOrg, id)).toEqual([]);
    });
  });
});
