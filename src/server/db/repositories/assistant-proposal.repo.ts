import "server-only";

import type { OrgContext } from "@/server/context";

import { db } from "../client";
import type { AssistantAction, AssistantProposalStatus } from "../generated/prisma/enums";
import type { DbClient } from "../transaction";

// Display values for old → new, keyed by field ("name", "status", "assigneeId", "archived"…).
export type ProposalValues = Record<string, string | null>;

// What the propose step writes when it finishes (PENDING → PROPOSED / BLOCKED / ERROR).
export type ProposalOutcome = {
  status: Extract<AssistantProposalStatus, "PROPOSED" | "BLOCKED" | "ERROR">;
  action?: AssistantAction | null;
  assetId?: string | null;
  assetUpdatedAt?: Date | null;
  input?: Record<string, string | null> | null;
  before?: ProposalValues | null;
  after?: ProposalValues | null;
  problem?: string | null;
  errorCode?: string | null;
  model?: string | null;
  inputTokens?: number | null;
  outputTokens?: number | null;
  latencyMs?: number | null;
};

const PROPOSAL_TTL_MS = 15 * 60 * 1000;

// Requests refused by a daily cap (Task 4.4). They are logged like any request but never count
// toward a cap, so retrying after the limit can't push the global count up.
export const DAILY_LIMIT_CODES = ["DAILY_LIMIT_USER", "DAILY_LIMIT_GLOBAL"] as const;
export type DailyLimitCode = (typeof DAILY_LIMIT_CODES)[number];

// Rows that count toward a cap: every request that reached the model step (errors included).
// errorCode is nullable, and SQL `NOT IN` drops NULLs, hence the OR.
const countsTowardCap = { OR: [{ errorCode: null }, { errorCode: { notIn: [...DAILY_LIMIT_CODES] } }] };

// Organization-scoped assistant proposals. organizationId and createdById come from ctx only;
// another organization's proposal behaves like a missing one (null).
export function assistantProposalRepo(ctx: OrgContext, client: DbClient = db) {
  const scope = { organizationId: ctx.organizationId };

  return {
    // Inserted BEFORE the model call: the request log and what the daily caps count.
    createPending: (requestText: string, now: Date = new Date()) =>
      client.assistantProposal.create({
        data: {
          requestText,
          expiresAt: new Date(now.getTime() + PROPOSAL_TTL_MS),
          createdById: ctx.userId,
          ...scope,
        },
        select: { id: true, expiresAt: true },
      }),

    // A request refused by a daily cap: logged as ERROR with its code, the model never called.
    createRefused: (requestText: string, errorCode: DailyLimitCode, problem: string, now: Date = new Date()) =>
      client.assistantProposal.create({
        data: {
          requestText,
          status: "ERROR",
          errorCode,
          problem,
          expiresAt: now,
          createdById: ctx.userId,
          ...scope,
        },
        select: { id: true },
      }),

    // This user's requests since `since` (per-user daily cap; index [createdById, createdAt]). Keyed
    // by the user, not the organization: the cap is per person.
    countByUserSince: (since: Date) =>
      client.assistantProposal.count({
        where: { createdById: ctx.userId, createdAt: { gte: since }, ...countsTowardCap },
      }),

    // PENDING → outcome. Only this user's PENDING row in this organization can be finished.
    finish: async (id: string, outcome: ProposalOutcome) =>
      (
        await client.assistantProposal.updateMany({
          where: { id, status: "PENDING", createdById: ctx.userId, ...scope },
          data: {
            ...outcome,
            input: outcome.input ?? undefined,
            before: outcome.before ?? undefined,
            after: outcome.after ?? undefined,
          },
        })
      ).count === 1,

    findById: (id: string) => client.assistantProposal.findFirst({ where: { id, ...scope } }),

    // Confirm (Task 4.3): PROPOSED → CONFIRMED, once only. Only the requester, inside this
    // organization, before expiresAt. Run inside the confirm's transaction: the row lock makes a
    // concurrent confirm wait, then find nothing to claim (the change it would make rolls back with
    // this transaction if the asset write fails).
    claim: async (id: string, now: Date = new Date()) =>
      (
        await client.assistantProposal.updateMany({
          where: { id, status: "PROPOSED", createdById: ctx.userId, expiresAt: { gt: now }, ...scope },
          data: { status: "CONFIRMED", decidedById: ctx.userId, decidedAt: now },
        })
      ).count === 1,

    // PROPOSED → CANCELLED, by the requester only.
    cancel: async (id: string, now: Date = new Date()) =>
      (
        await client.assistantProposal.updateMany({
          where: { id, status: "PROPOSED", createdById: ctx.userId, ...scope },
          data: { status: "CANCELLED", decidedById: ctx.userId, decidedAt: now },
        })
      ).count === 1,

    // PROPOSED → FAILED after a confirm that saved nothing (stale asset, permission, validation).
    markFailed: async (id: string, failure: { errorCode: string; problem: string }, now: Date = new Date()) =>
      (
        await client.assistantProposal.updateMany({
          where: { id, status: "PROPOSED", createdById: ctx.userId, ...scope },
          data: { status: "FAILED", ...failure, decidedById: ctx.userId, decidedAt: now },
        })
      ).count === 1,
  };
}

// The ONE deliberately unscoped read of this table: the global daily cap counts every
// organization's requests (index [createdAt]). It returns a number only, never rows, and takes no
// input from the client.
export function assistantUsageRepo(client: DbClient = db) {
  return {
    countAllSince: (since: Date) =>
      client.assistantProposal.count({ where: { createdAt: { gte: since }, ...countsTowardCap } }),
  };
}
