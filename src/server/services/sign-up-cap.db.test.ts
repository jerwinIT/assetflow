import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { startOfUtcDay } from "@/lib/utc-day";
import { cleanupRun, createRunTag, createUser, testDb } from "@/server/db/testing/fixtures";

import { isSignUpCapReached } from "./sign-up-cap";

// Task 5.2: the sign-up cap counts users created since midnight UTC, against the TEST database.
// The database is shared, so each case compares with the real count rather than a fixed number.
describe("isSignUpCapReached", () => {
  const tag = createRunTag();
  const now = new Date();
  const todaysUsers = () => testDb.user.count({ where: { createdAt: { gte: startOfUtcDay(now) } } });

  beforeAll(async () => {
    await createUser(tag, "today");
    // Created just before midnight UTC: belongs to yesterday's count.
    const yesterday = await createUser(tag, "yesterday");
    await testDb.user.update({
      where: { id: yesterday.id },
      data: { createdAt: new Date(startOfUtcDay(now).getTime() - 60_000) },
    });
  });

  afterAll(async () => {
    await cleanupRun(tag);
  });

  it("is reached when today's sign-ups equal the cap", async () => {
    const count = await todaysUsers();
    expect(count).toBeGreaterThanOrEqual(1);
    expect(await isSignUpCapReached(count, now)).toBe(true);
    expect(await isSignUpCapReached(count - 1, now)).toBe(true);
  });

  it("is not reached below the cap, and yesterday's users don't count", async () => {
    const count = await todaysUsers();
    expect(await isSignUpCapReached(count + 1, now)).toBe(false);
  });

  it("a cap of 0 closes sign-up", async () => {
    expect(await isSignUpCapReached(0, now)).toBe(true);
  });

  it("on the previous UTC day, the user created at 23:59 counts toward that day", async () => {
    const lateYesterday = new Date(startOfUtcDay(now).getTime() - 30_000);
    const sinceYesterday = await testDb.user.count({ where: { createdAt: { gte: startOfUtcDay(lateYesterday) } } });
    expect(sinceYesterday).toBeGreaterThan(await todaysUsers());
    expect(await isSignUpCapReached(sinceYesterday + 1, lateYesterday)).toBe(false);
  });
});
