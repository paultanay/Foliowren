// This harness intercepts the identity module and API in Chromium only.
// Run against the Vite dev server with a dummy publishable key.
const { chromium } = require("playwright");
const { readFile } = require("node:fs/promises");
const assert = require("node:assert/strict");
const base = process.argv[2] ?? "http://127.0.0.1:18410";

async function run() {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    page.setDefaultTimeout(10000);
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
    const createdAt = "2026-01-01T12:00:00.000Z";
    const site = { id: 8, name: "Shop", url: "https://shop.example.com", status: "active", riskScore: 0, complianceScore: 100 };
    const scan = { id: 4, websiteId: 8, createdAt, scannerVersion:"1", scopeHash:"same", documentHash:"new", status: "completed", scanTypes: ["security","seo"], findingsCount: 1 };
    const finding = { id: 18, scanId: 4, category: "seo", severity: "low", title: "Description missing", description: "Review the meta description." };
    const monitored = {...site, url: site.url + "/" + "x".repeat(128), monitoringEnabled: false, scanFrequency: "weekly"};
    let polls = 0;
    let scope = "same";
    let fixed = false;
    let read = false;
    let failFindings = false;
    let profileError = false;
    await page.route("**/api/**", async route => {
      const path = new URL(route.request().url()).pathname.slice(4);
      if (path === "/onboarding/status" && profileError) return route.fulfill({ status: 503, json: {} });
      if (path === "/alerts/1/read") read = true;
      if (path === "/scans/4/findings" && failFindings) return route.fulfill({ status: 503, json: {} });
      if (path === "/scans/4") polls++;
      if (path === "/findings/18/fix" && route.request().method() === "PATCH") fixed = true;
      if (path === "/websites/8/monitoring" && route.request().method() === "PUT") {
        const changes = route.request().postDataJSON();
        monitored.monitoringEnabled = changes.enabled ?? monitored.monitoringEnabled;
        monitored.scanFrequency = changes.frequency ?? monitored.scanFrequency;
        return route.fulfill({json:{enabled:monitored.monitoringEnabled,frequency:monitored.scanFrequency}});
      }
      const responses = {
        "/websites":[monitored],
        "/onboarding/status": {completed:true},
        "/alerts": [{id:1, type:"scan_complete", severity:"info", title:"Scan ready", message:"Done", isRead:read, createdAt}],
        "/alerts/1/read": {id:1, isRead:true},
        "/websites/8":site,
        "/websites/8/monitoring":{enabled:false,frequency:"weekly"},
        "/websites/8/scans":route.request().method() === "POST" ? scan : [
          scan, {...scan,id:3,scanTypes:["security"]}, {...scan,id:2,status:"failed"}, {...scan,id:1,scopeHash:scope,documentHash:"old"}
        ],
        "/scans/4": polls === 1 ? {...scan,status:"running"} : scan,
        "/scans/1/findings":[{...finding,scanId:1,id:4,title:"Prior finding"}],
        "/scans/4/findings":[{...finding,isFixed:fixed}],
        "/findings/18/fix":{...finding,isFixed:fixed},
        "/scans/2": {...scan, id:2,status:"failed",summary:"Unable to scan sample"},
      };
      if (!(path in responses)) errors.push("Unexpected API route " + path);
      return route.fulfill({json:responses[path] ?? {}});
    });
    const open = path => page.goto(base + path);
    const visible = text => page.getByText(text, {exact:true}).first().waitFor();
    await open("/websites/8");
    await page.getByRole("button", { name:"Run New Scan" }).click();
    await visible("Scan in progress");
    await visible("Changes since scan #1");
    await visible("New · 1");
    await visible("No longer detected · 1");
    assert(polls >= 2);
    const pending = page.waitForEvent("download");
    await page.getByText("Download comparison").click();
    const exportFile = await pending;
    const comparison = JSON.parse(await readFile(await exportFile.path(), "utf8"));
    assert.equal(comparison.before.id, 1);
    assert.equal(comparison.before.documentHash,"old");
    assert.equal(comparison.after.documentHash,"new");
    assert.equal(comparison.after.id, 4);
    assert.deepEqual(comparison.groups.map(g=>g.checks.length),[1,0,1]);
    await page.getByRole("button",{name:finding.title}).click();
    await visible("Review the meta description.");
    await page.getByRole("button",{name:"Mark Fixed"}).click();
    await visible("Fixed");
    assert(fixed);
    for (scope of ["changed", null]) {
      await open("/websites/8/scans/4");
      await page.getByText("No earlier scan matched", {exact:false}).waitFor();
      assert.equal(await page.getByText("Download comparison").count(),0);
    }
    await open("/websites/8/scans/2");
    await visible("Scan failed");
    await visible("Unable to scan sample");
    await open("/websites/7/scans/4");
    await visible("Scan unavailable");
    failFindings = true;
    await open("/websites/8/scans/4");
    await page.getByText("Could not load all findings.").waitFor();
    assert.equal(await page.getByText("No findings from these checks").count(),0);
    await open("/monitoring");
    const toggle = page.getByRole("switch");
    await toggle.click();
    await visible("Awaiting worker");
    assert(await page.locator("main").evaluate(el => el.scrollWidth <= el.clientWidth), "Long site URLs must fit on mobile");
    await page.getByRole("combobox", {name:"Scan Frequency"}).click();
    await page.getByRole("option", {name:"Monthly"}).click();
    await visible("Monthly");
    assert.equal(monitored.scanFrequency, "monthly");
    await toggle.click();
    await visible("Manual scans only");
    assert.equal(monitored.monitoringEnabled, false);
    await open("/alerts");
    await page.getByRole("button", {name: "Mark read"}).click();
    await page.getByRole("button", {name: "Mark read"}).waitFor({state:"detached"});
    assert.equal(read,true);
    profileError = true;
    await open("/dashboard");
    await visible("Workspace unavailable");
    assert.deepEqual(errors,[]);
    console.log("Passed workspace checks with browser identity and HTTP fixtures");
  } finally { await browser.close(); }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
