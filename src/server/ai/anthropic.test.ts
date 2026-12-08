import { describe, expect, it } from "vitest";

import { anthropicModelClient, ASSISTANT_MODEL } from "./anthropic";

// Task 4.4: the real SDK client's failure mapping, with a fake fetch (no key, no network).
// Whatever the provider says, the result carries a code only, never provider text.

const PROVIDER_TEXT = "secret-provider-detail-xyz";

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

const message = (overrides: Record<string, unknown>) => ({
  id: "msg_test",
  type: "message",
  role: "assistant",
  model: ASSISTANT_MODEL,
  content: [],
  stop_reason: "end_turn",
  stop_sequence: null,
  usage: { input_tokens: 40, output_tokens: 12 },
  ...overrides,
});

const clientWith = (fetch: (input: string | URL | Request, init?: RequestInit) => Promise<Response>) =>
  anthropicModelClient("test-key-not-real", { fetch, timeoutMs: 50, maxRetries: 0 });

// Never answers; rejects only when the SDK aborts the request on timeout.
const hanging = (_input: string | URL | Request, init?: RequestInit) =>
  new Promise<Response>((_resolve, reject) => {
    init?.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
  });

describe("anthropic model client", () => {
  it("maps a request that exceeds the timeout to MODEL_TIMEOUT", async () => {
    const result = await clientWith(hanging).propose("a request");
    expect(result).toMatchObject({ ok: false, code: "MODEL_TIMEOUT", usage: { model: ASSISTANT_MODEL } });
    expect(result.usage?.latencyMs).toBeGreaterThanOrEqual(40);
  });

  it.each([
    [500, "api_error"],
    [529, "overloaded_error"],
    [429, "rate_limit_error"],
    [401, "authentication_error"],
  ])("maps HTTP %i (%s) to MODEL_ERROR without provider text", async (status, type) => {
    const result = await clientWith(async () =>
      json(status, { type: "error", error: { type, message: PROVIDER_TEXT } }),
    ).propose("a request");
    expect(result).toMatchObject({ ok: false, code: "MODEL_ERROR" });
    expect(JSON.stringify(result)).not.toContain(PROVIDER_TEXT);
  });

  it("maps a network failure to MODEL_ERROR", async () => {
    const result = await clientWith(async () => {
      throw new TypeError(`fetch failed: ${PROVIDER_TEXT}`);
    }).propose("a request");
    expect(result).toMatchObject({ ok: false, code: "MODEL_ERROR" });
    expect(JSON.stringify(result)).not.toContain(PROVIDER_TEXT);
  });

  it("maps a refusal to MODEL_REFUSED and keeps the token usage", async () => {
    const result = await clientWith(async () =>
      json(200, message({ stop_reason: "refusal", content: [{ type: "text", text: PROVIDER_TEXT }] })),
    ).propose("a request");
    expect(result).toMatchObject({ ok: false, code: "MODEL_REFUSED", usage: { inputTokens: 40, outputTokens: 12 } });
    expect(JSON.stringify(result)).not.toContain(PROVIDER_TEXT);
  });

  it("maps max_tokens to MODEL_TRUNCATED and no text to MODEL_EMPTY", async () => {
    const truncated = await clientWith(async () =>
      json(200, message({ stop_reason: "max_tokens", content: [{ type: "text", text: '{"proposal"' }] })),
    ).propose("a request");
    expect(truncated).toMatchObject({ ok: false, code: "MODEL_TRUNCATED" });

    const empty = await clientWith(async () => json(200, message({}))).propose("a request");
    expect(empty).toMatchObject({ ok: false, code: "MODEL_EMPTY" });
  });

  it("returns the text unparsed on success, with usage", async () => {
    const raw = '{"proposal":{"action":"none","reason":"x"}}';
    const result = await clientWith(async () => json(200, message({ content: [{ type: "text", text: raw }] }))).propose(
      "a request",
    );
    expect(result).toEqual({
      ok: true,
      raw,
      usage: { model: ASSISTANT_MODEL, inputTokens: 40, outputTokens: 12, latencyMs: expect.any(Number) },
    });
  });

  it("is not configured without a key and never calls the provider", async () => {
    expect(await anthropicModelClient(undefined).propose("a request")).toEqual({
      ok: false,
      code: "MODEL_NOT_CONFIGURED",
      usage: null,
    });
  });
});
