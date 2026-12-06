import { randomUUID } from "node:crypto";

import pg from "pg";

import { loadTestDatabaseEnv } from "../setup/test-env";

// Direct TEST-database access for e2e setup that has no UI in the MVP. There are no invitations,
// so a second member is added by inserting a Membership row, as seed data would. Uses `pg` because
// the Prisma client modules import `server-only` and are reserved for src/server/db (ESLint).
// loadTestDatabaseEnv() refuses to run without .env.test.local (or CI secrets) or against dev.

export async function addMemberToAdminsWorkspace(memberEmail: string, adminEmail: string) {
  const client = new pg.Client({ connectionString: loadTestDatabaseEnv().DATABASE_URL });
  await client.connect();
  try {
    const result = await client.query(
      `INSERT INTO "Membership" ("id", "userId", "organizationId", "role")
       SELECT $1, member."id", m."organizationId", 'MEMBER'::"Role"
       FROM "user" member, "Membership" m
       JOIN "user" admin ON admin."id" = m."userId"
       WHERE member."email" = $2 AND admin."email" = $3 AND m."role" = 'ADMIN'::"Role"`,
      [`e2e-${randomUUID()}`, memberEmail, adminEmail],
    );
    if (result.rowCount !== 1) throw new Error(`Expected to add 1 membership, added ${result.rowCount}.`);
  } finally {
    await client.end();
  }
}
