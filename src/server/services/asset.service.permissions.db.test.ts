import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { assetInputSchema } from "@/lib/validation/asset";
import { parseAssetListQuery } from "@/lib/validation/asset-list";
import type { OrgContext } from "@/server/context";
import { cleanupRun, createOrgWithMember, createRunTag, testDb } from "@/server/db/testing/fixtures";
import { can, type Action } from "@/server/permissions";

import {
  archiveAsset,
  createAsset,
  getAssetDetail,
  getAssetHistory,
  listAssets,
  MESSAGES,
  updateAsset,
} from "./asset.service";

// Task 2.4: every service entry point asks permissions.ts before doing anything. Today both roles
// may create and edit, so a real role can't hit those denials; here can() is replaced so each
// action can be denied on its own, proving the check is wired in and that a denial writes nothing.
// Runs against the TEST database (tests/setup/vitest-db.ts).

vi.mock("@/server/permissions", () => ({ can: vi.fn() }));
const canMock = vi.mocked(can);
const deny = (...denied: Action[]) => canMock.mockImplementation((_ctx, action) => !denied.includes(action));

const input = (name: string) =>
  assetInputSchema.parse({ name, domain: "", category: "WEBSITE", status: "ACTIVE", assigneeId: "", notes: "" });

describe("asset service permission checks", () => {
  const tag = createRunTag();
  let admin: OrgContext;
  let assetId: string;

  const counts = async () => ({
    assets: await testDb.asset.count({ where: { organizationId: admin.organizationId } }),
    activities: await testDb.assetActivity.count({ where: { organizationId: admin.organizationId } }),
  });

  beforeAll(async () => {
    admin = await createOrgWithMember(tag, "admin", "ADMIN");
    deny();
    const created = await createAsset(admin, input("Guarded site"));
    if (!created.ok) throw new Error(created.message);
    assetId = created.data.id;
  });

  beforeEach(() => deny());

  afterAll(async () => {
    await cleanupRun(tag);
  });

  it("refuses create without asset:create and saves nothing", async () => {
    deny("asset:create");
    const before = await counts();
    expect(await createAsset(admin, input("Blocked"))).toMatchObject({ ok: false, code: "FORBIDDEN", message: MESSAGES.forbidden });
    expect(await counts()).toEqual(before);
    expect(canMock).toHaveBeenCalledWith(admin, "asset:create");
  });

  it("refuses edit without asset:edit and changes nothing", async () => {
    deny("asset:edit");
    const before = await counts();
    expect(await updateAsset(admin, assetId, input("Renamed"))).toMatchObject({ ok: false, code: "FORBIDDEN" });
    expect(await counts()).toEqual(before);
    expect((await testDb.asset.findUniqueOrThrow({ where: { id: assetId } })).name).toBe("Guarded site");
  });

  it("refuses archive without asset:archive and changes nothing", async () => {
    deny("asset:archive");
    const before = await counts();
    expect(await archiveAsset(admin, assetId)).toMatchObject({ ok: false, code: "FORBIDDEN", message: MESSAGES.forbiddenArchive });
    expect(await counts()).toEqual(before);
    expect((await testDb.asset.findUniqueOrThrow({ where: { id: assetId } })).archivedAt).toBeNull();
  });

  it("shows nothing without asset:view", async () => {
    deny("asset:view");
    expect((await listAssets(admin, parseAssetListQuery({}))).items).toEqual([]);
    expect(await getAssetDetail(admin, assetId)).toBeNull();
    expect(await getAssetHistory(admin, assetId)).toEqual([]);
  });

  it("allows each action when permitted", async () => {
    expect(await getAssetDetail(admin, assetId)).not.toBeNull();
    expect(await updateAsset(admin, assetId, input("Guarded site 2"))).toMatchObject({ ok: true });
    expect(await archiveAsset(admin, assetId)).toMatchObject({ ok: true });
  });
});
