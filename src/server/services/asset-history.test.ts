import { describe, expect, it } from "vitest";

import { FORMER_MEMBER, toHistoryEntries, type StoredActivity } from "./asset-history";

const at = new Date("2026-12-01T10:00:00Z");
const actor = { name: "Ada Demo" };
const members = [
  { id: "user-1", name: "Ada Demo" },
  { id: "user-2", name: "Grace Demo" },
];

function activity(overrides: Partial<StoredActivity>): StoredActivity {
  return { id: "act-1", action: "UPDATED", createdAt: at, changes: null, actor, ...overrides };
}

describe("asset history formatting", () => {
  it("lists the values set at creation, with labels and member names", () => {
    const [entry] = toHistoryEntries(
      [
        activity({
          action: "CREATED",
          changes: {
            name: "Northwind",
            domain: "northwind.example",
            category: "SOCIAL_ACCOUNT",
            status: "NEEDS_ATTENTION",
            assigneeId: "user-2",
            notes: null,
          },
        }),
      ],
      members,
    );

    expect(entry).toMatchObject({ id: "act-1", action: "CREATED", at, actorName: "Ada Demo" });
    expect(entry.changes).toEqual([
      { field: "name", label: "Name", from: null, to: "Northwind" },
      { field: "domain", label: "Domain", from: null, to: "northwind.example" },
      { field: "category", label: "Category", from: null, to: "Social account" },
      { field: "status", label: "Status", from: null, to: "Needs attention" },
      { field: "assigneeId", label: "Assignee", from: null, to: "Grace Demo" },
    ]);
  });

  it("marks an entry created by a CSV import (Task 3.3)", () => {
    const [manual, imported] = toHistoryEntries(
      [activity({ action: "CREATED" }), activity({ id: "act-2", action: "CREATED", importJobId: "job-1" })],
      members,
    );
    expect(manual.imported).toBe(false);
    expect(imported.imported).toBe(true);
  });

  it("marks an entry confirmed from an assistant proposal (Task 4.3)", () => {
    const [manual, assisted] = toHistoryEntries(
      [activity({ action: "ARCHIVED" }), activity({ id: "act-2", action: "ARCHIVED", proposalId: "prop-1" })],
      members,
    );
    expect(manual.viaAssistant).toBe(false);
    expect(assisted.viaAssistant).toBe(true);
  });

  it("shows old and new values for an edit, in field order", () => {
    const [entry] = toHistoryEntries(
      [
        activity({
          changes: {
            assigneeId: { from: "user-1", to: null },
            status: { from: "ACTIVE", to: "INACTIVE" },
          },
        }),
      ],
      members,
    );

    expect(entry.changes).toEqual([
      { field: "status", label: "Status", from: "Active", to: "Inactive" },
      { field: "assigneeId", label: "Assignee", from: "Ada Demo", to: null },
    ]);
  });

  it("does not reveal who an assignee was when they are not a member of this organization", () => {
    const [entry] = toHistoryEntries(
      [activity({ changes: { assigneeId: { from: "someone-else", to: "user-1" } } })],
      members,
    );
    expect(entry.changes[0]).toMatchObject({ from: FORMER_MEMBER, to: "Ada Demo" });
  });

  it("has no details for an archive entry", () => {
    const [entry] = toHistoryEntries([activity({ action: "ARCHIVED", changes: null })], members);
    expect(entry).toMatchObject({ action: "ARCHIVED", changes: [] });
  });

  it("has no details for a restore entry", () => {
    const [entry] = toHistoryEntries([activity({ action: "RESTORED", changes: null })], members);
    expect(entry).toMatchObject({ action: "RESTORED", changes: [] });
  });

  it("keeps an entry whose stored JSON has an unexpected shape, without details", () => {
    const entries = toHistoryEntries(
      [
        activity({ id: "a", changes: "garbage" }),
        activity({ id: "b", changes: [1, 2] }),
        activity({ id: "c", changes: { name: { from: 1, to: "x" }, unknownField: { from: "a", to: "b" } } }),
      ],
      members,
    );
    expect(entries.map((e) => [e.id, e.changes])).toEqual([
      ["a", []],
      ["b", []],
      ["c", []],
    ]);
  });

  it("keeps the stored order", () => {
    const entries = toHistoryEntries(
      [activity({ id: "first", action: "CREATED" }), activity({ id: "second" }), activity({ id: "third", action: "ARCHIVED" })],
      members,
    );
    expect(entries.map((e) => e.id)).toEqual(["first", "second", "third"]);
  });
});
