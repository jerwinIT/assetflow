import { expect, test } from "@playwright/test";

import { addMemberToAdminsWorkspace } from "./db";
import { signUp, signUpWithWorkspace } from "./helpers";

// Task 3.2: CSV import preview against the TEST database. Rule details are covered by
// src/server/services/import*.test.ts; these check the user flow and the route's responses.

const MB = 1024 * 1024;
const csv = (text: string, name = "assets.csv") => ({ name, mimeType: "text/csv", buffer: Buffer.from(text) });

test("an admin previews a CSV and sees valid and invalid rows; nothing is saved", async ({ page }) => {
  await signUpWithWorkspace(page, "import-admin");

  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Import" }).click();
  await expect(page).toHaveURL(/\/import$/);

  await page.getByLabel("CSV file").setInputFiles(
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

test("file-level problems show one clear error", async ({ page }) => {
  await signUpWithWorkspace(page, "import-errors");
  await page.goto("/import");

  await page.getByLabel("CSV file").setInputFiles(csv("name,category,owner\nA,Domain,x\n"));
  await page.getByRole("button", { name: "Check file" }).click();
  await expect(page.getByTestId("form-alert")).toContainText('Unknown column "owner"');

  await page.getByLabel("CSV file").setInputFiles(csv(""));
  await page.getByRole("button", { name: "Check file" }).click();
  await expect(page.getByTestId("form-alert")).toHaveText("The file is empty.");

  // Oversized: the page refuses before uploading...
  await page.getByLabel("CSV file").setInputFiles(csv("a".repeat(MB + 1), "big.csv"));
  await page.getByRole("button", { name: "Check file" }).click();
  await expect(page.getByTestId("form-alert")).toContainText("larger than 1 MB");
  await expect(page.getByTestId("import-preview")).toHaveCount(0);

  // ...and the server refuses it too.
  const response = await page.request.post("/api/imports", {
    multipart: { file: csv("a".repeat(MB + 1), "big.csv") },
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
  });
  expect(response.status()).toBe(403);
  expect(await response.json()).toEqual({ ok: false, error: "Only admins can import assets." });

  await memberContext.close();
});

test("the import endpoint requires a session and a same-origin request", async ({ request }) => {
  const multipart = { file: csv("name,category\nA,Domain\n") };
  expect((await request.post("/api/imports", { multipart })).status()).toBe(401);

  const crossSite = await request.post("/api/imports", { multipart, headers: { Origin: "https://evil.example" } });
  expect(crossSite.status()).toBe(403);
});
