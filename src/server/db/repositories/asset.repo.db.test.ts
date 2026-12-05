import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { parseAssetListQuery } from "@/lib/validation/asset-list";
import type { OrgContext } from "@/server/context";

import { cleanupRun, createOrgWithMember, createRunTag, testDb } from "../testing/fixtures";
import { assetRepo, type AssetCreateData, type AssetUpdateData } from "./asset.repo";

// Task 1.3 acceptance: user A (org 1) cannot read or modify org 2's data, and vice versa.
// Runs against the TEST database (see tests/setup/vitest-db.ts).
describe("assetRepo organization isolation", () => {
  const tag = createRunTag();
  let orgA: OrgContext;
  let orgB: OrgContext;
  let assetOfA: { id: string };

  beforeAll(async () => {
    orgA = await createOrgWithMember(tag, "a");
    orgB = await createOrgWithMember(tag, "b");
    assetOfA = await assetRepo(orgA).create({
      name: "Northwind main site",
      domain: `${tag}-northwind.example`,
      category: "WEBSITE",
    });
  });

  afterAll(async () => {
    await cleanupRun(tag);
  });

  it("lets the owning organization read its asset", async () => {
    const found = await assetRepo(orgA).findById(assetOfA.id);
    expect(found?.organizationId).toBe(orgA.organizationId);
  });

  it("does not let another organization read the asset by id", async () => {
    expect(await assetRepo(orgB).findById(assetOfA.id)).toBeNull();
  });

  it("does not list another organization's assets", async () => {
    const query = parseAssetListQuery({});
    const listB = await assetRepo(orgB).list(query);
    expect(listB.items.map((a) => a.id)).not.toContain(assetOfA.id);
    const listA = await assetRepo(orgA).list(query);
    expect(listA.items.map((a) => a.id)).toContain(assetOfA.id);
  });

  it("does not let another organization modify the asset", async () => {
    const result = await assetRepo(orgB).update(assetOfA.id, { name: "Taken over", status: "INACTIVE" });
    expect(result).toBeNull();

    const unchanged = await testDb.asset.findUniqueOrThrow({ where: { id: assetOfA.id } });
    expect(unchanged.name).toBe("Northwind main site");
    expect(unchanged.status).toBe("ACTIVE");
    expect(unchanged.organizationId).toBe(orgA.organizationId);
  });

  it("lets the owning organization modify the asset", async () => {
    const updated = await assetRepo(orgA).update(assetOfA.id, { status: "NEEDS_ATTENTION" });
    expect(updated?.status).toBe("NEEDS_ATTENTION");
  });

  it("ignores an organizationId smuggled into create data", async () => {
    const forged = {
      name: "Forged asset",
      category: "OTHER",
      organizationId: orgA.organizationId,
      createdById: orgA.userId,
    } as AssetCreateData;
    const created = await assetRepo(orgB).create(forged);
    expect(created.organizationId).toBe(orgB.organizationId);
    expect(created.createdById).toBe(orgB.userId);
  });

  it("ignores an organizationId smuggled into update data", async () => {
    const own = await assetRepo(orgB).create({ name: "B asset", category: "DOMAIN" });
    const forged = { name: "Moved?", organizationId: orgA.organizationId } as AssetUpdateData;
    const updated = await assetRepo(orgB).update(own.id, forged);
    expect(updated?.organizationId).toBe(orgB.organizationId);
  });

  it("allows the same domain in two organizations but not twice in one", async () => {
    const domain = `${tag}-shared.example`;
    await assetRepo(orgA).create({ name: "A copy", domain, category: "DOMAIN" });
    await expect(
      assetRepo(orgB).create({ name: "B copy", domain, category: "DOMAIN" }),
    ).resolves.toMatchObject({ domain });
    await expect(
      assetRepo(orgA).create({ name: "A duplicate", domain, category: "DOMAIN" }),
    ).rejects.toMatchObject({ code: "P2002" });
  });
});
