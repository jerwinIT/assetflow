import "server-only";

import { db } from "../client";
import { runInTransaction } from "../transaction";

// Sign-in throttle (Task 3.5). Identity-level like findMembershipForUser: it runs before anyone is
// signed in, so it is keyed by the normalized email, never by an organization. The rule itself
// (how many failures, how long) lives in src/server/services/sign-in-throttle.ts.

export async function countRecentFailures(email: string, since: Date): Promise<number> {
  return db.signInAttempt.count({ where: { email, createdAt: { gte: since } } });
}

// Records one failure and prunes this email's rows that fell out of the window.
export async function recordFailure(email: string, windowStart: Date): Promise<void> {
  await runInTransaction(async (tx) => {
    await tx.signInAttempt.deleteMany({ where: { email, createdAt: { lt: windowStart } } });
    await tx.signInAttempt.create({ data: { email } });
  });
}

// A successful sign-in starts the count again.
export async function clearFailures(email: string): Promise<void> {
  await db.signInAttempt.deleteMany({ where: { email } });
}
