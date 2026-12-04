import "server-only";

import { prismaAdapter } from "better-auth/adapters/prisma";

import { db } from "./client";

// Better Auth's database adapter lives here so the Prisma client never leaves src/server/db/**
// (ESLint no-restricted-imports). Better Auth only touches its own tables (user, session,
// account, verification); organization data always goes through the org-scoped repositories.
export const authDatabase = prismaAdapter(db, { provider: "postgresql" });
