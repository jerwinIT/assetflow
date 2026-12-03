import "server-only";

import { checkDatabaseConnection } from "@/server/db/health";

export type DatabaseStatus = "connected" | "unavailable";

// Used by the placeholder home page to prove the runtime (pooled) connection works.
// Errors are logged on the server only; the UI gets a plain status.
export async function getDatabaseStatus(): Promise<DatabaseStatus> {
  try {
    await checkDatabaseConnection();
    return "connected";
  } catch (error) {
    console.error(
      "Database health check failed:",
      error instanceof Error ? error.name : "unknown error",
    );
    return "unavailable";
  }
}
