import "server-only";

// Pure helpers for the activity log's `changes` JSON (unit-tested without a database).

export const TRACKED_FIELDS = ["name", "domain", "category", "status", "assigneeId", "notes"] as const;
export type TrackedField = (typeof TRACKED_FIELDS)[number];
export type TrackedValues = Record<TrackedField, string | null>;
export type FieldChange = { from: string | null; to: string | null };

// CREATED: the asset's initial values.
export function snapshot(asset: TrackedValues): Record<TrackedField, string | null> {
  return Object.fromEntries(TRACKED_FIELDS.map((field) => [field, asset[field]])) as TrackedValues;
}

// UPDATED: only the fields whose value actually changed, as { field: { from, to } }.
export function diffChanges(
  before: TrackedValues,
  after: TrackedValues,
): Partial<Record<TrackedField, FieldChange>> {
  const changes: Partial<Record<TrackedField, FieldChange>> = {};
  for (const field of TRACKED_FIELDS) {
    if (before[field] !== after[field]) changes[field] = { from: before[field], to: after[field] };
  }
  return changes;
}
