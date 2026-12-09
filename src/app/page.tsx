import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";

import { DemoNotice } from "@/components/demo-notice";
import { Button } from "@/components/ui/button";
import { getDatabaseStatus } from "@/server/services/health.service";

// Public landing page. The status line proves the app reaches the database at request time.
export default function Home() {
  return (
    <main id="main" className="mx-auto flex w-full max-w-3xl flex-1 flex-col justify-center gap-8 px-4 py-12 sm:px-8">
      <header className="flex flex-col gap-3">
        <p className="kicker">For digital agencies</p>
        <h1 className="page-title">AssetFlow</h1>
        <p className="max-w-[60ch] text-muted-foreground">
          One place to track your agency&apos;s domains, websites, and accounts: who owns them, what
          state they are in, and which need attention.
        </p>
      </header>
      <div className="flex flex-wrap gap-3">
        <Button asChild>
          <Link href="/sign-in">Sign in</Link>
        </Button>
        <Button asChild variant="outline">
          <Link href="/sign-up">Create an account</Link>
        </Button>
      </div>
      <DemoNotice />
      <Suspense
        fallback={<p className="font-mono text-xs text-muted-foreground">Database: checking…</p>}
      >
        <DatabaseStatus />
      </Suspense>
    </main>
  );
}

async function DatabaseStatus() {
  await connection(); // render per request, never at build time
  const status = await getDatabaseStatus();
  return (
    <p className="font-mono text-xs text-muted-foreground" data-testid="db-status">
      Database: {status}
    </p>
  );
}
