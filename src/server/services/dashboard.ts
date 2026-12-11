import "server-only";

import {
  ASSET_CATEGORIES,
  ASSET_STATUSES,
  type AssetCategoryValue,
  type AssetStatusValue,
} from "@/lib/assets";

import { toHistoryEntries, type HistoryEntry, type MemberName, type StoredActivity } from "./asset-history";

// Pure dashboard shaping (Task 3.1), kept apart from the service so it can be unit-tested without
// a database. Input: active-asset counts per (status, category) pair from the org-scoped repository.

export type CountGroup = { status: AssetStatusValue; category: AssetCategoryValue; count: number };

export type DashboardRow<K extends string> = {
  key: K;
  count: number;
  /** Share of the total, 0–100, for the bar width. 0 when the total is 0. */
  percent: number;
};

export type DashboardSummary = {
  total: number;
  byStatus: DashboardRow<AssetStatusValue>[];
  byCategory: DashboardRow<AssetCategoryValue>[];
};

// Every status and category is always listed (zero when absent), in the fixed option order.
export function toDashboardSummary(groups: CountGroup[]): DashboardSummary {
  const total = groups.reduce((sum, g) => sum + g.count, 0);
  const rows = <K extends string>(keys: readonly K[], keyOf: (g: CountGroup) => K): DashboardRow<K>[] =>
    keys.map((key) => {
      const count = groups.filter((g) => keyOf(g) === key).reduce((sum, g) => sum + g.count, 0);
      return { key, count, percent: total === 0 ? 0 : Math.round((count / total) * 100) };
    });

  return {
    total,
    byStatus: rows(ASSET_STATUSES, (g) => g.status),
    byCategory: rows(ASSET_CATEGORIES, (g) => g.category),
  };
}

// Recent activity feed (Task 7.2). Formatting reuses the asset history rules (toHistoryEntries):
// actor names, "via the assistant", "by CSV import", and assignee names resolved only against
// the current organization's members. The feed lists which fields changed, not their values.

export type RecentActivityItem = {
  id: string;
  action: HistoryEntry["action"];
  at: Date;
  actorName: string;
  asset: { id: string; name: string };
  imported: boolean;
  viaAssistant: boolean;
  /** UPDATED: labels of the fields that changed, in field order. Empty for other actions. */
  changedFields: string[];
};

export function toRecentActivity(
  activities: (StoredActivity & { asset: { id: string; name: string } })[],
  members: MemberName[],
): RecentActivityItem[] {
  const entries = toHistoryEntries(activities, members);
  return entries.map((entry, index) => ({
    id: entry.id,
    action: entry.action,
    at: entry.at,
    actorName: entry.actorName,
    asset: activities[index].asset,
    imported: entry.imported,
    viaAssistant: entry.viaAssistant,
    changedFields: entry.action === "UPDATED" ? entry.changes.map((c) => c.label) : [],
  }));
}
