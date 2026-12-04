"use client";

import Link from "next/link";
import { useActionState } from "react";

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
export function AssetForm(props: AssetFormProps) {
  const action = props.mode === "create" ? createAssetAction : updateAssetAction;
  const [state, formAction, pending] = useActionState(action, initialFormState);
  const values = { ...props.defaults, ...state.values };
  const errors = state.fieldErrors ?? {};
  const memberOptions = props.members.map((m) => ({ value: m.id, label: `${m.name} (${m.email})` }));

  return (
    <form action={formAction} noValidate className="flex flex-col gap-5" aria-busy={pending}>
      <FormAlert message={state.error ?? (state.fieldErrors ? "Please fix the highlighted fields." : undefined)} />
      {props.mode === "edit" ? <input type="hidden" name="assetId" value={props.assetId} /> : null}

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
        className="font-mono"
        defaultValue={values.domain}
        error={errors.domain}
        hint="Optional. Saved without http://, www. or a trailing slash."
      />
      <div className="grid gap-5 sm:grid-cols-2">
        <SelectField
          name="category"
          label="Category"
          required
          options={categoryOptions}
          emptyOption={values.category ? undefined : "Choose a category…"}
          defaultValue={values.category}
          error={errors.category}
        />
        <SelectField
          name="status"
          label="Status"
          required
          options={statusOptions}
          defaultValue={values.status}
          error={errors.status}
        />
      </div>
      <SelectField
        name="assigneeId"
        label="Assignee"
        options={memberOptions}
        emptyOption="Unassigned"
        defaultValue={values.assigneeId}
        error={errors.assigneeId}
        hint="The person responsible for this asset."
      />
      <TextareaField
        name="notes"
        label="Notes"
        rows={4}
        maxLength={ASSET_NOTES_MAX}
        defaultValue={values.notes}
        error={errors.notes}
        hint={`Optional. Up to ${ASSET_NOTES_MAX} characters.`}
      />

      <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-end">
        <Button asChild variant="outline" size="lg">
          <Link href={props.cancelHref}>Cancel</Link>
        </Button>
        <Button type="submit" size="lg" disabled={pending}>
          {props.mode === "create"
            ? pending
              ? "Creating asset…"
              : "Create asset"
            : pending
              ? "Saving changes…"
              : "Save changes"}
        </Button>
      </div>
    </form>
  );
}
