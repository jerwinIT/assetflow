import "server-only";

import type { OrgContext } from "@/server/context";
import { organizationRepo } from "@/server/db/repositories/organization.repo";

export type WorkspaceSummary = { name: string; role: OrgContext["role"] };

// Read for the app shell / dashboard header.
export async function getWorkspaceSummary(ctx: OrgContext): Promise<WorkspaceSummary> {
  const organization = await organizationRepo(ctx).getCurrent();
  // A membership always points at an existing organization (FK + cascade), so this is a bug.
  if (!organization) throw new Error("Organization for the current membership was not found.");
  return { name: organization.name, role: ctx.role };
}
