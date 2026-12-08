import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import { assetInputSchema } from "@/lib/validation/asset";
import type { ModelClient } from "@/server/ai/model-client";
import type { OrgContext } from "@/server/context";
import { addMember, cleanupRun, createOrgWithMember, createRunTag, testDb } from "@/server/db/testing/fixtures";

import { archiveAsset, createAsset, getAssetHistory, MESSAGES as ASSET_MESSAGES, updateAsset } from "./asset.service";
import { cancelAssistantProposal, confirmAssistantProposal, CONFIRM_MESSAGES } from "./assistant-confirm.service";
import { proposeAssistantAction } from "./assistant.service";

// Task 4.3: confirm and cancel against the TEST database, with fake model clients. Confirm runs
// once only, for the requester only, inside their organization, before expiry, with can() checked
// again and the stale-data rule applied; the change and its history come from the asset service.

const usage = { model: "fake-model", inputTokens: 100, outputTokens: 20, latencyMs: 5 };
const returning = (proposal: unknown): ModelClient => ({
  propose: async () => ({ ok: true, raw: { proposal }, usage }),
});

const input = (name: string, domain: string) =>
  assetInputSchema.parse({ name, domain, category: "WEBSITE", status: "ACTIVE", assigneeId: "", notes: "" });

describe("confirmAssistantProposal / cancelAssistantProposal", () => {
  const tag = createRunTag();
  let admin: OrgContext;
  let member: OrgContext;
  let other: OrgContext;
  let counter = 0;

  beforeAll(async () => {
    admin = await createOrgWithMember(tag, "admin", "ADMIN");
    member = await addMember(tag, "member", admin, "MEMBER");
    other = await createOrgWithMember(tag, "other", "ADMIN");
  });

  afterAll(async () => {
    vi.unstubAllEnvs();
    await cleanupRun(tag);
  });

  beforeEach(() => vi.stubEnv("ASSISTANT_ENABLED", "true"));

  // A fresh active asset per test, so tests don't depend on each other.
  const newAsset = async (ctx: OrgContext = admin) => {
    counter += 1;
    const domain = `site${counter}-${tag}.example`;
    const result = await createAsset(ctx, input(`Site ${counter}`, domain));
    if (!result.ok) throw new Error(result.message);
    return { id: result.data.id, domain };
  };

  const propose = async (ctx: OrgContext, proposal: unknown) => {
    const result = await proposeAssistantAction(ctx, "a request", returning(proposal));
    if (!result.ok || result.data.status !== "PROPOSED") {
      throw new Error(`expected PROPOSED, got ${JSON.stringify(result)}`);
    }
    return result.data.id;
  };

  const statusUpdate = (domain: string) => ({
    action: "update",
    target: { by: "domain", value: domain },
    changes: { status: "NEEDS_ATTENTION" },
  });
  const archive = (domain: string) => ({ action: "archive", target: { by: "domain", value: domain } });

  const proposalRow = (id: string) => testDb.assistantProposal.findUniqueOrThrow({ where: { id } });
  const assetRow = (id: string) => testDb.asset.findUniqueOrThrow({ where: { id } });
  const assistantActivities = (proposalId: string) => testDb.assetActivity.findMany({ where: { proposalId } });

  // --- Executes through the asset service ---------------------------------------------------------

  it("confirms an update: the asset changes, the activity is tagged and history says via the assistant", async () => {
    const asset = await newAsset();
    const id = await propose(admin, statusUpdate(asset.domain));

    const result = await confirmAssistantProposal(admin, id);
    expect(result).toEqual({ ok: true, data: { proposalId: id, action: "UPDATE", assetId: asset.id } });

    expect((await assetRow(asset.id)).status).toBe("NEEDS_ATTENTION");
    expect(await proposalRow(id)).toMatchObject({ status: "CONFIRMED", decidedById: admin.userId });
    const activities = await assistantActivities(id);
    expect(activities).toHaveLength(1);
    expect(activities[0]).toMatchObject({
      action: "UPDATED",
      actorId: admin.userId,
      changes: { status: { from: "ACTIVE", to: "NEEDS_ATTENTION" } },
    });

    const history = await getAssetHistory(admin, asset.id);
    expect(history.map((entry) => [entry.action, entry.viaAssistant])).toEqual([
      ["CREATED", false],
      ["UPDATED", true],
    ]);
  });

  it("confirms a create with a CREATED snapshot tagged with the proposal", async () => {
    const domain = `created-${tag}.example`;
    const id = await propose(admin, {
      action: "create",
      name: "From the assistant",
      domain,
      category: "DOMAIN",
      status: null,
      assignee: null,
      notes: null,
    });

    const result = await confirmAssistantProposal(admin, id);
    if (!result.ok) throw new Error(result.message);
    expect(result.data.action).toBe("CREATE");
    expect(await assetRow(result.data.assetId)).toMatchObject({
      name: "From the assistant",
      domain,
      category: "DOMAIN",
      status: "ACTIVE",
      organizationId: admin.organizationId,
    });
    expect(await assistantActivities(id)).toMatchObject([{ action: "CREATED", assetId: result.data.assetId }]);
  });

  it("confirms an archive and then a restore", async () => {
    const asset = await newAsset();
    const archiveId = await propose(admin, archive(asset.domain));
    expect((await confirmAssistantProposal(admin, archiveId)).ok).toBe(true);
    expect((await assetRow(asset.id)).archivedAt).not.toBeNull();
    expect(await assistantActivities(archiveId)).toMatchObject([{ action: "ARCHIVED" }]);

    const restoreId = await propose(admin, { action: "restore", target: { by: "domain", value: asset.domain } });
    expect((await confirmAssistantProposal(admin, restoreId)).ok).toBe(true);
    expect((await assetRow(asset.id)).archivedAt).toBeNull();
    expect(await assistantActivities(restoreId)).toMatchObject([{ action: "RESTORED" }]);
  });

  // --- Once only --------------------------------------------------------------------------------

  it("refuses a second confirm of the same proposal", async () => {
    const asset = await newAsset();
    const id = await propose(admin, statusUpdate(asset.domain));

    expect((await confirmAssistantProposal(admin, id)).ok).toBe(true);
    expect(await confirmAssistantProposal(admin, id)).toMatchObject({
      ok: false,
      code: "CONFLICT",
      message: CONFIRM_MESSAGES.alreadyConfirmed,
    });
    expect(await assistantActivities(id)).toHaveLength(1);
  });

  it("lets exactly one of two concurrent confirms through", async () => {
    const asset = await newAsset();
    const id = await propose(admin, statusUpdate(asset.domain));

    const results = await Promise.all([confirmAssistantProposal(admin, id), confirmAssistantProposal(admin, id)]);

    expect(results.filter((r) => r.ok)).toHaveLength(1);
    expect(results.find((r) => !r.ok)).toMatchObject({ code: "CONFLICT", message: CONFIRM_MESSAGES.alreadyConfirmed });
    expect(await assistantActivities(id)).toHaveLength(1);
    expect((await proposalRow(id)).status).toBe("CONFIRMED");
  });

  // --- Stale data ---------------------------------------------------------------------------------

  it("saves nothing when the asset was edited after the proposal, and marks it FAILED", async () => {
    const asset = await newAsset();
    const id = await propose(admin, statusUpdate(asset.domain));
    const edited = await updateAsset(admin, asset.id, { ...input("Renamed by hand", asset.domain) });
    expect(edited.ok).toBe(true);

    expect(await confirmAssistantProposal(admin, id)).toMatchObject({
      ok: false,
      code: "CONFLICT",
      message: CONFIRM_MESSAGES.stale,
    });

    expect(await assetRow(asset.id)).toMatchObject({ name: "Renamed by hand", status: "ACTIVE" });
    expect(await assistantActivities(id)).toHaveLength(0);
    expect(await proposalRow(id)).toMatchObject({ status: "FAILED", errorCode: "CONFLICT", problem: CONFIRM_MESSAGES.stale });
    // FAILED can't be retried.
    expect(await confirmAssistantProposal(admin, id)).toMatchObject({ message: CONFIRM_MESSAGES.failedEarlier });
  });

  it("saves nothing when the asset was archived after an update proposal", async () => {
    const asset = await newAsset();
    const id = await propose(admin, statusUpdate(asset.domain));
    await archiveAsset(admin, asset.id);

    expect(await confirmAssistantProposal(admin, id)).toMatchObject({ ok: false, message: CONFIRM_MESSAGES.stale });
    expect((await assetRow(asset.id)).status).toBe("ACTIVE");
  });

  it("saves nothing when a create's domain was taken after the proposal", async () => {
    const domain = `taken-later-${tag}.example`;
    const id = await propose(admin, {
      action: "create",
      name: "Late",
      domain,
      category: "WEBSITE",
      status: null,
      assignee: null,
      notes: null,
    });
    expect((await createAsset(admin, input("By hand", domain))).ok).toBe(true);

    expect(await confirmAssistantProposal(admin, id)).toMatchObject({
      ok: false,
      code: "VALIDATION",
      message: ASSET_MESSAGES.domainTaken,
    });
    expect(await testDb.asset.count({ where: { organizationId: admin.organizationId, domain } })).toBe(1);
    expect((await proposalRow(id)).status).toBe("FAILED");
  });

  // --- Permissions ------------------------------------------------------------------------------

  it("refuses an archive confirm after the requester's role changed to MEMBER", async () => {
    const asset = await newAsset();
    const id = await propose(admin, archive(asset.domain));

    // requireOrgContext() re-reads the role at confirm; this is the context it would now produce.
    await testDb.membership.update({
      where: { userId_organizationId: { userId: admin.userId, organizationId: admin.organizationId } },
      data: { role: "MEMBER" },
    });
    try {
      const demoted: OrgContext = { ...admin, role: "MEMBER" };
      expect(await confirmAssistantProposal(demoted, id)).toMatchObject({
        ok: false,
        code: "FORBIDDEN",
        message: ASSET_MESSAGES.forbiddenArchive,
      });
    } finally {
      await testDb.membership.update({
        where: { userId_organizationId: { userId: admin.userId, organizationId: admin.organizationId } },
        data: { role: "ADMIN" },
      });
    }

    expect((await assetRow(asset.id)).archivedAt).toBeNull();
    expect(await assistantActivities(id)).toHaveLength(0);
    expect((await proposalRow(id)).status).toBe("FAILED");
  });

  it("refuses confirm and cancel when the assistant is turned off", async () => {
    const asset = await newAsset();
    const id = await propose(admin, statusUpdate(asset.domain));
    vi.stubEnv("ASSISTANT_ENABLED", "false");

    expect(await confirmAssistantProposal(admin, id)).toMatchObject({ ok: false, code: "FORBIDDEN" });
    expect(await cancelAssistantProposal(admin, id)).toMatchObject({ ok: false, code: "FORBIDDEN" });
    expect((await proposalRow(id)).status).toBe("PROPOSED");
  });

  // --- Scope: other organization, other user ------------------------------------------------------

  it("treats another organization's proposal as not found and changes nothing", async () => {
    const asset = await newAsset();
    const id = await propose(admin, statusUpdate(asset.domain));

    expect(await confirmAssistantProposal(other, id)).toMatchObject({ ok: false, code: "NOT_FOUND" });
    expect(await cancelAssistantProposal(other, id)).toMatchObject({ ok: false, code: "NOT_FOUND" });
    expect((await proposalRow(id)).status).toBe("PROPOSED");
    expect((await assetRow(asset.id)).status).toBe("ACTIVE");
  });

  it("lets only the requester confirm or cancel, not another member of the same organization", async () => {
    const asset = await newAsset();
    const id = await propose(admin, statusUpdate(asset.domain));

    expect(await confirmAssistantProposal(member, id)).toMatchObject({ ok: false, code: "NOT_FOUND" });
    expect(await cancelAssistantProposal(member, id)).toMatchObject({ ok: false, code: "NOT_FOUND" });
    expect((await proposalRow(id)).status).toBe("PROPOSED");
  });

  // --- Expiry and cancel ------------------------------------------------------------------------

  it("refuses an expired proposal and leaves it unchanged", async () => {
    const asset = await newAsset();
    const id = await propose(admin, statusUpdate(asset.domain));
    const { expiresAt } = await proposalRow(id);

    expect(await confirmAssistantProposal(admin, id, new Date(expiresAt.getTime() + 1000))).toMatchObject({
      ok: false,
      message: CONFIRM_MESSAGES.expired,
    });
    expect((await assetRow(asset.id)).status).toBe("ACTIVE");
    expect((await proposalRow(id)).status).toBe("PROPOSED");
  });

  it("cancels (twice is fine) and a cancelled proposal can't be confirmed", async () => {
    const asset = await newAsset();
    const id = await propose(admin, statusUpdate(asset.domain));

    expect(await cancelAssistantProposal(admin, id)).toEqual({ ok: true, data: { proposalId: id } });
    expect(await cancelAssistantProposal(admin, id)).toEqual({ ok: true, data: { proposalId: id } });
    expect(await proposalRow(id)).toMatchObject({ status: "CANCELLED", decidedById: admin.userId });

    expect(await confirmAssistantProposal(admin, id)).toMatchObject({ ok: false, message: CONFIRM_MESSAGES.cancelled });
    expect((await assetRow(asset.id)).status).toBe("ACTIVE");
  });

  it("can't cancel a confirmed proposal", async () => {
    const asset = await newAsset();
    const id = await propose(admin, statusUpdate(asset.domain));
    expect((await confirmAssistantProposal(admin, id)).ok).toBe(true);

    expect(await cancelAssistantProposal(admin, id)).toMatchObject({ ok: false, message: CONFIRM_MESSAGES.alreadyConfirmed });
  });

  it("can't confirm a BLOCKED proposal", async () => {
    const result = await proposeAssistantAction(admin, "a request", returning(archive(`missing-${tag}.example`)));
    if (!result.ok) throw new Error(result.message);
    expect(result.data.status).toBe("BLOCKED");

    expect(await confirmAssistantProposal(admin, result.data.id)).toMatchObject({
      ok: false,
      message: CONFIRM_MESSAGES.notConfirmable,
    });
  });
});
