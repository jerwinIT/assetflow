import { spawnSync } from "node:child_process";

import { loadTestDatabaseEnv } from "../setup/test-env";

// Seeds the TEST database before the e2e run (Task 3.4), so the main-journey spec can sign in as a
// seeded user. The seed resets only its own organizations and users; the other specs create their
// own workspaces and are unaffected. loadTestDatabaseEnv() refuses to run against dev.
export default function globalSetup() {
  const result = spawnSync(process.execPath, ["prisma/seed.ts"], {
    env: { ...process.env, ...loadTestDatabaseEnv() },
    stdio: "inherit",
  });
  if (result.status !== 0) throw new Error("E2E setup: seeding the test database failed (see output above).");
}
