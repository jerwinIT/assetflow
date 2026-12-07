import "server-only";

import Anthropic from "@anthropic-ai/sdk";

import { PROVIDER_OUTPUT_SCHEMA, SYSTEM_PROMPT } from "./action-schema";
import type { ModelClient, ModelErrorCode, ModelUsage } from "./model-client";

// Real provider (CLAUDE.md → AI assistant: provider): Claude Haiku 5.5 through the official SDK,
// structured output via output_config.format, thinking disabled at effort "low" (allowed on Haiku
// 5.5 at effort high or below), max_tokens 1024, 15 s timeout, one retry. The key is passed
// explicitly: with no key the client is not built, so the SDK never falls back to a local CLI
// profile. This folder is the only place the key is read (ESLint keeps the SDK import here).
export const ASSISTANT_MODEL = "claude-haiku-5-5";
const MAX_TOKENS = 1024;
const TIMEOUT_MS = 15_000;

export function anthropicModelClient(apiKey: string | undefined): ModelClient {
  if (!apiKey) return { propose: async () => ({ ok: false, code: "MODEL_NOT_CONFIGURED", usage: null }) };

  const client = new Anthropic({ apiKey, timeout: TIMEOUT_MS, maxRetries: 1 });

  return {
    async propose(requestText) {
      const started = Date.now();
      const usageOf = (input: number | null, output: number | null): ModelUsage => ({
        model: ASSISTANT_MODEL,
        inputTokens: input,
        outputTokens: output,
        latencyMs: Date.now() - started,
      });

      try {
        const response = await client.messages.create({
          model: ASSISTANT_MODEL,
          max_tokens: MAX_TOKENS,
          thinking: { type: "disabled" },
          output_config: { effort: "low", format: { type: "json_schema", schema: PROVIDER_OUTPUT_SCHEMA } },
          system: SYSTEM_PROMPT,
          messages: [{ role: "user", content: requestText }],
        });
        const usage = usageOf(response.usage.input_tokens, response.usage.output_tokens);

        const fail = (code: ModelErrorCode) => ({ ok: false as const, code, usage });
        if (response.stop_reason === "refusal") return fail("MODEL_REFUSED");
        if (response.stop_reason === "max_tokens") return fail("MODEL_TRUNCATED");

        const text = response.content
          .flatMap((block) => (block.type === "text" ? [block.text] : []))
          .join("");
        if (text.trim() === "") return fail("MODEL_EMPTY");

        return { ok: true, raw: text, usage };
      } catch (error) {
        const code: ModelErrorCode =
          error instanceof Anthropic.APIConnectionTimeoutError ? "MODEL_TIMEOUT" : "MODEL_ERROR";
        return { ok: false, code, usage: usageOf(null, null) };
      }
    },
  };
}
