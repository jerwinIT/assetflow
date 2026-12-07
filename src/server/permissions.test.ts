import { describe, expect, it } from "vitest";

import type { Role } from "@/server/db/types";

import { can, type Action } from "./permissions";

// The expected role table (CLAUDE.md → Roles). Every action × every role is checked, both the
// allowed and the denied cases. The Record types make a new action or role a compile error here.
const EXPECTED: Record<Action, Record<Role, boolean>> = {
  "asset:view": { ADMIN: true, MEMBER: true },
  "asset:create": { ADMIN: true, MEMBER: true },
  "asset:edit": { ADMIN: true, MEMBER: true },
  "asset:archive": { ADMIN: true, MEMBER: false },
  "asset:restore": { ADMIN: true, MEMBER: false },
  "asset:import": { ADMIN: true, MEMBER: false },
  "assistant:use": { ADMIN: true, MEMBER: true },
};

describe("can", () => {
  const cases = Object.entries(EXPECTED).flatMap(([action, row]) =>
    Object.entries(row).map(([role, allowed]) => ({ action: action as Action, role: role as Role, allowed })),
  );

  it.each(cases)("$role may $action: $allowed", ({ action, role, allowed }) => {
    expect(can({ role }, action)).toBe(allowed);
  });

  it("denies a role it does not know", () => {
    expect(can({ role: "OWNER" as Role }, "asset:view")).toBe(false);
  });
});
