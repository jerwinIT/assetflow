import "server-only";

import { anthropicModelClient } from "./anthropic";
import { stubModelClient } from "./stub";

// The assistant's only door to a model (CLAUDE.md → AI assistant: model stub). `raw` is UNVALIDATED:
// the service parses it with parseModelOutput() before anything else happens. Failures carry a
// code only, never provider text.
export type ModelUsage = {
  model: string;
  inputTokens: number | null;
  outputTokens: number | null;
  latencyMs: number;
};

export type ModelErrorCode =
  | "MODEL_NOT_CONFIGURED" // no API key / unknown provider
  | "MODEL_TIMEOUT"
  | "MODEL_REFUSED" // stop_reason "refusal"
  | "MODEL_EMPTY" // no text in the response
  | "MODEL_TRUNCATED" // stop_reason "max_tokens"
  | "MODEL_ERROR"; // any other provider or network error

export type ModelResult =
  | { ok: true; raw: unknown; usage: ModelUsage }
  | { ok: false; code: ModelErrorCode; usage: ModelUsage | null };

export interface ModelClient {
  propose(requestText: string): Promise<ModelResult>;
}

// Feature flag (default off; production stays off until Gate D). When off, nothing calls the model.
export function isAssistantEnabled(): boolean {
  return process.env.ASSISTANT_ENABLED === "true";
}

// ASSISTANT_MODEL_PROVIDER: "anthropic" (default) or "stub" (tests and CI; refuses production).
export function getModelClient(): ModelClient {
  const provider = process.env.ASSISTANT_MODEL_PROVIDER ?? "anthropic";
  if (provider === "stub") return stubModelClient();
  if (provider === "anthropic") return anthropicModelClient(process.env.ANTHROPIC_API_KEY);
  return { propose: async () => ({ ok: false, code: "MODEL_NOT_CONFIGURED", usage: null }) };
}
