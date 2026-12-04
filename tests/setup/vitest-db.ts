// Setup for the `db` Vitest project: point DATABASE_URL / DIRECT_URL at the TEST database before
// any test imports the Prisma client. Throws if .env.test.local is missing or points at dev.
import { loadTestDatabaseEnv } from "./test-env";

Object.assign(process.env, loadTestDatabaseEnv());
