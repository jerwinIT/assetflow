"use server";

import { requireOrgContext } from "@/server/context";
import { GENERIC_ERROR, logServerError } from "@/server/errors";
import { proposeAssistantAction, type ProposalView } from "@/server/services/assistant.service";

// AI assistant, propose step (Task 4.2). requireOrgContext() (session + membership) → service:
// feature flag, can("assistant:use"), zod parse of the request text, model call, strict parse of
// the output, org-scoped resolution, can() for the asset action. Only the request text comes from
// the client. Server logs carry the error name/code only, never the request text or keys.
// Confirm and cancel come in Task 4.3.
export type ProposeState =
  | { ok: true; proposal: ProposalView }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

export async function proposeAction(requestText: unknown): Promise<ProposeState> {
  const ctx = await requireOrgContext();

  try {
    const result = await proposeAssistantAction(ctx, requestText);
    if (result.ok) return { ok: true, proposal: result.data };
    return { ok: false, error: result.message, ...(result.fieldErrors ? { fieldErrors: result.fieldErrors } : {}) };
  } catch (error) {
    logServerError("assistant.propose", error);
    return { ok: false, error: GENERIC_ERROR };
  }
}
