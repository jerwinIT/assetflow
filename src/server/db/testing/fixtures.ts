import "server-only";

import { randomUUID } from "node:crypto";

import type { OrgContext } from "@/server/context";

import { db } from "../client";
import type { Role } from "../generated/prisma/enums";

// Test-only helpers for `*.db.test.ts` (TEST database). Every row is synthetic and tagged with a
// per-run id so cleanup removes exactly what the run created.

export function createRunTag() {
  return `t${randomUUID().slice(0, 8)}`;
}

export async function createUser(tag: string, label: string) {
  return db.user.create({
    data: {
      id: `${tag}-${label}`,
      name: `Test ${label}`,
      email: `${tag}-${label}@assetflow.test`,
    },
  });
}

// Builds an OrgContext the way requireOrgContext() would after sign-in: user + organization +
// membership exist in the database.
export async function createOrgWithMember(
  tag: string,
  label: string,
  role: Role = "ADMIN",
): Promise<OrgContext> {
  const user = await createUser(tag, label);
  const organization = await db.organization.create({
    data: { name: `${tag} ${label} org`, memberships: { create: { userId: user.id, role } } },
  });
  return { userId: user.id, organizationId: organization.id, role };
}

// Adds an existing org's second member (multi-member orgs come from seed data in the MVP).
export async function addMember(
  tag: string,
  label: string,
  ctx: OrgContext,
  role: Role = "MEMBER",
): Promise<OrgContext> {
  const user = await createUser(tag, label);
  await db.membership.create({ data: { userId: user.id, organizationId: ctx.organizationId, role } });
  return { userId: user.id, organizationId: ctx.organizationId, role };
}

export async function cleanupRun(tag: string) {
  const users = { id: { startsWith: `${tag}-` } };
  const orgs = { name: { startsWith: `${tag} ` } };
  await db.assetActivity.deleteMany({ where: { organization: orgs } });
  await db.asset.deleteMany({ where: { organization: orgs } });
  await db.importJob.deleteMany({ where: { organization: orgs } });
  await db.assistantProposal.deleteMany({ where: { organization: orgs } });
  await db.organization.deleteMany({ where: orgs }); // memberships cascade
  await db.user.deleteMany({ where: users }); // sessions/accounts cascade
}

export { db as testDb };
