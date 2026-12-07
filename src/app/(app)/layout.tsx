import Link from "next/link";
import { Suspense } from "react";

import { SignOutButton } from "@/components/auth/sign-out-button";
import { isAssistantEnabled } from "@/server/ai/model-client";
import { requireOrgContext } from "@/server/context";
import { can } from "@/server/permissions";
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
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b border-border px-4 py-3 sm:px-8">
        <div className="flex items-center gap-4 sm:gap-6">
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
            <Suspense fallback={null}>
              <ImportNavLink />
            </Suspense>
            <Suspense fallback={null}>
              <AssistantNavLink />
            </Suspense>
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

// Shown to roles that can import (ADMIN). Hiding it is convenience only: /import and
// POST /api/imports check the role themselves.
async function ImportNavLink() {
  const ctx = await requireOrgContext();
  if (!can(ctx, "asset:import")) return null;
  return (
    <Link href="/import" className="text-muted-foreground hover:text-foreground">
      Import
    </Link>
  );
}

// Shown when the assistant is on and the role may use it (Task 4.3). Convenience only: /assistant
// and the assistant's Server Actions check both themselves.
async function AssistantNavLink() {
  const ctx = await requireOrgContext();
  if (!isAssistantEnabled() || !can(ctx, "assistant:use")) return null;
  return (
    <Link href="/assistant" className="text-muted-foreground hover:text-foreground">
      Assistant
    </Link>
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
