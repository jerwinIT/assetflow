import { describe, expect, it } from "vitest";

import { ASSET_CATEGORIES, ASSET_STATUSES } from "@/lib/assets";

import { parseModelOutput, PROVIDER_OUTPUT_SCHEMA } from "./action-schema";

// Model output is untrusted (CLAUDE.md → AI assistant: actions and validation). Everything that
// isn't exactly one known action with known fields and in-enum values is rejected.

const update = { action: "update", target: { by: "domain", value: "example.com" }, changes: { status: "ACTIVE" } };
const create = {
  action: "create",
  name: "New site",
  domain: null,
  category: "WEBSITE",
  status: null,
  assignee: null,
  notes: null,
};

describe("parseModelOutput: accepted", () => {
  it.each([
    ["update", update],
    ["create", create],
    ["archive", { action: "archive", target: { by: "name", value: "Old site" } }],
    ["restore", { action: "restore", target: { by: "name", value: "Old site" } }],
    ["none", { action: "none", reason: "That is a question, not a change." }],
    ["unassign", { ...update, changes: { assignee: null } }],
  ])("%s", (_label, proposal) => {
    expect(parseModelOutput({ proposal })).toEqual(proposal);
  });

  it("parses JSON text, as the real provider returns it", () => {
    expect(parseModelOutput(JSON.stringify({ proposal: update }))).toEqual(update);
  });
});

describe("parseModelOutput: rejected", () => {
  it.each([
    ["malformed JSON", '{"proposal": {"action": "upd'],
    ["empty text", ""],
    ["plain prose (e.g. a refusal written as text)", "I can't help with that."],
    ["null", null],
    ["no envelope", update],
    ["unknown top-level field", { proposal: update, note: "x" }],
    ["unknown field in the action", { proposal: { ...update, organizationId: "org_other" } }],
    ["unknown field in changes", { proposal: { ...update, changes: { status: "ACTIVE", archivedAt: null } } }],
    ["unknown field in target", { proposal: { ...update, target: { by: "id", value: "abc" } } }],
    ["unknown action", { proposal: { action: "delete", target: { by: "name", value: "x" } } }],
    ["out-of-enum status", { proposal: { ...update, changes: { status: "ARCHIVED" } } }],
    ["out-of-enum category", { proposal: { ...create, category: "EMAIL" } }],
    ["wrong type (number name)", { proposal: { ...create, name: 42 } }],
    ["wrong type (target as string)", { proposal: { ...update, target: "example.com" } }],
    ["missing required field", { proposal: { action: "create", name: "x", category: "WEBSITE" } }],
    ["several actions (array)", { proposal: [update, update] }],
    ["several actions (extra key)", { proposal: update, proposals: [update] }],
    ["update with no changes", { proposal: { ...update, changes: {} } }],
    ["blank name", { proposal: { ...create, name: "  " } }],
    ["over-long reason", { proposal: { action: "none", reason: "x".repeat(201) } }],
  ])("%s", (_label, raw) => {
    expect(parseModelOutput(raw)).toBeNull();
  });
});

// The JSON Schema sent to the provider stays within the documented structured-outputs subset and
// in step with the zod schema's enums.
describe("PROVIDER_OUTPUT_SCHEMA", () => {
  const nodes: Record<string, unknown>[] = [];
  const walk = (node: unknown) => {
    if (Array.isArray(node)) return node.forEach(walk);
    if (node && typeof node === "object") {
      nodes.push(node as Record<string, unknown>);
      Object.values(node).forEach(walk);
    }
  };
  walk(PROVIDER_OUTPUT_SCHEMA);

  it("has an object root and additionalProperties: false on every object", () => {
    expect(PROVIDER_OUTPUT_SCHEMA.type).toBe("object");
    for (const node of nodes.filter((n) => n.type === "object")) expect(node.additionalProperties).toBe(false);
  });

  it("uses no unsupported keywords", () => {
    const unsupported = ["oneOf", "minLength", "maxLength", "minimum", "maximum", "multipleOf", "pattern"];
    for (const node of nodes) for (const key of unsupported) expect(node).not.toHaveProperty(key);
    for (const node of nodes.filter((n) => "anyOf" in n)) {
      expect(node).not.toHaveProperty("type");
      expect(node).not.toHaveProperty("properties");
    }
  });

  it("never puts an enum next to a type array (the API rejects it; nullable enums use anyOf)", () => {
    for (const node of nodes.filter((n) => "enum" in n)) {
      expect(typeof node.type).toBe("string");
      expect(node.enum as unknown[]).not.toContain(null);
    }
  });

  it("lists the same categories and statuses as the app", () => {
    const enums = nodes.filter((n) => Array.isArray(n.enum)).map((n) => (n.enum as unknown[]).filter((v) => v !== null));
    expect(enums).toContainEqual([...ASSET_CATEGORIES]);
    expect(enums).toContainEqual([...ASSET_STATUSES]);
  });
});
