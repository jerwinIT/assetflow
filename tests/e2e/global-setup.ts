import { spawnSync } from "node:child_process";

import pg from "pg";

import { cleanUpOldE2eData } from "../setup/e2e-cleanup";
import { loadTestDatabaseEnv } from "../setup/test-env";

// Users from runs older than this are removed; a run still in progress is never this old.
const E2E_DATA_MAX_AGE_MS = 60 * 60 * 1000;

// Prepares the TEST database before the e2e run. loadTestDatabaseEnv() refuses to run against dev.
// 1. Seeds it (Task 3.4), so the main-journey spec can sign in as a seeded user. The seed resets
//    only its own organizations and users; the other specs create their own workspaces.
// 2. Removes users and workspaces that earlier runs' sign-ups left behind (tests/setup/e2e-cleanup.ts).
//    Housekeeping only: a failure is reported but doesn't stop the run.
export default async function globalSetup() {
  const env = loadTestDatabaseEnv();

  const result = spawnSync(process.execPath, ["prisma/seed.ts"], {
    env: { ...process.env, ...env },
    stdio: "inherit",
  });
  if (result.status !== 0) throw new Error("E2E setup: seeding the test database failed (see output above).");

  const client = new pg.Client({ connectionString: env.DATABASE_URL });
  try {
    await client.connect();
    const removed = await cleanUpOldE2eData(client, new Date(Date.now() - E2E_DATA_MAX_AGE_MS));
    console.log(
      `Removed ${removed.users} old e2e users, ${removed.organizations} workspaces and ${removed.assets} assets.`,
    );
  } catch (error) {
    console.warn("E2E setup: cleaning up old e2e data failed; continuing.", error);
  } finally {
    await client.end().catch(() => {});
  }
}
