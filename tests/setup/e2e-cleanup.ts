import pg from "pg";

// Removes what earlier Playwright runs left in the TEST database (Milestone 3 close-out). Every e2e
// sign-up creates a synthetic `e2e-…@assetflow.test` user and usually a workspace; nothing deleted
// them, so the test database grew on every run.
//
// What goes, in one transaction:
// - e2e users created before `olderThan`. The age limit keeps a run that is still going (say a
//   local run while CI runs) from losing its users mid-test;
// - workspaces whose members are ALL such users, with their activities, import jobs and assets
//   (those tables don't cascade from Organization), then the workspaces themselves;
// - those users' memberships, sessions and accounts (cascade), and old e2e sign-in attempts.
// What stays: seeded data and Vitest's tagged rows (their emails never start with `e2e-`), and any
// e2e user who also belongs to a workspace that stays, so no foreign key is ever left dangling.
//
// Plain SQL through `pg`: the Prisma client is reserved for src/server/db (ESLint), and this runs
// from Playwright's globalSetup. The caller passes a client connected to the TEST database.

export const E2E_EMAIL_PATTERN = "e2e-%@assetflow.test";

export type E2eCleanupResult = { users: number; organizations: number; assets: number };

export async function cleanUpOldE2eData(client: pg.Client, olderThan: Date): Promise<E2eCleanupResult> {
  await client.query("BEGIN");
  try {
    const candidates = await ids(
      client,
      `SELECT "id" FROM "user" WHERE "email" LIKE $1 AND "createdAt" < $2`,
      [E2E_EMAIL_PATTERN, olderThan],
    );

    // Workspaces with at least one member, every one of them a candidate.
    const orgs = await ids(
      client,
      `SELECT o."id" FROM "Organization" o
       WHERE EXISTS (SELECT 1 FROM "Membership" m WHERE m."organizationId" = o."id")
         AND NOT EXISTS (
           SELECT 1 FROM "Membership" m
           WHERE m."organizationId" = o."id" AND NOT (m."userId" = ANY($1::text[]))
         )`,
      [candidates],
    );

    // Candidates who also belong to a workspace that stays are kept.
    const users = await ids(
      client,
      `SELECT u."id" FROM "user" u
       WHERE u."id" = ANY($1::text[])
         AND NOT EXISTS (
           SELECT 1 FROM "Membership" m
           WHERE m."userId" = u."id" AND NOT (m."organizationId" = ANY($2::text[]))
         )`,
      [candidates, orgs],
    );

    await client.query(`DELETE FROM "AssetActivity" WHERE "organizationId" = ANY($1::text[])`, [orgs]);
    await client.query(`DELETE FROM "ImportJob" WHERE "organizationId" = ANY($1::text[])`, [orgs]);
    await client.query(`DELETE FROM "AssistantProposal" WHERE "organizationId" = ANY($1::text[])`, [orgs]);
    const assets = await client.query(`DELETE FROM "Asset" WHERE "organizationId" = ANY($1::text[])`, [orgs]);
    await client.query(`DELETE FROM "Organization" WHERE "id" = ANY($1::text[])`, [orgs]); // memberships cascade
    await client.query(`DELETE FROM "SignInAttempt" WHERE "email" LIKE $1 AND "createdAt" < $2`, [
      E2E_EMAIL_PATTERN,
      olderThan,
    ]);
    await client.query(`DELETE FROM "user" WHERE "id" = ANY($1::text[])`, [users]); // sessions, accounts cascade

    await client.query("COMMIT");
    return { users: users.length, organizations: orgs.length, assets: assets.rowCount ?? 0 };
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  }
}

async function ids(client: pg.Client, sql: string, params: unknown[]): Promise<string[]> {
  const result = await client.query<{ id: string }>(sql, params);
  return result.rows.map((row) => row.id);
}
