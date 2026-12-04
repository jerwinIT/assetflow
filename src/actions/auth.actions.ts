"use server";

import { redirect } from "next/navigation";

import { toFieldErrors, type FormState } from "@/lib/action-result";
import { signInSchema, signUpSchema } from "@/lib/validation/auth";
import {
  signInWithEmail,
  signOutCurrentSession,
  signUpWithEmail,
} from "@/server/services/auth.service";

// Thin entry points: zod parse -> service -> redirect. No session is required to sign up or in.
// Passwords are never echoed back in `values`.

export async function signUpAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const raw = {
    name: String(formData.get("name") ?? ""),
    email: String(formData.get("email") ?? ""),
    password: String(formData.get("password") ?? ""),
  };
  const values = { name: raw.name, email: raw.email };

  const parsed = signUpSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, fieldErrors: toFieldErrors(parsed.error), values };

  const result = await signUpWithEmail(parsed.data);
  if (!result.ok) return { ok: false, error: result.error, values };

  // A new user has no workspace yet.
  redirect("/onboarding");
}

export async function signInAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const raw = {
    email: String(formData.get("email") ?? ""),
    password: String(formData.get("password") ?? ""),
  };
  const values = { email: raw.email };

  const parsed = signInSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, fieldErrors: toFieldErrors(parsed.error), values };

  const result = await signInWithEmail(parsed.data);
  if (!result.ok) return { ok: false, error: result.error, values };

  // Always the same destination (no ?next= parameter, so no open redirect). /dashboard sends a
  // user without a workspace on to /onboarding.
  redirect("/dashboard");
}

export async function signOutAction(): Promise<void> {
  await signOutCurrentSession();
  redirect("/sign-in");
}
