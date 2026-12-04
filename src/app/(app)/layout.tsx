import Link from "next/link";
import { Suspense } from "react";

import { SignOutButton } from "@/components/auth/sign-out-button";
import { requireOrgContext } from "@/server/context";
import { getWorkspaceSummary } from "@/server/services/workspace.service";

// Protected area. Every page in (app)/ ALSO calls requireOrgContext() itself: this layout only
// renders the header, and proxy.ts is just a fast cookie pre-check, never the authority.
// No top-level await here, so the shell renders instantly and the session read streams in.
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex flex-1 flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:rounded-md focus:bg-raised focus:px-3 focus:py-2"
      >
        Skip to content
      </a>
      <header className="flex items-center justify-between gap-4 border-b border-border px-4 py-3 sm:px-8">
        <div className="flex items-center gap-6">
          <Link href="/dashboard" className="font-mono text-sm text-foreground">
            AssetFlow
          </Link>
          <nav aria-label="Main" className="flex items-center gap-4 text-sm">
            <Link href="/dashboard" className="text-muted-foreground hover:text-foreground">
              Dashboard
            </Link>
            <Link href="/assets" className="text-muted-foreground hover:text-foreground">
              Assets
            </Link>
          </nav>
        </div>
        <Suspense fallback={<div className="h-10 w-48 rounded-md bg-raised" aria-hidden="true" />}>
          <WorkspaceHeader />
        </Suspense>
      </header>
      {children}
    </div>
  );
}

async function WorkspaceHeader() {
  const ctx = await requireOrgContext();
  const workspace = await getWorkspaceSummary(ctx);
  return (
    <div className="flex items-center gap-4">
      <p className="hidden text-sm text-muted-foreground sm:block" data-testid="workspace-name">
        {workspace.name}
      </p>
      <SignOutButton />
    </div>
  );
}
