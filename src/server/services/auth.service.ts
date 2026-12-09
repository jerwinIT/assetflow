import "server-only";

import { headers } from "next/headers";

import type { SignInInput, SignUpInput } from "@/lib/validation/auth";
import { auth } from "@/server/auth/auth";
import { authErrorMessage, isInvalidCredentialsError, logServerError } from "@/server/errors";

import {
  clearSignInFailures,
  isSignInThrottled,
  recordSignInFailure,
  THROTTLED_MESSAGE,
} from "./sign-in-throttle";
import { isSignUpCapReached, SIGN_UP_CAP_MESSAGE } from "./sign-up-cap";

export type AuthResult = { ok: true } | { ok: false; error: string };

// Inputs are already zod-validated by the calling Server Action. The nextCookies() plugin sets
// the session cookie on the Server Action response.

// Capped (Task 5.2): once today's sign-ups reach the daily cap, refused before Better Auth is
// called, so no account is created.
export async function signUpWithEmail(input: SignUpInput): Promise<AuthResult> {
  if (await isSignUpCapReached()) return { ok: false, error: SIGN_UP_CAP_MESSAGE };

  try {
    await auth.api.signUpEmail({ body: input, headers: await headers() });
    return { ok: true };
  } catch (error) {
    return { ok: false, error: authErrorMessage(error) };
  }
}

// Throttled (Task 3.5): too many recent wrong passwords for this email → refused before Better
// Auth is called. The email is already trimmed and lowercased by signInSchema. Unknown emails are
// counted the same way, so the response never reveals whether an account exists.
export async function signInWithEmail(input: SignInInput): Promise<AuthResult> {
  if (await isSignInThrottled(input.email)) return { ok: false, error: THROTTLED_MESSAGE };

  try {
    await auth.api.signInEmail({ body: input, headers: await headers() });
  } catch (error) {
    if (isInvalidCredentialsError(error)) await recordSignInFailure(input.email);
    return { ok: false, error: authErrorMessage(error) };
  }

  await clearSignInFailures(input.email);
  return { ok: true };
}

export async function signOutCurrentSession(): Promise<void> {
  try {
    await auth.api.signOut({ headers: await headers() });
  } catch (error) {
    // Signing out of an already-invalid session is not a user-facing error.
    logServerError("sign-out", error);
  }
}
