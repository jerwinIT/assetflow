import { expect, test } from "@playwright/test";

import { choose, field, signUpWithWorkspace } from "./helpers";

// Asset CRUD journey (Task 2.1) against the TEST database. Each test signs up a fresh synthetic
// user, who becomes ADMIN of a new workspace, so the asset list starts empty.
test("create, view, edit and archive an asset", async ({ page }) => {
  // Long journey against the hosted test database: allow 3× the default timeout.
  test.slow();
  const unique = await signUpWithWorkspace(page, "assets");
  const domain = `northwind-${unique}.example`;

  // Empty state
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Assets" }).click();
  await expect(page).toHaveURL(/\/assets$/);
  await expect(page.getByTestId("assets-empty")).toBeVisible();

  // Server-side validation errors are shown and typed values are kept
  await page.getByRole("link", { name: "New asset" }).click();
  await field(page, "Domain").fill("not a domain");
  await page.getByRole("button", { name: "Create asset" }).click();
  await expect(page.getByTestId("form-alert")).toHaveText("Please fix the highlighted fields.");
  await expect(page.getByText("Enter a name for the asset.")).toBeVisible();
  await expect(page.getByText("Enter a domain like example.com, or leave it empty.")).toBeVisible();
  await expect(page.getByText("Choose a category.")).toBeVisible();
  await expect(field(page, "Name")).toHaveAttribute("aria-invalid", "true");
  await expect(field(page, "Domain")).toHaveValue("not a domain");

  // Create
  await field(page, "Name").fill("Northwind main site");
  await field(page, "Domain").fill(`https://www.${domain}/`);
  await choose(page, "Category", "Website");
  await choose(page, "Assignee", "Ada Demo");
  await field(page, "Notes").fill("Main marketing site.");
  await page.getByRole("button", { name: "Create asset" }).click();

  await expect(page).toHaveURL(/\/assets\/[^/]+\?saved=created$/);
  await expect(page.getByTestId("saved-banner")).toHaveText("Asset created.");
  await expect(page.getByTestId("asset-name")).toHaveText("Northwind main site");
  await expect(page.getByRole("definition").getByText(domain, { exact: true })).toBeVisible(); // normalized
  // Scoped to the details: the history's Created entry also lists the notes.
  await expect(page.getByRole("definition").getByText("Main marketing site.", { exact: true })).toBeVisible();
  // Select values were posted: category and assignee are saved
  await expect(page.getByText("Website").first()).toBeVisible();
  // Scoped to the page content: the sidebar also shows the signed-in user's email (Task 7.1).
  await expect(page.getByRole("main").getByText(`e2e-assets-${unique}@assetflow.test`)).toBeVisible();
  // History: one CREATED entry by the signed-in user
  const history = page.getByTestId("history-entry");
  await expect(history).toHaveCount(1);
  await expect(history.nth(0)).toHaveAttribute("data-action", "CREATED");
  await expect(history.nth(0)).toContainText("Ada Demo created this asset");

  // Edit
  await page.getByRole("link", { name: "Edit" }).click();
  await expect(field(page, "Name")).toHaveValue("Northwind main site");
  await expect(field(page, "Status")).toHaveText("Active");
  await choose(page, "Status", "Needs attention");
  await field(page, "Name").fill("Northwind website");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByTestId("saved-banner")).toHaveText("Changes saved.");
  await expect(page.getByTestId("asset-name")).toHaveText("Northwind website");
  await expect(page.getByText("Needs attention").first()).toBeVisible();
  // History: the edit shows old → new values for the changed fields only, oldest entry first
  await expect(history).toHaveCount(2);
  await expect(history.nth(1)).toHaveAttribute("data-action", "UPDATED");
  const changes = history.nth(1).getByTestId("history-change");
  await expect(changes).toHaveCount(2);
  await expect(changes.nth(0)).toHaveText(/Name\s*Northwind main site\s*→\s*changed to\s*Northwind website/);
  await expect(changes.nth(1)).toHaveText(/Status\s*Active\s*→\s*changed to\s*Needs attention/);

  // Listed while active
  await page.getByRole("link", { name: "← All assets" }).click();
  await expect(page.getByTestId("assets-table").getByRole("link", { name: "Northwind website" })).toBeVisible();
  await page.getByRole("link", { name: "Northwind website" }).click();

  // Archive, with confirmation
  await page.getByRole("button", { name: "Archive" }).click();
  const dialog = page.getByRole("alertdialog");
  await expect(dialog).toContainText("Archive “Northwind website”?");
  await dialog.getByRole("button", { name: "Archive asset" }).click();
  await expect(page.getByTestId("saved-banner")).toHaveText("Asset archived. It's now hidden from the asset list.");
  await expect(page.getByTestId("archived-notice")).toBeVisible();
  await expect(page.getByRole("link", { name: "Edit" })).toHaveCount(0);
  await expect(history).toHaveCount(3);
  await expect(history.nth(2)).toHaveAttribute("data-action", "ARCHIVED");
  await expect(history.nth(2)).toContainText("Ada Demo archived this asset");

  // Hidden from the default list
  await page.getByRole("link", { name: "← All assets" }).click();
  await expect(page.getByTestId("assets-empty")).toBeVisible();

  // Listed in the Archived view, and an admin can restore it
  await page.getByRole("link", { name: "Archived", exact: true }).click();
  await expect(page).toHaveURL(/\/assets\?view=archived$/);
  await page.getByTestId("assets-table").getByRole("link", { name: "Northwind website" }).click();
  await page.getByRole("button", { name: "Restore" }).click();
  await expect(page.getByTestId("saved-banner")).toHaveText("Asset restored. It's back in the asset list.");
  await expect(page.getByTestId("archived-notice")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "Edit" })).toBeVisible();
  await expect(history).toHaveCount(4);
  await expect(history.nth(3)).toHaveAttribute("data-action", "RESTORED");
  await expect(history.nth(3)).toContainText("Ada Demo restored this asset");

  // Back in the active list; the Archived view is empty again
  await page.getByRole("link", { name: "← All assets" }).click();
  await expect(page.getByTestId("assets-table").getByRole("link", { name: "Northwind website" })).toBeVisible();
  await page.getByRole("link", { name: "Archived", exact: true }).click();
  await expect(page.getByTestId("assets-archived-empty")).toBeVisible();
});

// Task 3.5: after client-side navigation Next keeps the earlier New asset form in the DOM (hidden).
// Every visible label must still point at exactly one field, and that field must be visible.
test("form labels point at their own visible field after client-side navigation", async ({ page }) => {
  test.slow();
  const unique = await signUpWithWorkspace(page, "ids");
  const nav = page.getByRole("navigation", { name: "Main" });

  await nav.getByRole("link", { name: "Assets" }).click();
  await page.getByRole("link", { name: "New asset" }).click();
  await field(page, "Name").fill(`Ids ${unique}`);
  await choose(page, "Category", "Website");
  await page.getByRole("button", { name: "Create asset" }).click();
  await expect(page.getByTestId("saved-banner")).toHaveText("Asset created.");

  await page.getByRole("link", { name: "Edit" }).click();
  await expect(page.getByRole("button", { name: "Save changes" })).toBeVisible();

  for (const text of ["Name", "Domain", "Category", "Status", "Assignee", "Notes"]) {
    const label = page.locator("label:visible").filter({ hasText: new RegExp(`^${text}`) });
    await expect(label).toHaveCount(1);
    const target = page.locator(`[id="${await label.getAttribute("for")}"]`);
    await expect(target).toHaveCount(1);
    await expect(target).toBeVisible();
  }
});

test("a duplicate domain is rejected with a clear message", async ({ page }) => {
  const unique = await signUpWithWorkspace(page, "dup");
  const domain = `dup-${unique}.example`;

  for (const name of ["First", "Second"]) {
    await page.goto("/assets/new");
    await field(page, "Name").fill(name);
    await field(page, "Domain").fill(domain);
    await choose(page, "Category", "Domain");
    await page.getByRole("button", { name: "Create asset" }).click();
    if (name === "First") await expect(page).toHaveURL(/\?saved=created$/);
  }

  await expect(page).toHaveURL(/\/assets\/new$/);
  await expect(page.getByText("Another asset in this workspace already uses this domain.")).toBeVisible();
  await expect(field(page, "Category")).toHaveText("Domain"); // kept after the failed submit
});

test("an unknown asset id shows not found", async ({ page }) => {
  await signUpWithWorkspace(page, "missing");
  await page.goto("/assets/does-not-exist");
  await expect(page.getByTestId("asset-not-found")).toBeVisible();
  await page.goto("/assets/does-not-exist/edit");
  await expect(page.getByTestId("asset-not-found")).toBeVisible();
});

test("asset pages redirect signed-out visitors to sign-in", async ({ page }) => {
  for (const path of ["/assets", "/assets/new"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/sign-in$/);
  }
});
