import "server-only";

import { db } from "../client";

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
