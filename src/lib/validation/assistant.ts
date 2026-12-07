import { z } from "zod";

// Client-safe schema for the assistant's request text (CLAUDE.md → AI assistant: limits).
// The server always re-validates (src/actions/assistant.actions.ts).
export const ASSISTANT_REQUEST_MAX = 500;

export const assistantRequestSchema = z
  .string({ error: "Type a request for the assistant." })
  .trim()
  .min(1, "Type a request for the assistant.")
  .max(ASSISTANT_REQUEST_MAX, `Keep the request to ${ASSISTANT_REQUEST_MAX} characters or fewer.`);
