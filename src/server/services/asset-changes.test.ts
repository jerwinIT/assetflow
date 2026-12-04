import { describe, expect, it } from "vitest";

import { diffChanges, snapshot, type TrackedValues } from "./asset-changes";

const base: TrackedValues = {
  name: "Northwind",
  domain: "northwind.example",
  category: "WEBSITE",
  status: "ACTIVE",
  assigneeId: null,
  notes: null,
};

describe("asset activity changes", () => {
  it("snapshots only the tracked fields", () => {
    const withExtras = { ...base, id: "a1", organizationId: "org-1", archivedAt: null };
    expect(snapshot(withExtras)).toEqual(base);
  });

  it("records only fields that changed, with old and new values", () => {
    const after = { ...base, status: "NEEDS_ATTENTION", assigneeId: "user-2", notes: null };
    expect(diffChanges(base, after)).toEqual({
      status: { from: "ACTIVE", to: "NEEDS_ATTENTION" },
      assigneeId: { from: null, to: "user-2" },
    });
  });

  it("returns no changes when nothing differs", () => {
    expect(diffChanges(base, { ...base })).toEqual({});
  });

  it("records a field being cleared", () => {
    expect(diffChanges(base, { ...base, domain: null })).toEqual({
      domain: { from: "northwind.example", to: null },
    });
  });
});
