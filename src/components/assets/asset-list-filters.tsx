"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useTransition, type FormEvent } from "react";

import { FormField } from "@/components/forms/form-field";
import { SelectField } from "@/components/forms/choice-fields";
import { Button } from "@/components/ui/button";
import { ASSET_CATEGORIES, ASSET_STATUSES, CATEGORY_LABEL, STATUS_LABEL } from "@/lib/assets";
import {
  ASSET_SEARCH_MAX,
  UNASSIGNED,
  assetListHref,
  clearFiltersHref,
  hasActiveFilters,
  parseAssetListQuery,
  type AssetListQuery,
} from "@/lib/validation/asset-list";

const STATUS_OPTIONS = ASSET_STATUSES.map((value) => ({ value, label: STATUS_LABEL[value] }));
const CATEGORY_OPTIONS = ASSET_CATEGORIES.map((value) => ({ value, label: CATEGORY_LABEL[value] }));

// Compact controls for the one-row bar (Task 7.3).
const CONTROL = "h-10";

type Props = {
  query: AssetListQuery;
  members: readonly { id: string; name: string }[];
};

// Search + filter bar: one compact row from 1024px (labels kept for assistive tech only; each
// select shows its value, e.g. "Any status"). A plain GET form to /assets, so it works without
// JavaScript through Apply. With JavaScript a select applies as soon as it changes, and search
// applies on Enter (not per keystroke: the form remounts on every URL change, which would take
// focus away mid-word); navigation is client-side and drops empty fields so shared URLs stay
// clean. Applying keeps the current view and sort and restarts at page 1. The parent remounts it
// (key) when the URL changes, so the controls always show the current view.
export function AssetListFilters({ query, members }: Props) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [pending, startTransition] = useTransition();
  const assigneeOptions = [
    { value: UNASSIGNED, label: "Unassigned" },
    ...members.map((m) => ({ value: m.id, label: m.name })),
  ];

  // Reads the whole form, with `override` for the field that just changed (its hidden input
  // still holds the old value until React re-renders).
  function apply(override?: { name: string; value: string }) {
    const form = formRef.current;
    if (!form) return;
    const params = new URLSearchParams();
    for (const [key, value] of new FormData(form)) {
      if (typeof value === "string") params.set(key, value);
    }
    if (override) params.set(override.name, override.value);
    const next = parseAssetListQuery(params);
    startTransition(() => router.push(assetListHref(next, { page: 1 })));
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    apply();
  }

  return (
    <form
      ref={formRef}
      action="/assets"
      method="get"
      role="search"
      aria-label="Filter assets"
      aria-busy={pending}
      onSubmit={onSubmit}
      className="grid gap-2 sm:grid-cols-2 lg:grid-cols-[minmax(14rem,2fr)_repeat(3,minmax(9rem,1fr))_auto] lg:items-center"
    >
      <FormField
        name="q"
        label="Search"
        hideLabel
        type="search"
        placeholder="Search name or domain"
        defaultValue={query.q ?? ""}
        maxLength={ASSET_SEARCH_MAX}
        className={CONTROL}
      />
      <SelectField
        name="status"
        hideLabel
        triggerClassName={CONTROL}
        onValueChange={(value) => apply({ name: "status", value })}
        label="Status"
        options={STATUS_OPTIONS}
        defaultValue={query.status}
        emptyOption="Any status"
      />
      <SelectField
        name="category"
        hideLabel
        triggerClassName={CONTROL}
        onValueChange={(value) => apply({ name: "category", value })}
        label="Category"
        options={CATEGORY_OPTIONS}
        defaultValue={query.category}
        emptyOption="Any category"
      />
      <SelectField
        name="assignee"
        hideLabel
        triggerClassName={CONTROL}
        onValueChange={(value) => apply({ name: "assignee", value })}
        label="Assignee"
        options={assigneeOptions}
        defaultValue={query.assignee}
        emptyOption="Anyone"
      />
      {/* Keep the chosen view and sort when filters change (hidden: not filter controls). */}
      {query.view !== "active" ? <input type="hidden" name="view" value={query.view} /> : null}
      {query.sort !== "updated" ? <input type="hidden" name="sort" value={query.sort} /> : null}
      <input type="hidden" name="dir" value={query.dir} />
      <div className="flex items-center gap-1 sm:col-span-2 lg:col-span-1">
        <Button type="submit" variant="outline" disabled={pending}>
          {pending ? "Applying…" : "Apply"}
        </Button>
        {hasActiveFilters(query) ? (
          <Button asChild variant="ghost" className="text-muted-foreground">
            <Link href={clearFiltersHref(query)}>Clear</Link>
          </Button>
        ) : null}
      </div>
    </form>
  );
}
