import { expect, test, type Page } from "@playwright/test";

import { choose, signUpWithWorkspace } from "./helpers";

// Asset list journey (Task 2.2) against the TEST database: search, filter, sort, URL sharing and
// the no-results state, in a fresh synthetic workspace.

async function createAsset(page: Page, name: string, domain: string, category: string, status?: string) {
  await page.goto("/assets/new");
  await page.getByLabel("Name").fill(name);
  await page.getByLabel("Domain").fill(domain);
  await choose(page, "Category", category);
  if (status) await choose(page, "Status", status);
  await page.getByRole("button", { name: "Create asset" }).click();
  await expect(page).toHaveURL(/\?saved=created$/);
}

const rowNames = (page: Page) => page.getByTestId("assets-table").locator("tbody tr td:first-child");

test("search, filter and sort the asset list, with the view kept in the URL", async ({ page }) => {
  // Long journey against the hosted test database: allow 3× the default timeout.
  test.slow();
  const unique = await signUpWithWorkspace(page, "list");
  await createAsset(page, "Alpha site", `alpha-${unique}.example`, "Website");
  await createAsset(page, "Bravo domain", `bravo-${unique}.example`, "Domain", "Needs attention");
  await createAsset(page, "Charlie hosting", `charlie-${unique}.example`, "Hosting");

  await page.goto("/assets");
  await expect(rowNames(page)).toHaveText(["Charlie hosting", "Bravo domain", "Alpha site"]); // newest first
  await expect(page.getByTestId("assets-range")).toHaveText("Showing 1–3 of 3");

  // Sort by name, then reverse
  await page.getByRole("link", { name: /^Name/ }).click();
  await expect(page).toHaveURL(/\/assets\?sort=name$/);
  await expect(rowNames(page)).toHaveText(["Alpha site", "Bravo domain", "Charlie hosting"]);
  await page.getByRole("link", { name: /^Name/ }).click();
  await expect(page).toHaveURL(/\/assets\?sort=name&dir=desc$/);
  await expect(rowNames(page)).toHaveText(["Charlie hosting", "Bravo domain", "Alpha site"]);

  // Search by domain (normalized) keeps the sort
  await page.getByLabel("Search").fill(`https://www.BRAVO-${unique}.example`);
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(rowNames(page)).toHaveText(["Bravo domain"]);
  await expect(page).toHaveURL(/[?&]q=https/);
  await expect(page).toHaveURL(/sort=name&dir=desc/);

  // Filter by status
  await page.getByLabel("Search").fill("");
  await choose(page, "Status", "Needs attention");
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(page).toHaveURL(/\/assets\?status=NEEDS_ATTENTION&sort=name&dir=desc$/);
  await expect(rowNames(page)).toHaveText(["Bravo domain"]);

  // The URL is shareable: a fresh load shows the same view, with the filter bar filled in
  await page.reload();
  await expect(rowNames(page)).toHaveText(["Bravo domain"]);
  await expect(page.getByLabel("Status")).toHaveText("Needs attention");

  // No results, then clear filters (sort is kept)
  await choose(page, "Category", "Website");
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(page.getByTestId("assets-no-results")).toBeVisible();
  await page.getByTestId("assets-no-results").getByRole("link", { name: "Clear filters" }).click();
  await expect(page).toHaveURL(/\/assets\?sort=name&dir=desc$/);
  await expect(rowNames(page)).toHaveCount(3);
  await expect(page.getByLabel("Status")).toHaveText("Any status");
});

test("a malformed shared link still opens the list", async ({ page }) => {
  await signUpWithWorkspace(page, "badurl");
  await page.goto("/assets?status=NOPE&sort=price&page=-4");
  await expect(page.getByTestId("assets-empty")).toBeVisible();
  await page.goto("/assets?q=missing");
  await expect(page.getByTestId("assets-no-results")).toBeVisible();
});
