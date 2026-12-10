import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";

import { StatusPill } from "@/components/status-pill";
import { Button } from "@/components/ui/button";
import { CATEGORY_LABEL, type AssetCategoryValue } from "@/lib/assets";
import { formatDate, formatDateTime } from "@/lib/format";
import { assetListHref, parseAssetListQuery, UNASSIGNED } from "@/lib/validation/asset-list";
import { requireOrgContext } from "@/server/context";
import type { DashboardRow, RecentActivityItem } from "@/server/services/dashboard";
import { getDashboardOverview, type NeedsAttentionItem } from "@/server/services/dashboard.service";
import { getWorkspaceSummary } from "@/server/services/workspace.service";

export const metadata: Metadata = { title: "Dashboard · AssetFlow" };

const ROLE_LABEL = { ADMIN: "Admin", MEMBER: "Member" } as const;

// Links into the asset list start from its default view (active assets, newest first).
const DEFAULT_LIST = parseAssetListQuery({});
const listHref = (overrides: Parameters<typeof assetListHref>[1]) => assetListHref(DEFAULT_LIST, overrides);

// Dashboard (Task 3.1, rebuilt around attention in Task 7.2): what needs attention first, then
// counts, unassigned assets and recent changes. Counts cover active assets only; the page says so.
export default function DashboardPage() {
  return (
    <main id="main" className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-8 px-4 py-10 sm:px-8">
      <Suspense fallback={<DashboardSkeleton />}>
        <Dashboard />
      </Suspense>
    </main>
  );
}

async function Dashboard() {
  const ctx = await requireOrgContext();
  const [workspace, overview] = await Promise.all([getWorkspaceSummary(ctx), getDashboardOverview(ctx)]);
  const { summary } = overview;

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
          </span>
          .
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
          <section aria-labelledby="counts-heading" className="flex flex-col gap-3">
            <h2 id="counts-heading" className="sr-only">
              Counts
            </h2>
            <div className="flex flex-col gap-3 lg:flex-row">
              <Link href={listHref({})} className={tileClass("lg:w-52")}>
                <span className="mono-label">Total active</span>
                <span className="font-mono text-display leading-none tabular-nums" data-testid="dashboard-total">
                  {summary.total}
                </span>
              </Link>
              <div className="grid flex-1 grid-cols-2 gap-3 sm:grid-cols-4" data-testid="dashboard-by-status">
                {summary.byStatus.map((row) => (
                  <Link
                    key={row.key}
                    href={listHref({ status: row.key })}
                    className={tileClass()}
                    data-testid="dashboard-row"
                    data-key={row.key}
                  >
                    <StatusPill status={row.key} />
                    <span className="font-mono text-2xl leading-none tabular-nums" data-testid="dashboard-count">
                      {row.count}
                    </span>
                  </Link>
                ))}
              </div>
            </div>
            <p className="text-sm text-muted-foreground">Active assets only. Archived assets are not counted.</p>
          </section>

          <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
            <div className="flex flex-col gap-6">
              <NeedsAttention items={overview.needsAttention} total={overview.needsAttentionTotal} />
              <Unassigned count={overview.unassigned} />
            </div>
            <div className="flex flex-col gap-6">
              <RecentActivity items={overview.recentActivity} />
              <ByCategory rows={summary.byCategory} />
            </div>
          </div>
        </>
      )}
    </>
  );
}

function tileClass(extra = "") {
  return [
    "flex flex-col items-start justify-between gap-4 rounded-xl bg-raised p-4 inset-ring inset-ring-border",
    "transition-colors duration-200 ease-brand hover:bg-raised-2",
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-mint",
    extra,
  ].join(" ");
}

function Panel({
  title,
  action,
  children,
  testId,
}: {
  title: string;
  action?: ReactNode;
  children: ReactNode;
  testId: string;
}) {
  return (
    <section className="flex flex-col rounded-xl bg-raised inset-ring inset-ring-border" data-testid={testId}>
      <header className="flex items-center justify-between gap-4 border-b border-border px-5 py-3.5">
        <h2 className="mono-label">{title}</h2>
        {action}
      </header>
      {children}
    </section>
  );
}

function NeedsAttention({ items, total }: { items: NeedsAttentionItem[]; total: number }) {
  return (
    <Panel
      title="Needs attention"
      testId="dashboard-attention"
      action={
        total > 0 ? (
          <Link href={listHref({ status: "NEEDS_ATTENTION" })} className="text-sm text-mint hover:underline">
            View all {total}
          </Link>
        ) : null
      }
    >
      {items.length === 0 ? (
        <p className="px-5 py-6 text-sm text-muted-foreground" data-testid="attention-empty">
          Nothing needs attention right now.
        </p>
      ) : (
        <ul className="flex flex-col">
          {items.map((item) => (
            <li key={item.id} className="border-b border-border last:border-b-0" data-testid="attention-item">
              <Link
                href={`/assets/${item.id}`}
                className="flex flex-col gap-1 px-5 py-3 transition-colors duration-200 ease-brand hover:bg-raised-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
              >
                <span className="flex min-w-0 flex-col">
                  <span className="truncate font-medium">{item.name}</span>
                  <span className="truncate font-mono text-xs text-muted-foreground">{item.domain ?? "No domain"}</span>
                </span>
                <span className="flex shrink-0 items-center gap-4 text-sm text-muted-foreground">
                  <span>{item.assigneeName ?? "Unassigned"}</span>
                  <time dateTime={item.updatedAt.toISOString()} className="font-mono text-xs tabular-nums">
                    {formatDate(item.updatedAt)}
                  </time>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

function Unassigned({ count }: { count: number }) {
  return (
    <section
      className="flex items-center justify-between gap-4 rounded-xl bg-raised px-5 py-4 inset-ring inset-ring-border"
      data-testid="dashboard-unassigned"
    >
      <div className="flex flex-col gap-1">
        <h2 className="mono-label">Unassigned</h2>
        <p className="text-sm text-muted-foreground">Active assets with nobody responsible.</p>
      </div>
      <div className="flex items-center gap-4">
        <span className="font-mono text-2xl tabular-nums" data-testid="unassigned-count">
          {count}
        </span>
        {count > 0 ? (
          <Button asChild variant="outline" size="sm">
            <Link href={listHref({ assignee: UNASSIGNED })}>View</Link>
          </Button>
        ) : null}
      </div>
    </section>
  );
}

const VERB: Record<RecentActivityItem["action"], string> = {
  CREATED: "created",
  UPDATED: "edited",
  ARCHIVED: "archived",
  RESTORED: "restored",
};

function RecentActivity({ items }: { items: RecentActivityItem[] }) {
  return (
    <Panel title="Recent activity" testId="recent-activity">
      {items.length === 0 ? (
        <p className="px-5 py-6 text-sm text-muted-foreground">No changes recorded yet.</p>
      ) : (
        <ol className="flex flex-col">
          {items.map((item) => (
            <li
              key={item.id}
              className="flex flex-col gap-1 border-b border-border px-5 py-3 last:border-b-0"
              data-testid="activity-item"
              data-action={item.action}
            >
              <p className="text-sm">
                <span className="font-medium">{item.actorName}</span> {VERB[item.action]}{" "}
                <Link href={`/assets/${item.asset.id}`} className="text-mint hover:underline">
                  {item.asset.name}
                </Link>
                {item.imported ? " by CSV import" : null}
                {item.viaAssistant ? " via the assistant" : null}
              </p>
              {item.changedFields.length > 0 ? (
                <p className="text-xs text-muted-foreground">Changed {item.changedFields.join(", ")}</p>
              ) : null}
              <time dateTime={item.at.toISOString()} className="font-mono text-xs text-muted-foreground tabular-nums">
                {formatDateTime(item.at)}
              </time>
            </li>
          ))}
        </ol>
      )}
    </Panel>
  );
}

function ByCategory({ rows }: { rows: DashboardRow<AssetCategoryValue>[] }) {
  return (
    <Panel title="By category" testId="dashboard-by-category">
      {/* The number is the value; each bar is decorative and hidden from assistive tech. */}
      <dl className="flex flex-col gap-3 px-5 py-4">
        {rows.map((row) => (
          <div key={row.key} className="flex flex-col gap-1" data-testid="dashboard-row" data-key={row.key}>
            <div className="flex items-center justify-between gap-4 text-sm">
              <dt>
                <Link href={listHref({ category: row.key })} className="hover:text-mint">
                  {CATEGORY_LABEL[row.key]}
                </Link>
              </dt>
              <dd className="font-mono tabular-nums" data-testid="dashboard-count">
                {row.count}
              </dd>
            </div>
            <div className="h-1 rounded-full bg-raised-2" aria-hidden="true">
              <div className="h-full rounded-full bg-teal" style={{ width: `${row.percent}%` }} />
            </div>
          </div>
        ))}
      </dl>
    </Panel>
  );
}

function DashboardSkeleton() {
  return (
    <div className="flex flex-col gap-8" aria-hidden="true">
      <div className="flex flex-col gap-2">
        <div className="h-4 w-24 rounded bg-raised" />
        <div className="h-10 w-72 rounded bg-raised" />
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {Array.from({ length: 5 }, (_, i) => (
          <div key={i} className="h-24 rounded-xl bg-raised" />
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-[3fr_2fr]">
        <div className="h-72 rounded-xl bg-raised" />
        <div className="h-72 rounded-xl bg-raised" />
      </div>
      <span className="sr-only">Loading your workspace…</span>
    </div>
  );
}
