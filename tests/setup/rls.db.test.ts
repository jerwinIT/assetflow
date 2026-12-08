import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

// Runs against the TEST database (db project; tests/setup/vitest-db.ts sets DATABASE_URL).
// Backstop for Supabase's Data API (CLAUDE.md → Supabase Data API protection): every table in the
// public schema, Prisma's _prisma_migrations included, must have row-level security on and no
// policies, so a future migration can't add a table without it.

describe("row-level security", () => {
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL });

  beforeAll(() => client.connect());
  afterAll(() => client.end());

  it("is enabled on every table in the public schema", async () => {
    const { rows } = await client.query<{ name: string; rls: boolean }>(
      `SELECT c.relname AS name, c.relrowsecurity AS rls
         FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p')
        ORDER BY c.relname`,
    );

    expect(rows.map((row) => row.name)).toEqual(expect.arrayContaining(["Asset", "_prisma_migrations", "user"]));
    expect(rows.filter((row) => !row.rls).map((row) => row.name)).toEqual([]);
  });

  it("has no policies on public tables", async () => {
    const { rows } = await client.query(`SELECT tablename, policyname FROM pg_policies WHERE schemaname = 'public'`);
    expect(rows).toEqual([]);
  });
});
