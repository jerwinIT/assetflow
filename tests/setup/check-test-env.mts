// Run before `db:migrate:test`: fails (exit 1) unless .env.test.local exists and points at a
// different database than .env. Prints no connection values.
import { loadTestDatabaseEnv } from "./test-env.ts";

try {
  loadTestDatabaseEnv();
  console.log("Test env OK: using the separate test database.");
} catch (error) {
  console.error(error instanceof Error ? error.message : "Test env check failed.");
  process.exit(1);
}
