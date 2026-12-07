import "server-only";

import { CATEGORY_LABEL, STATUS_LABEL, type AssetCategoryValue, type AssetStatusValue } from "@/lib/assets";

import { diffChanges, TRACKED_FIELDS, type TrackedValues } from "./asset-changes";
import { FORMER_MEMBER } from "./asset-history";

// Pure helpers for the assistant's propose step (unit-tested without a database). The members and
// assets passed in always come from the user's own organization (org-scoped repositories).

export type Member = { id: string; name: string; email: string };
export type Match<T> = { kind: "one"; value: T } | { kind: "none" } | { kind: "many"; candidates: T[] };

export const MAX_CANDIDATES = 5;

const normalize = (value: string) => value.trim().replace(/\s+/g, " ").toLowerCase();

// Person reference (CLAUDE.md → AI assistant: references): exact email (case-insensitive), then
// exact full name, then a UNIQUE first name. Nothing fuzzy. An email that matches no member is not
// found, even if it belongs to someone in another organization (they are never in `members`).
export function matchPerson(members: Member[], reference: string): Match<Member> {
  const value = normalize(reference);
  if (value === "") return { kind: "none" };

  const byEmail = members.filter((member) => member.email.toLowerCase() === value);
  if (byEmail.length === 1) return { kind: "one", value: byEmail[0] };
  if (value.includes("@")) return { kind: "none" };

  const byName = members.filter((member) => normalize(member.name) === value);
  if (byName.length === 1) return { kind: "one", value: byName[0] };
  if (byName.length > 1) return { kind: "many", candidates: byName.slice(0, MAX_CANDIDATES) };

  if (!value.includes(" ")) {
    const byFirstName = members.filter((member) => normalize(member.name).split(" ")[0] === value);
    if (byFirstName.length === 1) return { kind: "one", value: byFirstName[0] };
    if (byFirstName.length > 1) return { kind: "many", candidates: byFirstName.slice(0, MAX_CANDIDATES) };
  }
  return { kind: "none" };
}

export const describePeople = (people: Member[]) =>
  people.slice(0, MAX_CANDIDATES).map((person) => `${person.name} (${person.email})`).join(", ");

export const describeAssets = (assets: { name: string; domain: string | null }[]) =>
  assets
    .slice(0, MAX_CANDIDATES)
    .map((asset) => (asset.domain ? `${asset.name} (${asset.domain})` : `${asset.name} (no domain)`))
    .join(", ");

// --- Form values and display values --------------------------------------------------------------

export type AssetValues = TrackedValues;

// What assetInputSchema expects: strings, "" for empty.
export function toFormValues(values: AssetValues): Record<keyof AssetValues, string> {
  return Object.fromEntries(TRACKED_FIELDS.map((field) => [field, values[field] ?? ""])) as Record<
    keyof AssetValues,
    string
  >;
}

// One field's value as the user reads it: enum labels, the assignee's name. null = empty.
export function displayValue(field: keyof AssetValues, value: string | null, members: Member[]): string | null {
  if (value === null) return null;
  switch (field) {
    case "category":
      return CATEGORY_LABEL[value as AssetCategoryValue] ?? value;
    case "status":
      return STATUS_LABEL[value as AssetStatusValue] ?? value;
    case "assigneeId":
      return members.find((member) => member.id === value)?.name ?? FORMER_MEMBER;
    default:
      return value;
  }
}

export type DisplayValues = Record<string, string | null>;

// Create: every field the new asset would have.
export function displayAll(values: AssetValues, members: Member[]): DisplayValues {
  return Object.fromEntries(TRACKED_FIELDS.map((field) => [field, displayValue(field, values[field], members)]));
}

// Update: old → new for the fields that actually change (empty objects when nothing changes).
export function displayChanges(
  before: AssetValues,
  after: AssetValues,
  members: Member[],
): { before: DisplayValues; after: DisplayValues; changed: boolean } {
  const changes = diffChanges(before, after);
  const fields = TRACKED_FIELDS.filter((field) => field in changes);
  return {
    before: Object.fromEntries(fields.map((field) => [field, displayValue(field, before[field], members)])),
    after: Object.fromEntries(fields.map((field) => [field, displayValue(field, after[field], members)])),
    changed: fields.length > 0,
  };
}
