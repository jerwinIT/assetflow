import "server-only";

import type { WorkspaceInput } from "@/lib/validation/auth";
import {
  createOrganizationWithAdmin,
  findMembershipForUser,
} from "@/server/db/repositories/membership.repo";

export async function hasWorkspace(userId: string): Promise<boolean> {
  return (await findMembershipForUser(userId)) !== null;
}

export type CreateWorkspaceResult =
  | { ok: true; organizationId: string }
  | { ok: false; reason: "ALREADY_MEMBER" };

// Rule (docs/architecture.md, onboarding): the user who creates an organization becomes its
// ADMIN, in one transaction. MVP: one organization per user, so a second one is refused.
export async function createWorkspace(
  userId: string,
  input: WorkspaceInput,
): Promise<CreateWorkspaceResult> {
  const organization = await createOrganizationWithAdmin(userId, input.name);
  if (!organization) return { ok: false, reason: "ALREADY_MEMBER" };
  return { ok: true, organizationId: organization.id };
}
