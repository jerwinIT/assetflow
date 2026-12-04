"use client";

import { useActionState } from "react";

import { archiveAssetAction } from "@/actions/asset.actions";
import { FormAlert } from "@/components/forms/form-alert";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { initialFormState } from "@/lib/action-result";

// Archive needs an explicit confirmation. Shown only to roles that may archive; the server
// checks the role again (permissions.ts). On success the action redirects to the detail page.
export function ArchiveAssetButton({ assetId, assetName }: { assetId: string; assetName: string }) {
  const [state, formAction, pending] = useActionState(archiveAssetAction, initialFormState);

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="outline" size="lg">
          Archive
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <form action={formAction} className="flex flex-col gap-4" aria-busy={pending}>
          <input type="hidden" name="assetId" value={assetId} />
          <AlertDialogHeader>
            <AlertDialogTitle>Archive “{assetName}”?</AlertDialogTitle>
            <AlertDialogDescription>
              It will be hidden from the asset list and can no longer be edited. Its history is kept,
              and its domain stays reserved in this workspace.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <FormAlert message={state.error} />
          <AlertDialogFooter>
            <AlertDialogCancel disabled={pending}>Cancel</AlertDialogCancel>
            <Button type="submit" variant="destructive" disabled={pending}>
              {pending ? "Archiving…" : "Archive asset"}
            </Button>
          </AlertDialogFooter>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  );
}
