import { afterEach, describe, expect, it, vi } from "vitest";

import { parseModelOutput } from "./action-schema";
import { getModelClient } from "./model-client";
import { stubModelClient } from "./stub";

describe("stub model client", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("returns raw output that the strict parser accepts for a canned phrase", async () => {
    const result = await stubModelClient().propose("Archive summitoutfitters.example.");
    expect(result.ok).toBe(true);
    if (result.ok) expect(parseModelOutput(result.raw)).toMatchObject({ action: "archive" });
  });

  it.each([
    ["[stub:malformed]", "invalid"],
    ["[stub:unknown-field]", "invalid"],
  ])("%s yields output the parser rejects", async (marker) => {
    const result = await stubModelClient().propose(`please ${marker}`);
    expect(result.ok).toBe(true);
    if (result.ok) expect(parseModelOutput(result.raw)).toBeNull();
  });

  it.each([
    ["[stub:timeout]", "MODEL_TIMEOUT"],
    ["[stub:refusal]", "MODEL_REFUSED"],
  ])("%s fails with %s", async (marker, code) => {
    expect(await stubModelClient().propose(marker)).toMatchObject({ ok: false, code });
  });

  it("maps anything else to none", async () => {
    const result = await stubModelClient().propose("what's the weather?");
    if (result.ok) expect(parseModelOutput(result.raw)).toMatchObject({ action: "none" });
  });

  it("refuses to run on Vercel", () => {
    vi.stubEnv("VERCEL", "1");
    expect(() => stubModelClient()).toThrow();
  });

  it("refuses to run in production unless explicitly allowed", () => {
    vi.stubEnv("NODE_ENV", "production");
    expect(() => stubModelClient()).toThrow();
    vi.stubEnv("ASSISTANT_STUB_ALLOWED", "true");
    expect(() => stubModelClient()).not.toThrow();
  });

  // Task 5.3: production on Vercel. ASSISTANT_STUB_ALLOWED never overrides the Vercel guard.
  it("refuses to run on Vercel even in production with the stub allowed", () => {
    vi.stubEnv("VERCEL", "1");
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("ASSISTANT_STUB_ALLOWED", "true");
    expect(() => stubModelClient()).toThrow();
    vi.stubEnv("ASSISTANT_MODEL_PROVIDER", "stub");
    expect(() => getModelClient()).toThrow();
  });

  it("uses the real provider when ASSISTANT_MODEL_PROVIDER is unset (no key: not configured)", async () => {
    vi.stubEnv("VERCEL", "1");
    vi.stubEnv("ASSISTANT_MODEL_PROVIDER", undefined);
    vi.stubEnv("ANTHROPIC_API_KEY", undefined);
    expect(await getModelClient().propose("Archive summitoutfitters.example.")).toEqual({
      ok: false,
      code: "MODEL_NOT_CONFIGURED",
      usage: null,
    });
  });
});
