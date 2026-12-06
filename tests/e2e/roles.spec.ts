import { expect, test, type Page } from "@playwright/test";

import { addMemberToAdminsWorkspace } from "./db";
import { choose, field, signUp, signUpWithWorkspace } from "./helpers";

// Task 2.4: role-based UI against the TEST database. An ADMIN sees Archive; a MEMBER of the same
// workspace can view, create and edit, but is not offered Archive (or Restore). The server-side denials are
// covered in src/server/services/*.db.test.ts and src/server/permissions.test.ts.

const archiveButton = (page: Page) => page.getByRole("button", { name: "Archive", exact: true });

test("a member can create and edit assets but is not offered archive", async ({ page, browser }) => {
  test.slow();

  // Admin creates the workspace and an asset, and is offered Archive.
  const adminUnique = await signUpWithWorkspace(page, "roles-admin");
  await page.goto("/assets/new");
  await field(page, "Name").fill("Northwind blog");
  await choose(page, "Category", "Website");
  await page.getByRole("button", { name: "Create asset" }).click();
  await expect(page).toHaveURL(/\/assets\/[^/?]+\?saved=created$/);
  const assetPath = new URL(page.url()).pathname;
  await expect(archiveButton(page)).toBeVisible();

  // A second user joins the admin's workspace as MEMBER (no invitations in the MVP).
  const memberContext = await browser.newContext();
  const member = await memberContext.newPage();
  const { email: memberEmail } = await signUp(member, "roles-member", "Grace Member");
  await addMemberToAdminsWorkspace(memberEmail, `e2e-roles-admin-${adminUnique}@assetflow.test`);

  await member.goto("/dashboard");
  await expect(member.getByTestId("dashboard-title")).toHaveText("Northwind Digital");
  await expect(member.getByTestId("workspace-role")).toHaveText("Member");

  // Member sees the admin's asset with Edit but without Archive.
  await member.goto(assetPath);
  await expect(member.getByTestId("asset-name")).toHaveText("Northwind blog");
  await expect(member.getByRole("link", { name: "Edit" })).toBeVisible();
  await expect(archiveButton(member)).toHaveCount(0);

  // Member can edit; the history records them as the actor.
  await member.getByRole("link", { name: "Edit" }).click();
  await member.getByLabel("Name").fill("Northwind blog (EN)");
  await member.getByRole("button", { name: "Save changes" }).click();
  await expect(member.getByTestId("saved-banner")).toHaveText("Changes saved.");
  await expect(member.getByTestId("asset-name")).toHaveText("Northwind blog (EN)");
  await expect(member.getByTestId("history-entry").last()).toContainText("Grace Member");
  await expect(archiveButton(member)).toHaveCount(0);

  // Member can create; still no Archive on their own asset.
  await member.goto("/assets/new");
  await member.getByLabel("Name").fill("Northwind newsletter");
  await choose(member, "Category", "Other");
  await member.getByRole("button", { name: "Create asset" }).click();
  await expect(member.getByTestId("saved-banner")).toHaveText("Asset created.");
  await expect(archiveButton(member)).toHaveCount(0);

  // Admin archives the first asset: the member sees it archived, without Restore.
  await page.goto(assetPath);
  await archiveButton(page).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Archive asset" }).click();
  await expect(page.getByTestId("archived-notice")).toBeVisible();
  await expect(page.getByRole("button", { name: "Restore" })).toBeVisible();

  await member.goto(assetPath);
  await expect(member.getByTestId("archived-notice")).toContainText("an admin can restore them");
  await expect(member.getByRole("button", { name: "Restore" })).toHaveCount(0);

  await memberContext.close();
});
