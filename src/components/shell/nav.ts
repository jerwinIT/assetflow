// Pure navigation helpers for the app shell (Task 7.1). No React and no server imports, so the
// client nav components and unit tests can use them. Which items a user sees is decided on the
// server (layout) from can() and the assistant flag; hiding a link is convenience only, since
// every page and action checks permissions itself.

export type NavIconName = "dashboard" | "assets" | "import" | "assistant";

export type NavItem = { href: string; label: string; icon: NavIconName };

export function navItemsFor(options: { canImport: boolean; assistantOn: boolean }): NavItem[] {
  const items: NavItem[] = [
    { href: "/dashboard", label: "Dashboard", icon: "dashboard" },
    { href: "/assets", label: "Assets", icon: "assets" },
  ];
  if (options.canImport) items.push({ href: "/import", label: "Import", icon: "import" });
  if (options.assistantOn) items.push({ href: "/assistant", label: "Assistant", icon: "assistant" });
  return items;
}

// A link is active on its own path and any path below it (/assets/123/edit → Assets), but not on
// a path that merely starts with the same letters (/assetsx).
export function isActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}
