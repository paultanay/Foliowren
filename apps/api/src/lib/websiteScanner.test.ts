import { describe, expect, it } from "vitest";
import { analyzeWebsiteDocument, calculateScanScores, resolveScanTypes, toInsertScanFindings } from "./websiteScanner";

const BASE_HTML = `
<!doctype html>
<html lang="en">
  <head><title>Acme</title></head>
  <body>
    <main>
      <img src="/hero.png">
      <form><input name="email" type="email"></form>
      <script src="http://cdn.example.com/checkout.js"></script>
    </main>
  </body>
</html>
`;

describe("analyzeWebsiteDocument", () => {
  it("emits deterministic evidence-backed findings from missing headers and HTML gaps", () => {
    const analysis = analyzeWebsiteDocument({
      url: "https://example.com",
      status: 200,
      headers: {},
      html: BASE_HTML,
      country: "DE",
      primaryConcerns: [],
    });

    expect(analysis.findings).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          category: "security",
          severity: "medium",
          title: "Missing Content Security Policy header",
        }),
        expect.objectContaining({
          category: "security",
          severity: "high",
          title: "Missing HTTP Strict Transport Security header",
        }),
        expect.objectContaining({
          category: "privacy",
          severity: "high",
          title: "Privacy policy link not detected",
        }),
        expect.objectContaining({
          category: "privacy",
          severity: "high",
          title: "Cookie controls not detected",
        }),
        expect.objectContaining({
          category: "seo",
          severity: "medium",
          title: "Missing meta description",
        }),
        expect.objectContaining({
          category: "accessibility",
          severity: "high",
          title: "Images missing alt attributes",
          element: '<img src="/hero.png">',
        }),
        expect.objectContaining({
          category: "accessibility",
          severity: "medium",
          title: "Form controls missing accessible labels",
          element: '<input name="email" type="email">',
        }),
        expect.objectContaining({
          category: "security",
          severity: "high",
          title: "Mixed-content script detected",
          codeSnippet: '<script src="http://cdn.example.com/checkout.js"></script>',
        }),
      ]),
    );
  });

  it("does not emit CSP or HSTS findings when headers are present", () => {
    const analysis = analyzeWebsiteDocument({
      url: "https://example.com",
      status: 200,
      headers: {
        "content-security-policy": "default-src 'self'",
        "strict-transport-security": "max-age=31536000; includeSubDomains",
      },
      html: `
        <html>
          <head><title>Acme</title><meta name="description" content="A useful product"></head>
          <body>
            <a href="/privacy">Privacy Policy</a>
            <button id="cookie-settings">Cookie settings</button>
            <img src="/hero.png" alt="Acme dashboard">
            <label for="email">Email</label><input id="email" name="email" type="email">
          </body>
        </html>
      `,
      country: "DE",
      primaryConcerns: [],
    });

    expect(analysis.findings.some((finding) => finding.title.includes("Content Security Policy"))).toBe(false);
    expect(analysis.findings.some((finding) => finding.title.includes("Strict Transport Security"))).toBe(false);
  });

  it("does not apply GDPR privacy-link checks to India unless GDPR is explicit", () => {
    const india = analyzeWebsiteDocument({
      url: "https://example.in",
      status: 200,
      headers: {},
      html: BASE_HTML,
      country: "IN",
      primaryConcerns: [],
    });

    const indiaWithGdpr = analyzeWebsiteDocument({
      url: "https://example.in",
      status: 200,
      headers: {},
      html: BASE_HTML,
      country: "IN",
      primaryConcerns: ["gdpr"],
    });

    expect(india.findings.some((finding) => finding.title === "Privacy policy link not detected")).toBe(false);
    expect(indiaWithGdpr.findings.some((finding) => finding.title === "Privacy policy link not detected")).toBe(true);
  });

  it("emits CCPA opt-out finding only when CCPA applies", () => {
    const us = analyzeWebsiteDocument({
      url: "https://example.com",
      status: 200,
      headers: {},
      html: BASE_HTML,
      country: "US",
      primaryConcerns: [],
    });
    const india = analyzeWebsiteDocument({
      url: "https://example.in",
      status: 200,
      headers: {},
      html: BASE_HTML,
      country: "IN",
      primaryConcerns: [],
    });

    expect(us.findings.some((finding) => finding.title === "Do Not Sell or Share link not detected")).toBe(true);
    expect(india.findings.some((finding) => finding.title === "Do Not Sell or Share link not detected")).toBe(false);
  });

  it("calculates deterministic scores for the same findings", () => {
    const analysis = analyzeWebsiteDocument({
      url: "https://example.com",
      status: 200,
      headers: {},
      html: BASE_HTML,
      country: "DE",
      primaryConcerns: [],
    });

    expect(calculateScanScores(analysis.findings, "saas")).toEqual(calculateScanScores(analysis.findings, "saas"));
  });

  it("maps scanner findings to database insert rows", () => {
    const analysis = analyzeWebsiteDocument({
      url: "https://example.com",
      status: 200,
      headers: {},
      html: BASE_HTML,
      country: "DE",
      primaryConcerns: [],
    });

    const rows = toInsertScanFindings(42, analysis.findings);

    expect(rows[0]).toEqual({
      scanId: 42,
      category: analysis.findings[0].category,
      severity: analysis.findings[0].severity,
      title: analysis.findings[0].title,
      description: analysis.findings[0].description,
      recommendation: analysis.findings[0].recommendation,
      wcagCriteria: analysis.findings[0].wcagCriteria ?? null,
      element: analysis.findings[0].element ?? null,
      codeSnippet: analysis.findings[0].codeSnippet ?? null,
      isFixed: false,
    });
  });
});

describe("static page evidence", () => {
  function scan(html: string) {
    return analyzeWebsiteDocument({ url: "https://example.com", status: 200, headers: {}, html, country: "DE" });
  }

  it("ignores comments, scripts, and data attributes that resemble real controls or labels", () => {
    const { findings } = scan(`
      <!-- <a href="/privacy">Privacy</a><img src="/comment"> -->
      <script>const message = "consent";</script>
      <img src="/real" data-alt="fake">
      <input data-aria-label="fake">
    `);
    expect(findings.map((finding) => finding.title)).toEqual(expect.arrayContaining([
      "Privacy policy link not detected",
      "Cookie controls not detected",
      "Images missing alt attributes",
      "Form controls missing accessible labels",
    ]));
    expect(JSON.stringify(findings)).not.toContain("/comment");
  });

  it("recognizes wrapping labels, labels after controls, and valid unquoted HTML attributes", () => {
    const { findings } = scan(`
      <meta name=description content=Hello>
      <label>Search <input></label>
      <input id=email><label for=email>Email</label>
      <a href=/policy><span>Privacy policy</span></a>
      <button>Manage cookies</button>
    `);
    expect(findings.filter(({ category }) => category !== "security")).toEqual([]);
  });

  it("stores only bounded evidence without form values or signed asset URLs", () => {
    const { findings } = scan(`
      <img src="/hero?token=secret">
      <input name="email" value="secret" placeholder="${"X".repeat(3000)}">
      <script src="http://example.com/app.js?token=secret"></script>
    `);
    expect(JSON.stringify(findings)).not.toContain("secret");
    expect(findings.find((row) => row.element?.includes("input"))?.element).toBe('<input name="email">');
  });

  it("counts affected elements in document order and scores each rule once", () => {
    const { findings, scores } = scan(`
      <img src="/one.png?v=123"><img src="/ok.png" alt=""><img src="/two.png#icon">
      <input name="email"><input id="ok"><label for="ok">OK</label>
      <textarea name="comment"></textarea><select name="city"></select>
      <script src="http://cdn.test/a.js"></script><script src="https://cdn.test/b.js"></script>
      <script src="http://cdn.test/c.js?v=123"></script>
    `);
    expect(scores).toEqual(scan(BASE_HTML).scores);
    const rows = toInsertScanFindings(42, findings).filter((row) => row.evidence);
    expect(rows.map((row) => row.evidence)).toEqual([
      { total: 2, samples: [
        { element: '<img src="/one.png">', key: "/one.png" },
        { element: '<img src="/two.png">', key: "/two.png" },
      ] },
      { total: 3, samples: [
        { element: '<input name="email">', key: "email" },
        { element: '<textarea name="comment">', key: "comment" },
        { element: '<select name="city">', key: "city" },
      ] },
      { total: 2, samples: [
        { element: '<script src="http://cdn.test/a.js"></script>', key: "http://cdn.test/a.js" },
        { element: '<script src="http://cdn.test/c.js"></script>', key: "http://cdn.test/c.js" },
      ] },
    ]);
    for (const row of rows) expect(row.element).toBe(row.evidence!.samples[0].element);
    expect(rows[2].codeSnippet).toBe(rows[2].element);
  });

  it("bounds each sample independently and checks uniqueness beyond the sample limit", () => {
    const html = Array.from({ length: 30 }, (_, i) => `
      <img src="/${i}"><input name="field${i}"><script src="http://cdn.test/${i}"></script>
    `).join("");
    const { findings } = scan(html + `
      <img src="/0?again" alt=""><label>First <input name="field0"></label>
      <script src="http://cdn.test/0?again"></script>
    `);
    const all = findings.flatMap((row) => row.evidence ?? []);
    expect(all.map(({ total }) => total)).toEqual([30, 30, 31]);
    for (const { samples } of all) {
      expect(samples).toHaveLength(25);
      expect(samples[0].key).toBeNull();
      expect(samples[24].key).toMatch(/24$/);
    }
  });

  it("keeps stable keys after reordering and withholds ambiguous or missing keys", () => {
    const keys = (html: string) => scan(html).findings.flatMap((row) =>
      row.evidence?.samples.map(({ key }) => key) ?? [],
    );
    expect(keys('<img src="/a?x"><img src="/b">')).toEqual(["/a", "/b"]);
    expect(keys('<img src="/b"><img src="/a?y">')).toEqual(["/b", "/a"]);
    expect(keys(`
      <img><img src="/a?x"><img src="/a?y">
      <input type="email"><input name="same"><input name="same" aria-label="Label">
    `)).toEqual([null, null, null, null, null]);
  });

  it("omits unsafe identifiers and never stores partial keys, values, handlers or inline script content", () => {
    const { findings } = scan(`
      <img src="data:text/plain,secret"><img src="javascript:secret()">
      <img src="/${"x".repeat(121)}" onerror="secret()">
      <input name="user@secret.test" type="text" value="secret">
      <input name="email&#34;secret" onchange="secret()">
      <script src="http://user:secret@cdn.test/a.js">secret()</script>
    `);
    const rows = toInsertScanFindings(42, findings);
    expect(JSON.stringify(rows)).not.toMatch(/secret|x{120}/);
    expect(rows.flatMap((row) => row.evidence?.samples.map(({ key }) => key) ?? []))
      .toEqual([null, null, null, null, null, null]);
  });

  it("withholds credential-like paths and opaque identifiers from both snippets and keys", () => {
    const { findings } = scan(`
      <img src="/assets/token/secret/photo.jpg">
      <input name="api_key-secret">
      <script src="http://cdn.test/${"a".repeat(40)}/app.js"></script>
    `);
    expect(findings.flatMap((row) => row.evidence?.samples ?? [])).toEqual([
      { element: "<img>", key: null },
      { element: "<input>", key: null },
      { element: "<script></script>", key: null },
    ]);
  });
});

describe("scan scope and scoring", () => {
  const page = { url: "https://example.com/?secret=123", status: 200, headers: {}, html: BASE_HTML, country: "DE" };

  it("expands the web full-scan alias to implemented and applicable checks", () => {
    expect(resolveScanTypes(["full"], page)).toEqual(["accessibility", "security", "privacy", "seo"]);
    expect(resolveScanTypes(undefined, { country: "IN" })).toEqual(["accessibility", "security", "seo"]);
    expect(resolveScanTypes(["privacy"], { country: "IN" })).toBeNull();
  });

  it("rejects unsupported or empty selections", () => {
    for (const types of [[], ["ssl"], ["performance"], ["security", "unknown"], ["full", "seo"]]) {
      expect(resolveScanTypes(types, page)).toBeNull();
    }
  });

  it("scores only requested checks and names the actual scope", () => {
    const { findings, scores, summary } = analyzeWebsiteDocument({ ...page, scanTypes: ["seo"], industry: "healthcare" });
    expect(findings.map((row) => row.category)).toEqual(["seo"]);
    expect(scores).toMatchObject({ mediumCount: 1, highCount: 0, riskScore: 7 });
    expect(summary).toMatch(/SEO/i);
    expect(summary).not.toMatch(/HIPAA|secret/);
  });

  it("reports plain HTTP on the final page without inferring missing HSTS", () => {
    const { findings } = analyzeWebsiteDocument({ ...page, finalUrl: "http://example.com" });
    expect(findings.some(({ title }) => title.includes("unencrypted HTTP"))).toBe(true);
    expect(findings.some(({ title }) => title.includes("Strict Transport"))).toBe(false);
  });

  it("always produces a finite score for unfamiliar industries", () => {
    expect(analyzeWebsiteDocument({ ...page, industry: "constructor" }).scores.riskScore).toBeGreaterThan(0);
  });

  it("refuses to score missing or unsuccessful pages", () => {
    expect(() => analyzeWebsiteDocument({ ...page, status: 403 })).toThrow();
    expect(() => analyzeWebsiteDocument({ ...page, html: "" })).toThrow();
  });
});
