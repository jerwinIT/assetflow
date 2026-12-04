import "server-only";

import { db } from "./client";
import { Prisma } from "./generated/prisma/client";

// A client a repository can run on: the shared client, or the one inside a transaction.
// Services receive `Tx` from runInTransaction() and pass it to the repositories, so a change and
// its activity record commit (or roll back) together. Only this module calls db.$transaction.
export type Tx = Prisma.TransactionClient;
export type DbClient = typeof db | Tx;

export function runInTransaction<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
  return db.$transaction(fn);
}

// Unique constraint violation (e.g. two assets with the same domain in one organization).
export function isUniqueConstraintError(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}
