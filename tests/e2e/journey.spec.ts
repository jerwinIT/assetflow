import { expect, test, type Page } from "@playwright/test";

import { BRIGHTLINE, HARBOR_PINE, SEED_PASSWORD } from "../../prisma/seed-data";
import { choose } from "./helpers";

// Main user journey (Task 3.4) against the TEST database, as a SEEDED user (tests/e2e/global-setup.ts
// runs the seed): sign in → create → search → edit → archive → dashboard → activity history.
// Dashboard figures are compared with the figures read at the start, not fixed numbers, so a retry
// (or an earlier failed attempt's leftover asset) doesn't break the test.

const admin = BRIGHTLINE.users.find((user) => user.role === "ADMIN")!;
const rowNames = (page: Page) => page.getByTestId("assets-table").locator("tbody tr td:first-child");

async function dashboardFigures(page: Page) {
  await page.goto("/dashboard");
  const read = async (locator: ReturnType<Page["getByTestId"]>) => Number(await locator.textContent());
  return {
    total: await read(page.getByTestId("dashboard-total")),
    needsAttention: await read(
      page
        .getByTestId("dashboard-by-status")
        .locator('[data-testid="dashboard-row"][data-key="NEEDS_ATTENTION"]')
        .getByTestId("dashboard-count"),
    ),
  };
}

async function search(page: Page, text: string) {
  await page.getByLabel("Search").fill(text);
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(page).toHaveURL(/[?&]q=/);
}

test("main journey: sign in, create, search, edit, archive, check the dashboard and history", async ({ page }) => {
  // Long journey against the hosted test database: allow 3× the default timeout.
  test.slow();
  const unique = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const name = `Lakeside Florist summer page ${unique}`;
  const domain = `summer-${unique}.lakesideflorist.example`;

  // Sign in as the seeded admin
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(admin.email);
  await page.getByLabel("Password").fill(SEED_PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByTestId("dashboard-title")).toHaveText(BRIGHTLINE.name);
  await expect(page.getByTestId("dashboard-total")).not.toHaveText("0"); // seeded assets are counted
  const before = await dashboardFigures(page);

  // Create
  await page.goto("/assets/new");
  await page.getByLabel("Name").fill(name);
  await page.getByLabel("Domain").fill(`https://www.${domain}/`);
  await choose(page, "Category", "Website");
  await choose(page, "Status", "Pending");
  await choose(page, "Assignee", "Priya Raman"); // a seeded member of the same workspace
  await page.getByRole("button", { name: "Create asset" }).click();
  await expect(page).toHaveURL(/\/assets\/[^/]+\?saved=created$/);
  await expect(page.getByTestId("saved-banner")).toHaveText("Asset created.");
  const assetUrl = page.url().replace(/\?.*$/, "");

  // Search: seeded assets are listed; the search narrows the list to the new asset
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Assets" }).click();
  await expect(page.getByTestId("assets-table").getByRole("link", { name: "Copperleaf Bakery website" })).toBeVisible();
  await search(page, unique);
  await expect(rowNames(page)).toHaveText([name]);

  // Organization isolation: both seeded workspaces use this domain; only this workspace's asset shows
  await search(page, "northpointcafe.example");
  const shared = HARBOR_PINE.assets.find((asset) => asset.domain === "northpointcafe.example")!;
  await expect(rowNames(page)).toHaveText(["Northpoint Cafe website"]);
  await expect(page.getByText(shared.name)).toHaveCount(0);

  // Edit
  await search(page, unique);
  await page.getByTestId("assets-table").getByRole("link", { name }).click();
  await expect(page.getByRole("link", { name: "Edit" })).toBeVisible();
  // Full load of the edit page: after client-side navigation, Next keeps the earlier New asset form
  // in the DOM (hidden), whose fields share ids with the edit form, so getByLabel would find those.
  await page.goto(`${assetUrl}/edit`);
  await choose(page, "Status", "Needs attention");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByTestId("saved-banner")).toHaveText("Changes saved.");

  // The dashboard counts the new asset while it is active
  expect(await dashboardFigures(page)).toEqual({
    total: before.total + 1,
    needsAttention: before.needsAttention + 1,
  });

  // Archive, with confirmation
  await page.goto(assetUrl);
  await page.getByRole("button", { name: "Archive" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Archive asset" }).click();
  await expect(page.getByTestId("archived-notice")).toBeVisible();

  // Check the dashboard: archived assets are not counted, so the figures are back where they started
  expect(await dashboardFigures(page)).toEqual(before);

  // Activity history: created, edited (status old → new), archived, all by the signed-in admin
  await page.goto(assetUrl);
  const history = page.getByTestId("history-entry");
  await expect(history).toHaveCount(3);
  await expect(history.nth(0)).toHaveAttribute("data-action", "CREATED");
  await expect(history.nth(0)).toContainText(`${admin.name} created this asset`);
  await expect(history.nth(1)).toHaveAttribute("data-action", "UPDATED");
  await expect(history.nth(1).getByTestId("history-change")).toHaveText(
    /Status\s*Pending\s*→\s*changed to\s*Needs attention/,
  );
  await expect(history.nth(2)).toHaveAttribute("data-action", "ARCHIVED");
  await expect(history.nth(2)).toContainText(`${admin.name} archived this asset`);

  // Archived assets leave the list
  await page.goto(`/assets?q=${unique}`);
  await expect(page.getByTestId("assets-no-results")).toBeVisible();
});
