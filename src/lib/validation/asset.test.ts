import { describe, expect, it } from "vitest";

import { assetInputSchema, normalizeDomain } from "./asset";

const valid = {
  name: "Northwind main site",
  domain: "",
  category: "WEBSITE",
  status: "ACTIVE",
  assigneeId: "",
  notes: "",
};

describe("normalizeDomain", () => {
  it.each([
    ["Northwind.example", "northwind.example"],
    ["  https://www.Northwind.example/  ", "northwind.example"],
    ["http://shop.northwind.example", "shop.northwind.example"],
    ["www.northwind.example//", "northwind.example"],
    ["northwind.example/blog/", "northwind.example/blog"],
    ["wwwhost.example", "wwwhost.example"],
  ])("normalizes %j to %j", (input, expected) => {
    expect(normalizeDomain(input)).toBe(expected);
  });

  it("turns empty or blank input into null", () => {
    expect(normalizeDomain("")).toBeNull();
    expect(normalizeDomain("   ")).toBeNull();
    expect(normalizeDomain("https://")).toBeNull();
    expect(normalizeDomain(null)).toBeNull();
  });
});

describe("assetInputSchema", () => {
  it("accepts a minimal asset and turns empty optional fields into null", () => {
    const parsed = assetInputSchema.parse(valid);
    expect(parsed).toEqual({
      name: "Northwind main site",
      domain: null,
      category: "WEBSITE",
      status: "ACTIVE",
      assigneeId: null,
      notes: null,
    });
  });

  it("normalizes the domain and trims text", () => {
    const parsed = assetInputSchema.parse({
      ...valid,
      name: "  Shop  ",
      domain: "HTTPS://www.Shop.Example/",
      notes: "  renew in May  ",
      assigneeId: " user-1 ",
    });
    expect(parsed).toMatchObject({ name: "Shop", domain: "shop.example", notes: "renew in May", assigneeId: "user-1" });
  });

  it("explains each invalid field", () => {
    const result = assetInputSchema.safeParse({
      name: "  ",
      domain: "not a domain",
      category: "",
      status: "ARCHIVED",
      assigneeId: "",
      notes: "x".repeat(2001),
    });
    expect(result.success).toBe(false);
    const messages = Object.fromEntries(result.error!.issues.map((i) => [String(i.path[0]), i.message]));
    expect(messages).toEqual({
      name: "Enter a name for the asset.",
      domain: "Enter a domain like example.com, or leave it empty.",
      category: "Choose a category.",
      status: "Choose a status.",
      notes: "Notes must be 2000 characters or fewer.",
    });
  });

  it.each(["northwind", "north wind.example", "northwind.", "@northwind.example"])(
    "rejects the domain %j",
    (domain) => {
      expect(assetInputSchema.safeParse({ ...valid, domain }).success).toBe(false);
    },
  );

  it("rejects an overlong name and domain", () => {
    expect(assetInputSchema.safeParse({ ...valid, name: "x".repeat(121) }).success).toBe(false);
    const longDomain = `${"a".repeat(250)}.example`;
    const result = assetInputSchema.safeParse({ ...valid, domain: longDomain });
    expect(result.error?.issues.map((i) => i.message)).toEqual(["Domain must be 253 characters or fewer."]);
  });
});
