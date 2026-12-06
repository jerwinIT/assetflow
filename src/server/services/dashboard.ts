import "server-only";

import {
  ASSET_CATEGORIES,
  ASSET_STATUSES,
  type AssetCategoryValue,
  type AssetStatusValue,
} from "@/lib/assets";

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
