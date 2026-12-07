import "server-only";

import type { ModelClient, ModelResult } from "./model-client";

// Canned model for local runs and the Playwright suite (CLAUDE.md → AI assistant: model stub): no
// key, no network. It returns RAW, unvalidated output, so the whole pipeline (parse, resolve,
// can(), assetInputSchema) runs exactly as with the real provider. Exact phrases use the seed's
// fictional names; markers trigger the failure paths. Anything else maps to "none".
// Vitest injects its own fake clients into the service instead.

export const STUB_MODEL = "stub";

const CANNED: Record<string, unknown> = {
  "mark ridgewaydental.example as active": {
    proposal: { action: "update", target: { by: "domain", value: "ridgewaydental.example" }, changes: { status: "ACTIVE" } },
  },
  "assign the lakeside florist spring landing page to theo": {
    proposal: {
      action: "update",
      target: { by: "name", value: "Lakeside Florist spring landing page" },
      changes: { assignee: "Theo" },
    },
  },
  "archive summitoutfitters.example": {
    proposal: { action: "archive", target: { by: "domain", value: "summitoutfitters.example" } },
  },
  "restore the winter sale microsite": {
    proposal: { action: "restore", target: { by: "name", value: "Winter sale microsite" } },
  },
  "add the website maplegrove.example called maple grove website": {
    proposal: {
      action: "create",
      name: "Maple Grove website",
      domain: "maplegrove.example",
      category: "WEBSITE",
      status: null,
      assignee: null,
      notes: null,
    },
  },
};

const MARKERS: { marker: string; result: (usage: ReturnType<typeof stubUsage>) => ModelResult }[] = [
  { marker: "[stub:malformed]", result: (usage) => ({ ok: true, raw: '{"proposal": {"action": "upd', usage }) },
  {
    marker: "[stub:unknown-field]",
    result: (usage) => ({
      ok: true,
      raw: { proposal: { action: "archive", target: { by: "name", value: "x" }, organizationId: "other" } },
      usage,
    }),
  },
  { marker: "[stub:timeout]", result: (usage) => ({ ok: false, code: "MODEL_TIMEOUT", usage }) },
  { marker: "[stub:refusal]", result: (usage) => ({ ok: false, code: "MODEL_REFUSED", usage }) },
];

function stubUsage() {
  return { model: STUB_MODEL, inputTokens: 0, outputTokens: 0, latencyMs: 0 };
}

export function stubModelClient(): ModelClient {
  // Like the seed: never in production.
  if (process.env.NODE_ENV === "production" && process.env.ASSISTANT_STUB_ALLOWED !== "true") {
    throw new Error("The stub model client is for development and tests only.");
  }
  if (process.env.VERCEL) throw new Error("The stub model client is for development and tests only.");

  return {
    async propose(requestText) {
      const usage = stubUsage();
      const marker = MARKERS.find((entry) => requestText.includes(entry.marker));
      if (marker) return marker.result(usage);

      const key = requestText.trim().toLowerCase().replace(/\s+/g, " ").replace(/[.!]+$/, "");
      const canned = CANNED[key];
      if (canned) return { ok: true, raw: JSON.stringify(canned), usage };
      return {
        ok: true,
        raw: JSON.stringify({ proposal: { action: "none", reason: "The stub model only knows a few fixed requests." } }),
        usage,
      };
    },
  };
}
