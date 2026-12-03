import { connection } from "next/server";
import { Suspense } from "react";

import { getDatabaseStatus } from "@/server/services/health.service";

// Placeholder home page (Task 1.2). The status line proves the app reaches the
// database through the pooled DATABASE_URL at request time.
export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center gap-4 p-8">
      <h1 className="text-3xl font-semibold">AssetFlow</h1>
      <p className="text-zinc-600">
        One place to track your agency&apos;s domains, websites, and accounts.
      </p>
      <Suspense fallback={<p className="text-sm text-zinc-500">Database: checking…</p>}>
        <DatabaseStatus />
      </Suspense>
    </main>
  );
}

async function DatabaseStatus() {
  await connection(); // render per request, never at build time
  const status = await getDatabaseStatus();
  return (
    <p className="text-sm text-zinc-500" data-testid="db-status">
      Database: {status}
    </p>
  );
}
