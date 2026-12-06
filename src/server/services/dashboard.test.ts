import { describe, expect, it } from "vitest";

import { toDashboardSummary } from "./dashboard";

describe("dashboard summary shaping", () => {
  it("lists every status and category with zeros for an empty workspace", () => {
    const summary = toDashboardSummary([]);
    expect(summary.total).toBe(0);
    expect(summary.byStatus.map((r) => [r.key, r.count, r.percent])).toEqual([
      ["ACTIVE", 0, 0],
      ["PENDING", 0, 0],
      ["NEEDS_ATTENTION", 0, 0],
      ["INACTIVE", 0, 0],
    ]);
    expect(summary.byCategory.map((r) => r.key)).toEqual(["DOMAIN", "WEBSITE", "HOSTING", "SOCIAL_ACCOUNT", "OTHER"]);
    expect(summary.byCategory.every((r) => r.count === 0 && r.percent === 0)).toBe(true);
  });

  it("sums (status, category) groups into totals per status and per category", () => {
    const summary = toDashboardSummary([
      { status: "ACTIVE", category: "WEBSITE", count: 2 },
      { status: "ACTIVE", category: "DOMAIN", count: 1 },
      { status: "NEEDS_ATTENTION", category: "WEBSITE", count: 1 },
    ]);
    expect(summary.total).toBe(4);
    expect(Object.fromEntries(summary.byStatus.map((r) => [r.key, r.count]))).toEqual({
      ACTIVE: 3,
      PENDING: 0,
      NEEDS_ATTENTION: 1,
      INACTIVE: 0,
    });
    expect(Object.fromEntries(summary.byCategory.map((r) => [r.key, r.count]))).toEqual({
      DOMAIN: 1,
      WEBSITE: 3,
      HOSTING: 0,
      SOCIAL_ACCOUNT: 0,
      OTHER: 0,
    });
  });

  it("gives each row its rounded share of the total for the bar", () => {
    const summary = toDashboardSummary([
      { status: "ACTIVE", category: "OTHER", count: 2 },
      { status: "PENDING", category: "OTHER", count: 1 },
    ]);
    expect(summary.byStatus.map((r) => r.percent)).toEqual([67, 33, 0, 0]);
    expect(summary.byCategory.find((r) => r.key === "OTHER")?.percent).toBe(100);
  });
});
