import "server-only";

import { clearFailures, countRecentFailures, recordFailure } from "@/server/db/repositories/sign-in-attempt.repo";

// Sign-in throttle (Task 3.5, CLAUDE.md → Decisions). Better Auth's own rate limiter only runs in
// its HTTP handler, which this app keeps closed; the sign-in Server Action calls auth.api directly,
// so it needs this check. Rule: after MAX_FAILURES wrong passwords for one email within WINDOW_MS,
// further sign-ins for that email are refused (without calling Better Auth) until the oldest
// failure leaves the window. Keyed by email only: simple and predictable, at the cost that someone
// can temporarily lock a known email out (acceptable for the MVP; recorded in the Parking Lot).
// Concurrent attempts can exceed the limit by a few; the window still bounds guessing.
export const SIGN_IN_MAX_FAILURES = 5;
export const SIGN_IN_WINDOW_MS = 15 * 60 * 1000;

export const THROTTLED_MESSAGE = "Too many failed sign-in attempts. Wait 15 minutes and try again.";

function windowStart(now: Date) {
  return new Date(now.getTime() - SIGN_IN_WINDOW_MS);
}

export async function isSignInThrottled(email: string, now = new Date()): Promise<boolean> {
  return (await countRecentFailures(email, windowStart(now))) >= SIGN_IN_MAX_FAILURES;
}

export async function recordSignInFailure(email: string, now = new Date()): Promise<void> {
  await recordFailure(email, windowStart(now));
}

export async function clearSignInFailures(email: string): Promise<void> {
  await clearFailures(email);
}
