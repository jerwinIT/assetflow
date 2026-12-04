import { expect, test, type Page } from "@playwright/test";

// Asset CRUD journey (Task 2.1) against the TEST database. Each test signs up a fresh synthetic
// user, who becomes ADMIN of a new workspace, so the asset list starts empty.
const PASSWORD = "e2e-test-password";

async function signUpWithWorkspace(page: Page, label: string) {
  const unique = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  await page.goto("/sign-up");
  await page.getByLabel("Your name").fill("Ada Demo");
  await page.getByLabel("Work email").fill(`e2e-${label}-${unique}@assetflow.test`);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/onboarding$/);
  await page.getByLabel("Workspace name").fill("Northwind Digital");
  await page.getByRole("button", { name: "Create workspace" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  return unique;
}

// Category / Status / Assignee are shadcn (Radix) selects: a labelled button that opens a listbox.
async function choose(page: Page, label: string, option: string) {
  await page.getByLabel(label).click();
  await page.getByRole("option", { name: option, exact: true }).click();
  await expect(page.getByLabel(label)).toHaveText(option);
}

test("create, view, edit and archive an asset", async ({ page }) => {
  const unique = await signUpWithWorkspace(page, "assets");
  const domain = `northwind-${unique}.example`;

  // Empty state
  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Assets" }).click();
  await expect(page).toHaveURL(/\/assets$/);
  await expect(page.getByTestId("assets-empty")).toBeVisible();

  // Server-side validation errors are shown and typed values are kept
  await page.getByRole("link", { name: "New asset" }).click();
  await page.getByLabel("Domain").fill("not a domain");
  await page.getByRole("button", { name: "Create asset" }).click();
  await expect(page.getByTestId("form-alert")).toHaveText("Please fix the highlighted fields.");
  await expect(page.getByText("Enter a name for the asset.")).toBeVisible();
  await expect(page.getByText("Enter a domain like example.com, or leave it empty.")).toBeVisible();
  await expect(page.getByText("Choose a category.")).toBeVisible();
  await expect(page.getByLabel("Name")).toHaveAttribute("aria-invalid", "true");
  await expect(page.getByLabel("Domain")).toHaveValue("not a domain");

  // Create
  await page.getByLabel("Name").fill("Northwind main site");
  await page.getByLabel("Domain").fill(`https://www.${domain}/`);
  await choose(page, "Category", "Website");
  await choose(page, "Assignee", "Ada Demo");
  await page.getByLabel("Notes").fill("Main marketing site.");
  await page.getByRole("button", { name: "Create asset" }).click();

  await expect(page).toHaveURL(/\/assets\/[^/]+\?saved=created$/);
  await expect(page.getByTestId("saved-banner")).toHaveText("Asset created.");
  await expect(page.getByTestId("asset-name")).toHaveText("Northwind main site");
  await expect(page.getByText(domain, { exact: true })).toBeVisible(); // normalized
  await expect(page.getByText("Main marketing site.")).toBeVisible();
  // Select values were posted: category and assignee are saved
  await expect(page.getByText("Website").first()).toBeVisible();
  await expect(page.getByText(`e2e-assets-${unique}@assetflow.test`)).toBeVisible();

  // Edit
  await page.getByRole("link", { name: "Edit" }).click();
  await expect(page.getByLabel("Name")).toHaveValue("Northwind main site");
  await expect(page.getByLabel("Status")).toHaveText("Active");
  await choose(page, "Status", "Needs attention");
  await page.getByLabel("Name").fill("Northwind website");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByTestId("saved-banner")).toHaveText("Changes saved.");
  await expect(page.getByTestId("asset-name")).toHaveText("Northwind website");
  await expect(page.getByText("Needs attention").first()).toBeVisible();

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

  // Hidden from the default list
  await page.getByRole("link", { name: "← All assets" }).click();
  await expect(page.getByTestId("assets-empty")).toBeVisible();
});

test("a duplicate domain is rejected with a clear message", async ({ page }) => {
  const unique = await signUpWithWorkspace(page, "dup");
  const domain = `dup-${unique}.example`;

  for (const name of ["First", "Second"]) {
    await page.goto("/assets/new");
    await page.getByLabel("Name").fill(name);
    await page.getByLabel("Domain").fill(domain);
    await choose(page, "Category", "Domain");
    await page.getByRole("button", { name: "Create asset" }).click();
    if (name === "First") await expect(page).toHaveURL(/\?saved=created$/);
  }

  await expect(page).toHaveURL(/\/assets\/new$/);
  await expect(page.getByText("Another asset in this workspace already uses this domain.")).toBeVisible();
  await expect(page.getByLabel("Category")).toHaveText("Domain"); // kept after the failed submit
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
