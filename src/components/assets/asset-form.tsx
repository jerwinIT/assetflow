"use client";

import Link from "next/link";
import { startTransition, useActionState, type FormEvent, type ReactNode } from "react";

import { createAssetAction, updateAssetAction } from "@/actions/asset.actions";
import { SelectField, TextareaField } from "@/components/forms/choice-fields";
import { FormAlert } from "@/components/forms/form-alert";
import { FormField } from "@/components/forms/form-field";
import { Button } from "@/components/ui/button";
import { initialFormState } from "@/lib/action-result";
import { ASSET_CATEGORIES, ASSET_STATUSES, CATEGORY_LABEL, STATUS_LABEL } from "@/lib/assets";
import { ASSET_NAME_MAX, ASSET_NOTES_MAX } from "@/lib/validation/asset";

export type AssetFormValues = {
  name: string;
  domain: string;
  category: string;
  status: string;
  assigneeId: string;
  notes: string;
};

export type MemberOption = { id: string; name: string; email: string };

const categoryOptions = ASSET_CATEGORIES.map((value) => ({ value, label: CATEGORY_LABEL[value] }));
const statusOptions = ASSET_STATUSES.map((value) => ({ value, label: STATUS_LABEL[value] }));

type AssetFormProps =
  | { mode: "create"; defaults: AssetFormValues; members: MemberOption[]; cancelHref: string }
  | { mode: "edit"; assetId: string; defaults: AssetFormValues; members: MemberOption[]; cancelHref: string };

// Shared by /assets/new and /assets/[assetId]/edit. Validation runs on the server (the action
// re-parses with zod); errors come back per field and the typed values are kept.
// Layout: grouped sections (title + description on the left, fields on the right from md up),
// separated by hairline rules, with the actions in a footer row.
export function AssetForm(props: AssetFormProps) {
  const action = props.mode === "create" ? createAssetAction : updateAssetAction;
  const [state, formAction, pending] = useActionState(action, initialFormState);
  const values = { ...props.defaults, ...state.values };
  const errors = state.fieldErrors ?? {};
  const memberOptions = props.members.map((m) => ({ value: m.id, label: m.name }));
  // Submitted via onSubmit + startTransition instead of <form action>: React resets a form after a
  // form action, and Radix Select then falls back to its first value, losing the user's choice on
  // a failed submit. Without the reset every field keeps what the user entered.
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    startTransition(() => formAction(formData));
  }
  const submitLabel =
    props.mode === "create" ? (pending ? "Creating asset…" : "Create asset") : pending ? "Saving changes…" : "Save changes";

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col" aria-busy={pending}>
      {props.mode === "edit" ? <input type="hidden" name="assetId" value={props.assetId} /> : null}
      <FormAlert message={state.error ?? (state.fieldErrors ? "Please fix the highlighted fields." : undefined)} />

      <Section title="Details" description="What the asset is and where it lives.">
        <FormField
          name="name"
          label="Name"
          placeholder="e.g. Northwind main website"
          required
          maxLength={ASSET_NAME_MAX}
          defaultValue={values.name}
          error={errors.name}
        />
        <FormField
          name="domain"
          label="Domain"
          placeholder="e.g. northwind.example"
          autoComplete="off"
          spellCheck={false}
          className="font-mono placeholder:font-sans"
          defaultValue={values.domain}
          error={errors.domain}
          hint="Optional. Saved without http://, www. or a trailing slash."
        />
        <SelectField
          name="category"
          label="Category"
          options={categoryOptions}
          placeholder="Choose a category"
          defaultValue={values.category}
          error={errors.category}
        />
      </Section>

      <Section title="Status and owner" description="Its current state and who is responsible for it.">
        <div className="grid gap-5 sm:grid-cols-2">
          <SelectField
            name="status"
            label="Status"
            options={statusOptions}
            defaultValue={values.status}
            error={errors.status}
          />
          <SelectField
            name="assigneeId"
            label="Assignee"
            options={memberOptions}
            emptyOption="Unassigned"
            defaultValue={values.assigneeId}
            error={errors.assigneeId}
          />
        </div>
      </Section>

      <Section title="Notes" description="Anything the team should know: renewals, logins kept elsewhere, history.">
        <TextareaField
          name="notes"
          label="Notes"
          rows={5}
          maxLength={ASSET_NOTES_MAX}
          defaultValue={values.notes}
          error={errors.notes}
          hint={`Optional. Up to ${ASSET_NOTES_MAX} characters.`}
        />
      </Section>

      <div className="flex flex-col-reverse gap-3 border-t border-border pt-6 sm:flex-row sm:justify-end">
        <Button asChild variant="outline" size="lg">
          <Link href={props.cancelHref}>Cancel</Link>
        </Button>
        <Button type="submit" size="lg" disabled={pending} className="sm:min-w-36">
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}

function Section({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <section className="grid gap-4 border-t border-border py-8 first-of-type:border-t-0 first-of-type:pt-5 md:grid-cols-[13rem_1fr] md:gap-10">
      <div className="flex flex-col gap-1">
        <h2 className="text-base font-semibold tracking-[-0.02em]">{title}</h2>
        <p className="text-sm text-muted-foreground">{description}</p>
      </div>
      <div className="flex min-w-0 flex-col gap-5">{children}</div>
    </section>
  );
}
