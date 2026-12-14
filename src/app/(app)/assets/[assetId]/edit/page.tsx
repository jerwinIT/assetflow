import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";

import { AssetForm } from "@/components/assets/asset-form";
import { FormSkeleton } from "@/components/assets/form-skeleton";
import { assetIdSchema } from "@/lib/validation/asset";
import { requireOrgContext } from "@/server/context";
import { getAssetDetail, listAssignableMembers } from "@/server/services/asset.service";

export const metadata: Metadata = { title: "Edit asset · AssetFlow" };

export default function EditAssetPage({ params }: PageProps<"/assets/[assetId]/edit">) {
  return (
    <main id="main" className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 py-10 sm:px-8">
      {/* Same page width as the other screens, so titles line up; the content stays narrow, aligned left. */}
      <div className="flex w-full max-w-4xl flex-col gap-6">
        <header className="flex flex-col gap-2">
          <p className="kicker">Assets</p>
          <h1 className="page-title">Edit asset</h1>
        </header>
        <Suspense fallback={<FormSkeleton />}>
          <EditAssetForm params={params} />
        </Suspense>
      </div>
    </main>
  );
}

async function EditAssetForm({ params }: Pick<PageProps<"/assets/[assetId]/edit">, "params">) {
  const ctx = await requireOrgContext();
  const { assetId } = await params;

  const id = assetIdSchema.safeParse(assetId);
  const asset = id.success ? await getAssetDetail(ctx, id.data) : null;
  if (!asset) notFound();
  // Archived assets are read-only; the detail page explains why.
  if (asset.archivedAt) redirect(`/assets/${asset.id}`);

  const members = await listAssignableMembers(ctx);
  // Keep a current assignee selectable even if they are no longer a member.
  if (asset.assignee && !members.some((m) => m.id === asset.assignee?.id)) members.push(asset.assignee);

  return (
    <AssetForm
      mode="edit"
      assetId={asset.id}
      members={members}
      cancelHref={`/assets/${asset.id}`}
      defaults={{
        name: asset.name,
        domain: asset.domain ?? "",
        category: asset.category,
        status: asset.status,
        assigneeId: asset.assigneeId ?? "",
        notes: asset.notes ?? "",
      }}
    />
  );
}
