import { describe, expect, it } from "vitest";

import { isActive, navItemsFor } from "./nav";

describe("navItemsFor", () => {
  it("always lists Dashboard and Assets", () => {
    expect(navItemsFor({ canImport: false, assistantOn: false }).map((i) => i.label)).toEqual([
      "Dashboard",
      "Assets",
    ]);
  });

  it("adds Import and Assistant only when allowed, in that order", () => {
    expect(navItemsFor({ canImport: true, assistantOn: true }).map((i) => i.label)).toEqual([
      "Dashboard",
      "Assets",
      "Import",
      "Assistant",
    ]);
    expect(navItemsFor({ canImport: false, assistantOn: true }).map((i) => i.label)).toEqual([
      "Dashboard",
      "Assets",
      "Assistant",
    ]);
  });
});

describe("isActive", () => {
  it("matches the exact path and paths below it", () => {
    expect(isActive("/assets", "/assets")).toBe(true);
    expect(isActive("/assets/abc123", "/assets")).toBe(true);
    expect(isActive("/assets/abc123/edit", "/assets")).toBe(true);
  });

  it("does not match other sections or a shared prefix", () => {
    expect(isActive("/dashboard", "/assets")).toBe(false);
    expect(isActive("/assetsx", "/assets")).toBe(false);
    expect(isActive("/", "/assets")).toBe(false);
  });
});
