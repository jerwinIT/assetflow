import Link from "next/link";

import { Button } from "@/components/ui/button";

// Missing ids and other organizations' assets land here alike (nothing leaks about either).
// Same page area as the other screens in the shell (padding, skip-link target).
export default function AssetNotFound() {
  return (
    <main id="main" className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 py-10 sm:px-8">
      <div role="alert" className="flex max-w-sm flex-col items-start gap-4" data-testid="asset-not-found">
        <h1 className="text-2xl font-semibold tracking-[-0.02em]">Asset not found</h1>
        <p className="text-sm text-muted-foreground">
          This asset doesn&apos;t exist or isn&apos;t in your workspace.
        </p>
        <Button asChild variant="outline">
          <Link href="/assets">Back to assets</Link>
        </Button>
      </div>
    </main>
  );
}
