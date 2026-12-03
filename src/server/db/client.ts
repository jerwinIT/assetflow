import "server-only";

import { PrismaPg } from "@prisma/adapter-pg";

import { PrismaClient } from "./generated/prisma/client";

// The only place a PrismaClient is created. Only src/server/db/** may import this module
// (enforced by ESLint no-restricted-imports). Runtime uses the pooled DATABASE_URL.
function createPrismaClient() {
  // No connection is opened here; a missing DATABASE_URL surfaces on the first query, so importing
  // this module (e.g. during `next build` in CI) never needs real credentials.
  const adapter = new PrismaPg({ connectionString: process.env.DATABASE_URL });
  return new PrismaClient({ adapter });
}

// Reuse one client across hot reloads in development.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const db = globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = db;
}
