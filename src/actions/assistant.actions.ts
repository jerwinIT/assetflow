"use server";

import { z } from "zod";

import { requireOrgContext } from "@/server/context";
import { GENERIC_ERROR, logServerError } from "@/server/errors";
import {
  cancelAssistantProposal,
  confirmAssistantProposal,
  CONFIRM_MESSAGES,
  type ConfirmedProposal,
} from "@/server/services/assistant-confirm.service";
import { proposeAssistantAction, type ProposalView } from "@/server/services/assistant.service";

// AI assistant, propose step (Task 4.2). requireOrgContext() (session + membership) → service:
// feature flag, can("assistant:use"), zod parse of the request text, model call, strict parse of
// the output, org-scoped resolution, can() for the asset action. Only the request text comes from
// the client. Server logs carry the error name/code and the proposal id, never the request text or keys.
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

// Confirm and cancel (Task 4.3). requireOrgContext() re-reads the session and the role → zod parse
// of the id → service (flag, can() for the assistant and for the asset action, requester only,
// once only, stale-data rule, the asset service's rules). Only the proposal id comes from the client.
// Ids are cuids: letters and digits only, which also keeps the logged id to one plain token.
const proposalIdSchema = z
  .string()
  .trim()
  .min(1)
  .max(100)
  .regex(/^[A-Za-z0-9]+$/);

export type ConfirmProposalState = { ok: true; result: ConfirmedProposal } | { ok: false; error: string };
export type CancelProposalState = { ok: true } | { ok: false; error: string };

export async function confirmProposalAction(proposalId: unknown): Promise<ConfirmProposalState> {
  const ctx = await requireOrgContext();

  const id = proposalIdSchema.safeParse(proposalId);
  if (!id.success) return { ok: false, error: CONFIRM_MESSAGES.notFound };

  try {
    const result = await confirmAssistantProposal(ctx, id.data);
    return result.ok ? { ok: true, result: result.data } : { ok: false, error: result.message };
  } catch (error) {
    logServerError("assistant.confirm", error, { proposal: id.data });
    return { ok: false, error: GENERIC_ERROR };
  }
}

export async function cancelProposalAction(proposalId: unknown): Promise<CancelProposalState> {
  const ctx = await requireOrgContext();

  const id = proposalIdSchema.safeParse(proposalId);
  if (!id.success) return { ok: false, error: CONFIRM_MESSAGES.notFound };

  try {
    const result = await cancelAssistantProposal(ctx, id.data);
    return result.ok ? { ok: true } : { ok: false, error: result.message };
  } catch (error) {
    logServerError("assistant.cancel", error, { proposal: id.data });
    return { ok: false, error: GENERIC_ERROR };
  }
}
