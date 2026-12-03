import "server-only";

import { db } from "./client";

// Not organization data, so no OrgContext: a bare round-trip to the database.
export async function checkDatabaseConnection(): Promise<void> {
  await db.$queryRaw`SELECT 1`;
}
