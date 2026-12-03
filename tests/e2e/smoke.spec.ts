import { expect, test } from "@playwright/test";

// Trivial journey proving the Playwright setup runs (Task 1.2).
test("home page shows the AssetFlow heading", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "AssetFlow" })).toBeVisible();
  // The server under test runs on the TEST database (see playwright.config.ts).
  await expect(page.getByTestId("db-status")).toHaveText("Database: connected");
});
