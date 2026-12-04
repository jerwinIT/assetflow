import { describe, expect, it } from "vitest";

import { checkDatabaseConnection } from "./health";

describe("checkDatabaseConnection", () => {
  it("reaches the test database", async () => {
    await expect(checkDatabaseConnection()).resolves.toBeUndefined();
  });
});
