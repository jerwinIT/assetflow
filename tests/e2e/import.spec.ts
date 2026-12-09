import { readFile } from "node:fs/promises";

import { expect, test } from "@playwright/test";

import { addMemberToAdminsWorkspace } from "./db";
import { choose, field, signUp, signUpWithWorkspace } from "./helpers";

// Tasks 3.2 and 3.3: CSV import preview and confirm against the TEST database. Rule details are
// covered by src/server/services/import*.test.ts; these check the user flow and the route's responses.

const MB = 1024 * 1024;
const csv = (text: string, name = "assets.csv") => ({ name, mimeType: "text/csv", buffer: Buffer.from(text) });

test("an admin previews a CSV and sees valid and invalid rows; nothing is saved", async ({ page }) => {
  await signUpWithWorkspace(page, "import-admin");

  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Import" }).click();
  await expect(page).toHaveURL(/\/import$/);

  await field(page, "CSV file").setInputFiles(
    csv(
      "name,domain,category,status,notes\n" +
        "Northwind site,https://www.northwind.example/,Website,Active,\n" +
        '"Northwind, blog",blog.northwind.example,website,needs attention,"Two\nlines"\n' +
        ",not a domain,Server,,\n" +
        "Copy,northwind.example,Domain,,\n",
    ),
  );
  await page.getByRole("button", { name: "Check file" }).click();

  const preview = page.getByTestId("import-preview");
  await expect(preview).toBeVisible();
  await expect(page.getByTestId("import-total")).toHaveText("4");
  await expect(page.getByTestId("import-valid-count")).toHaveText("2");
  await expect(page.getByTestId("import-invalid-count")).toHaveText("2");
  await expect(preview).toContainText("Nothing has been saved yet.");

  const valid = page.getByTestId("import-valid-table");
  await expect(valid).toContainText("northwind.example");
  await expect(valid).toContainText("Northwind, blog");
  await expect(valid).toContainText("Needs attention");

  const invalidRows = page.getByTestId("import-invalid-table").locator("tbody tr");
  await expect(invalidRows).toHaveCount(2);
  await expect(invalidRows.nth(0)).toContainText("4");
  await expect(invalidRows.nth(0)).toContainText("Enter a name for the asset.");
  await expect(invalidRows.nth(0)).toContainText("Category must be one of");
  await expect(invalidRows.nth(1)).toContainText("Same domain as row 2.");

  // Preview only: the workspace still has no assets.
  await page.goto("/assets");
  await expect(page.getByTestId("assets-empty")).toBeVisible();
});

// Task 5.2: the sample CSV downloads from the Import page and previews as 9 valid, 3 invalid.
test("an admin downloads the sample CSV and previews it", async ({ page }) => {
  await signUpWithWorkspace(page, "import-sample");
  await page.goto("/import");

  const downloadPromise = page.waitForEvent("download");
  await page.getByTestId("import-sample-link").click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("assetflow-sample.csv");
  // Playwright stores downloads under a random name, so upload the bytes under the real file name.
  const buffer = await readFile(await download.path());

  await field(page, "CSV file").setInputFiles({ name: download.suggestedFilename(), mimeType: "text/csv", buffer });
  await page.getByRole("button", { name: "Check file" }).click();
  await expect(page.getByTestId("import-total")).toHaveText("12");
  await expect(page.getByTestId("import-valid-count")).toHaveText("9");
  await expect(page.getByTestId("import-invalid-count")).toHaveText("3");
});

test("an admin confirms the preview: valid rows are saved and marked as imported", async ({ page }) => {
  await signUpWithWorkspace(page, "import-confirm");
  await page.goto("/import");

  await field(page, "CSV file").setInputFiles(
    csv(
      "name,domain,category,status\n" +
        "Contoso site,contoso.example,Website,Active\n" +
        "Contoso handle,,Social account,Pending\n" +
        "Broken,,Server,\n",
      "contoso.csv",
    ),
  );
  await page.getByRole("button", { name: "Check file" }).click();
  await expect(page.getByTestId("import-valid-count")).toHaveText("2");

  // Nothing is saved until the explicit confirm.
  await page.getByTestId("import-confirm").click();
  const success = page.getByTestId("import-success");
  await expect(success).toBeVisible();
  await expect(page.getByTestId("import-imported-count")).toHaveText("2");
  await expect(success).toContainText("contoso.csv");
  await expect(page.getByTestId("import-skipped")).toContainText("1 row with problems was not imported");
  await expect(page.getByTestId("import-confirm")).toHaveCount(0);

  await success.getByRole("link", { name: "View assets" }).click();
  await expect(page).toHaveURL(/\/assets$/);
  const table = page.getByTestId("assets-table");
  await expect(table.getByRole("link", { name: "Contoso site" })).toBeVisible();
  await expect(table.getByRole("link", { name: "Contoso handle" })).toBeVisible();
  await expect(table.getByRole("link", { name: "Broken" })).toHaveCount(0);

  await table.getByRole("link", { name: "Contoso site" }).click();
  await expect(page.getByTestId("history-entry")).toHaveCount(1);
  await expect(page.getByTestId("history-entry")).toContainText("created this asset by CSV import");
});

test("a domain taken between preview and confirm stops the whole import", async ({ page }) => {
  await signUpWithWorkspace(page, "import-stale");
  await page.goto("/import");
  await field(page, "CSV file").setInputFiles(
    csv("name,domain,category\nFabrikam,fabrikam.example,Domain\nOther,other.example,Domain\n"),
  );
  await page.getByRole("button", { name: "Check file" }).click();
  await expect(page.getByTestId("import-valid-count")).toHaveText("2");

  // Meanwhile, the same domain is added by hand in another tab.
  const other = await page.context().newPage();
  await other.goto("/assets/new");
  await other.getByLabel("Name").fill("Fabrikam (manual)");
  await other.getByLabel("Domain").fill("fabrikam.example");
  await choose(other, "Category", "Domain");
  await other.getByRole("button", { name: "Create asset" }).click();
  await expect(other).toHaveURL(/\?saved=created$/);
  await other.close();

  await page.getByTestId("import-confirm").click();
  await expect(page.getByTestId("form-alert")).toHaveText(
    "Nothing was imported: some rows changed since the preview. Check the file again.",
  );
  const stale = page.getByTestId("import-stale-table").locator("tbody tr");
  await expect(stale).toHaveCount(1);
  await expect(stale.first()).toContainText("Another asset in this workspace already uses this domain.");
  await expect(page.getByTestId("import-confirm")).toHaveCount(0);

  await page.goto("/assets");
  await expect(page.getByTestId("assets-table").getByRole("link", { name: "Other" })).toHaveCount(0);
});

test("file-level problems show one clear error", async ({ page }) => {
  await signUpWithWorkspace(page, "import-errors");
  await page.goto("/import");

  await field(page, "CSV file").setInputFiles(csv("name,category,owner\nA,Domain,x\n"));
  await page.getByRole("button", { name: "Check file" }).click();
  await expect(page.getByTestId("form-alert")).toContainText('Unknown column "owner"');

  await field(page, "CSV file").setInputFiles(csv(""));
  await page.getByRole("button", { name: "Check file" }).click();
  await expect(page.getByTestId("form-alert")).toHaveText("The file is empty.");

  // Oversized: the page refuses before uploading...
  await field(page, "CSV file").setInputFiles(csv("a".repeat(MB + 1), "big.csv"));
  await page.getByRole("button", { name: "Check file" }).click();
  await expect(page.getByTestId("form-alert")).toContainText("larger than 1 MB");
  await expect(page.getByTestId("import-preview")).toHaveCount(0);

  // ...and the server refuses it too.
  const response = await page.request.post("/api/imports", {
    multipart: { file: csv("a".repeat(MB + 1), "big.csv") },
    headers: { Origin: new URL(page.url()).origin },
  });
  expect(response.status()).toBe(413);
  expect(await response.json()).toEqual({ ok: false, error: expect.stringContaining("larger than 1 MB") });
});

test("a member has no import link, page or endpoint", async ({ page, browser }) => {
  test.slow();
  const adminUnique = await signUpWithWorkspace(page, "import-owner");
  await expect(page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Import" })).toBeVisible();

  const memberContext = await browser.newContext();
  const member = await memberContext.newPage();
  const { email } = await signUp(member, "import-member", "Grace Member");
  await addMemberToAdminsWorkspace(email, `e2e-import-owner-${adminUnique}@assetflow.test`);

  await member.goto("/dashboard");
  await expect(member.getByTestId("workspace-role")).toHaveText("Member");
  await expect(member.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Import" })).toHaveCount(0);

  await member.goto("/import");
  await expect(member.getByTestId("import-forbidden")).toBeVisible();
  await expect(member.getByLabel("CSV file")).toHaveCount(0);

  const response = await member.request.post("/api/imports", {
    multipart: { file: csv("name,category\nA,Domain\n") },
    headers: { Origin: new URL(member.url()).origin },
  });
  expect(response.status()).toBe(403);
  expect(await response.json()).toEqual({ ok: false, error: "Only admins can import assets." });

  await memberContext.close();
});

test("the import endpoint requires a session and a same-origin request", async ({ request }) => {
  const multipart = { file: csv("name,category\nA,Domain\n") };
  const sameOrigin = { Origin: new URL(test.info().project.use.baseURL!).origin };
  expect((await request.post("/api/imports", { multipart, headers: sameOrigin })).status()).toBe(401);

  const crossSite = await request.post("/api/imports", { multipart, headers: { Origin: "https://evil.example" } });
  expect(crossSite.status()).toBe(403);

  // Task 3.5: no Origin header at all is refused too.
  expect((await request.post("/api/imports", { multipart })).status()).toBe(403);
});
