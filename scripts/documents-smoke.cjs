// Run against Vite with a dummy Clerk publishable key. Only Chromium sees these fixtures.
const { chromium } = require("playwright");
const { readFile } = require("node:fs/promises");
const assert = require("node:assert/strict");
const base = (process.argv[2] ?? "http://127.0.0.1:18410").replace(/\/$/, "");

async function run() {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 375, height: 700 } });
    page.setDefaultTimeout(10000);
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.addInitScript(() => Object.defineProperty(navigator, "clipboard", {
      value: { writeText: async () => { throw new Error("Clipboard access denied"); } },
    }));
    await page.route("**/@clerk_react.js*", route => route.fulfill({
      contentType: "text/javascript",
      body: `
        export const ClerkProvider=({children})=>children;
        export const Show=({when,children})=>when==="signed-in"?children:null;
        export const SignIn=()=>null, SignUp=()=>null;
        export const useClerk=()=>({addListener:()=>()=>{}});
        export const useUser=()=>({user:{firstName:"Tester"}});
      `,
    }));

    const createdAt = "2026-01-01T00:00:00.000Z";
    const site = { id: 3, name: "Shop", url: "https://example.com/" + "a".repeat(100) };
    const policy = {
      id: 2, websiteId: 3, type: "privacy_policy", createdAt,
      companyName: "Example <em>Company</em>", title: "Privacy Policy - Example <em>Company</em>",
      websiteUrl: site.url, content: "Draft for review\nJohn &amp; Co. <label>",
    };
    const report = {
      id: 5, scanId: 11, websiteId: 3, title: "Report <em>new</em>", createdAt, status: "ready",
      complianceScore: 0, riskScore: null, executiveSummary: "Review required\nDocument SHA-256 · " + "a".repeat(64), recommendations: "Fix <label>",
    };
    const scans = [
      { id: 10, websiteId: 3, createdAt, status: "failed" },
      { id: 11, websiteId: 3, createdAt, status: "completed", complianceScore: 0 },
    ];
    let failList = true;
    let policyInput;
    let deleted = false;
    let reportCreated = false;
    await page.route("**/api/**", async route => {
      const request = route.request();
      const path = new URL(request.url()).pathname;
      const action = request.method() + " " + path;
      if (failList && ["/api/policies", "/api/reports"].includes(path)) {
        return route.fulfill({ status: 503, json: { error: "Unavailable" } });
      }
      if (action === "POST /api/policies/generate") {
        policyInput = request.postDataJSON();
        return route.fulfill({ status: 201, json: policy });
      }
      if (action === "DELETE /api/policies/2") {
        deleted = true;
        return route.fulfill({ status: 204 });
      }
      if (action === "POST /api/scans/11/report") {
        reportCreated = true;
        return route.fulfill({ status: 201, json: report });
      }
      const responses = {
        "GET /api/onboarding/status": { completed: true },
        "GET /api/alerts": [],
        "GET /api/websites": [site],
        "GET /api/websites/3/scans": scans,
        "GET /api/policies": policyInput && !deleted ? [policy] : [],
        "GET /api/reports": [
          ...(reportCreated ? [report] : []),
          { id: 4, scanId: 10, status: "failed", title: "Previous report", createdAt },
        ],
      };
      if (!(action in responses)) errors.push("Unexpected API request " + action);
      return route.fulfill({ json: responses[action] ?? {} });
    });

    const button = name => page.getByRole("button", { name, exact: true });
    const dialog = page.getByRole("dialog");
    const main = page.getByRole("main");
    async function openAfterRetry(path) {
      failList = true;
      await page.goto(base + path);
      await button("Retry").waitFor();
      failList = false;
      await button("Retry").click();
    }
    async function download(locator) {
      const [file] = await Promise.all([page.waitForEvent("download"), locator.click()]);
      return readFile(await file.path(), "utf8");
    }
    async function fitsMobile(locator) {
      if (await locator.evaluate(el => el.scrollWidth > el.clientWidth || el.clientWidth > window.innerWidth)) {
        errors.push("Horizontal overflow in " + locator + " at " + page.url());
      }
    }

    await openAfterRetry("/policies");
    await main.getByText("No policies generated yet").waitFor();
    await button("Generate Policy").click();
    await dialog.getByRole("combobox").click();
    await fitsMobile(page.getByRole("listbox"));
    await page.getByRole("option", { name: /Shop/ }).click();
    await fitsMobile(dialog);
    const company = dialog.getByLabel(/company/i);
    await company.fill("   ");
    assert(await button("Generate").isDisabled());
    await company.fill("  Example <em>Company</em> ");
    await dialog.getByLabel(/review notes/i).fill(" Test ");
    await button("Generate").click();
    await main.getByText(policy.title, { exact: true }).waitFor();
    assert.deepEqual(policyInput, {
      type: "privacy_policy", companyName: policy.companyName,
      websiteId: 3, websiteUrl: site.url, additionalContext: "Test",
    });
    await fitsMobile(main);
    const draft = await download(button("Export HTML"));
    assert(draft.includes("&lt;em&gt;Company&lt;/em&gt;"));
    assert(!draft.includes("<em>Company</em>"));
    assert(draft.includes("John &amp;amp; Co. &lt;label&gt;"));
    await button("Copy Text").click();
    await page.getByText("Could not copy text", { exact: true }).first().waitFor();
    await button("Delete draft").click();
    await button("Cancel").click();
    assert(!deleted);
    await button("Delete draft").click();
    await page.getByRole("alertdialog").getByRole("button", { name: "Delete draft" }).click();
    await main.getByText("No policies generated yet").waitFor();
    assert(deleted);

    await openAfterRetry("/reports");
    await main.getByText("Previous report").waitFor();
    assert.match(await main.innerText(), /Generating\s+0\s+Failed\s+1/);
    assert(await button("View").isDisabled());
    await button("Generate Report").click();
    await dialog.getByRole("combobox", { name: "Website" }).click();
    await fitsMobile(page.getByRole("listbox"));
    await page.getByRole("option", { name: /Shop/ }).click();
    await fitsMobile(dialog);
    await dialog.getByRole("combobox", { name: "Scan" }).click();
    await page.getByRole("option", { name: /Scan #11/ }).waitFor();
    assert.equal(await page.getByRole("option").count(), 1);
    await page.getByRole("option", { name: /Scan #11/ }).click();
    await dialog.getByRole("button", { name: "Generate Report" }).click();
    await dialog.getByText("Review required").waitFor();
    await fitsMobile(dialog.getByText("Document SHA-256"));
    await dialog.getByText("Check score 0/100").waitFor();
    const text = await download(button("Download text"));
    assert(text.includes("Fix <label>") && text.includes("Check score 0/100") && !text.includes("null"));
    await button("Close").click();
    await main.getByText(report.title).waitFor();
    await fitsMobile(main);
    const html = await download(button("Download HTML for " + report.title));
    assert(html.includes("Fix &lt;label&gt;") && html.includes("Check score 0/100") && !html.includes("null"));
    assert(!html.includes("<em>new</em>"));
    assert.deepEqual(errors, []);
    console.log("Passed report and policy checks with browser identity and HTTP fixtures");
  } finally {
    await browser.close();
  }
}

run().catch(error => { console.error(error); process.exitCode = 1; });
