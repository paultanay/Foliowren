const assert = require("node:assert/strict");
const { readFile } = require("node:fs/promises");
const { chromium } = require("playwright");

async function run() {
  const offline = process.argv[2] === "--offline";
  const base = offline
    ? require("node:url").pathToFileURL(require("node:path").resolve(__dirname, "../apps/web/dist/Foliowren-demo.html")).href
    : process.argv[2] ?? "http://127.0.0.1:18410";
  const browser = await chromium.launch();
  try {
    for (const width of [320, 390, 1440]) {
      const page = await browser.newPage({ viewport: { width, height: 900 } });
      if (offline) await page.context().setOffline(true);
      page.setDefaultTimeout(12000);
      const errors = [];
      page.on("pageerror", error => errors.push(error.message));
      page.on("request", req => {
        if (req.url().startsWith("http") &&
            (!req.url().startsWith(base + "/") || req.url().startsWith(base + "/api/"))) errors.push(req.url());
      });
      const fits = async () => assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      await page.goto(base);
      await page.getByRole("link", { name: "Explore the demo" }).first().waitFor();
      await page.getByRole("banner").getByText("Foliowren").waitFor();
      assert(await page.evaluate(async () => {
        await document.fonts.ready;
        return ["16px Newsreader", '16px "DM Sans"'].every(font => document.fonts.check(font));
      }), "Brand fonts must load locally");
      await fits();
      await page.getByRole("button", { name: "After", exact: true }).click();
      await page.getByText("Alt attribute found.", { exact: false }).waitFor();
      await page.getByRole("button", { name: "Before", exact: true }).click();
      await page.getByText("Missing alt text.", { exact: false }).waitFor();
      await page.getByRole("link", { name: "Try a sample scan" }).click();
      const status = page.getByRole("status").filter({ hasText: "remaining" });
      assert.equal(await status.textContent(), "4 remaining · 0 cleared");
      assert.equal(await page.evaluate(() => window.scrollY), 0);
      const checks = await page.getByRole("checkbox").all();
      assert.equal(checks.length, 4);
      await checks[0].check();
      await page.getByRole("button", { name: "Remove jacket alt text" }).click();
      assert.equal(await status.textContent(), "4 remaining · 0 cleared");
      await page.getByText("New · jacket.jpg", { exact: true }).waitFor();
      await page.getByText("No longer detected · pack.jpg", { exact: true }).waitFor();
      await fits();
      const changedFile = page.waitForEvent("download");
      await page.getByRole("link", { name: "Download comparison" }).click();
      const changed = JSON.parse(await readFile(await (await changedFile).path(), "utf8"));
      assert.equal(changed.elementChanges[0].new[0].key, "jacket.jpg");
      assert.equal(changed.elementChanges[0].noLongerDetected[0].key, "pack.jpg");
      await page.getByRole("button", { name: "Restore jacket alt text" }).click();
      for (const [i, check] of checks.entries()) {
        await check.check();
        assert.equal(await status.textContent(), (3 - i) + " remaining · " + (i + 1) + " cleared");
      }
      await page.locator("summary").click();
      await fits();
      const pending = page.waitForEvent("download");
      await page.getByRole("link", { name: "Download comparison" }).click();
      const file = await pending;
      assert.equal(file.suggestedFilename(), "foliowren-sample.json");
      const exported = JSON.parse(await readFile(await file.path(), "utf8"));
      assert.equal(exported.sample, true);
      assert.equal(exported.before.findings.length, 4);
      assert.equal(exported.after.findings.length, 0);
      assert.equal(exported.checksNoLongerFlagged.length, 4);
      await page.getByRole("button", { name: "Reset" }).click();
      assert.equal(await status.textContent(), "4 remaining · 0 cleared");
      if (process.env.SCREENSHOTS) await page.screenshot({ path: process.env.SCREENSHOTS + "/demo-" + width + ".png", fullPage: true });
      if (offline) {
        await page.getByRole("link", { name: "Home", exact: true }).click();
        await page.getByRole("link", { name: "Explore the demo" }).first().waitFor();
        assert.equal(page.url(), base);
      } else {
        await page.goto(base + "/dashboard");
        await page.getByText("Workspace sign-in needs configuration").waitFor();
      }
      assert.deepEqual(errors, []);
      await page.close();
      console.log("Passed " + (offline ? "offline" : "public") + " demo at width " + width);
    }
  } finally {
    await browser.close();
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
