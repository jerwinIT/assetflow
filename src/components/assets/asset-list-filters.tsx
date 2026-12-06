"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTransition, type FormEvent } from "react";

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

type Props = {
  query: AssetListQuery;
  members: readonly { id: string; name: string }[];
};

// Search + filter bar. A plain GET form to /assets, so it works without JavaScript; with JavaScript
// it navigates client-side and drops empty fields so shared URLs stay clean. Applying filters keeps
// the current sort and restarts at page 1. The parent remounts it (key) when the URL changes, so the
// selects always show the current view.
export function AssetListFilters({ query, members }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const assigneeOptions = [
    { value: UNASSIGNED, label: "Unassigned" },
    ...members.map((m) => ({ value: m.id, label: m.name })),
  ];

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const params = new URLSearchParams();
    for (const [key, value] of new FormData(event.currentTarget)) {
      if (typeof value === "string") params.set(key, value);
    }
    const next = parseAssetListQuery(params);
    startTransition(() => router.push(assetListHref(next, { page: 1 })));
  }

  return (
    <form
      action="/assets"
      method="get"
      role="search"
      aria-label="Filter assets"
      onSubmit={onSubmit}
      className="grid gap-4 rounded-xl bg-raised p-4 inset-ring inset-ring-border sm:grid-cols-2 lg:grid-cols-[2fr_1fr_1fr_1fr_auto] lg:items-end"
    >
      <FormField
        name="q"
        label="Search"
        type="search"
        placeholder="Name or domain"
        defaultValue={query.q ?? ""}
        maxLength={ASSET_SEARCH_MAX}
      />
      <SelectField name="status" label="Status" options={STATUS_OPTIONS} defaultValue={query.status} emptyOption="Any status" />
      <SelectField
        name="category"
        label="Category"
        options={CATEGORY_OPTIONS}
        defaultValue={query.category}
        emptyOption="Any category"
      />
      <SelectField
        name="assignee"
        label="Assignee"
        options={assigneeOptions}
        defaultValue={query.assignee}
        emptyOption="Anyone"
      />
      {/* Keep the chosen view and sort when filters change (hidden: not filter controls). */}
      {query.view !== "active" ? <input type="hidden" name="view" value={query.view} /> : null}
      {query.sort !== "updated" ? <input type="hidden" name="sort" value={query.sort} /> : null}
      <input type="hidden" name="dir" value={query.dir} />
      <div className="flex items-center gap-2 sm:col-span-2 lg:col-span-1">
        <Button type="submit" variant="outline" size="lg" disabled={pending}>
          {pending ? "Applying…" : "Apply"}
        </Button>
        {hasActiveFilters(query) ? (
          <Button asChild variant="ghost" size="lg">
            <Link href={clearFiltersHref(query)}>Clear</Link>
          </Button>
        ) : null}
      </div>
    </form>
  );
}
