// Setup for the `db` Vitest project: point DATABASE_URL / DIRECT_URL at the TEST database before
// any test imports the Prisma client. Throws if .env.test.local is missing or points at dev.
import { loadTestDatabaseEnv } from "./test-env";

Object.assign(process.env, loadTestDatabaseEnv());

// The assistant's daily caps count every request in the shared test database, across runs; tests
// that check the caps pass their own small ones.
process.env.ASSISTANT_DAILY_USER_CAP = "1000000";
process.env.ASSISTANT_DAILY_GLOBAL_CAP = "1000000";
// Same for the daily sign-up cap (Task 5.2): every test run creates users in the shared database.
process.env.SIGN_UP_DAILY_CAP = "1000000";
