import "server-only";

import { db } from "./client";
import { Prisma } from "./generated/prisma/client";

// A client a repository can run on: the shared client, or the one inside a transaction.
// Services receive `Tx` from runInTransaction() and pass it to the repositories, so a change and
// its activity record commit (or roll back) together. Only this module calls db.$transaction.
export type Tx = Prisma.TransactionClient;
export type DbClient = typeof db | Tx;

// `timeoutMs` raises Prisma's interactive-transaction timeout (default 5 s) for a known large
// write, such as a CSV import of up to 1,000 rows.
export function runInTransaction<T>(fn: (tx: Tx) => Promise<T>, options?: { timeoutMs?: number }): Promise<T> {
  return options?.timeoutMs ? db.$transaction(fn, { timeout: options.timeoutMs }) : db.$transaction(fn);
}

// Unique constraint violation (e.g. two assets with the same domain in one organization).
export function isUniqueConstraintError(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}
