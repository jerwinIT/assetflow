// Portfolio screenshots (Task 6.2). Run against a LOCAL dev server with the seed data and the stub
// model, so every image shows the same synthetic data and nothing calls a real model:
//   npm run db:seed
//   start `.claude/launch.json` → dev-assistant-stub (port 3001), or the same command by hand
//   npm run screenshots            (or: npm run screenshots -- http://localhost:3001)
// Writes PNGs to docs/screenshots/. Side effects on the dev database: one previewed import job and
// one unconfirmed assistant proposal (no asset changes); the next `npm run db:seed` removes both.
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { chromium, type Locator, type Page } from "@playwright/test";
import { BRIGHTLINE, SEED_PASSWORD } from "../prisma/seed-data.ts";

const baseUrl = new URL(process.argv[2] ?? "http://localhost:3001");
if (!["localhost", "127.0.0.1"].includes(baseUrl.hostname)) {
  // Never point this at production: it signs in with the seed password and writes to the database.
  throw new Error(`Screenshots run against a local dev server only, not ${baseUrl.origin}.`);
}

const OUT_DIR = path.resolve("docs/screenshots");
const SAMPLE_CSV = path.resolve("public/samples/assetflow-sample.csv");
const DESKTOP = { width: 1440, height: 900 };
const MOBILE = { width: 390, height: 844 };
const admin = BRIGHTLINE.users.find((user) => user.role === "ADMIN")!;
const DETAIL_ASSET = "seed-bl-04"; // Ridgeway Dental website: created, then edited (status change)
const EDIT_ASSET = "seed-bl-01"; // Copperleaf Bakery website: assignee and notes filled in
const ASSISTANT_REQUEST = "mark ridgewaydental.example as active"; // a stub phrase (src/server/ai/stub.ts)

// Next keeps earlier routes' forms in the DOM (hidden), so look up visible fields only.
const field = (page: Page, label: string): Locator => page.getByLabel(label).filter({ visible: true });

async function visit(page: Page, pathname: string) {
  await page.goto(new URL(pathname, baseUrl).toString());
  await page.waitForLoadState("networkidle");
}

async function shot(page: Page, name: string, ready: Locator, options: { fullPage?: boolean } = {}) {
  await ready.waitFor({ state: "visible" });
  await page.waitForLoadState("networkidle");
  // The Next.js dev indicator is not part of the app.
  await page.addStyleTag({ content: "nextjs-portal { display: none !important; }" });
  await page.mouse.move(0, 0);
  const file = path.join(OUT_DIR, `${name}.png`);
  await page.screenshot({ path: file, fullPage: options.fullPage ?? false });
  console.log(`saved ${path.relative(process.cwd(), file)}`);
}

async function main() {
  await mkdir(OUT_DIR, { recursive: true });
  const browser = await chromium.launch();
  try {
    const context = await browser.newContext({ viewport: DESKTOP, colorScheme: "dark" });
    const page = await context.newPage();
    // `next dev` compiles each route on its first request, which can take a while.
    page.setDefaultTimeout(120_000);

    await visit(page, "/sign-in");
    await field(page, "Email").fill(admin.email);
    await field(page, "Password").fill(SEED_PASSWORD);
    await page.getByRole("button", { name: "Sign in" }).click();
    await page.waitForURL(/\/dashboard$/, {}).catch(() => {
      throw new Error("Sign-in failed. Is the dev database seeded (npm run db:seed)?");
    });
    const title = await page.getByTestId("dashboard-title").textContent();
    if (title !== BRIGHTLINE.name) throw new Error(`Signed in to "${title}", expected ${BRIGHTLINE.name}.`);

    await shot(page, "01-dashboard", page.getByTestId("dashboard-total"));

    await visit(page, "/assets?category=WEBSITE");
    await shot(page, "02-asset-list", page.getByTestId("assets-table"));

    await visit(page, `/assets/${DETAIL_ASSET}`);
    // Full page: the activity history sits below the details.
    await shot(page, "03-asset-detail", page.getByTestId("history-entry").last(), { fullPage: true });

    await visit(page, `/assets/${EDIT_ASSET}/edit`);
    await shot(page, "04-edit-asset", field(page, "Name"));

    await visit(page, "/import");
    await field(page, "CSV file").setInputFiles(SAMPLE_CSV);
    await page.getByRole("button", { name: "Check file" }).click();
    await shot(page, "05-import-preview", page.getByTestId("import-preview"));

    await visit(page, "/assistant");
    await field(page, "Request").fill(ASSISTANT_REQUEST);
    await page.getByTestId("assistant-ask").click();
    const proposal = page.getByTestId("assistant-proposal");
    await proposal.waitFor({ state: "visible" });
    if ((await proposal.getAttribute("data-status")) !== "PROPOSED") {
      throw new Error("The assistant did not propose a change. Is the server running with the stub model?");
    }
    await shot(page, "06-assistant-proposal", proposal);

    await page.setViewportSize(MOBILE);
    await visit(page, "/dashboard");
    await shot(page, "07-mobile-dashboard", page.getByTestId("dashboard-total"));

    await context.close();
  } finally {
    await browser.close();
  }
}

await main();
