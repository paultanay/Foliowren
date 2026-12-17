// Use the Vite dev server with a dummy Clerk publishable key. Chromium intercepts
// the identity module, every API request and clipboard access for this test only.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const base = (process.argv[2] ?? "http://127.0.0.1:18421").replace(/\/$/, "");
const createdAt = "2026-01-16T02:14:15.000Z";
const unavailable = { status: 503, json: { error: "Unavailable" } };

async function checkWidth(page, width) {
  await page.setViewportSize({ width, height: 900 });
  const overflow = await page.locator("main").evaluate((el) => el.scrollWidth - el.clientWidth);
  assert.equal(overflow, 0, `Workspace overflows at ${width}px`);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
}

async function dashboard(page) {
  const summary = {
    avgComplianceScore: 0,
    totalWebsites: 2,
    totalScans: 7,
    activeWebsites: 2,
    lastScanAt: createdAt,
    criticalIssues: 1,
    unreadAlerts: 0,
  };
  const data = {
    summary: summary,
    activity: [
      {
        id: 1,
        title: "Scan finished",
        description: "Evidence ready for review",
        createdAt,
        websiteId: 1,
        websiteName: "Shop",
      },
    ],
    "compliance-trend": [null, 0, 23, 76, 100, 65, null].map((complianceScore, i) => ({
      date: "2026-01-" + (10 + i),
      complianceScore,
    })),
    "risk-breakdown": [{ category: "Security", issueCount: 1 }],
  };
  let failure = false;
  await page.route("**/api/dashboard/*", (route) => {
    const key = new URL(route.request().url()).pathname.split("/").at(-1);
    if (!(key in data)) return route.fallback();
    return route.fulfill(failure ? unavailable : { json: data[key] });
  });

  await page.goto(base + "/dashboard");
  const summaryBox = page.getByRole("region", { name: "Portfolio summary" });
  await page.getByText("Scan finished").waitFor();
  await page.getByText("Security", { exact: true }).waitFor();
  await page.getByText("No score", { exact: true }).first().waitFor({ state: "attached" });
  await summaryBox.locator("dd").last().waitFor();
  const scores = await summaryBox.locator("dd").allTextContents();
  assert.deepEqual(
    scores.map((s) => s.replace(/\s/g, "")),
    ["0/100", "2/2", "1", "0"],
  );
  assert.equal(await page.getByText("No score", { exact: true }).count(), 2);
  assert.equal(await page.getByRole("link", { name: "Shop" }).getAttribute("href"), "/websites/1");
  for (const width of [1440, 768, 390, 320]) await checkWidth(page, width);

  data.summary = { ...summary, lastScanAt: null, avgComplianceScore: null, criticalIssues: 0 };
  data["risk-breakdown"] = [];
  data["compliance-trend"] = [];
  data.activity = [];
  await page.reload();
  await page.getByText("No full scan scores", { exact: false }).waitFor();
  await page.getByText("Choose a website", { exact: false }).waitFor();
  assert.equal(await summaryBox.getByText("No scan", { exact: true }).count(), 2);

  failure = true;
  await page.reload();
  const alerts = page.locator("main").getByRole("alert");
  await alerts.nth(3).waitFor();
  assert.equal(await alerts.count(), 4);
  failure = false;
  await alerts
    .filter({ hasText: "portfolio summary" })
    .getByRole("button", { name: "Try again" })
    .click();
  await page.getByText("Choose a website", { exact: false }).waitFor();
}

async function developer(page) {
  const button = (name) => page.getByRole("button", { name, exact: true });
  const visible = (text) => page.getByText(text).first().waitFor();
  let keys = [
    {
      id: 1,
      name: "Retired integration",
      keyPrefix: "fixture_one",
      isActive: true,
      expiresAt: "2024-01-01T00:00:00.000Z",
      createdAt: "2023-01-01T00:00:00.000Z",
    },
  ];
  const secret = "fixture_two_one_time_secret_abcdefghijklmnopqrstuvwxyz";
  let listError = true,
    createError = true,
    revokeError = true;
  let created,
    creates = 0,
    revocations = 0;
  await page.route("**/api/developer/keys", (route) => {
    const req = route.request();
    if (req.method() === "GET") return route.fulfill(listError ? unavailable : { json: keys });
    if (req.method() !== "POST") return route.fallback();
    creates++;
    if (createError) return route.fulfill(unavailable);
    created = { ...req.postDataJSON(), id: 2, keyPrefix: "fixture_two", isActive: true, createdAt };
    keys.unshift(created);
    return route.fulfill({ status: 201, json: { ...created, key: secret } });
  });
  await page.route("**/api/developer/keys/2", (route) => {
    if (route.request().method() !== "DELETE") return route.fallback();
    revocations++;
    if (revokeError) return route.fulfill(unavailable);
    keys = keys.filter((key) => key.id !== 2);
    return route.fulfill({ status: 204 });
  });
  await page.goto(base + "/developer");
  await visible("Couldn’t load your API keys");
  listError = false;
  await button("Try again").click();
  await page.getByText("Expired", { exact: true }).waitFor();
  await checkWidth(page, 320);
  await button("Python").click();
  assert((await page.locator("pre").innerText()).includes("json={}"));
  await button("Create API key").click();
  await page.getByLabel("Key name").fill("   Build   ");
  const expiry = page.locator("#key-expiry");
  await expiry.fill("2023-01-01T11:30");
  await button("Create key").click();
  await visible("Choose a future");
  assert.equal(creates, 0);
  const year = new Date().getUTCFullYear() + 1;
  await expiry.fill(`${year}-01-01T11:30`);
  await button("Create key").click();
  await visible("Couldn’t confirm creation");
  createError = false;
  await button("Create key").click();
  await visible("Save your API key");
  assert.equal(creates, 2);
  assert.equal(created.name, "Build");
  assert.equal(created.expiresAt, `${year}-01-01T06:00:00.000Z`);
  assert.equal(await page.getByLabel("New API key").inputValue(), secret);
  await button("Copy key").click();
  await visible("Clipboard unavailable");
  await page.evaluate(() => {
    navigator.clipboard.writeText = async (value) => {
      window.fakeKey = value;
    };
  });
  await button("Copy key").click();
  await visible("Copied to clipboard.");
  assert.equal(await page.evaluate(() => window.fakeKey), secret);
  await button("Done").click();
  await page.getByRole("dialog").waitFor({ state: "hidden" });
  assert(!(await page.content()).includes(secret));
  await button("Create API key").click();
  assert.equal(await page.getByLabel("Key name").inputValue(), "");
  await page.keyboard.press("Escape");
  const revoke = button("Revoke Build (fixture_two)");
  await revoke.click();
  await button("Cancel").click();
  assert.equal(revocations, 0);
  await revoke.click();
  await button("Revoke key").click();
  await visible("Couldn’t confirm revocation");
  revokeError = false;
  await button("Revoke key").click();
  await revoke.waitFor({ state: "hidden" });
  assert.equal(revocations, 2);
  await checkWidth(page, 1366);
}

async function audit(page) {
  const logs = Array.from({ length: 27 }, (_, id) => ({
    id,
    resource: "scan",
    resourceId: String(id),
    action: "scan.trigger",
    createdAt,
    metadata: { actor: id === 0 ? "api_key" : id === 1 ? "session" : undefined },
  }));
  let failure = true;
  await page.route("**/api/audit-logs*", (route) => {
    const params = new URL(route.request().url()).searchParams;
    const offset = Number(params.get("offset"));
    return route.fulfill(
      failure ? unavailable : { json: logs.slice(offset, offset + Number(params.get("limit"))) },
    );
  });
  await page.getByRole("link", { name: "View audit log" }).click();
  await page.getByText("Couldn’t load events", { exact: false }).waitFor();
  failure = false;
  await page.getByRole("button", { name: "Try again" }).click();
  await page.getByText("Showing 25 of 25", { exact: false }).waitFor();
  await page.getByText("Browser session", { exact: true }).waitFor();
  await checkWidth(page, 320);
  await page.getByLabel("Search this page").fill("API key");
  await page.getByText("Showing 1 of 25", { exact: false }).waitFor();
  const older = page.getByRole("button", { name: "Older" });
  await older.click();
  await page.getByText("No matching events", { exact: false }).waitFor();
  await page.getByRole("button", { name: "Clear search" }).click();
  await page.getByText("Showing 2 of 2", { exact: false }).waitFor();
  assert(await older.isDisabled());
  await page.getByRole("button", { name: "Newer" }).click();
  await page.getByText("Showing 25 of 25", { exact: false }).waitFor();
}

async function navigation(page) {
  const button = (name) => page.getByRole("button", { name, exact: true });
  const heading = (name) => page.getByRole("heading", { level: 1, name, exact: true }).waitFor();
  const menu = page.getByRole("navigation", { name: "Main" });
  const search = page.getByRole("combobox", { name: "Search pages" });
  const selected = (name) => page.getByRole("option", { name, selected: true }).waitFor();
  const dialog = page.getByRole("dialog");

  await button("Search pages").click();
  await search.fill("no such route");
  await page.getByText("No matching pages.").waitFor();
  await search.fill(" API keys ");
  await selected("Developer");
  await search.press("Escape");
  await dialog.waitFor({ state: "hidden" });
  await page.locator('button[aria-label="Search pages"]:focus').waitFor();
  await page.keyboard.press("Control+k");
  await search.waitFor();
  assert.equal(await search.inputValue(), "");
  await search.press("ArrowUp");
  await selected("Settings");
  await search.press("ArrowDown");
  await selected("Dashboard");
  await search.fill("alerts");
  await selected("Alerts");
  await search.press("Enter");
  await heading("Alerts");
  await page.getByText("No alerts yet.").waitFor();
  assert(await button("Mark all as read").isDisabled());
  await checkWidth(page, 320);

  let contacts = [];
  await page.route("**/api/team/members", (route) => {
    if (route.request().method() === "GET") return route.fulfill({ json: contacts });
    if (route.request().method() !== "POST") return route.fallback();
    contacts = [{ ...route.request().postDataJSON(), id: 5 }];
    return route.fulfill({ status: 201, json: contacts[0] });
  });
  await page.route("**/api/team/members/5", (route) => {
    if (route.request().method() !== "DELETE") return route.fallback();
    contacts = [];
    return route.fulfill({ status: 204 });
  });
  await button("Open sidebar").click();
  await menu.locator('[aria-current="page"][href="/alerts"]').waitFor();
  await menu.getByRole("link", { name: "Team roster" }).click();
  await heading("Team roster");
  await dialog.waitFor({ state: "hidden" });
  await button("Add contact").click();
  const email = "contact@example.com";
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Role label").selectOption("viewer");
  await button("Save contact").click();
  const remove = button("Remove " + email);
  await remove.waitFor();
  assert.deepEqual(contacts, [{ id: 5, email, role: "viewer" }]);
  await checkWidth(page, 320);
  await remove.click();
  await button("Remove contact").click();
  await page.getByText("Add a contact to start your roster.").waitFor();

  await checkWidth(page, 1366);
  await button("Account menu").click();
  await page.getByRole("menuitem", { name: "Settings" }).click();
  await heading("Settings");
  await page.getByText("Email verified").waitFor();
  await checkWidth(page, 320);
  await page.route("**/api/reports", (route) => route.fulfill({ json: [] }));
  await page.keyboard.press("Meta+k");
  await search.fill("billing");
  await page.getByRole("option", { name: "Usage" }).click();
  await heading("Workspace usage");
  await page.getByText("7", { exact: true }).waitFor();
  await checkWidth(page, 320);
  await checkWidth(page, 1366);
  await menu.locator('[aria-current="page"][href="/billing"]').waitFor();
  await menu.getByRole("link", { name: "Dashboard" }).click();
  await heading("Dashboard");
}

async function run() {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ timezoneId: "Asia/Kolkata" });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.setDefaultTimeout(15000);
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "clipboard", {
        value: {
          writeText: async () => {
            throw new Error("denied");
          },
        },
      });
    });
    await require("./workspace-fixture.cjs")(page);
    await page.route("**/api/**", (route) => {
      const path = new URL(route.request().url()).pathname;
      if (path === "/api/onboarding/status") return route.fulfill({ json: { completed: true } });
      if (path === "/api/alerts") return route.fulfill({ json: [] });
      errors.push("Unexpected request " + route.request().method() + " " + path);
      return route.fulfill({ status: 404, json: {} });
    });
    await dashboard(page);
    await developer(page);
    await audit(page);
    await navigation(page);
    assert.deepEqual(errors, []);
    console.log(
      "Passed dashboard, API key, audit log, navigation and account checks with browser fixtures",
    );
  } finally {
    await browser.close();
  }
}
run().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
