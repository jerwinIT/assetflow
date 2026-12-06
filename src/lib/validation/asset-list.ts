import { z } from "zod";

import { ASSET_CATEGORIES, ASSET_STATUSES, type AssetCategoryValue, type AssetStatusValue } from "@/lib/assets";

// Asset list view state (Task 2.2). The URL is the source of truth, so a view can be shared:
//   /assets?view=archived&q=…&status=…&category=…&assignee=<userId>|unassigned&sort=name|updated&dir=asc|desc&page=N
// `view` picks active (default) or archived assets; the other parameters work the same in both.
// Client-safe: the filter bar and the server page both use it. Parsing is lenient: an unknown or
// malformed value falls back to its default instead of failing, so a mistyped shared link still
// opens the list. organizationId is never part of this query (it comes from OrgContext).

export const ASSET_LIST_PAGE_SIZE = 25;
export const ASSET_SEARCH_MAX = 120;
export const ASSET_SORTS = ["updated", "name"] as const;
export const SORT_DIRECTIONS = ["asc", "desc"] as const;
export const ASSET_VIEWS = ["active", "archived"] as const;
// Assignee filter value meaning "no assignee". User ids are random strings, so they can't clash.
export const UNASSIGNED = "unassigned";

export type AssetSort = (typeof ASSET_SORTS)[number];
export type SortDirection = (typeof SORT_DIRECTIONS)[number];
export type AssetView = (typeof ASSET_VIEWS)[number];

export type AssetListQuery = {
  view: AssetView;
  q?: string;
  status?: AssetStatusValue;
  category?: AssetCategoryValue;
  assignee?: string;
  sort: AssetSort;
  dir: SortDirection;
  page: number;
};

export type AssetListFilters = Pick<AssetListQuery, "q" | "status" | "category" | "assignee">;

// Newest first for "last updated", A→Z for name.
export function defaultDirection(sort: AssetSort): SortDirection {
  return sort === "name" ? "asc" : "desc";
}

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .transform((value) => (value === "" ? undefined : value.slice(0, max)))
    .optional()
    .catch(undefined);

const schema = z.object({
  view: z.enum(ASSET_VIEWS).catch("active"),
  q: optionalText(ASSET_SEARCH_MAX),
  status: z.enum(ASSET_STATUSES).optional().catch(undefined),
  category: z.enum(ASSET_CATEGORIES).optional().catch(undefined),
  assignee: optionalText(100),
  sort: z.enum(ASSET_SORTS).catch("updated"),
  dir: z.enum(SORT_DIRECTIONS).optional().catch(undefined),
  page: z.coerce.number().int().min(1).max(100_000).catch(1),
});

export type RawSearchParams = Record<string, string | string[] | undefined>;

export function parseAssetListQuery(raw: RawSearchParams | URLSearchParams): AssetListQuery {
  const get = (key: string) => {
    const value = raw instanceof URLSearchParams ? raw.get(key) : raw[key];
    return Array.isArray(value) ? value[0] : (value ?? undefined);
  };
  const parsed = schema.parse({
    view: get("view"),
    q: get("q"),
    status: emptyToUndefined(get("status")),
    category: emptyToUndefined(get("category")),
    assignee: get("assignee"),
    sort: get("sort"),
    dir: get("dir"),
    page: get("page"),
  });
  return { ...parsed, dir: parsed.dir ?? defaultDirection(parsed.sort) };
}

export function hasActiveFilters(query: AssetListFilters): boolean {
  return Boolean(query.q || query.status || query.category || query.assignee);
}

// "?…" for a list link, leaving out default values so URLs stay short; "" when everything is default.
export function assetListHref(query: AssetListQuery, overrides: Partial<AssetListQuery> = {}): string {
  const next = { ...query, ...overrides };
  const params = new URLSearchParams();
  if (next.view !== "active") params.set("view", next.view);
  if (next.q) params.set("q", next.q);
  if (next.status) params.set("status", next.status);
  if (next.category) params.set("category", next.category);
  if (next.assignee) params.set("assignee", next.assignee);
  if (next.sort !== "updated") params.set("sort", next.sort);
  if (next.dir !== defaultDirection(next.sort)) params.set("dir", next.dir);
  if (next.page > 1) params.set("page", String(next.page));
  const search = params.toString();
  return `/assets${search ? `?${search}` : ""}`;
}

// "Clear filters": same view and sort, no search or filters, first page.
export function clearFiltersHref(query: AssetListQuery): string {
  return assetListHref({ view: query.view, sort: query.sort, dir: query.dir, page: 1 });
}

// Active/Archived switch: keeps search, filters and sort; paging restarts.
export function viewHref(query: AssetListQuery, view: AssetView): string {
  return assetListHref(query, { view, page: 1 });
}

// Link for a sortable column header: the same column flips direction, another column starts at its
// default direction. Filters are kept; paging restarts.
export function sortHref(query: AssetListQuery, sort: AssetSort): string {
  const dir = query.sort === sort ? (query.dir === "asc" ? "desc" : "asc") : defaultDirection(sort);
  return assetListHref(query, { sort, dir, page: 1 });
}

function emptyToUndefined(value: string | undefined) {
  return value === "" ? undefined : value;
}
