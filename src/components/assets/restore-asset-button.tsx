"use client";

import { useActionState } from "react";

import { restoreAssetAction } from "@/actions/asset.actions";
import { FormAlert } from "@/components/forms/form-alert";
import { Button } from "@/components/ui/button";
import { initialFormState } from "@/lib/action-result";

// Restore (unarchive) is harmless and can be undone by archiving again, so it needs no
// confirmation dialog. Shown only to roles that may restore; the server checks the role again
// (permissions.ts). On success the action redirects to the detail page.
export function RestoreAssetButton({ assetId }: { assetId: string }) {
  const [state, formAction, pending] = useActionState(restoreAssetAction, initialFormState);

  return (
    <form action={formAction} className="flex flex-col items-start gap-2 sm:items-end" aria-busy={pending}>
      <input type="hidden" name="assetId" value={assetId} />
      <Button type="submit" size="lg" disabled={pending}>
        {pending ? "Restoring…" : "Restore"}
      </Button>
      <FormAlert message={state.error} />
    </form>
  );
}
