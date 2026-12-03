// Loads the TEST database settings for automated tests, and refuses to run against dev.
//
// Locally: values come ONLY from `.env.test.local` (gitignored; the separate assetflow-test
// Supabase project). We deliberately do not use Next.js's env loading here, because with
// NODE_ENV=test it falls back to `.env` (the dev database) when the test file is missing.
// In CI: `.env.test.local` does not exist; DATABASE_URL / DIRECT_URL come from GitHub secrets.
//
// Never log the values: errors name the variable or file only.
import fs from "node:fs";
import path from "node:path";

import { parse } from "dotenv";

const TEST_ENV_FILE = ".env.test.local";
const DEV_ENV_FILE = ".env";
const KEYS = ["DATABASE_URL", "DIRECT_URL"] as const;

export type TestDatabaseEnv = Record<(typeof KEYS)[number], string>;

function readEnvFile(file: string): Record<string, string> | null {
  const full = path.resolve(process.cwd(), file);
  return fs.existsSync(full) ? parse(fs.readFileSync(full)) : null;
}

// Identifies a database without exposing credentials: host + port + user (Supabase pooler users
// look like `postgres.<project-ref>`, so this differs between the dev and test projects).
function databaseIdentity(url: string): string {
  try {
    const u = new URL(url);
    return `${u.username}@${u.hostname}:${u.port}${u.pathname}`;
  } catch {
    throw new Error("Test env: a database URL is not a valid URL (value not shown).");
  }
}

export function loadTestDatabaseEnv(): TestDatabaseEnv {
  const fromFile = readEnvFile(TEST_ENV_FILE);
  const isCI = process.env.CI === "true";

  if (!fromFile && !isCI) {
    throw new Error(
      `Test env: ${TEST_ENV_FILE} not found. Create it with the assetflow-test project's ` +
        `DATABASE_URL and DIRECT_URL (see .env.example). Tests never fall back to the dev database.`,
    );
  }

  const source = fromFile ?? process.env;
  const env = {} as TestDatabaseEnv;
  for (const key of KEYS) {
    const value = source[key];
    if (!value) {
      throw new Error(`Test env: ${key} is missing from ${fromFile ? TEST_ENV_FILE : "the CI environment"}.`);
    }
    env[key] = value;
  }

  const dev = readEnvFile(DEV_ENV_FILE);
  if (dev) {
    for (const key of KEYS) {
      if (dev[key] && databaseIdentity(dev[key]) === databaseIdentity(env[key])) {
        throw new Error(
          `Test env: ${key} in ${TEST_ENV_FILE} points at the same database as ${DEV_ENV_FILE}. ` +
            `Use the separate assetflow-test Supabase project.`,
        );
      }
    }
  }

  return env;
}
