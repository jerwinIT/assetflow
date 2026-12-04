import { describe, expect, it } from "vitest";

import { can } from "./permissions";

describe("can", () => {
  it("lets admins and members view, create and edit assets", () => {
    for (const role of ["ADMIN", "MEMBER"] as const) {
      expect(can({ role }, "asset:view")).toBe(true);
      expect(can({ role }, "asset:create")).toBe(true);
      expect(can({ role }, "asset:edit")).toBe(true);
    }
  });

  it("lets only admins archive", () => {
    expect(can({ role: "ADMIN" }, "asset:archive")).toBe(true);
    expect(can({ role: "MEMBER" }, "asset:archive")).toBe(false);
  });
});
