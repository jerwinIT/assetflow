import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense, type ReactNode } from "react";

import { ArchiveAssetButton } from "@/components/assets/archive-asset-button";
import { AssetHistory } from "@/components/assets/asset-history";
import { RestoreAssetButton } from "@/components/assets/restore-asset-button";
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
    <main id="main" className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-8 px-4 py-10 sm:px-8">
      <Link href="/assets" className="text-sm text-muted-foreground hover:text-foreground">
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

      <dl className="grid grid-cols-1 rounded-xl bg-raised px-5 inset-ring inset-ring-border sm:grid-cols-[10rem_1fr]">
        <Row term="Domain">
          {asset.domain ? <span className="font-mono break-all">{asset.domain}</span> : <Empty>No domain</Empty>}
        </Row>
        <Row term="Category">{CATEGORY_LABEL[asset.category]}</Row>
        <Row term="Status">
          <StatusPill status={asset.status} />
        </Row>
        <Row term="Assignee">
          {asset.assignee ? (
            <>
              {asset.assignee.name}{" "}
              <span className="font-mono text-sm text-muted-foreground">{asset.assignee.email}</span>
            </>
          ) : (
            <Empty>Unassigned</Empty>
          )}
        </Row>
        <Row term="Notes">
          {asset.notes ? <p className="max-w-[60ch] whitespace-pre-wrap">{asset.notes}</p> : <Empty>No notes</Empty>}
        </Row>
        <Row term="Created">
          <span className="font-mono text-sm tabular-nums">{formatDateTime(asset.createdAt)}</span>{" "}
          <span className="text-muted-foreground">by {asset.createdBy.name}</span>
        </Row>
        <Row term="Last updated">
          <span className="font-mono text-sm tabular-nums">{formatDateTime(asset.updatedAt)}</span>
        </Row>
        <Row term="Asset ID" last>
          <span className="font-mono text-sm break-all text-muted-foreground">{asset.id}</span>
        </Row>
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
    </>
  );
}

async function AssetActivity({ ctx, assetId }: { ctx: OrgContext; assetId: string }) {
  return <AssetHistory entries={await getAssetHistory(ctx, assetId)} />;
}

function HistorySkeleton() {
  return (
    <div className="flex flex-col gap-6 border-l border-line-2 pl-5" aria-hidden="true">
      {[0, 1].map((i) => (
        <div key={i} className="flex flex-col gap-2">
          <div className="h-3 w-36 rounded bg-raised" />
          <div className="h-4 w-56 rounded bg-raised" />
        </div>
      ))}
      <span className="sr-only">Loading activity…</span>
    </div>
  );
}

function Row({ term, last = false, children }: { term: string; last?: boolean; children: ReactNode }) {
  const rule = last ? "" : "border-b border-border";
  return (
    <>
      <dt className={`mono-label pt-4 sm:py-4 ${rule} max-sm:border-0`}>{term}</dt>
      <dd className={`pt-1 pb-4 sm:py-4 ${rule}`}>{children}</dd>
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
      <div className="h-80 rounded-xl bg-raised" />
      <span className="sr-only">Loading asset…</span>
    </div>
  );
}
