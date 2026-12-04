import "server-only";

import type { OrgContext } from "@/server/context";
import type { Role } from "@/server/db/types";

// The single place role rules live (docs/architecture.md → Roles). The UI may hide actions, but
// every service checks can() itself. Task 2.4 extends this table (import) and its tests.
export type Action = "asset:view" | "asset:create" | "asset:edit" | "asset:archive";

const ALLOWED: Record<Action, readonly Role[]> = {
  "asset:view": ["ADMIN", "MEMBER"],
  "asset:create": ["ADMIN", "MEMBER"],
  "asset:edit": ["ADMIN", "MEMBER"],
  "asset:archive": ["ADMIN"],
};

export function can(ctx: Pick<OrgContext, "role">, action: Action): boolean {
  return ALLOWED[action].includes(ctx.role);
}
