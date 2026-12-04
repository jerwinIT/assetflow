import "server-only";

import type { OrgContext } from "@/server/context";

import { db } from "../client";
import type { DbClient } from "../transaction";

// Identity lookups that run BEFORE an OrgContext exists (they are how one is built), so they are
// keyed by the signed-in user's id, never by an organizationId from the client.

// MVP: one active organization per user. If seed data ever gives a user several memberships,
// the oldest one wins, so the choice is stable across requests.
export async function findMembershipForUser(userId: string) {
  return db.membership.findFirst({
    where: { userId },
    orderBy: { createdAt: "asc" },
    select: { userId: true, organizationId: true, role: true },
  });
}

// Onboarding: creates the organization and the creator's ADMIN membership atomically.
// Returns null (and creates nothing) if the user already belongs to an organization.
// Not race-proof against two simultaneous submits by the same user; acceptable for the MVP.
export async function createOrganizationWithAdmin(userId: string, name: string) {
  return db.$transaction(async (tx) => {
    const existing = await tx.membership.findFirst({ where: { userId }, select: { id: true } });
    if (existing) return null;

    return tx.organization.create({
      data: { name, memberships: { create: { userId, role: "ADMIN" } } },
      select: { id: true, name: true },
    });
  });
}

// Members of the CURRENT organization only (ctx), for assignee choices and the service's
// "assignee must belong to this organization" check.
export function orgMembersRepo(ctx: OrgContext, client: DbClient = db) {
  const scope = { organizationId: ctx.organizationId };

  return {
    list: async () => {
      const memberships = await client.membership.findMany({
        where: scope,
        select: { user: { select: { id: true, name: true, email: true } } },
        orderBy: [{ user: { name: "asc" } }, { userId: "asc" }],
      });
      return memberships.map((m) => m.user);
    },

    isMember: async (userId: string) =>
      (await client.membership.findFirst({ where: { userId, ...scope }, select: { id: true } })) !== null,
  };
}
