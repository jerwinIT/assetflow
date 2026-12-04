import "server-only";

import type { OrgContext } from "@/server/context";

import { db } from "../client";

// The current workspace only: there is no way to ask for another organization by id.
export function organizationRepo(ctx: OrgContext) {
  return {
    getCurrent: () =>
      db.organization.findUnique({
        where: { id: ctx.organizationId },
        select: { id: true, name: true },
      }),
  };
}
