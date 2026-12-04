import { connection } from "next/server";

import { getDatabaseStatus } from "@/server/services/health.service";

// Public health check (outside the proxy matcher). Returns only a status, never error details.
export async function GET() {
  // Always run at request time: never prerender (and never query the database) during the build.
  await connection();

  const ok = (await getDatabaseStatus()) === "connected";
  return Response.json(
    { status: ok ? "ok" : "error" },
    { status: ok ? 200 : 503, headers: { "Cache-Control": "no-store" } },
  );
}
