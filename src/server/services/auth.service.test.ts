import { beforeEach, describe, expect, it, vi } from "vitest";

import { auth } from "@/server/auth/auth";

import { signUpWithEmail } from "./auth.service";
import { isSignUpCapReached, SIGN_UP_CAP_MESSAGE } from "./sign-up-cap";

// Task 5.2: the sign-up cap is checked before Better Auth is called, so a refused sign-up creates
// no account. Better Auth, the request headers and the database are mocked; the cap's counting is
// covered by sign-up-cap.db.test.ts and the full sign-up flow by the e2e tests.
vi.mock("next/headers", () => ({ headers: vi.fn(async () => new Headers()) }));
vi.mock("@/server/auth/auth", () => ({ auth: { api: { signUpEmail: vi.fn(async () => ({})) } } }));
vi.mock("./sign-in-throttle", () => ({}));
vi.mock("./sign-up-cap", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./sign-up-cap")>()),
  isSignUpCapReached: vi.fn(),
}));
vi.mock("@/server/db/repositories/user.repo", () => ({ countUsersCreatedSince: vi.fn() }));

const input = { name: "Ada Demo", email: "ada@northwind.example", password: "a-long-test-password" };

describe("signUpWithEmail and the daily cap", () => {
  beforeEach(() => {
    vi.mocked(auth.api.signUpEmail).mockClear();
  });

  it("refuses with a plain message and never calls Better Auth when the cap is reached", async () => {
    vi.mocked(isSignUpCapReached).mockResolvedValue(true);

    expect(await signUpWithEmail(input)).toEqual({ ok: false, error: SIGN_UP_CAP_MESSAGE });
    expect(auth.api.signUpEmail).not.toHaveBeenCalled();
  });

  it("signs up through Better Auth when the cap is not reached", async () => {
    vi.mocked(isSignUpCapReached).mockResolvedValue(false);

    expect(await signUpWithEmail(input)).toEqual({ ok: true });
    expect(auth.api.signUpEmail).toHaveBeenCalledTimes(1);
    expect(auth.api.signUpEmail).toHaveBeenCalledWith(expect.objectContaining({ body: input }));
  });
});
