import { expect, test } from "@playwright/test";

import { choose, field, signUpWithWorkspace } from "./helpers";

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

// Task 7.4: the remaining screens fit the shell. At phone width none scrolls sideways, and on
// desktop every page title starts at the same place (forms and the assistant are narrower, aligned left).
test("the remaining screens fit the shell at 375 and line up on desktop", async ({ page }) => {
  test.slow();
  await page.setViewportSize({ width: 375, height: 812 });
  const unique = await signUpWithWorkspace(page, "shell-screens");

  // Create one asset so its edit page can be checked too.
  await page.goto("/assets/new");
  await field(page, "Name").fill("Shell check site");
  await field(page, "Domain").fill(`shell-${unique}.example`);
  await choose(page, "Category", "Website");
  await page.getByRole("button", { name: "Create asset" }).click();
  await expect(page).toHaveURL(/\/assets\/[^/?]+\?saved=created$/);
  const assetPath = new URL(page.url()).pathname;

  const screens = ["/assets/new", `${assetPath}/edit`, "/import", "/assistant", "/assets/does-not-exist"];
  for (const path of screens) {
    await page.goto(path);
    await expect(page.locator("main h1")).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    expect(overflow, `${path} scrolls sideways at 375`).toBe(false);
  }

  await page.setViewportSize({ width: 1440, height: 900 });
  const titleLeft = async (path: string) => {
    await page.goto(path);
    const box = await page.locator("main h1").boundingBox();
    expect(box, `${path} has a title`).not.toBeNull();
    return Math.round(box!.x);
  };
  // A page tall enough to scroll gets a vertical scrollbar, which shifts the centered page area by
  // half its width; allow that, but not the 128px a centered narrower page used to be off by.
  const reference = await titleLeft("/dashboard");
  const pages = ["/assets", "/assets/new", `${assetPath}/edit`, "/import", "/assistant", "/assets/does-not-exist"];
  for (const path of pages) {
    const offset = Math.abs((await titleLeft(path)) - reference);
    expect(offset, `${path} title lines up with the dashboard's`).toBeLessThanOrEqual(10);
  }
});
