import "server-only";

import { startOfUtcDay } from "@/lib/utc-day";
import { countUsersCreatedSince } from "@/server/db/repositories/user.repo";

// Sign-up cap for the public demo (Task 5.2, CLAUDE.md → Decisions): at most SIGN_UP_DAILY_CAP new
// accounts per UTC day across the whole app, counted from user.createdAt (no extra table). Checked
// before Better Auth is called, so a refused sign-up creates nothing. Global, not per IP: someone
// can use up the day's sign-ups (accepted; IP limits are parked). Concurrent sign-ups can overshoot
// by the number in flight (accepted). SIGN_UP_DAILY_CAP (server env, digits only) overrides the
// default; only the test setups raise it, since tests share one test database. 0 closes sign-up.
export const SIGN_UP_DAILY_CAP_DEFAULT = 50;

export const SIGN_UP_CAP_MESSAGE =
  "Sign-ups for this demo are closed for today. Please try again after midnight UTC.";

export function signUpDailyCap(): number {
  const value = process.env.SIGN_UP_DAILY_CAP;
  return value && /^\d{1,9}$/.test(value) ? Number(value) : SIGN_UP_DAILY_CAP_DEFAULT;
}

export async function isSignUpCapReached(cap = signUpDailyCap(), now = new Date()): Promise<boolean> {
  return (await countUsersCreatedSince(startOfUtcDay(now))) >= cap;
}
