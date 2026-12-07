import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { createRunTag, testDb as db } from "@/server/db/testing/fixtures";

import {
  clearSignInFailures,
  isSignInThrottled,
  recordSignInFailure,
  SIGN_IN_MAX_FAILURES,
  SIGN_IN_WINDOW_MS,
} from "./sign-in-throttle";

// Sign-in throttle (Task 3.5) against the TEST database. Emails are tagged per run.
const tag = createRunTag();
const emailFor = (label: string) => `${tag}-${label}@assetflow.test`;

// The first query in a fresh worker pays for the Prisma client's startup and the first connection.
// recordFailure() is an interactive transaction, whose 2 s wait for a connection that cold start
// could exceed (seen in full runs); warm up outside a transaction first.
beforeAll(async () => {
  await db.$queryRaw`SELECT 1`;
});

afterAll(async () => {
  await db.signInAttempt.deleteMany({ where: { email: { startsWith: `${tag}-` } } });
});

async function fail(email: string, times: number, at = new Date()) {
  for (let i = 0; i < times; i++) await recordSignInFailure(email, at);
}

describe("sign-in throttle", () => {
  it(`allows ${SIGN_IN_MAX_FAILURES - 1} failures, then throttles at ${SIGN_IN_MAX_FAILURES}`, async () => {
    const email = emailFor("limit");
    await fail(email, SIGN_IN_MAX_FAILURES - 1);
    expect(await isSignInThrottled(email)).toBe(false);
    await fail(email, 1);
    expect(await isSignInThrottled(email)).toBe(true);
  });

  it("counts each email separately", async () => {
    await fail(emailFor("noisy"), SIGN_IN_MAX_FAILURES);
    expect(await isSignInThrottled(emailFor("quiet"))).toBe(false);
  });

  it("lets failures older than the window expire", async () => {
    const email = emailFor("window");
    await fail(email, SIGN_IN_MAX_FAILURES);
    const later = new Date(Date.now() + SIGN_IN_WINDOW_MS + 1000);
    expect(await isSignInThrottled(email, later)).toBe(false);
  });

  it("prunes this email's expired rows when a new failure is recorded", async () => {
    const email = emailFor("prune");
    await db.signInAttempt.create({ data: { email, createdAt: new Date(Date.now() - SIGN_IN_WINDOW_MS * 2) } });
    await recordSignInFailure(email);
    expect(await db.signInAttempt.count({ where: { email } })).toBe(1);
  });

  it("starts again after a successful sign-in", async () => {
    const email = emailFor("reset");
    await fail(email, SIGN_IN_MAX_FAILURES);
    await clearSignInFailures(email);
    expect(await isSignInThrottled(email)).toBe(false);
  });
});
