import { expect, test, type Page } from "@playwright/test";

import { addMemberToAdminsWorkspace } from "./db";
import { choose, field, signUp, signUpWithWorkspace } from "./helpers";

// AI assistant (Task 4.5) against the TEST database with the canned stub model (no API key):
// playwright.config.ts runs the web server with ASSISTANT_MODEL_PROVIDER=stub. Each test works in
// its own fresh workspace, so the seeded organizations (and journey.spec.ts's figures) are never
// touched. The stub's exact phrases ("mark ridgewaydental.example as active", "archive
// summitoutfitters.example") and its [stub:malformed] marker are in src/server/ai/stub.ts.

async function createAsset(page: Page, name: string, domain: string, status?: string) {
  await page.goto("/assets/new");
  await field(page, "Name").fill(name);
  await field(page, "Domain").fill(domain);
  await choose(page, "Category", "Website");
  if (status) await choose(page, "Status", status);
  await page.getByRole("button", { name: "Create asset" }).click();
  await expect(page).toHaveURL(/\/assets\/[^/?]+\?saved=created$/);
  return new URL(page.url()).pathname;
}

async function ask(page: Page, request: string) {
  await page.goto("/assistant");
  await field(page, "Request").fill(request);
  await page.getByTestId("assistant-ask").click();
  const proposal = page.getByTestId("assistant-proposal");
  await expect(proposal).toBeVisible();
  return proposal;
}

const history = (page: Page) => page.getByTestId("history-entry");

test("cancel changes nothing; confirm updates the asset and its history; a replayed confirm is refused", async ({
  page,
}) => {
  test.slow();
  await signUpWithWorkspace(page, "assistant");
  const assetPath = await createAsset(page, "Ridgeway Dental site", "ridgewaydental.example", "Needs attention");
  await expect(history(page)).toHaveCount(1);

  // The nav offers the assistant (flag on, ADMIN).
  await expect(page.getByRole("link", { name: "Assistant", exact: true })).toBeVisible();

  // Ask → the proposal shows old → new; nothing is saved yet. Cancel.
  let proposal = await ask(page, "Mark ridgewaydental.example as active");
  await expect(proposal).toHaveAttribute("data-status", "PROPOSED");
  await expect(page.getByTestId("assistant-action")).toHaveText("Edit an asset: Ridgeway Dental site");
  await expect(page.getByTestId("assistant-change")).toHaveCount(1);
  await expect(page.getByTestId("assistant-change")).toHaveText(/Status\s*Needs attention\s*Active/);
  await page.getByTestId("assistant-cancel").click();
  await expect(page.getByTestId("assistant-cancelled")).toHaveText("Cancelled. Nothing was changed.");

  await page.goto(assetPath);
  await expect(history(page)).toHaveCount(1);
  await expect(page.getByText("Needs attention").first()).toBeVisible();

  // Ask again → confirm. The confirm request is captured to replay it below.
  proposal = await ask(page, "Mark ridgewaydental.example as active");
  await expect(proposal).toHaveAttribute("data-status", "PROPOSED");
  const confirmRequest = page.waitForRequest(
    (request) => request.method() === "POST" && request.headers()["next-action"] !== undefined,
  );
  await page.getByTestId("assistant-confirm").click();
  const firstConfirm = await confirmRequest;
  await expect(page.getByTestId("assistant-success")).toContainText("Asset updated.");

  // The asset changed and its history says it was the assistant, once.
  await page.getByRole("link", { name: "View asset" }).click();
  await expect(page).toHaveURL(new RegExp(`${assetPath}$`));
  await expect(history(page)).toHaveCount(2);
  const entry = history(page).nth(1);
  await expect(entry).toHaveAttribute("data-action", "UPDATED");
  await expect(entry).toContainText("via the assistant");
  await expect(entry.getByTestId("history-change")).toHaveText(/Status\s*Needs attention\s*→\s*changed to\s*Active/);

  // Once only: send the same Server Action request again (same session, same proposal id). The
  // server refuses it, whatever the UI shows, and no second change is written.
  const headers = { ...firstConfirm.headers() };
  delete headers["content-length"];
  const replay = await page.request.post(firstConfirm.url(), { headers, data: firstConfirm.postData() ?? "" });
  expect(replay.ok()).toBe(true);
  expect(await replay.text()).toContain("This change was already confirmed.");

  await page.reload();
  await expect(history(page)).toHaveCount(2);
});

test("a member's archive request is refused with a plain reason and nothing can be confirmed", async ({
  page,
  browser,
}) => {
  test.slow();
  const adminUnique = await signUpWithWorkspace(page, "assistant-admin");
  const assetPath = await createAsset(page, "Summit Outfitters shop", "summitoutfitters.example");

  const memberContext = await browser.newContext();
  const member = await memberContext.newPage();
  const { email: memberEmail } = await signUp(member, "assistant-member", "Grace Member");
  await addMemberToAdminsWorkspace(memberEmail, `e2e-assistant-admin-${adminUnique}@assetflow.test`);

  const proposal = await ask(member, "Archive summitoutfitters.example");
  await expect(proposal).toHaveAttribute("data-status", "BLOCKED");
  await expect(member.getByTestId("assistant-problem")).toHaveText("Only admins can archive assets.");
  await expect(member.getByTestId("assistant-confirm")).toHaveCount(0);

  // The same request from the admin is confirmable: the difference is the role.
  const adminProposal = await ask(page, "Archive summitoutfitters.example");
  await expect(adminProposal).toHaveAttribute("data-status", "PROPOSED");
  await page.getByTestId("assistant-cancel").click();
  await expect(page.getByTestId("assistant-cancelled")).toBeVisible();

  await member.goto(assetPath);
  await expect(member.getByTestId("archived-notice")).toHaveCount(0);
  await expect(history(member)).toHaveCount(1);
  await memberContext.close();
});

test("malformed model output shows a plain error and nothing to confirm", async ({ page }) => {
  await signUpWithWorkspace(page, "assistant-malformed");
  const proposal = await ask(page, "Mark something [stub:malformed]");
  await expect(proposal).toHaveAttribute("data-status", "ERROR");
  await expect(page.getByTestId("assistant-problem")).toHaveText(
    "The assistant's answer couldn't be used. Try again, or rephrase the request as one change to one asset.",
  );
  // No raw model output reaches the page.
  await expect(proposal).not.toContainText('"proposal"');
  await expect(page.getByTestId("assistant-confirm")).toHaveCount(0);
  await expect(page.getByTestId("assistant-again")).toBeVisible();
});
