import { APIError } from "better-auth/api";
import { afterEach, describe, expect, it, vi } from "vitest";

import { authErrorMessage, GENERIC_ERROR, isInvalidCredentialsError } from "./errors";

describe("isInvalidCredentialsError", () => {
  it("is true only for Better Auth's wrong email/password code", () => {
    expect(
      isInvalidCredentialsError(new APIError("UNAUTHORIZED", { code: "INVALID_EMAIL_OR_PASSWORD" })),
    ).toBe(true);
    expect(isInvalidCredentialsError(new APIError("TOO_MANY_REQUESTS"))).toBe(false);
    expect(isInvalidCredentialsError(new Error("INVALID_EMAIL_OR_PASSWORD"))).toBe(false);
  });
});

describe("authErrorMessage", () => {
  afterEach(() => vi.restoreAllMocks());

  it("maps Better Auth error codes to plain messages", () => {
    const wrongPassword = new APIError("UNAUTHORIZED", {
      message: "Invalid email or password",
      code: "INVALID_EMAIL_OR_PASSWORD",
    });
    expect(authErrorMessage(wrongPassword)).toBe("Email or password is incorrect.");

    const taken = new APIError("UNPROCESSABLE_ENTITY", {
      message: "User already exists. Use another email.",
      code: "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL",
    });
    expect(authErrorMessage(taken)).toMatch(/already exists/);
  });

  it("hides unexpected errors behind a generic message and logs only the error name", () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const message = authErrorMessage(new Error("connect ECONNREFUSED postgres://user:secret@host"));
    expect(message).toBe(GENERIC_ERROR);
    expect(log).toHaveBeenCalledWith("[auth] Error");
    expect(JSON.stringify(log.mock.calls)).not.toContain("secret");
  });
});
