import { expect, test, type Page } from "@playwright/test";

// Main auth journeys (Task 1.3) against the TEST database. Accounts are synthetic and unique per
// run (`e2e-…@assetflow.test`), so tests can run in parallel and repeat.
const PASSWORD = "e2e-test-password";

function uniqueEmail(label: string) {
  return `e2e-${label}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@assetflow.test`;
}

async function signUp(page: Page, { name, email }: { name: string; email: string }) {
  await page.goto("/sign-up");
  await page.getByLabel("Your name").fill(name);
  await page.getByLabel("Work email").fill(email);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/\/onboarding$/);
}

async function createWorkspace(page: Page, name: string) {
  await page.getByLabel("Workspace name").fill(name);
  await page.getByRole("button", { name: "Create workspace" }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByTestId("dashboard-title")).toHaveText(name);
}

async function signIn(page: Page, email: string, password = PASSWORD) {
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

// Task 3.5: Better Auth's HTTP endpoints are closed, so nobody can skip the app's validation and
// sign-in throttle by calling them directly. The forms (Server Actions) keep working.
test("Better Auth's HTTP endpoints are closed", async ({ request }) => {
  const email = uniqueEmail("http");
  const signUpRes = await request.post("/api/auth/sign-up/email", {
    data: { name: "x".repeat(5000), email, password: PASSWORD },
  });
  expect(signUpRes.status()).toBe(404);

  for (const path of ["/api/auth/sign-in/email", "/api/auth/update-user", "/api/auth//sign-up/email"]) {
    expect((await request.post(path, { data: { email, password: PASSWORD } })).status()).toBe(404);
  }
  expect((await request.get("/api/auth/get-session")).status()).toBe(404);
});

test("protected pages redirect signed-out visitors to sign-in", async ({ page }) => {
  for (const path of ["/dashboard", "/onboarding"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/sign-in$/);
  }
});

test("a new user signs up, creates a workspace, signs out and back in", async ({ page }) => {
  const email = uniqueEmail("journey");
  await signUp(page, { name: "Ada Demo", email });
  await createWorkspace(page, "Northwind Digital");
  await expect(page.getByTestId("workspace-role")).toHaveText("Admin");

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/sign-in$/);
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/sign-in$/);

  await signIn(page, email);
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByTestId("dashboard-title")).toHaveText("Northwind Digital");
});

test("sign-up shows server-side validation errors", async ({ page }) => {
  await page.goto("/sign-up");
  await page.getByLabel("Work email").fill("not-an-email");
  await page.getByLabel("Password").fill("short");
  await page.getByRole("button", { name: "Create account" }).click();

  await expect(page.getByText("Enter your name.")).toBeVisible();
  await expect(page.getByText("Enter a valid email address, like name@example.com.")).toBeVisible();
  await expect(page.getByText("Password must be at least 8 characters.")).toBeVisible();
  await expect(page.getByLabel("Work email")).toHaveValue("not-an-email"); // input kept
  await expect(page).toHaveURL(/\/sign-up$/);
});

test("sign-up with an existing email explains the problem", async ({ page, browser }) => {
  const email = uniqueEmail("dupe");
  await signUp(page, { name: "First", email });

  const other = await browser.newPage();
  await other.goto("/sign-up");
  await other.getByLabel("Your name").fill("Second");
  await other.getByLabel("Work email").fill(email);
  await other.getByLabel("Password").fill(PASSWORD);
  await other.getByRole("button", { name: "Create account" }).click();
  await expect(other.getByTestId("form-alert")).toHaveText(/already exists/);
  await other.close();
});

test("sign-in with a wrong password shows an error and keeps the email", async ({ page, context }) => {
  const email = uniqueEmail("wrongpw");
  await signUp(page, { name: "Wrong Password", email });
  await context.clearCookies();

  await signIn(page, email, "not-the-password");
  await expect(page.getByTestId("form-alert")).toHaveText("Email or password is incorrect.");
  await expect(page.getByLabel("Email")).toHaveValue(email);
  await expect(page).toHaveURL(/\/sign-in$/);
});

// Task 3.5: after 5 wrong passwords the email is throttled, even with the right password.
test("repeated wrong passwords throttle sign-in for that email", async ({ page, context }) => {
  const email = uniqueEmail("throttle");
  await signUp(page, { name: "Throttle Test", email });
  await context.clearCookies();

  for (let i = 0; i < 5; i++) {
    await signIn(page, email, `wrong-password-${i}`);
    await expect(page.getByTestId("form-alert")).toHaveText("Email or password is incorrect.");
  }

  await signIn(page, email);
  await expect(page.getByTestId("form-alert")).toHaveText(/Too many failed sign-in attempts/);
  await expect(page).toHaveURL(/\/sign-in$/);
});

test("two users each land only in their own workspace", async ({ browser }) => {
  const a = await browser.newContext();
  const b = await browser.newContext();
  const pageA = await a.newPage();
  const pageB = await b.newPage();

  await signUp(pageA, { name: "User A", email: uniqueEmail("a") });
  await createWorkspace(pageA, "Org One");
  await signUp(pageB, { name: "User B", email: uniqueEmail("b") });
  await createWorkspace(pageB, "Org Two");

  await pageA.reload();
  await expect(pageA.getByTestId("dashboard-title")).toHaveText("Org One");
  await expect(pageA.getByText("Org Two")).toHaveCount(0);
  await pageB.reload();
  await expect(pageB.getByTestId("dashboard-title")).toHaveText("Org Two");
  await expect(pageB.getByText("Org One")).toHaveCount(0);

  await a.close();
  await b.close();
});
