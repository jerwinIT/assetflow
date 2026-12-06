import { expect, type Page } from "@playwright/test";

// Shared steps for e2e specs (TEST database, synthetic users only).
const PASSWORD = "e2e-test-password";

// Signs up a fresh synthetic user (no workspace yet: lands on /onboarding).
export async function signUp(page: Page, label: string, name = "Ada Demo") {
  const unique = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const email = `e2e-${label}-${unique}@assetflow.test`;
  await page.goto("/sign-up");
  await page.getByLabel("Your name").fill(name);
  await page.getByLabel("Work email").fill(email);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/onboarding$/);
  return { unique, email };
}

// Signs up and creates a workspace, so the user is its ADMIN.
export async function signUpWithWorkspace(page: Page, label: string) {
  const { unique } = await signUp(page, label);
  await page.getByLabel("Workspace name").fill("Northwind Digital");
  await page.getByRole("button", { name: "Create workspace" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  return unique;
}

// A form field by its label, VISIBLE fields only. After client-side navigation Next keeps earlier
// routes' forms in the DOM (hidden), and getByLabel matches hidden elements too, so "Name" or
// "Status" could also find the sign-up, onboarding, filter or New asset form's field.
export function field(page: Page, label: string, options?: { exact?: boolean }) {
  return page.getByLabel(label, options).filter({ visible: true });
}

// Category / Status / Assignee are shadcn (Radix) selects: a labelled button that opens a listbox.
export async function choose(page: Page, label: string, option: string) {
  await field(page, label).click();
  await page.getByRole("option", { name: option, exact: true }).click();
  await expect(field(page, label)).toHaveText(option);
}
