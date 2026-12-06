import { randomUUID } from "node:crypto";

import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { cleanUpOldE2eData } from "./e2e-cleanup";

// Runs against the TEST database (db project; tests/setup/vitest-db.ts sets DATABASE_URL).
// Builds its own rows with a per-run tag, backdating some, then checks that only old e2e data goes.

const HOUR = 60 * 60 * 1000;

describe("cleanUpOldE2eData", () => {
  const tag = `c${randomUUID().slice(0, 8)}`;
  const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
  const id = (label: string) => `${tag}-${label}`;
  const longAgo = new Date(Date.now() - 48 * HOUR);

  async function user(label: string, email: string, createdAt = new Date()) {
    await client.query(
      `INSERT INTO "user" ("id", "name", "email", "createdAt", "updatedAt") VALUES ($1, $2, $3, $4, $4)`,
      [id(label), label, email, createdAt],
    );
    return id(label);
  }

  async function org(label: string, memberIds: string[]) {
    await client.query(`INSERT INTO "Organization" ("id", "name", "updatedAt") VALUES ($1, $2, now())`, [id(label), label]);
    for (const userId of memberIds) {
      await client.query(
        `INSERT INTO "Membership" ("id", "userId", "organizationId", "role") VALUES ($1, $2, $3, 'ADMIN'::"Role")`,
        [`${id(label)}-${userId}`, userId, id(label)],
      );
    }
    return id(label);
  }

  async function asset(label: string, orgId: string, createdById: string) {
    await client.query(
      `INSERT INTO "Asset" ("id", "organizationId", "name", "category", "createdById", "updatedAt")
       VALUES ($1, $2, $3, 'OTHER'::"AssetCategory", $4, now())`,
      [id(label), orgId, label, createdById],
    );
    await client.query(
      `INSERT INTO "AssetActivity" ("id", "organizationId", "assetId", "actorId", "action")
       VALUES ($1, $2, $3, $4, 'CREATED'::"ActivityAction")`,
      [`${id(label)}-created`, orgId, id(label), createdById],
    );
    return id(label);
  }

  const exists = async (table: string, rowId: string) =>
    (await client.query(`SELECT 1 FROM "${table}" WHERE "id" = $1`, [rowId])).rowCount === 1;

  let oldUser: string, oldOrg: string, oldAsset: string;
  let recentUser: string, recentOrg: string;
  let sharedUser: string, keptOrg: string, keptOwner: string, keptAsset: string;
  const oldEmail = `e2e-cleanup-${tag}-old@assetflow.test`;

  beforeAll(async () => {
    await client.connect();

    // An old e2e user with their own workspace, an asset and a failed sign-in: all removed.
    oldUser = await user("old", oldEmail, longAgo);
    oldOrg = await org("old-org", [oldUser]);
    oldAsset = await asset("old-asset", oldOrg, oldUser);
    await client.query(`INSERT INTO "SignInAttempt" ("id", "email", "createdAt") VALUES ($1, $2, $3)`, [
      id("attempt"),
      oldEmail,
      longAgo,
    ]);

    // A recent e2e user (a run that may still be going): kept.
    recentUser = await user("recent", `e2e-cleanup-${tag}-recent@assetflow.test`);
    recentOrg = await org("recent-org", [recentUser]);

    // An old e2e user who also belongs to a non-e2e workspace: that workspace and the user stay.
    sharedUser = await user("shared", `e2e-cleanup-${tag}-shared@assetflow.test`, longAgo);
    keptOwner = await user("owner", `${tag}-owner@assetflow.test`, longAgo);
    keptOrg = await org("kept-org", [keptOwner, sharedUser]);
    keptAsset = await asset("kept-asset", keptOrg, sharedUser);
  });

  afterAll(async () => {
    // Remove whatever the test left (kept rows), children first.
    const orgIds = [recentOrg, keptOrg, oldOrg];
    await client.query(`DELETE FROM "AssetActivity" WHERE "organizationId" = ANY($1::text[])`, [orgIds]);
    await client.query(`DELETE FROM "Asset" WHERE "organizationId" = ANY($1::text[])`, [orgIds]);
    await client.query(`DELETE FROM "Organization" WHERE "id" = ANY($1::text[])`, [orgIds]);
    await client.query(`DELETE FROM "SignInAttempt" WHERE "email" = $1`, [oldEmail]);
    await client.query(`DELETE FROM "user" WHERE "id" LIKE $1`, [`${tag}-%`]);
    await client.end();
  });

  it("removes old e2e users and their workspaces, keeping recent and shared data", async () => {
    const result = await cleanUpOldE2eData(client, new Date(Date.now() - HOUR));
    expect(result.users).toBeGreaterThanOrEqual(1);
    expect(result.organizations).toBeGreaterThanOrEqual(1);

    // Removed
    expect(await exists("user", oldUser)).toBe(false);
    expect(await exists("Organization", oldOrg)).toBe(false);
    expect(await exists("Asset", oldAsset)).toBe(false);
    expect(await exists("SignInAttempt", id("attempt"))).toBe(false);

    // Kept: a recent run's data
    expect(await exists("user", recentUser)).toBe(true);
    expect(await exists("Organization", recentOrg)).toBe(true);

    // Kept: a workspace with a non-e2e member, and the old e2e user who belongs to it
    expect(await exists("Organization", keptOrg)).toBe(true);
    expect(await exists("Asset", keptAsset)).toBe(true);
    expect(await exists("user", sharedUser)).toBe(true);
    expect(await exists("user", keptOwner)).toBe(true);
  });

  it("leaves seeded data alone", async () => {
    const seeded = await client.query(`SELECT count(*)::int AS n FROM "user" WHERE "email" LIKE '%@brightline.example'`);
    await cleanUpOldE2eData(client, new Date(Date.now() - HOUR));
    const after = await client.query(`SELECT count(*)::int AS n FROM "user" WHERE "email" LIKE '%@brightline.example'`);
    expect(after.rows[0].n).toBe(seeded.rows[0].n);
  });
});
