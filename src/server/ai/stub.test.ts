import { afterEach, describe, expect, it, vi } from "vitest";

import { parseModelOutput } from "./action-schema";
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
});
