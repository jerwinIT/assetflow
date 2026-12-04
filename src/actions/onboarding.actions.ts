"use server";

import { redirect } from "next/navigation";

import { toFieldErrors, type FormState } from "@/lib/action-result";
import { workspaceSchema } from "@/lib/validation/auth";
import { requireUser } from "@/server/context";
import { GENERIC_ERROR, logServerError } from "@/server/errors";
import { createWorkspace } from "@/server/services/onboarding.service";

// 1. session (no workspace needed yet) -> 2. zod -> 3. service (one transaction) -> redirect.
// There is no organizationId input: the new organization's id comes from the database.
export async function createWorkspaceAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser();

  const raw = { name: String(formData.get("name") ?? "") };
  const parsed = workspaceSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, fieldErrors: toFieldErrors(parsed.error), values: raw };

  try {
    // ALREADY_MEMBER (e.g. submitted from a second tab) needs no error: the user already has a
    // workspace, so both outcomes continue to the dashboard.
    await createWorkspace(user.id, parsed.data);
  } catch (error) {
    logServerError("onboarding", error);
    return { ok: false, error: GENERIC_ERROR, values: raw };
  }

  redirect("/dashboard");
}
