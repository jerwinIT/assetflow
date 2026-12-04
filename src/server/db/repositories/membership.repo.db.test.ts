import { afterAll, describe, expect, it } from "vitest";

import { cleanupRun, createOrgWithMember, createRunTag, createUser, testDb } from "../testing/fixtures";
import { createOrganizationWithAdmin, findMembershipForUser } from "./membership.repo";
import { organizationRepo } from "./organization.repo";

describe("onboarding and membership", () => {
  const tag = createRunTag();

  afterAll(async () => {
    await cleanupRun(tag);
  });

  it("creates the organization and an ADMIN membership together", async () => {
    const user = await createUser(tag, "new");
    expect(await findMembershipForUser(user.id)).toBeNull();

    const org = await createOrganizationWithAdmin(user.id, `${tag} new org`);
    expect(org).not.toBeNull();

    const membership = await findMembershipForUser(user.id);
    expect(membership).toEqual({ userId: user.id, organizationId: org!.id, role: "ADMIN" });
  });

  it("refuses a second organization for the same user (MVP: one per user)", async () => {
    const user = await createUser(tag, "twice");
    await createOrganizationWithAdmin(user.id, `${tag} first org`);
    expect(await createOrganizationWithAdmin(user.id, `${tag} second org`)).toBeNull();

    const count = await testDb.membership.count({ where: { userId: user.id } });
    expect(count).toBe(1);
  });

  it("returns only the caller's own organization", async () => {
    const a = await createOrgWithMember(tag, "orga");
    const b = await createOrgWithMember(tag, "orgb");
    expect((await organizationRepo(a).getCurrent())?.id).toBe(a.organizationId);
    expect((await organizationRepo(b).getCurrent())?.id).toBe(b.organizationId);
  });
});
