import "server-only";

import { redirect } from "next/navigation";
import { cache } from "react";

import { getSessionUser, type SessionUser } from "@/server/auth/session";
import { findMembershipForUser } from "@/server/db/repositories/membership.repo";
import type { Role } from "@/server/db/types";

// The only input the org-scoped repositories accept. It is built from the validated session and
// the user's membership, never from client input. See docs/architecture.md.
export type OrgContext = { userId: string; organizationId: string; role: Role };

// Signed-in user, or redirect to /sign-in. For pages that need a session but no workspace yet
// (onboarding). Must run behind <Suspense> (reads the request).
export const requireUser = cache(async (): Promise<SessionUser> => {
  const user = await getSessionUser();
  if (!user) redirect("/sign-in");
  return user;
});

// For Route Handlers, which answer with a status code instead of a redirect: the same check as
// requireOrgContext(), but null when there is no valid session or no workspace.
export const getOrgContext = cache(async (): Promise<OrgContext | null> => {
  const user = await getSessionUser();
  if (!user) return null;
  const membership = await findMembershipForUser(user.id);
  if (!membership) return null;
  return {
    userId: membership.userId,
    organizationId: membership.organizationId,
    role: membership.role,
  };
});

// Entry point for everything under (app)/ and every Server Action on organization data:
// no session -> /sign-in, session but no workspace -> /onboarding.
export const requireOrgContext = cache(async (): Promise<OrgContext> => {
  const user = await requireUser();
  const membership = await findMembershipForUser(user.id);
  if (!membership) redirect("/onboarding");
  return {
    userId: membership.userId,
    organizationId: membership.organizationId,
    role: membership.role,
  };
});
