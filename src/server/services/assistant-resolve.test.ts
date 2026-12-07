import { describe, expect, it } from "vitest";

import { assistantRequestSchema } from "@/lib/validation/assistant";

import { displayAll, displayChanges, matchPerson, type AssetValues, type Member } from "./assistant-resolve";

const members: Member[] = [
  { id: "u1", name: "Maya Okafor", email: "maya@brightline.example" },
  { id: "u2", name: "Theo Lindqvist", email: "theo@brightline.example" },
  { id: "u3", name: "Priya Raman", email: "priya@brightline.example" },
  { id: "u4", name: "Priya Shah", email: "pshah@brightline.example" },
];

describe("matchPerson", () => {
  it.each([
    ["exact email, any case", "THEO@brightline.example", "u2"],
    ["exact full name, any case and spacing", "  maya   okafor ", "u1"],
    ["unique first name", "Theo", "u2"],
  ])("%s", (_label, reference, id) => {
    expect(matchPerson(members, reference)).toEqual({ kind: "one", value: members.find((m) => m.id === id) });
  });

  it("an email outside this member list is not found (another org's member)", () => {
    expect(matchPerson(members, "sam@harborpine.example")).toEqual({ kind: "none" });
  });

  it("a shared first name is ambiguous and lists the candidates", () => {
    const match = matchPerson(members, "priya");
    expect(match.kind).toBe("many");
    if (match.kind === "many") expect(match.candidates.map((m) => m.id)).toEqual(["u3", "u4"]);
  });

  it.each(["Leo", "Theo L", "", "theo@"])("no fuzzy match: %j", (reference) => {
    expect(matchPerson(members, reference)).toEqual({ kind: "none" });
  });
});

describe("display values", () => {
  const before: AssetValues = {
    name: "Site",
    domain: "site.example",
    category: "WEBSITE",
    status: "ACTIVE",
    assigneeId: "u1",
    notes: null,
  };

  it("shows only changed fields, with labels and names", () => {
    const after = { ...before, status: "NEEDS_ATTENTION", assigneeId: "u2" };
    expect(displayChanges(before, after, members)).toEqual({
      before: { status: "Active", assigneeId: "Maya Okafor" },
      after: { status: "Needs attention", assigneeId: "Theo Lindqvist" },
      changed: true,
    });
  });

  it("reports no change when nothing differs", () => {
    expect(displayChanges(before, { ...before }, members).changed).toBe(false);
  });

  it("a removed member shows as a former member", () => {
    expect(displayAll({ ...before, assigneeId: "gone" }, members).assigneeId).toBe("Former member");
  });
});

describe("assistantRequestSchema", () => {
  it("trims and accepts up to 500 characters", () => {
    expect(assistantRequestSchema.parse(`  ${"a".repeat(500)}  `)).toHaveLength(500);
  });

  it.each([
    ["too long", "a".repeat(501), "Keep the request to 500 characters or fewer."],
    ["blank", "   ", "Type a request for the assistant."],
    ["not text", 42, "Type a request for the assistant."],
  ])("rejects %s", (_label, value, message) => {
    const result = assistantRequestSchema.safeParse(value);
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe(message);
  });
});
