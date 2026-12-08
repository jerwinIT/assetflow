import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { assetInputSchema } from "@/lib/validation/asset";
import type { ModelClient, ModelErrorCode, ModelResult } from "@/server/ai/model-client";
import type { OrgContext } from "@/server/context";
import { addMember, cleanupRun, createOrgWithMember, createRunTag, testDb } from "@/server/db/testing/fixtures";

import { archiveAsset, createAsset, MESSAGES as ASSET_MESSAGES } from "./asset.service";
import { ASSISTANT_MESSAGES, dailyCaps, DAILY_CAPS, proposeAssistantAction, startOfUtcDay } from "./assistant.service";

// Task 4.2: the propose step against the TEST database, with fake model clients (no key, no
// network). Model output is untrusted; references resolve inside the caller's org only; can() is
// checked for the proposed action; the proposal is stored; Asset and AssetActivity never change.

const usage = { model: "fake-model", inputTokens: 120, outputTokens: 30, latencyMs: 7 };
const returning = (raw: unknown): ModelClient & { calls: number } => {
  const client = {
    calls: 0,
    propose: async (): Promise<ModelResult> => {
      client.calls += 1;
      return { ok: true, raw, usage };
    },
  };
  return client;
};
const failing = (code: ModelErrorCode): ModelClient => ({ propose: async () => ({ ok: false, code, usage }) });
const wrap = (proposal: unknown) => ({ proposal });

const input = (name: string, domain = "", assigneeId = "") =>
  assetInputSchema.parse({ name, domain, category: "WEBSITE", status: "ACTIVE", assigneeId, notes: "" });

describe("proposeAssistantAction", () => {
  const tag = createRunTag();
  let admin: OrgContext;
  let member: OrgContext;
  let other: OrgContext;
  let siteId: string;
  let adminEmail: string;
  let otherEmail: string;
  let untouched: () => Promise<void>;

  beforeAll(async () => {
    vi.stubEnv("ASSISTANT_ENABLED", "true");
    admin = await createOrgWithMember(tag, "admin", "ADMIN");
    member = await addMember(tag, "member", admin, "MEMBER");
    other = await createOrgWithMember(tag, "other", "ADMIN");
    adminEmail = `${tag}-admin@assetflow.test`;
    otherEmail = `${tag}-other@assetflow.test`;

    const create = async (ctx: OrgContext, name: string, domain = "", assigneeId = "") => {
      const result = await createAsset(ctx, input(name, domain, assigneeId));
      if (!result.ok) throw new Error(result.message);
      return result.data.id;
    };
    siteId = await create(admin, "Main site", `main-${tag}.example`, admin.userId);
    await create(admin, "Second site", `second-${tag}.example`);
    await create(admin, "Twin", `twin1-${tag}.example`);
    await create(admin, "Twin", `twin2-${tag}.example`);
    const oldId = await create(admin, "Old campaign", `old-${tag}.example`);
    await archiveAsset(admin, oldId);
    await create(other, "Other org site", `other-${tag}.example`);

    // Snapshot of both orgs' assets and activities: nothing in this file may change them.
    const read = async () =>
      JSON.stringify({
        assets: await testDb.asset.findMany({
          where: { organizationId: { in: [admin.organizationId, other.organizationId] } },
          orderBy: { id: "asc" },
        }),
        activities: await testDb.assetActivity.count({
          where: { organizationId: { in: [admin.organizationId, other.organizationId] } },
        }),
      });
    const before = await read();
    untouched = async () => expect(await read()).toBe(before);
  });

  afterAll(async () => {
    vi.unstubAllEnvs();
    await cleanupRun(tag);
  });

  beforeEach(() => vi.stubEnv("ASSISTANT_ENABLED", "true"));

  const stored = (id: string) => testDb.assistantProposal.findUniqueOrThrow({ where: { id } });

  const propose = async (ctx: OrgContext, client: ModelClient, text = "a request") => {
    const result = await proposeAssistantAction(ctx, text, client);
    if (!result.ok) throw new Error(`expected a stored proposal, got ${result.code}: ${result.message}`);
    return result.data;
  };

  // --- Valid proposals ---------------------------------------------------------------------------

  it("stores a valid update as PROPOSED with old → new, the resolved input and usage", async () => {
    const view = await propose(
      admin,
      returning(
        wrap({
          action: "update",
          target: { by: "domain", value: `https://www.MAIN-${tag}.example/` },
          changes: { status: "NEEDS_ATTENTION", assignee: "test member" },
        }),
      ),
      "mark the main site as needs attention and give it to member",
    );

    expect(view).toMatchObject({
      status: "PROPOSED",
      action: "UPDATE",
      assetId: siteId,
      assetName: "Main site",
      before: { status: "Active", assigneeId: "Test admin" },
      after: { status: "Needs attention", assigneeId: "Test member" },
      problem: null,
    });

    const row = await stored(view.id);
    const site = await testDb.asset.findUniqueOrThrow({ where: { id: siteId } });
    expect(row).toMatchObject({
      organizationId: admin.organizationId,
      createdById: admin.userId,
      status: "PROPOSED",
      requestText: "mark the main site as needs attention and give it to member",
      assetId: siteId,
      assetUpdatedAt: site.updatedAt,
      input: { status: "NEEDS_ATTENTION", assigneeId: member.userId, domain: `main-${tag}.example` },
      model: "fake-model",
      inputTokens: 120,
      outputTokens: 30,
      latencyMs: 7,
    });
    expect(row.expiresAt.getTime() - row.createdAt.getTime()).toBeCloseTo(15 * 60 * 1000, -3);
    await untouched();
  });

  it("stores a valid create as PROPOSED with the new values", async () => {
    const view = await propose(
      member,
      returning(
        wrap({
          action: "create",
          name: "Fresh landing page",
          domain: `fresh-${tag}.example`,
          category: "WEBSITE",
          status: null,
          assignee: adminEmail.toUpperCase(),
          notes: null,
        }),
      ),
    );
    expect(view).toMatchObject({
      status: "PROPOSED",
      action: "CREATE",
      before: null,
      after: { name: "Fresh landing page", status: "Active", assigneeId: "Test admin", notes: null },
    });
    expect((await stored(view.id)).input).toMatchObject({ assigneeId: admin.userId, status: "ACTIVE" });
    await untouched();
  });

  // --- Rejected model output (ERROR) -------------------------------------------------------------

  it.each([
    ["malformed JSON", '{"proposal": {"action": "upd'],
    ["empty output", ""],
    ["unknown field", wrap({ action: "archive", target: { by: "name", value: "Twin" }, organizationId: "x" })],
    ["unknown action", wrap({ action: "delete", target: { by: "name", value: "Twin" } })],
    ["out-of-enum value", wrap({ action: "update", target: { by: "name", value: "Main site" }, changes: { status: "DONE" } })],
    ["wrong types", wrap({ action: "update", target: { by: "name", value: 7 }, changes: { status: "ACTIVE" } })],
    ["more actions than allowed", { proposal: [wrap({ action: "archive", target: { by: "name", value: "Twin" } })] }],
  ])("%s → ERROR, nothing resolved", async (_label, raw) => {
    const view = await propose(admin, returning(raw));
    expect(view).toMatchObject({ status: "ERROR", action: null, assetId: null, problem: ASSISTANT_MESSAGES.invalidOutput });
    expect(await stored(view.id)).toMatchObject({ status: "ERROR", errorCode: "MODEL_INVALID_OUTPUT", model: "fake-model" });
    await untouched();
  });

  it.each([
    ["MODEL_REFUSED", "can't help with that"],
    ["MODEL_EMPTY", "couldn't be used"],
    ["MODEL_TIMEOUT", "took too long"],
    ["MODEL_ERROR", "couldn't answer"],
  ] as const)("a %s model failure → ERROR with a plain message", async (code, text) => {
    const view = await propose(admin, failing(code));
    expect(view.status).toBe("ERROR");
    expect(view.problem).toContain(text);
    expect(await stored(view.id)).toMatchObject({ errorCode: code, inputTokens: 120 });
  });

  // --- Resolution and permissions (BLOCKED) ------------------------------------------------------

  const blockedBy = async (ctx: OrgContext, proposal: unknown) => {
    const view = await propose(ctx, returning(wrap(proposal)));
    expect(view.status).toBe("BLOCKED");
    expect((await stored(view.id)).status).toBe("BLOCKED");
    await untouched();
    return view;
  };

  it("another org's asset (by domain) behaves as not found", async () => {
    const view = await blockedBy(admin, { action: "archive", target: { by: "domain", value: `other-${tag}.example` } });
    expect(view.problem).toBe(`No asset in this workspace uses the domain other-${tag}.example.`);
    expect(view.assetId).toBeNull();
  });

  it("another org's asset (by name) behaves as not found", async () => {
    const view = await blockedBy(admin, { action: "archive", target: { by: "name", value: "Other org site" } });
    expect(view.problem).toBe(`No asset in this workspace is named "Other org site".`);
  });

  it("another org's member (by email) behaves as not found", async () => {
    const view = await blockedBy(admin, {
      action: "update",
      target: { by: "name", value: "Main site" },
      changes: { assignee: otherEmail },
    });
    expect(view.problem).toBe(`No one in this workspace matches "${otherEmail}". Ask again using their email.`);
  });

  it("an ambiguous asset name lists the candidates and asks for the domain", async () => {
    const view = await blockedBy(admin, { action: "archive", target: { by: "name", value: "twin" } });
    expect(view.problem).toContain(`twin1-${tag}.example`);
    expect(view.problem).toContain(`twin2-${tag}.example`);
    expect(view.problem).toContain("Ask again using the asset's domain.");
  });

  it("an ambiguous person lists the candidates and asks for the email", async () => {
    const view = await blockedBy(admin, {
      action: "update",
      target: { by: "name", value: "Main site" },
      changes: { assignee: "Test" },
    });
    expect(view.problem).toContain(adminEmail);
    expect(view.problem).toContain("Ask again using their email.");
  });

  it("MEMBER + archive is refused with the plain message", async () => {
    const view = await blockedBy(member, { action: "archive", target: { by: "name", value: "Second site" } });
    expect(view).toMatchObject({ action: "ARCHIVE", problem: ASSET_MESSAGES.forbiddenArchive });
  });

  it("MEMBER + restore is refused with the plain message", async () => {
    const view = await blockedBy(member, { action: "restore", target: { by: "name", value: "Old campaign" } });
    expect(view.problem).toBe(ASSET_MESSAGES.forbiddenRestore);
  });

  it("editing an archived asset is refused", async () => {
    const view = await blockedBy(admin, {
      action: "update",
      target: { by: "domain", value: `old-${tag}.example` },
      changes: { status: "ACTIVE" },
    });
    expect(view.problem).toBe(`"Old campaign" is archived and can't be edited. An admin can restore it first.`);
  });

  it("a create whose domain belongs to an archived asset is refused with the forms' message", async () => {
    const view = await blockedBy(admin, {
      action: "create",
      name: "Reused",
      domain: `www.old-${tag}.example`,
      category: "DOMAIN",
      status: null,
      assignee: null,
      notes: null,
    });
    expect(view.problem).toBe(ASSET_MESSAGES.domainTakenArchived);
  });

  it("an update to a domain another asset uses is refused", async () => {
    const view = await blockedBy(admin, {
      action: "update",
      target: { by: "name", value: "Main site" },
      changes: { domain: `second-${tag}.example` },
    });
    expect(view.problem).toBe(ASSET_MESSAGES.domainTaken);
  });

  it("field rules come from assetInputSchema (name too long)", async () => {
    const view = await blockedBy(admin, {
      action: "update",
      target: { by: "name", value: "Main site" },
      changes: { name: "x".repeat(121) },
    });
    expect(view.problem).toBe("Name must be 120 characters or fewer.");
  });

  it("an update that changes nothing is refused", async () => {
    const view = await blockedBy(admin, {
      action: "update",
      target: { by: "name", value: "Main site" },
      changes: { name: "Main site" },
    });
    expect(view.problem).toBe(ASSISTANT_MESSAGES.nothingToChange);
  });

  it("restoring an active asset is refused", async () => {
    const view = await blockedBy(admin, { action: "restore", target: { by: "name", value: "Main site" } });
    expect(view.problem).toBe(`"Main site" isn't archived, so there is nothing to restore.`);
  });

  it("'none' is stored as BLOCKED with the model's reason as plain text", async () => {
    const view = await blockedBy(admin, { action: "none", reason: "That is a question." });
    expect(view).toMatchObject({ action: "NONE", problem: `${ASSISTANT_MESSAGES.noAction} That is a question.` });
  });

  // --- Entry checks: nothing stored, model not called -------------------------------------------

  const proposalCount = () => testDb.assistantProposal.count({ where: { organizationId: admin.organizationId } });

  it("a request that is too long is refused before the model is called", async () => {
    const client = returning(wrap({ action: "none", reason: "x" }));
    const before = await proposalCount();
    const result = await proposeAssistantAction(admin, "x".repeat(501), client);
    expect(result).toMatchObject({ ok: false, code: "VALIDATION", message: "Keep the request to 500 characters or fewer." });
    expect(client.calls).toBe(0);
    expect(await proposalCount()).toBe(before);
  });

  it("when the feature flag is off nothing is stored and the model is not called", async () => {
    vi.stubEnv("ASSISTANT_ENABLED", "false");
    const client = returning(wrap({ action: "none", reason: "x" }));
    const before = await proposalCount();
    expect(await proposeAssistantAction(admin, "hello", client)).toMatchObject({
      ok: false,
      code: "FORBIDDEN",
      message: ASSISTANT_MESSAGES.disabled,
    });
    expect(client.calls).toBe(0);
    expect(await proposalCount()).toBe(before);
  });

  it("server logs carry the proposal id and code, never the request text", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    try {
      const secretText = "Mark the-secret-request-text.example as active";
      const view = await propose(admin, failing("MODEL_TIMEOUT"), secretText);
      expect(warn).toHaveBeenCalledWith(`[assistant.propose] proposal=${view.id} code=MODEL_TIMEOUT`);

      const refused = await proposeAssistantAction(admin, secretText, failing("MODEL_ERROR"), {
        caps: { perUser: 0, global: 1_000_000 },
      });
      expect(refused.ok).toBe(false);
      expect(warn).toHaveBeenLastCalledWith(expect.stringMatching(/^\[assistant\.propose\] proposal=\w+ code=DAILY_LIMIT_USER$/));

      for (const [line] of warn.mock.calls) expect(String(line)).not.toContain("secret-request-text");
    } finally {
      warn.mockRestore();
    }
  });

  it("an unexpected error marks the request ERROR and is rethrown", async () => {
    const boom: ModelClient = {
      propose: async () => {
        throw new Error("boom");
      },
    };
    await expect(proposeAssistantAction(admin, "unique boom request", boom)).rejects.toThrow("boom");
    const row = await testDb.assistantProposal.findFirstOrThrow({
      where: { organizationId: admin.organizationId, requestText: "unique boom request" },
    });
    expect(row).toMatchObject({ status: "ERROR", errorCode: "UNEXPECTED" });
  });

  // --- Daily caps (Task 4.4): counted before the model call --------------------------------------

  describe("daily caps", () => {
    const none = () => returning(wrap({ action: "none", reason: "x" }));
    const userRows = (ctx: OrgContext) =>
      testDb.assistantProposal.findMany({ where: { createdById: ctx.userId }, orderBy: { createdAt: "asc" } });
    let n = 0;
    const freshMember = () => addMember(tag, `capped-${++n}`, admin, "MEMBER");

    it("refuses the request after the per-user cap, logs it and doesn't call the model", async () => {
      const user = await freshMember();
      const caps = { perUser: 2, global: 1_000_000 };
      for (let i = 0; i < 2; i += 1) {
        expect((await proposeAssistantAction(user, "a request", none(), { caps })).ok).toBe(true);
      }

      const client = none();
      const refused = await proposeAssistantAction(user, "over the limit", client, { caps });
      expect(refused).toMatchObject({ ok: false, code: "FORBIDDEN", message: ASSISTANT_MESSAGES.userLimit });
      expect(client.calls).toBe(0);

      const rows = await userRows(user);
      expect(rows).toHaveLength(3);
      expect(rows[2]).toMatchObject({
        status: "ERROR",
        errorCode: "DAILY_LIMIT_USER",
        requestText: "over the limit",
        problem: ASSISTANT_MESSAGES.userLimit,
        model: null,
        organizationId: admin.organizationId,
      });
    });

    it("doesn't count refused requests: the user stays refused, other users are unaffected", async () => {
      const user = await freshMember();
      const caps = { perUser: 1, global: 1_000_000 };
      await proposeAssistantAction(user, "first", none(), { caps });
      for (let i = 0; i < 3; i += 1) {
        expect(await proposeAssistantAction(user, "again", none(), { caps })).toMatchObject({ ok: false });
      }
      expect((await userRows(user)).filter((row) => row.errorCode === "DAILY_LIMIT_USER")).toHaveLength(3);

      // Raising the cap by one lets exactly one more through: the 3 refused rows were not counted.
      expect((await proposeAssistantAction(user, "now allowed", none(), { caps: { ...caps, perUser: 2 } })).ok).toBe(
        true,
      );

      const someoneElse = await freshMember();
      expect((await proposeAssistantAction(someoneElse, "first", none(), { caps })).ok).toBe(true);
    });

    it("refuses everyone once the global cap is reached", async () => {
      const user = await freshMember();
      await proposeAssistantAction(admin, "makes sure today has a row", none());
      const client = none();
      const refused = await proposeAssistantAction(user, "a request", client, { caps: { perUser: 1_000, global: 1 } });
      expect(refused).toMatchObject({ ok: false, code: "FORBIDDEN", message: ASSISTANT_MESSAGES.globalLimit });
      expect(client.calls).toBe(0);
      expect((await userRows(user))[0]).toMatchObject({ status: "ERROR", errorCode: "DAILY_LIMIT_GLOBAL" });
    });

    it("counts per UTC day: yesterday's requests don't count, and the cap resets at midnight UTC", async () => {
      const user = await freshMember();
      const caps = { perUser: 1, global: 1_000_000 };
      const yesterday = new Date(startOfUtcDay(new Date()).getTime() - 60_000);
      await testDb.assistantProposal.create({
        data: {
          organizationId: user.organizationId,
          createdById: user.userId,
          requestText: "yesterday",
          status: "BLOCKED",
          expiresAt: yesterday,
          createdAt: yesterday,
        },
      });
      expect((await proposeAssistantAction(user, "today", none(), { caps })).ok).toBe(true);
      expect(await proposeAssistantAction(user, "today again", none(), { caps })).toMatchObject({ ok: false });

      const tomorrow = new Date(startOfUtcDay(new Date()).getTime() + 24 * 60 * 60_000 + 60_000);
      expect((await proposeAssistantAction(user, "tomorrow", none(), { caps, now: tomorrow })).ok).toBe(true);
    });

    it("the flag and request checks run first: nothing is logged for them", async () => {
      const user = await freshMember();
      vi.stubEnv("ASSISTANT_ENABLED", "false");
      await proposeAssistantAction(user, "a request", none(), { caps: { perUser: 0, global: 0 } });
      vi.stubEnv("ASSISTANT_ENABLED", "true");
      await proposeAssistantAction(user, "", none(), { caps: { perUser: 0, global: 0 } });
      expect(await userRows(user)).toHaveLength(0);
    });

    it("caps default to 20 per user and 200 global; the env overrides them, bad values keep the default", () => {
      expect(DAILY_CAPS).toEqual({ perUser: 20, global: 200 });
      vi.stubEnv("ASSISTANT_DAILY_USER_CAP", "");
      vi.stubEnv("ASSISTANT_DAILY_GLOBAL_CAP", "");
      expect(dailyCaps()).toEqual({ perUser: 20, global: 200 });
      vi.stubEnv("ASSISTANT_DAILY_USER_CAP", "5");
      vi.stubEnv("ASSISTANT_DAILY_GLOBAL_CAP", "-1");
      expect(dailyCaps()).toEqual({ perUser: 5, global: 200 });
      vi.stubEnv("ASSISTANT_DAILY_USER_CAP", "lots");
      vi.stubEnv("ASSISTANT_DAILY_GLOBAL_CAP", "1e3");
      expect(dailyCaps()).toEqual({ perUser: 20, global: 200 });
      vi.stubEnv("ASSISTANT_DAILY_USER_CAP", "1000000");
      vi.stubEnv("ASSISTANT_DAILY_GLOBAL_CAP", "1000000");
    });

    it("startOfUtcDay is midnight UTC", () => {
      expect(startOfUtcDay(new Date("2026-12-08T23:59:59.999-05:00")).toISOString()).toBe("2026-12-09T00:00:00.000Z");
    });
  });

  it("all proposals belong to the caller's organization", async () => {
    expect(await testDb.assistantProposal.count({ where: { organizationId: other.organizationId } })).toBe(0);
    await untouched();
  });
});
