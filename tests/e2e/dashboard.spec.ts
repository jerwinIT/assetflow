import { expect, test } from "@playwright/test";

import { choose, field, signUpWithWorkspace } from "./helpers";

// Dashboard (Task 3.1) against the TEST database: empty state for a new workspace, then counts
// after creating an asset.
test("dashboard shows the empty state, then counts a new asset", async ({ page }) => {
  test.slow();
  await signUpWithWorkspace(page, "dashboard");

  await expect(page.getByTestId("dashboard-empty")).toBeVisible();
  await expect(page.getByTestId("dashboard-empty")).toContainText("Archived assets are not counted.");

  await page.getByRole("link", { name: "Add an asset" }).click();
  await expect(page).toHaveURL(/\/assets\/new$/);
  await field(page, "Name", { exact: true }).fill("Northwind status page");
  await choose(page, "Category", "Hosting");
  await choose(page, "Status", "Pending");
  await page.getByRole("button", { name: "Create asset" }).click();
  await expect(page).toHaveURL(/\/assets\/[^/]+\?saved=created$/);

  await page.goto("/dashboard");
  await expect(page.getByTestId("dashboard-total")).toHaveText("1");
  await expect(page.getByText("Archived assets are not counted.")).toBeVisible();

  const count = (section: string, key: string) =>
    page.getByTestId(section).locator(`[data-testid="dashboard-row"][data-key="${key}"]`).getByTestId("dashboard-count");
  await expect(count("dashboard-by-status", "PENDING")).toHaveText("1");
  await expect(count("dashboard-by-status", "ACTIVE")).toHaveText("0");
  await expect(count("dashboard-by-category", "HOSTING")).toHaveText("1");
  await expect(count("dashboard-by-category", "DOMAIN")).toHaveText("0");
});
