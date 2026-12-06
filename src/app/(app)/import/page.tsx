import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { ImportUpload } from "@/components/import/import-upload";
import { Button } from "@/components/ui/button";
import { requireOrgContext } from "@/server/context";
import { can } from "@/server/permissions";

export const metadata: Metadata = { title: "Import · AssetFlow" };

// CSV import: preview (Task 3.2) and confirm (Task 3.3). Admins only: the page checks the role for what it shows,
// and POST /api/imports checks it again (the server is the authority).
export default function ImportPage() {
  return (
    <main id="main" className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-8 px-4 py-10 sm:px-8">
      <header className="flex flex-col gap-2">
        <p className="kicker">Workspace</p>
        <h1 className="page-title">Import assets</h1>
        <p className="text-muted-foreground">
          Upload a CSV file to check it. Each row is validated like a new asset; nothing is saved until you confirm
          the import.
        </p>
      </header>
      <Suspense fallback={<div className="h-48 rounded-xl bg-raised" aria-hidden="true" />}>
        <ImportGate />
      </Suspense>
    </main>
  );
}

async function ImportGate() {
  const ctx = await requireOrgContext();
  if (!can(ctx, "asset:import")) {
    return (
      <section
        className="flex flex-col items-start gap-3 rounded-xl bg-raised p-6 inset-ring inset-ring-border"
        data-testid="import-forbidden"
      >
        <h2 className="text-lg font-semibold tracking-[-0.02em]">Only admins can import assets</h2>
        <p className="max-w-[60ch] text-sm text-muted-foreground">
          Ask an admin of this workspace to import the file, or add assets one at a time.
        </p>
        <Button asChild variant="outline">
          <Link href="/assets/new">Add an asset</Link>
        </Button>
      </section>
    );
  }
  return <ImportUpload />;
}
