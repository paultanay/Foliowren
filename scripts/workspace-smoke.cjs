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
    await require("./workspace-fixture.cjs")(page);
    const createdAt = "2026-01-01T12:00:00.000Z";
    const site = { id: 8, name: "Shop", url: "https://shop.example.com", status: "active", riskScore: 0, complianceScore: 100 };
    const scan = { id: 4, websiteId: 8, createdAt, scannerVersion:"1", scopeHash:"same", documentHash:"new", status: "completed", scanTypes: ["security","seo"], findingsCount: 1 };
    const finding = { id: 18, scanId: 4, category: "seo", severity: "low", title: "Description missing", description: "Review the meta description." };
    const imageFinding = (scanId, src) => ({
      ...finding, id: scanId + 30, scanId, category: "accessibility", title: "Images missing alt attributes",
      evidence: { total: 1, samples: [{ element: `<img src="${src}">`, key: src }] },
    });
    const priorImage = imageFinding(5, "pack.jpg");
    const newImage = imageFinding(6, "jacket.jpg");
    const current = { ...scan, id: 6, scannerVersion: "2", scanTypes: ["accessibility"] };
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
          current, { ...current, id: 5, documentHash: "before" },
          scan, {...scan,id:3,scanTypes:["security"]}, {...scan,id:2,status:"failed"}, {...scan,id:1,scopeHash:scope,documentHash:"old"}
        ],
        "/scans/6": current,
        "/scans/6/findings": [newImage],
        "/scans/5/findings": [priorImage],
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
    await page.getByRole("button", { name:"Run new scan" }).click();
    await visible("Scan in progress");
    await visible("Changes since scan #1");
    await visible("New · 1");
    await visible("No longer detected · 1");
    await visible("1 Low");
    await page.getByRole("tab", { name: "SEO (1)" }).click();
    assert(await page.locator("main").evaluate(el => el.scrollWidth <= el.clientWidth), "Scan details must fit on mobile");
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
    await page.getByRole("button",{name:"Mark fixed"}).click();
    await visible("Fixed");
    assert(fixed);
    for (scope of ["changed", null]) {
      await open("/websites/8/scans/4");
      await page.getByText("No earlier scan matched", {exact:false}).waitFor();
      assert.equal(await page.getByText("Download comparison").count(),0);
    }
    await open("/websites/8/scans/6");
    await visible("Changes since scan #5");
    const region = page.getByRole("region", { name: "Element changes" });
    const elements = name => region.getByRole("list", { name, exact: true });
    await elements("New").getByText('jacket.jpg', { exact: false }).waitFor();
    await elements("No longer detected").getByText('pack.jpg', { exact: false }).waitFor();
    assert.equal(await elements("Still detected").count(), 0);
    await visible("1 affected element");
    const jsonDownload = page.waitForEvent("download");
    await page.getByText("Download comparison").click();
    const { elementChanges: [changed] } = JSON.parse(await readFile(await (await jsonDownload).path(), "utf8"));
    assert.deepEqual(changed.new, newImage.evidence.samples);
    assert.deepEqual(changed.noLongerDetected, priorImage.evidence.samples);
    assert.equal(changed.needsReview, false);
    const htmlDownload = page.waitForEvent("download");
    await page.getByRole("button", {name:"Save HTML report"}).click();
    const htmlFile = await htmlDownload;
    assert.equal(htmlFile.suggestedFilename(), "comparison-5-6.html");
    const html = await readFile(await htmlFile.path(), "utf8");
    assert.match(html, /&lt;img src="jacket.jpg"&gt;/);
    assert.match(html, /&lt;img src="pack.jpg"&gt;/);
    assert.doesNotMatch(html, /<img/);
    priorImage.evidence.samples[0].key = null;
    await page.reload();
    await region.getByText("Needs review.", {exact:true}).waitFor();
    assert.equal(await elements("New").count(), 0);
    assert(await page.locator("main").evaluate(el => el.scrollWidth <= el.clientWidth));
    await open("/websites/8/scans/2");
    await visible("Scan failed");
    await visible("Unable to scan sample");
    await open("/websites/7/scans/4");
    await visible("Scan unavailable");
    failFindings = true;
    await open("/websites/8/scans/4");
    await page.getByText("Could not load all findings.").waitFor();
    assert.equal(await page.getByText("0 Low", {exact:true}).count(),0);
    assert.equal(await page.getByText("No findings from these checks").count(),0);
    await open("/monitoring");
    const toggle = page.getByRole("switch");
    await toggle.click();
    await visible("Awaiting worker");
    assert(await page.locator("main").evaluate(el => el.scrollWidth <= el.clientWidth), "Long site URLs must fit on mobile");
    await page.getByRole("combobox", {name:"Scan frequency"}).click();
    await page.getByRole("option", {name:"Monthly"}).click();
    await visible("Monthly");
    assert.equal(monitored.scanFrequency, "monthly");
    await toggle.click();
    await page.getByRole("switch", { name: "Manual scans only for Shop" }).waitFor();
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
