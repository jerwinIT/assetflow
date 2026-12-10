import { expect, test } from "@playwright/test";

import { signUpWithWorkspace } from "./helpers";

// Task 7.1: the app shell against the TEST database. Desktop shows the sidebar with the current
// page marked; below 1024px a menu button opens the same navigation in a drawer. A member not
// seeing Import is covered in import.spec.ts.

test("the desktop sidebar shows the workspace and marks the current page", async ({ page }) => {
  await signUpWithWorkspace(page, "shell-desktop");

  const nav = page.getByRole("navigation", { name: "Main" });
  await expect(page.getByTestId("workspace-name")).toHaveText("Northwind Digital");
  await expect(nav.getByRole("link", { name: "Dashboard" })).toHaveAttribute("aria-current", "page");

  await nav.getByRole("link", { name: "Assets" }).click();
  await expect(page).toHaveURL(/\/assets$/);
  await expect(nav.getByRole("link", { name: "Assets" })).toHaveAttribute("aria-current", "page");
  await expect(nav.getByRole("link", { name: "Dashboard" })).not.toHaveAttribute("aria-current");

  // The menu button is for narrow screens only.
  await expect(page.getByRole("button", { name: "Open navigation" })).toBeHidden();
});

test("below 1024px the navigation opens in a drawer", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await signUpWithWorkspace(page, "shell-mobile");

  const menu = page.getByRole("button", { name: "Open navigation" });
  const drawer = page.getByRole("dialog", { name: "Navigation" });

  // The sidebar's navigation is not shown until the drawer opens.
  await expect(page.getByRole("navigation", { name: "Main" })).toBeHidden();

  // Escape closes the drawer and returns focus to the menu button.
  await menu.click();
  await expect(drawer).toBeVisible();
  await expect(drawer.getByRole("link", { name: "Dashboard" })).toHaveAttribute("aria-current", "page");
  await page.keyboard.press("Escape");
  await expect(drawer).toBeHidden();
  await expect(menu).toBeFocused();

  // Following a link navigates and closes the drawer.
  await menu.click();
  await drawer.getByRole("link", { name: "Assets" }).click();
  await expect(page).toHaveURL(/\/assets$/);
  await expect(drawer).toBeHidden();

  // No horizontal page scroll at phone width.
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  expect(overflow).toBe(false);
});
