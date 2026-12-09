import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { signUpDailyCap, SIGN_UP_DAILY_CAP_DEFAULT } from "./sign-up-cap";

vi.mock("@/server/db/repositories/user.repo", () => ({ countUsersCreatedSince: vi.fn() }));

// Task 5.2: SIGN_UP_DAILY_CAP parsing (digits only; anything else keeps the default).
describe("signUpDailyCap", () => {
  let saved: string | undefined;
  beforeEach(() => {
    saved = process.env.SIGN_UP_DAILY_CAP;
  });
  afterEach(() => {
    if (saved === undefined) delete process.env.SIGN_UP_DAILY_CAP;
    else process.env.SIGN_UP_DAILY_CAP = saved;
  });

  it("uses the default when unset or invalid", () => {
    delete process.env.SIGN_UP_DAILY_CAP;
    expect(signUpDailyCap()).toBe(SIGN_UP_DAILY_CAP_DEFAULT);
    for (const bad of ["", "-1", "10.5", "abc", " 5", "1e3", "1234567890"]) {
      process.env.SIGN_UP_DAILY_CAP = bad;
      expect(signUpDailyCap()).toBe(SIGN_UP_DAILY_CAP_DEFAULT);
    }
  });

  it("uses a valid override, including 0", () => {
    process.env.SIGN_UP_DAILY_CAP = "1000000";
    expect(signUpDailyCap()).toBe(1_000_000);
    process.env.SIGN_UP_DAILY_CAP = "0";
    expect(signUpDailyCap()).toBe(0);
  });
});
