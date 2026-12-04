import type { Metadata } from "next";
import { Suspense } from "react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireOrgContext } from "@/server/context";
import { getWorkspaceSummary } from "@/server/services/workspace.service";

export const metadata: Metadata = { title: "Dashboard · AssetFlow" };

const ROLE_LABEL = { ADMIN: "Admin", MEMBER: "Member" } as const;

// Placeholder dashboard (Task 1.3): proves the user landed in their own workspace.
// Counts by status/category arrive with the dashboard task.
export default function DashboardPage() {
  return (
    <main id="main" className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-8 px-4 py-10 sm:px-8">
      <Suspense fallback={<DashboardSkeleton />}>
        <Dashboard />
      </Suspense>
    </main>
  );
}

async function Dashboard() {
  const ctx = await requireOrgContext();
  const workspace = await getWorkspaceSummary(ctx);

  return (
    <>
      <header className="flex flex-col gap-2">
        <p className="kicker">Workspace</p>
        <h1 className="page-title" data-testid="dashboard-title">
          {workspace.name}
        </h1>
        <p className="text-muted-foreground">
          You are signed in as{" "}
          <span className="font-mono text-sm text-foreground" data-testid="workspace-role">
            {ROLE_LABEL[workspace.role]}
          </span>.
        </p>
      </header>

      <Card>
        <CardHeader>
          <CardTitle>No assets yet</CardTitle>
          <CardDescription>
            Asset tracking arrives in the next milestone. Only members of this workspace will see
            its assets.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <p className="font-mono text-display leading-none text-foreground tabular-nums">0</p>
        </CardContent>
      </Card>
    </>
  );
}

function DashboardSkeleton() {
  return (
    <div className="flex flex-col gap-8" aria-hidden="true">
      <div className="flex flex-col gap-2">
        <div className="h-4 w-24 rounded bg-raised" />
        <div className="h-10 w-72 rounded bg-raised" />
      </div>
      <div className="h-40 rounded-lg bg-raised" />
      <span className="sr-only">Loading your workspace…</span>
    </div>
  );
}
