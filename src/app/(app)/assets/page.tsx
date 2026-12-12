import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";

import { AssetListFilters } from "@/components/assets/asset-list-filters";
import { AssetListPagination } from "@/components/assets/asset-list-pagination";
import { CategoryIcon } from "@/components/assets/category-icon";
import { PersonInitials } from "@/components/person-initials";
import { StatusPill } from "@/components/status-pill";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { CATEGORY_LABEL } from "@/lib/assets";
import { formatDate } from "@/lib/format";
import {
  assetListHref,
  clearFiltersHref,
  hasActiveFilters,
  parseAssetListQuery,
  sortHref,
  viewHref,
  type AssetListQuery,
  type AssetSort,
  type AssetView,
} from "@/lib/validation/asset-list";
import { requireOrgContext } from "@/server/context";
import { listAssets, listAssignableMembers, type AssetListPage } from "@/server/services/asset.service";

export const metadata: Metadata = { title: "Assets · AssetFlow" };

// Asset list (Task 2.2): search, filters, sort and server-side pagination, all held in the URL so a
// view can be shared. Active assets by default; `view=archived` lists only archived ones (so they
// can be found and restored). Load failures go to (app)/error.tsx.
export default function AssetsPage({ searchParams }: PageProps<"/assets">) {
  return (
    <main id="main" className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-10 sm:px-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-2">
          <p className="kicker">Workspace</p>
          <h1 className="page-title">Assets</h1>
          <p className="text-muted-foreground">
            Assets in this workspace. Archived assets are listed separately.
          </p>
        </div>
        <Button asChild size="lg">
          <Link href="/assets/new">New asset</Link>
        </Button>
      </header>
      <Suspense fallback={<TableSkeleton />}>
        <AssetList searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function AssetList({ searchParams }: Pick<PageProps<"/assets">, "searchParams">) {
  const ctx = await requireOrgContext();
  const query = parseAssetListQuery(await searchParams);
  const [result, members] = await Promise.all([listAssets(ctx, query), listAssignableMembers(ctx)]);

  // No assets in this view at all: no filter bar, just a prompt.
  if (result.total === 0 && !hasActiveFilters(query)) {
    return (
      <div className="flex flex-col gap-4">
        <ViewSwitch query={query} />
        {query.view === "archived" ? (
          <EmptyPanel
            testId="assets-archived-empty"
            title="No archived assets"
            action={<Link href={viewHref(query, "active")}>Show active assets</Link>}
          >
            Assets you archive appear here, where an admin can restore them.
          </EmptyPanel>
        ) : (
          <EmptyPanel testId="assets-empty" title="No assets yet" action={<Link href="/assets/new">Add an asset</Link>}>
            Add your first domain, website or account so the team knows who is responsible for it.
          </EmptyPanel>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <ViewSwitch query={query} />
      <AssetListFilters key={assetListHref(query)} query={query} members={members} />
      <Results query={query} result={result} />
    </div>
  );
}

const VIEW_LABEL: Record<AssetView, string> = { active: "Active", archived: "Archived" };

// Active / Archived switch. Plain links (the view lives in the URL); search, filters and sort are kept.
function ViewSwitch({ query }: { query: AssetListQuery }) {
  return (
    <nav aria-label="Asset view" className="flex gap-2">
      {(["active", "archived"] as const).map((view) => {
        const current = query.view === view;
        return (
          <Button
            key={view}
            asChild
            size="sm"
            variant={current ? "secondary" : "ghost"}
            className={current ? undefined : "text-muted-foreground"}
          >
            <Link href={viewHref(query, view)} aria-current={current ? "page" : undefined}>
              {VIEW_LABEL[view]}
            </Link>
          </Button>
        );
      })}
    </nav>
  );
}

function Results({ query, result }: { query: AssetListQuery; result: AssetListPage }) {
  if (result.total === 0) {
    return (
      <EmptyPanel
        testId="assets-no-results"
        title="No assets match these filters"
        action={<Link href={clearFiltersHref(query)}>Clear filters</Link>}
      >
        Try a different search or fewer filters.
      </EmptyPanel>
    );
  }

  if (result.items.length === 0) {
    return (
      <EmptyPanel
        testId="assets-page-out-of-range"
        title="This page is empty"
        action={<Link href={assetListHref(query, { page: 1 })}>Go to the first page</Link>}
      >
        There are only {result.pageCount} {result.pageCount === 1 ? "page" : "pages"} of results.
      </EmptyPanel>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-xl bg-raised inset-ring inset-ring-border">
        <Table data-testid="assets-table">
          <TableHeader>
            <TableRow className="border-border">
              <SortableHead query={query} sort="name" label="Name" />
              <TableHead className="mono-label">Domain</TableHead>
              <TableHead className="mono-label">Category</TableHead>
              <TableHead className="mono-label">Status</TableHead>
              <TableHead className="mono-label">Assignee</TableHead>
              <SortableHead query={query} sort="updated" label="Updated" />
            </TableRow>
          </TableHeader>
          <TableBody>
            {result.items.map((asset) => (
              <TableRow key={asset.id} className="border-border hover:bg-raised-2">
                <TableCell className="font-medium">
                  {/* Long names and domains are cut with an ellipsis (full text in the title and on
                      the detail page) so the denser row fits without scrolling at desktop widths. */}
                  <Link
                    href={`/assets/${asset.id}`}
                    title={asset.name}
                    className="block max-w-[16rem] truncate hover:underline"
                  >
                    {asset.name}
                  </Link>
                </TableCell>
                <TableCell className="font-mono text-muted-foreground">
                  {asset.domain ? (
                    <span title={asset.domain} className="block max-w-[14rem] truncate">
                      {asset.domain}
                    </span>
                  ) : (
                    "—"
                  )}
                </TableCell>
                <TableCell>
                  <span className="inline-flex items-center gap-2">
                    <CategoryIcon category={asset.category} className="size-4 text-muted-foreground" />
                    {CATEGORY_LABEL[asset.category]}
                  </span>
                </TableCell>
                <TableCell>
                  <StatusPill status={asset.status} />
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {asset.assignee ? (
                    <span className="inline-flex items-center gap-2">
                      <PersonInitials name={asset.assignee.name} />
                      {asset.assignee.name}
                    </span>
                  ) : (
                    "Unassigned"
                  )}
                </TableCell>
                <TableCell className="font-mono text-muted-foreground tabular-nums">
                  {formatDate(asset.updatedAt)}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <AssetListPagination
        query={query}
        total={result.total}
        pageSize={result.pageSize}
        pageCount={result.pageCount}
        shown={result.items.length}
      />
    </div>
  );
}

// Column header that links to the list sorted by this column (clicking again flips direction).
function SortableHead({ query, sort, label }: { query: AssetListQuery; sort: AssetSort; label: string }) {
  const active = query.sort === sort;
  const ariaSort = active ? (query.dir === "asc" ? "ascending" : "descending") : undefined;
  return (
    <TableHead className="mono-label" aria-sort={ariaSort}>
      <Link
        href={sortHref(query, sort)}
        className={`inline-flex items-center gap-1 hover:text-foreground ${active ? "text-foreground" : ""}`}
      >
        {label}
        <span aria-hidden="true">{active ? (query.dir === "asc" ? "↑" : "↓") : ""}</span>
        <span className="sr-only">
          {active ? `, sorted ${query.dir === "asc" ? "ascending" : "descending"}. Click to reverse.` : ", click to sort"}
        </span>
      </Link>
    </TableHead>
  );
}

function EmptyPanel({
  testId,
  title,
  action,
  children,
}: {
  testId: string;
  title: string;
  action: ReactNode;
  children: ReactNode;
}) {
  return (
    <section
      className="flex flex-col items-start gap-3 rounded-xl bg-raised p-6 inset-ring inset-ring-border"
      data-testid={testId}
    >
      <h2 className="text-lg font-semibold tracking-[-0.02em]">{title}</h2>
      <p className="max-w-[60ch] text-sm text-muted-foreground">{children}</p>
      <Button asChild variant="outline">
        {action}
      </Button>
    </section>
  );
}

function TableSkeleton() {
  return (
    <div className="flex flex-col gap-2" aria-hidden="true">
      <div className="h-20 rounded-xl bg-raised" />
      <div className="h-10 rounded-md bg-raised" />
      <div className="h-12 rounded-md bg-raised" />
      <div className="h-12 rounded-md bg-raised" />
      <div className="h-12 rounded-md bg-raised" />
      <span className="sr-only">Loading assets…</span>
    </div>
  );
}
