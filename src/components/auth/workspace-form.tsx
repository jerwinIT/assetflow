"use client";

import { useActionState } from "react";

import { createWorkspaceAction } from "@/actions/onboarding.actions";
import { FormAlert } from "@/components/forms/form-alert";
import { FormField } from "@/components/forms/form-field";
import { Button } from "@/components/ui/button";
import { initialFormState } from "@/lib/action-result";

export function WorkspaceForm() {
  const [state, formAction, pending] = useActionState(createWorkspaceAction, initialFormState);

  return (
    <form action={formAction} noValidate className="flex flex-col gap-4" aria-busy={pending}>
      <FormAlert message={state.error} />
      <FormField
        name="name"
        label="Workspace name"
        placeholder="e.g. Northwind Digital"
        autoComplete="organization"
        required
        defaultValue={state.values?.name}
        error={state.fieldErrors?.name}
        hint="Usually your agency's name. You'll be its admin."
      />
      <Button type="submit" size="lg" className="mt-2 w-full" disabled={pending}>
        {pending ? "Creating workspace…" : "Create workspace"}
      </Button>
    </form>
  );
}
