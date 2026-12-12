import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";

import { ArchiveAssetButton } from "@/components/assets/archive-asset-button";
import { AssetHistory } from "@/components/assets/asset-history";
import { CategoryIcon } from "@/components/assets/category-icon";
import { RestoreAssetButton } from "@/components/assets/restore-asset-button";
import { PersonInitials } from "@/components/person-initials";
import { StatusPill } from "@/components/status-pill";
import { Button } from "@/components/ui/button";
import { CATEGORY_LABEL } from "@/lib/assets";
import { formatDateTime } from "@/lib/format";
import { assetIdSchema } from "@/lib/validation/asset";
import { requireOrgContext, type OrgContext } from "@/server/context";
import { can } from "@/server/permissions";
import { getAssetDetail, getAssetHistory } from "@/server/services/asset.service";

export const metadata: Metadata = { title: "Asset · AssetFlow" };

// Success messages after a Server Action redirect (?saved=…), announced politely.
const SAVED_MESSAGES: Record<string, string> = {
  created: "Asset created.",
  updated: "Changes saved.",
  unchanged: "No changes to save.",
  archived: "Asset archived. It's now hidden from the asset list.",
  restored: "Asset restored. It's back in the asset list.",
};

export default function AssetDetailPage({ params, searchParams }: PageProps<"/assets/[assetId]">) {
  return (
    <main id="main" className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-6 px-4 py-10 sm:px-8">
      <Link href="/assets" className="w-fit text-sm text-muted-foreground hover:text-foreground">
        ← All assets
      </Link>
      <Suspense fallback={<DetailSkeleton />}>
        <AssetDetail params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function AssetDetail({ params, searchParams }: PageProps<"/assets/[assetId]">) {
  const ctx = await requireOrgContext();
  const { assetId } = await params;
  const { saved } = await searchParams;

  const id = assetIdSchema.safeParse(assetId);
  const asset = id.success ? await getAssetDetail(ctx, id.data) : null;
  // Another organization's asset looks exactly like a missing one.
  if (!asset) notFound();

  const archived = asset.archivedAt !== null;
  const savedMessage = typeof saved === "string" ? SAVED_MESSAGES[saved] : undefined;

  return (
    <>
      <div aria-live="polite" role="status">
        {savedMessage ? (
          <p
            data-testid="saved-banner"
            className="rounded-md bg-status-active-bg px-3 py-2 text-sm text-status-active"
          >
            {savedMessage}
          </p>
        ) : null}
      </div>

      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 flex-col gap-2">
          <p className="kicker">{CATEGORY_LABEL[asset.category]}</p>
          <h1 className="page-title break-words" data-testid="asset-name">
            {asset.name}
          </h1>
          <div>
            <StatusPill status={asset.status} archived={archived} />
          </div>
        </div>
        {!archived ? (
          <div className="flex shrink-0 gap-3">
            <Button asChild size="lg">
              <Link href={`/assets/${asset.id}/edit`}>Edit</Link>
            </Button>
            {can(ctx, "asset:archive") ? <ArchiveAssetButton assetId={asset.id} assetName={asset.name} /> : null}
          </div>
        ) : can(ctx, "asset:restore") ? (
          <div className="shrink-0">
            <RestoreAssetButton assetId={asset.id} />
          </div>
        ) : null}
      </header>

      {archived && asset.archivedAt ? (
        <p
          data-testid="archived-notice"
          className="rounded-md bg-raised px-3 py-2 text-sm text-muted-foreground inset-ring inset-ring-border"
        >
          Archived on <span className="font-mono">{formatDateTime(asset.archivedAt)}</span>. Archived assets
          are read-only and hidden from the asset list
          {can(ctx, "asset:restore") ? " until restored." : "; an admin can restore them."}
        </p>
      ) : null}

      {/* Record layout (Task 7.3): from 1024px, notes and the activity timeline on the left and the
          properties panel on the right; below 1024px one column with the properties first. */}
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_23rem] lg:items-start">
        <aside aria-labelledby="properties-heading" className="flex flex-col gap-3 lg:order-2">
          <h2 id="properties-heading" className="mono-label">
            Properties
          </h2>
          <dl
            data-testid="asset-properties"
            className="grid grid-cols-[6.5rem_minmax(0,1fr)] rounded-xl bg-raised px-4 inset-ring inset-ring-border"
          >
            <Row term="Status">
              <StatusPill status={asset.status} />
            </Row>
            <Row term="Category">
              <span className="inline-flex items-center gap-2">
                <CategoryIcon category={asset.category} className="size-4 text-muted-foreground" />
                {CATEGORY_LABEL[asset.category]}
              </span>
            </Row>
            <Row term="Assignee">
              {asset.assignee ? (
                <span className="flex items-start gap-2">
                  <PersonInitials name={asset.assignee.name} />
                  <span className="flex min-w-0 flex-col">
                    <span>{asset.assignee.name}</span>
                    <span className="font-mono text-xs break-all text-muted-foreground">{asset.assignee.email}</span>
                  </span>
                </span>
              ) : (
                <Empty>Unassigned</Empty>
              )}
            </Row>
            <Row term="Domain">
              {asset.domain ? <span className="font-mono break-all">{asset.domain}</span> : <Empty>No domain</Empty>}
            </Row>
            <Row term="Created">
              <span className="font-mono text-sm tabular-nums">{formatDateTime(asset.createdAt)}</span>
              <span className="block text-sm text-muted-foreground">by {asset.createdBy.name}</span>
            </Row>
            <Row term="Last updated">
              <span className="font-mono text-sm tabular-nums">{formatDateTime(asset.updatedAt)}</span>
            </Row>
            <Row term="Asset ID" last>
              <span className="font-mono text-xs break-all text-muted-foreground">{asset.id}</span>
            </Row>
          </dl>
        </aside>

        <div className="flex min-w-0 flex-col gap-8 lg:order-1">
          <dl className="flex flex-col gap-3">
            <dt className="text-lg font-semibold tracking-[-0.02em]">Notes</dt>
            <dd>
              {asset.notes ? (
                <p className="max-w-[65ch] whitespace-pre-wrap">{asset.notes}</p>
              ) : (
                <Empty>No notes</Empty>
              )}
            </dd>
          </dl>

          <section aria-labelledby="activity-heading" className="flex flex-col gap-4">
            <h2 id="activity-heading" className="text-lg font-semibold tracking-[-0.02em]">
              Activity
            </h2>
            {/* Streams in after the details; only rendered once the asset passed the org check above. */}
            <Suspense fallback={<HistorySkeleton />}>
              <AssetActivity ctx={ctx} assetId={asset.id} />
            </Suspense>
          </section>
        </div>
      </div>
    </>
  );
}

async function AssetActivity({ ctx, assetId }: { ctx: OrgContext; assetId: string }) {
  return <AssetHistory entries={await getAssetHistory(ctx, assetId)} />;
}

function HistorySkeleton() {
  return (
    <div className="flex flex-col gap-6" aria-hidden="true">
      {[0, 1].map((i) => (
        <div key={i} className="grid grid-cols-[2rem_1fr] gap-x-3">
          <div className="size-8 rounded-full bg-raised" />
          <div className="flex flex-col gap-2 pt-1">
            <div className="h-3 w-36 rounded bg-raised" />
            <div className="h-4 w-56 rounded bg-raised" />
          </div>
        </div>
      ))}
      <span className="sr-only">Loading activity…</span>
    </div>
  );
}

// One property: term and value side by side, hairline rule below (the panel is narrow even on
// wide screens, so it never stacks).
function Row({ term, last = false, children }: { term: string; last?: boolean; children: ReactNode }) {
  const rule = last ? "" : "border-b border-border";
  return (
    <>
      <dt className={`mono-label py-3 ${rule}`}>{term}</dt>
      <dd className={`min-w-0 py-3 text-sm ${rule}`}>{children}</dd>
    </>
  );
}

function Empty({ children }: { children: ReactNode }) {
  return <span className="text-muted-foreground">{children}</span>;
}

function DetailSkeleton() {
  return (
    <div className="flex flex-col gap-8" aria-hidden="true">
      <div className="flex flex-col gap-2">
        <div className="h-4 w-24 rounded bg-raised" />
        <div className="h-10 w-72 rounded bg-raised" />
      </div>
      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_23rem]">
        <div className="h-80 rounded-xl bg-raised lg:order-2" />
        <div className="h-48 rounded-xl bg-raised lg:order-1" />
      </div>
      <span className="sr-only">Loading asset…</span>
    </div>
  );
}
