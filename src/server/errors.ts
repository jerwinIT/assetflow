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

// Better Auth's code for a wrong password or unknown email (the sign-in throttle counts these).
export function isInvalidCredentialsError(error: unknown): boolean {
  return isAPIError(error) && (error as { body?: { code?: string } }).body?.code === "INVALID_EMAIL_OR_PASSWORD";
}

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

// Logs without leaking request data or secrets: the error's name and code only, plus ids the
// caller passes (e.g. a proposal id). Never pass user-typed text, emails or keys as context.
export type LogContext = Record<string, string | null | undefined>;

export function logServerError(where: string, error: unknown, context?: LogContext) {
  const name = error instanceof Error ? error.name : "unknown error";
  const code = (error as { code?: unknown } | null)?.code;
  console.error(`[${where}] ${name}${code ? ` (${String(code)})` : ""}${formatContext(context)}`);
}

// An expected failure worth seeing in the server logs (e.g. the model timed out): ids and codes only.
export function logServerEvent(where: string, context: LogContext) {
  console.warn(`[${where}]${formatContext(context)}`);
}

function formatContext(context?: LogContext): string {
  if (!context) return "";
  return Object.entries(context)
    .filter(([, value]) => value)
    .map(([key, value]) => ` ${key}=${value}`)
    .join("");
}

// What services return for expected failures (not found, not allowed, invalid input), so Server
// Actions can show a plain message without try/catch. Unexpected errors are still thrown; an entry
// point that catches one reports it as UNEXPECTED (never as an expected code such as CONFLICT).
export type ServiceFailure = {
  ok: false;
  code: "NOT_FOUND" | "FORBIDDEN" | "CONFLICT" | "VALIDATION" | "UNEXPECTED";
  message: string;
  fieldErrors?: Record<string, string>;
};
export type ServiceResult<T> = { ok: true; data: T } | ServiceFailure;

export const ok = <T>(data: T): ServiceResult<T> => ({ ok: true, data });

export const fail = (
  code: ServiceFailure["code"],
  message: string,
  fieldErrors?: Record<string, string>,
): ServiceFailure => ({ ok: false, code, message, ...(fieldErrors ? { fieldErrors } : {}) });
