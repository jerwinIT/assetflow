import "server-only";

import { isAPIError } from "better-auth/api";

export const GENERIC_ERROR = "Something went wrong on our side. Please try again in a moment.";

// Better Auth error codes -> messages a user can act on. Anything unknown gets the generic
// message; the details are logged on the server only.
const AUTH_MESSAGES: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: "Email or password is incorrect.",
  USER_ALREADY_EXISTS: "An account with this email already exists. Sign in instead.",
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: "An account with this email already exists. Sign in instead.",
  INVALID_EMAIL: "Enter a valid email address, like name@example.com.",
  PASSWORD_TOO_SHORT: "Password is too short.",
  PASSWORD_TOO_LONG: "Password is too long.",
};

export function authErrorMessage(error: unknown): string {
  if (isAPIError(error)) {
    const code = (error as { body?: { code?: string } }).body?.code;
    if (code && AUTH_MESSAGES[code]) return AUTH_MESSAGES[code];
    if ((error as { status?: unknown }).status === "TOO_MANY_REQUESTS") {
      return "Too many attempts. Wait a minute and try again.";
    }
  }
  logServerError("auth", error);
  return GENERIC_ERROR;
}

// Logs without leaking request data or secrets: error name/code and message only.
export function logServerError(where: string, error: unknown) {
  const name = error instanceof Error ? error.name : "unknown error";
  const code = (error as { code?: unknown } | null)?.code;
  console.error(`[${where}] ${name}${code ? ` (${String(code)})` : ""}`);
}
