import Link from "next/link";
import { Suspense } from "react";

import { SignOutButton } from "@/components/auth/sign-out-button";
import { MobileNav } from "@/components/shell/mobile-nav";
import { navItemsFor } from "@/components/shell/nav";
import { SidebarNav } from "@/components/shell/sidebar-nav";
import { isAssistantEnabled } from "@/server/ai/model-client";
import { requireOrgContext, requireUser } from "@/server/context";
import { can } from "@/server/permissions";
import { getWorkspaceSummary } from "@/server/services/workspace.service";

// Protected area. Every page in (app)/ ALSO calls requireOrgContext() itself: this layout only
// renders the shell, and proxy.ts is just a fast cookie pre-check, never the authority.
// No top-level await here, so the shell renders instantly and the session read streams in.
//
// Shell (Task 7.1, docs/design.md section 6): a left sidebar from 1024px; below that a top bar
// whose menu button opens the same sidebar body in a drawer.
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex flex-1">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-raised focus:px-3 focus:py-2"
      >
        Skip to content
      </a>
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-sidebar-border bg-sidebar lg:flex">
        <Suspense fallback={<SidebarSkeleton />}>
          <SidebarContents />
        </Suspense>
      </aside>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center gap-2 border-b border-border px-2 py-2 lg:hidden">
          <Suspense fallback={<div className="size-10" aria-hidden="true" />}>
            <MobileMenu />
          </Suspense>
          <Wordmark />
        </header>
        {children}
      </div>
    </div>
  );
}

function Wordmark() {
  return (
    <Link href="/dashboard" className="font-mono text-sm text-foreground">
      AssetFlow
    </Link>
  );
}

const roleLabels = { ADMIN: "Admin", MEMBER: "Member" } as const;

// Reads the session, workspace and permissions once per request (all cached) and renders the
// sidebar's contents. Hiding Import or Assistant is convenience only: /import, POST /api/imports,
// /assistant and the assistant's Server Actions check the role and the flag themselves.
async function SidebarContents() {
  const [ctx, user] = await Promise.all([requireOrgContext(), requireUser()]);
  const workspace = await getWorkspaceSummary(ctx);
  const items = navItemsFor({
    canImport: can(ctx, "asset:import"),
    assistantOn: isAssistantEnabled() && can(ctx, "assistant:use"),
  });

  return (
    <div className="flex h-full flex-col gap-6 px-3 py-4">
      <div className="flex flex-col gap-3 px-3 pt-1">
        <Wordmark />
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-foreground" data-testid="workspace-name">
            {workspace.name}
          </p>
          <p className="font-mono text-xs tracking-wider text-muted-foreground uppercase">
            {roleLabels[workspace.role]}
          </p>
        </div>
      </div>
      <SidebarNav items={items} />
      <div className="mt-auto flex flex-col gap-2 border-t border-sidebar-border pt-4">
        <div className="min-w-0 px-3">
          <p className="truncate text-sm text-foreground">{user.name}</p>
          <p className="truncate font-mono text-xs text-muted-foreground">{user.email}</p>
        </div>
        <SignOutButton quiet />
      </div>
    </div>
  );
}

function MobileMenu() {
  return (
    <MobileNav>
      <SidebarContents />
    </MobileNav>
  );
}

function SidebarSkeleton() {
  return (
    <div className="flex flex-col gap-3 px-6 py-5" aria-hidden="true">
      <div className="h-4 w-20 rounded bg-raised" />
      <div className="h-4 w-32 rounded bg-raised" />
      <div className="mt-4 h-8 w-full rounded bg-raised" />
      <div className="h-8 w-full rounded bg-raised" />
    </div>
  );
}
