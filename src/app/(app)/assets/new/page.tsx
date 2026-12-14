import type { Metadata } from "next";
import { Suspense } from "react";

import { AssetForm } from "@/components/assets/asset-form";
import { FormSkeleton } from "@/components/assets/form-skeleton";
import { requireOrgContext } from "@/server/context";
import { listAssignableMembers } from "@/server/services/asset.service";

export const metadata: Metadata = { title: "New asset · AssetFlow" };

export default function NewAssetPage() {
  return (
    <main id="main" className="mx-auto flex w-full max-w-6xl flex-1 flex-col px-4 py-10 sm:px-8">
      {/* Same page width as the other screens, so titles line up; the content stays narrow, aligned left. */}
      <div className="flex w-full max-w-4xl flex-col gap-6">
        <header className="flex flex-col gap-2">
          <p className="kicker">Assets</p>
          <h1 className="page-title">New asset</h1>
          <p className="text-muted-foreground">Record a domain, website or account your team looks after.</p>
        </header>
        <Suspense fallback={<FormSkeleton />}>
          <NewAssetForm />
        </Suspense>
      </div>
    </main>
  );
}

async function NewAssetForm() {
  const ctx = await requireOrgContext();
  const members = await listAssignableMembers(ctx);
  return (
    <AssetForm
      mode="create"
      members={members}
      cancelHref="/assets"
      defaults={{ name: "", domain: "", category: "", status: "ACTIVE", assigneeId: "", notes: "" }}
    />
  );
}
