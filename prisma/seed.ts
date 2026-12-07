// Seeds synthetic agency data (Task 3.4): see prisma/seed-data.ts.
//
//   npm run db:seed        → dev database (.env)
//   npm run db:seed:test   → test database (.env.test.local); Playwright's global setup also runs it
//
// Runs with Node's built-in TypeScript support (no tsx). Safe to re-run: in one transaction it
// deletes ONLY the seed's own organizations and users (fixed ids) with everything that belongs to
// them, then creates them again. Other data in the database is not touched.
//
// Tooling, not app code: it uses the Prisma client directly (ESLint allows this file only) and
// prints counts, never connection details.
import "dotenv/config";

import { PrismaPg } from "@prisma/adapter-pg";
import { hashPassword } from "better-auth/crypto";

import { type Prisma, PrismaClient } from "../src/server/db/generated/prisma/client.ts";
import { SEED_ORGANIZATIONS, SEED_PASSWORD, type SeedAsset } from "./seed-data.ts";

if (process.env.NODE_ENV === "production" || process.env.VERCEL) {
  console.error("Seed refused: it only runs against the dev or test database, never in production.");
  process.exit(1);
}
if (!process.env.DATABASE_URL) {
  console.error("Seed: DATABASE_URL is not set (see .env.example).");
  process.exit(1);
}

const DAY = 24 * 60 * 60 * 1000;
const now = Date.now();
const daysAgo = (days: number) => new Date(now - days * DAY);

const orgIds = SEED_ORGANIZATIONS.map((org) => org.id);
const users = SEED_ORGANIZATIONS.flatMap((org) => org.users.map((user) => ({ ...user, organizationId: org.id })));
const userIds = users.map((user) => user.id);

// The asset's values when it was created (an UPDATED activity changes the status afterwards).
function createdSnapshot(asset: SeedAsset) {
  return {
    name: asset.name,
    domain: asset.domain,
    category: asset.category,
    status: asset.statusChange?.from ?? asset.status,
    assigneeId: asset.assignee,
    notes: asset.notes,
  };
}

async function main() {
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
  try {
    // Hash once, outside the transaction (scrypt is deliberately slow). Same hasher as sign-up.
    const passwordHash = await hashPassword(SEED_PASSWORD);

    await db.$transaction(
      async (tx) => {
        // Reset: children first (AssetActivity → ImportJob/Asset have no cascade), then the orgs
        // (memberships cascade) and the users (sessions and accounts cascade).
        await tx.assetActivity.deleteMany({ where: { organizationId: { in: orgIds } } });
        await tx.importJob.deleteMany({ where: { organizationId: { in: orgIds } } });
        await tx.assistantProposal.deleteMany({ where: { organizationId: { in: orgIds } } });
        await tx.asset.deleteMany({ where: { organizationId: { in: orgIds } } });
        await tx.organization.deleteMany({ where: { id: { in: orgIds } } });
        await tx.user.deleteMany({ where: { id: { in: userIds } } });

        await tx.user.createMany({
          data: users.map(({ id, name, email }) => ({ id, name, email, emailVerified: false })),
        });
        // Same shape Better Auth's email sign-up writes: a "credential" account keyed by the user id.
        await tx.account.createMany({
          data: users.map((user) => ({
            id: `seed-account-${user.id}`,
            userId: user.id,
            accountId: user.id,
            providerId: "credential",
            password: passwordHash,
          })),
        });

        for (const org of SEED_ORGANIZATIONS) {
          const admin = org.users.find((user) => user.role === "ADMIN");
          if (!admin) throw new Error(`Seed data: ${org.name} has no admin.`);

          await tx.organization.create({
            data: {
              id: org.id,
              name: org.name,
              memberships: { create: org.users.map((user) => ({ userId: user.id, role: user.role })) },
            },
          });

          await tx.asset.createMany({
            data: org.assets.map((asset) => {
              const lastChange = asset.archivedDaysAgo ?? asset.statusChange?.daysAgo ?? asset.createdDaysAgo;
              return {
                id: asset.id,
                organizationId: org.id,
                name: asset.name,
                domain: asset.domain,
                category: asset.category,
                status: asset.status,
                assigneeId: asset.assignee,
                notes: asset.notes,
                createdById: asset.assignee ?? admin.id,
                createdAt: daysAgo(asset.createdDaysAgo),
                updatedAt: daysAgo(lastChange),
                archivedAt: asset.archivedDaysAgo === undefined ? null : daysAgo(asset.archivedDaysAgo),
              };
            }),
          });

          // History in the same JSON shapes the asset service writes (src/server/services/asset-changes.ts).
          await tx.assetActivity.createMany({
            data: org.assets.flatMap((asset) => {
              const base = { organizationId: org.id, assetId: asset.id };
              const entries: Prisma.AssetActivityCreateManyInput[] = [
                {
                  ...base,
                  action: "CREATED",
                  actorId: asset.assignee ?? admin.id,
                  changes: createdSnapshot(asset),
                  createdAt: daysAgo(asset.createdDaysAgo),
                },
              ];
              if (asset.statusChange) {
                entries.push({
                  ...base,
                  action: "UPDATED",
                  actorId: admin.id,
                  changes: { status: { from: asset.statusChange.from, to: asset.status } },
                  createdAt: daysAgo(asset.statusChange.daysAgo),
                });
              }
              if (asset.archivedDaysAgo !== undefined) {
                entries.push({
                  ...base,
                  action: "ARCHIVED",
                  actorId: admin.id,
                  createdAt: daysAgo(asset.archivedDaysAgo),
                });
              }
              return entries;
            }),
          });
        }
      },
      { timeout: 60_000, maxWait: 10_000 },
    );

    const assets = SEED_ORGANIZATIONS.reduce((sum, org) => sum + org.assets.length, 0);
    console.log(
      `Seeded ${SEED_ORGANIZATIONS.length} organizations, ${users.length} users and ${assets} assets ` +
        `(sign in with any seeded email and the password in prisma/seed-data.ts).`,
    );
  } finally {
    await db.$disconnect();
  }
}

main().catch((error: unknown) => {
  // Prisma errors don't contain connection strings; print the message only.
  console.error("Seed failed:", error instanceof Error ? error.message : error);
  process.exit(1);
});
