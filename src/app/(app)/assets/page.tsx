import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { StatusPill } from "@/components/status-pill";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { CATEGORY_LABEL } from "@/lib/assets";
import { formatDate } from "@/lib/format";
import { requireOrgContext } from "@/server/context";
import { listActiveAssets } from "@/server/services/asset.service";

export const metadata: Metadata = { title: "Assets · AssetFlow" };

// Minimal list (Task 2.1): active assets only, most recently updated first. Search, filters,
// sorting and pagination arrive in Task 2.2.
export default function AssetsPage() {
  return (
    <main id="main" className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-8 px-4 py-10 sm:px-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-2">
          <p className="kicker">Workspace</p>
          <h1 className="page-title">Assets</h1>
          <p className="text-muted-foreground">Active assets in this workspace. Archived assets are hidden.</p>
        </div>
        <Button asChild size="lg">
          <Link href="/assets/new">New asset</Link>
        </Button>
      </header>
      <Suspense fallback={<TableSkeleton />}>
        <AssetTable />
      </Suspense>
    </main>
  );
}

async function AssetTable() {
  const ctx = await requireOrgContext();
  const assets = await listActiveAssets(ctx);

  if (assets.length === 0) {
    return (
      <section
        className="flex flex-col items-start gap-3 rounded-xl bg-raised p-6 inset-ring inset-ring-border"
        data-testid="assets-empty"
      >
        <h2 className="text-lg font-semibold tracking-[-0.02em]">No assets yet</h2>
        <p className="max-w-[60ch] text-sm text-muted-foreground">
          Add your first domain, website or account so the team knows who is responsible for it.
        </p>
        <Button asChild variant="outline">
          <Link href="/assets/new">Add an asset</Link>
        </Button>
      </section>
    );
  }

  return (
    <div className="rounded-xl bg-raised inset-ring inset-ring-border">
      <Table data-testid="assets-table">
        <TableHeader>
          <TableRow className="border-border">
            <TableHead className="mono-label">Name</TableHead>
            <TableHead className="mono-label">Domain</TableHead>
            <TableHead className="mono-label">Category</TableHead>
            <TableHead className="mono-label">Status</TableHead>
            <TableHead className="mono-label">Assignee</TableHead>
            <TableHead className="mono-label">Updated</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {assets.map((asset) => (
            <TableRow key={asset.id} className="border-border hover:bg-raised-2">
              <TableCell className="font-medium">
                <Link href={`/assets/${asset.id}`} className="hover:underline">
                  {asset.name}
                </Link>
              </TableCell>
              <TableCell className="font-mono text-muted-foreground">{asset.domain ?? "—"}</TableCell>
              <TableCell>{CATEGORY_LABEL[asset.category]}</TableCell>
              <TableCell>
                <StatusPill status={asset.status} />
              </TableCell>
              <TableCell className="text-muted-foreground">{asset.assignee?.name ?? "Unassigned"}</TableCell>
              <TableCell className="font-mono text-muted-foreground tabular-nums">
                {formatDate(asset.updatedAt)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function TableSkeleton() {
  return (
    <div className="flex flex-col gap-2" aria-hidden="true">
      <div className="h-10 rounded-md bg-raised" />
      <div className="h-12 rounded-md bg-raised" />
      <div className="h-12 rounded-md bg-raised" />
      <div className="h-12 rounded-md bg-raised" />
      <span className="sr-only">Loading assets…</span>
    </div>
  );
}
