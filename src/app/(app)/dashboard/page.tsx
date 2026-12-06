import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";

import { StatusPill } from "@/components/status-pill";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { CATEGORY_LABEL } from "@/lib/assets";
import { requireOrgContext } from "@/server/context";
import { getDashboardSummary } from "@/server/services/dashboard.service";
import type { DashboardRow } from "@/server/services/dashboard";
import { getWorkspaceSummary } from "@/server/services/workspace.service";

export const metadata: Metadata = { title: "Dashboard · AssetFlow" };

const ROLE_LABEL = { ADMIN: "Admin", MEMBER: "Member" } as const;

// Dashboard (Task 3.1): active-asset counts for the current workspace. Archived assets are
// excluded, and the page says so.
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
  const [workspace, summary] = await Promise.all([getWorkspaceSummary(ctx), getDashboardSummary(ctx)]);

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

      {summary.total === 0 ? (
        <section
          className="flex flex-col items-start gap-3 rounded-xl bg-raised p-6 inset-ring inset-ring-border"
          data-testid="dashboard-empty"
        >
          <h2 className="text-lg font-semibold tracking-[-0.02em]">No assets yet</h2>
          <p className="max-w-[60ch] text-sm text-muted-foreground">
            Counts by status and category appear here once this workspace has active assets.
            Archived assets are not counted.
          </p>
          <Button asChild variant="outline">
            <Link href="/assets/new">Add an asset</Link>
          </Button>
        </section>
      ) : (
        <>
          <Card>
            <CardHeader>
              <CardTitle className="mono-label">Total assets</CardTitle>
              <CardDescription>Active assets in this workspace. Archived assets are not counted.</CardDescription>
            </CardHeader>
            <CardContent>
              <p
                className="font-mono text-display leading-none text-foreground tabular-nums"
                data-testid="dashboard-total"
              >
                {summary.total}
              </p>
            </CardContent>
          </Card>

          <div className="grid gap-6 md:grid-cols-2">
            <BreakdownCard
              title="By status"
              testId="dashboard-by-status"
              rows={summary.byStatus}
              label={(key) => <StatusPill status={key} />}
            />
            <BreakdownCard
              title="By category"
              testId="dashboard-by-category"
              rows={summary.byCategory}
              label={(key) => CATEGORY_LABEL[key]}
            />
          </div>
        </>
      )}
    </>
  );
}

// One count per row with a simple bar showing its share of the total. The number is the value;
// the bar is decorative and hidden from assistive tech.
function BreakdownCard<K extends string>({
  title,
  testId,
  rows,
  label,
}: {
  title: string;
  testId: string;
  rows: DashboardRow<K>[];
  label: (key: K) => ReactNode;
}) {
  return (
    <Card data-testid={testId}>
      <CardHeader>
        <CardTitle className="mono-label">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <dl className="flex flex-col gap-4">
          {rows.map((row) => (
            <div key={row.key} className="flex flex-col gap-1.5" data-testid="dashboard-row" data-key={row.key}>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-sm">{label(row.key)}</dt>
                <dd className="font-mono text-sm text-foreground tabular-nums" data-testid="dashboard-count">
                  {row.count}
                </dd>
              </div>
              <div className="h-1.5 rounded-full bg-raised-2" aria-hidden="true">
                <div className="h-full rounded-full bg-teal" style={{ width: `${row.percent}%` }} />
              </div>
            </div>
          ))}
        </dl>
      </CardContent>
    </Card>
  );
}

function DashboardSkeleton() {
  return (
    <div className="flex flex-col gap-8" aria-hidden="true">
      <div className="flex flex-col gap-2">
        <div className="h-4 w-24 rounded bg-raised" />
        <div className="h-10 w-72 rounded bg-raised" />
      </div>
      <div className="h-36 rounded-lg bg-raised" />
      <div className="grid gap-6 md:grid-cols-2">
        <div className="h-64 rounded-lg bg-raised" />
        <div className="h-64 rounded-lg bg-raised" />
      </div>
      <span className="sr-only">Loading your workspace…</span>
    </div>
  );
}
