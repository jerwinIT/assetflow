import "server-only";

import { db } from "../client";

// Identity-level, like sign-in-attempt.repo: the sign-up cap (Task 5.2) runs before anyone is
// signed in, so it counts users across the whole app, never by organization. A number only.
export async function countUsersCreatedSince(since: Date): Promise<number> {
  return db.user.count({ where: { createdAt: { gte: since } } });
}
