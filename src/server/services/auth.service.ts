import "server-only";

import { headers } from "next/headers";

import type { SignInInput, SignUpInput } from "@/lib/validation/auth";
import { auth } from "@/server/auth/auth";
import { authErrorMessage, logServerError } from "@/server/errors";

export type AuthResult = { ok: true } | { ok: false; error: string };

// Inputs are already zod-validated by the calling Server Action. The nextCookies() plugin sets
// the session cookie on the Server Action response.

export async function signUpWithEmail(input: SignUpInput): Promise<AuthResult> {
  try {
    await auth.api.signUpEmail({ body: input, headers: await headers() });
    return { ok: true };
  } catch (error) {
    return { ok: false, error: authErrorMessage(error) };
  }
}

export async function signInWithEmail(input: SignInInput): Promise<AuthResult> {
  try {
    await auth.api.signInEmail({ body: input, headers: await headers() });
    return { ok: true };
  } catch (error) {
    return { ok: false, error: authErrorMessage(error) };
  }
}

export async function signOutCurrentSession(): Promise<void> {
  try {
    await auth.api.signOut({ headers: await headers() });
  } catch (error) {
    // Signing out of an already-invalid session is not a user-facing error.
    logServerError("sign-out", error);
  }
}
