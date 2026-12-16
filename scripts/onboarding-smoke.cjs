// Run against a local Vite server configured with a dummy Clerk publishable key.
// All account and API responses are browser fixtures. No website is contacted.
const { chromium } = require("playwright");
const assert = require("node:assert/strict");
const base = process.argv[2] ?? "http://127.0.0.1:18410";

async function run() {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 360, height: 800 } });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.setDefaultTimeout(10000);
    await page.route("**/@clerk_react.js*", (route) => route.fulfill({
      contentType: "text/javascript",
      body: `
        export const ClerkProvider=({children})=>children;
        export const Show=({when,children})=>when==="signed-in"?children:null;
        export const SignIn=()=>null, SignUp=()=>null;
        export const useClerk=()=>({addListener:()=>()=>{}});
        export const useUser=()=>({user:{firstName:"Tester"}});
      `,
    }));

    const sites = [];
    let profile;
    let submissions = 0;
    let creations = 0;
    let statusRequests = 0;
    await page.route("**/api/**", async (route) => {
      const request = route.request();
      const path = new URL(request.url()).pathname.slice(4);
      if (path === "/onboarding/status") {
        statusRequests++;
        return route.fulfill({ json: { completed: !!profile, organization: profile } });
      }
      if (path === "/onboarding/complete" && request.method() === "POST") {
        if (++submissions === 1) return route.fulfill({ status: 503, json: {} });
        profile = { ...request.postDataJSON(), id: 17, userId: "fixture" };
        return route.fulfill({ status: 201, json: profile });
      }
      if (path === "/websites" && request.method() === "POST") {
        if (++creations === 1) return route.fulfill({ status: 400, json: { error: "Invalid website" } });
        sites.push({ ...request.postDataJSON(), id: 23, status: "active" });
        return route.fulfill({ status: 201, json: sites[0] });
      }
      if (path === "/websites") return route.fulfill({ json: sites });
      if (path === "/alerts") return route.fulfill({ json: [] });
      errors.push("Unexpected request " + path);
      return route.fulfill({ status: 404, json: {} });
    });
    const button = (name) => page.getByRole("button", { name, exact: typeof name === "string" });
    const next = () => button("Continue").click();
    const check = (condition, message) => { if (!condition) errors.push(message); };

    await page.goto(base + "/dashboard");
    const name = page.getByPlaceholder("Acme Inc.");
    const url = page.getByPlaceholder("https://yourcompany.com");
    await name.fill("  Example Studio  ");
    for (const value of ["https://localhost", "https://account@example.com", "https://example.com:8040"]) {
      await url.fill(value);
      check(await button("Continue").isDisabled(), "Accepted invalid URL " + value);
    }
    await url.fill("https://example.com/shop");
    await next();
    await button(/^SaaS/).click();
    await next();
    await button(/India/).click();
    await button(/^11–50/).click();
    const sizeFits = await button(/^Enterprise/).evaluate((el) => el.getBoundingClientRect().right <= innerWidth);
    check(sizeFits, "Size options overflow on mobile");
    await next();
    await button(/^GDPR/).click();
    await button("Back").click();
    await button(/India/).click();
    await next();
    await button(/^GDPR/).waitFor();
    await next();
    const save = button("Save and go to websites");
    await save.click();
    await page.getByText(/Could not save the profile/).waitFor();
    await save.click();
    await page.getByRole("heading", { name: "No websites added" }).waitFor();
    check(statusRequests === 1, "Repeated onboarding status request after successful save");
    check(profile.name === "Example Studio", "Untrimmed name");
    check(profile.primaryConcerns.includes("gdpr"), "Lost selection after returning to country step");
    assert.equal(profile.country, "IN");
    assert.equal(sites.length, 0);

    await button("Add Your First Website").click();
    const dialog = page.getByRole("dialog");
    const siteName = dialog.getByLabel("Website Name");
    const siteUrl = dialog.getByLabel("URL", { exact: true });
    check(await siteName.inputValue() === "Example Studio", "Missing organization in first site form");
    check(await siteUrl.inputValue() === profile.websiteUrl, "Missing organization URL in first site form");
    await siteName.fill("Shop");
    await siteUrl.fill("https://example.com/store");
    const submit = dialog.getByRole("button", { name: "Add Website" });
    await submit.click();
    await page.getByText(/Invalid website|Could not add website|Failed to add website/).first().waitFor();
    assert.equal(await siteName.inputValue(), "Shop");
    await submit.click();
    await page.getByRole("heading", { name: "Shop" }).waitFor();
    assert.equal(sites.length, 1);
    assert.equal(sites[0].url, "https://example.com/store");
    assert.equal(sites[0].monitoringEnabled, false);
    await button("Add Website").click();
    assert.equal(await siteUrl.inputValue(), "");
    assert.equal(await siteName.inputValue(), "");
    assert.deepEqual(errors, []);
    console.log("Passed mobile onboarding, save retry, and first website checks");
  } finally { await browser.close(); }
}

run().catch((error) => { console.error(error); process.exitCode = 1; });
