import { expect, type Page } from "@playwright/test";

// Shared steps for e2e specs (TEST database, synthetic users only).
const PASSWORD = "e2e-test-password";

export async function signUpWithWorkspace(page: Page, label: string) {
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
export async function choose(page: Page, label: string, option: string) {
  await page.getByLabel(label).click();
  await page.getByRole("option", { name: option, exact: true }).click();
  await expect(page.getByLabel(label)).toHaveText(option);
}
