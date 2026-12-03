import { describe, expect, it } from "vitest";

// Trivial test proving the Vitest setup runs (Task 1.2). Real business-rule tests replace it.
describe("vitest setup", () => {
  it("runs a test", () => {
    expect(1 + 1).toBe(2);
  });
});
