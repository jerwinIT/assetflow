import "server-only";

import type { OrgContext } from "@/server/context";
import type { Role } from "@/server/db/types";

// The single place role rules live (CLAUDE.md → Roles, docs/architecture.md → Roles). The UI may
// hide actions with the same can(), but every service checks it itself: the server is the authority.
export type Action =
  | "asset:view"
  | "asset:create"
  | "asset:edit"
  | "asset:archive"
  | "asset:restore"
  | "asset:import"
  | "assistant:use";

const ALLOWED: Record<Action, readonly Role[]> = {
  "asset:view": ["ADMIN", "MEMBER"],
  "asset:create": ["ADMIN", "MEMBER"],
  "asset:edit": ["ADMIN", "MEMBER"],
  "asset:archive": ["ADMIN"],
  // Unarchive (Milestone 3 close-out): same people as archive.
  "asset:restore": ["ADMIN"],
  // CSV import preview and confirm (Tasks 3.2, 3.3).
  "asset:import": ["ADMIN"],
  // AI assistant (Milestone 4): both roles. It can only propose what the role could do by hand:
  // the proposed asset action is checked with can() as well (assistant.service.ts).
  "assistant:use": ["ADMIN", "MEMBER"],
};

export function can(ctx: Pick<OrgContext, "role">, action: Action): boolean {
  return ALLOWED[action].includes(ctx.role);
}
