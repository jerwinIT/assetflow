import "server-only";

import { CATEGORY_LABEL, STATUS_LABEL } from "@/lib/assets";
import type { ActivityAction } from "@/server/db/types";

import { TRACKED_FIELDS, type TrackedField } from "./asset-changes";

// Pure formatting of stored AssetActivity rows into what the history UI shows (Task 2.3).
// Unit-tested without a database. The stored `changes` JSON is read defensively: an entry whose
// JSON has an unexpected shape is still shown, just without details.

export const FIELD_LABEL: Record<TrackedField, string> = {
  name: "Name",
  domain: "Domain",
  category: "Category",
  status: "Status",
  assigneeId: "Assignee",
  notes: "Notes",
};

export const FORMER_MEMBER = "Former member";

export type HistoryChange = { field: TrackedField; label: string; from: string | null; to: string | null };

export type HistoryEntry = {
  id: string;
  action: ActivityAction;
  at: Date;
  actorName: string;
  imported: boolean; // CREATED by a CSV import (Task 3.3)
  viaAssistant: boolean; // confirmed from an AI assistant proposal (Task 4.3)
  // CREATED: initial values that were set (from is null). UPDATED: changed fields. ARCHIVED: none.
  changes: HistoryChange[];
};

export type StoredActivity = {
  id: string;
  action: ActivityAction;
  createdAt: Date;
  changes: unknown;
  importJobId?: string | null;
  proposalId?: string | null;
  actor: { name: string };
};

export type MemberName = { id: string; name: string };

export function toHistoryEntries(activities: StoredActivity[], members: MemberName[]): HistoryEntry[] {
  const names = new Map(members.map((m) => [m.id, m.name]));
  const display = (field: TrackedField, value: string | null) => displayValue(field, value, names);

  return activities.map((activity) => ({
    id: activity.id,
    action: activity.action,
    at: activity.createdAt,
    actorName: activity.actor.name,
    imported: activity.importJobId != null,
    viaAssistant: activity.proposalId != null,
    changes: readChanges(activity.action, activity.changes).map(({ field, from, to }) => ({
      field,
      label: FIELD_LABEL[field],
      from: display(field, from),
      to: display(field, to),
    })),
  }));
}

// Raw { field, from, to } values from the stored JSON, in TRACKED_FIELDS order.
function readChanges(action: ActivityAction, json: unknown) {
  if (!isRecord(json)) return [];
  const result: { field: TrackedField; from: string | null; to: string | null }[] = [];

  for (const field of TRACKED_FIELDS) {
    const value = json[field];
    if (action === "CREATED") {
      // Snapshot: list only the values that were actually set.
      if (typeof value === "string" && value !== "") result.push({ field, from: null, to: value });
    } else if (action === "UPDATED") {
      if (isRecord(value) && isNullableString(value.from) && isNullableString(value.to)) {
        result.push({ field, from: value.from, to: value.to });
      }
    }
  }
  return result;
}

function displayValue(field: TrackedField, value: string | null, names: Map<string, string>): string | null {
  if (value === null || value === "") return null;
  switch (field) {
    case "category":
      return CATEGORY_LABEL[value as keyof typeof CATEGORY_LABEL] ?? value;
    case "status":
      return STATUS_LABEL[value as keyof typeof STATUS_LABEL] ?? value;
    case "assigneeId":
      // Names come only from the current organization's members; anyone else is not revealed.
      return names.get(value) ?? FORMER_MEMBER;
    default:
      return value;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNullableString(value: unknown): value is string | null {
  return value === null || typeof value === "string";
}
