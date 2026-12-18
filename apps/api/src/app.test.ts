import { randomUUID } from "node:crypto";
import { once } from "node:events";
import type { Server } from "node:http";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { Request, RequestHandler } from "express";

// Stub only identity and outbound page retrieval. Use the real analyzer, API and PostgreSQL.
vi.mock("./lib/websiteDocument", async (load) => ({
  ...await load<typeof import("./lib/websiteDocument")>(),
  fetchWebsiteDocument: vi.fn(),
}));
vi.mock("@clerk/express", () => ({
  clerkMiddleware: (): RequestHandler => (_req, _res, next) => next(),
  getAuth: (req: Request) => ({ userId: req.header("x-test-user") ?? null }),
}));

const owner = randomUUID();
const other = randomUUID();
let server: Server;
let origin: string;
let pool: typeof import("@business-shield/db").pool;

async function api(path: string, method = "GET", data?: unknown, user: string = owner, key?: string) {
  const response = await fetch(origin + "/api" + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      ...(user && { "x-test-user": user }),
      ...(key && { Authorization: "Bearer " + key }),
    },
    body: JSON.stringify(data),
  });
  const body: any = response.headers.get("content-type")?.includes("application/json") ? await response.json() : null;
  return { status: response.status, body, headers: response.headers };
}

describe.skipIf(!process.env.TEST_DATABASE_URL)("HTTP and Postgres", () => {
  beforeAll(async () => {
    vi.stubEnv("DATABASE_URL", process.env.TEST_DATABASE_URL!);
    vi.stubEnv("CLERK_SECRET_KEY", "test-session-provider");
    vi.stubEnv("CLERK_PUBLISHABLE_KEY", "test-publishable");
    const app = (await import("./app")).default;
    pool = (await import("@business-shield/db")).pool;
    server = app.listen(0, "127.0.0.1");
    await once(server, "listening");
    const address = server.address();
    if (!address || typeof address === "string") throw Error("Expected a TCP server");
    origin = "http://127.0.0.1:" + address.port;
  });

  afterAll(async () => {
    server?.close();
    if (!pool) return;
    const users = [[owner, other]];
    const websites = "select id from websites where user_id=any($1)";
    await pool.query("delete from scan_findings where scan_id in (select id from scans where website_id in (" + websites + "))", users);
    for (const table of ["scans", "monitoring_config"]) {
      await pool.query("delete from " + table + " where website_id in (" + websites + ")", users);
    }
    for (const table of ["alerts", "reports", "policies", "audit_logs", "organizations", "api_keys", "websites"]) {
      await pool.query("delete from " + table + " where user_id=any($1)", users);
    }
    await pool.end();
    vi.unstubAllEnvs();
  });

  const site = { name: "Example", url: "https://shop.example.com/" };
  it("keeps user data private and validates site input and IDs before writing", async () => {
    expect((await api("/websites", "GET", undefined, "")).status).toBe(401);
    const created = await api("/websites", "POST", site);
    expect(created.status).toBe(201);
    const path = "/websites/" + created.body.id;
    expect((await api(path, "GET", undefined, other)).status).toBe(404);
    expect((await api(path + "extra", "DELETE")).status).toBe(400);
    expect((await api(path, "PATCH", {})).status).toBe(400);
    expect((await api(path, "PATCH", { url: "file:///tmp" })).status).toBe(400);
    expect((await api("/websites", "POST", { ...site, name: " " })).status).toBe(400);
    expect((await api(path)).body.url).toBe(site.url);
  });

  it("reports missing session configuration without breaking liveness", async () => {
    vi.stubEnv("CLERK_SECRET_KEY", "");
    try {
      expect((await api("/healthz")).status).toBe(200);
      expect((await api("/websites")).status).toBe(503);
    } finally {
      vi.stubEnv("CLERK_SECRET_KEY", "test-session-provider");
    }
  });

  it("rejects malformed audit pagination instead of ignoring the window", async () => {
    for (const query of ["limit=-1", "offset=-1", "offset=3.5", "limit=foo", "limit=0", "limit=201", "limit=1&limit=3"]) {
      expect((await api("/audit-logs?" + query)).status).toBe(400);
    }
  });

  it("deletes only an owned website and its operational records, retaining report snapshots", async () => {
    const { body } = await api("/websites", "POST", site);
    const path = "/websites/" + body.id;
    const { rows: [scan] } = await pool.query("insert into scans (website_id,status,findings_count,completed_at) values ($1,'completed',1,now()) returning id", [body.id]);
    await pool.query("insert into scan_findings (scan_id, title, severity, category, description) values ($1,'Sample','low','seo','Test')", [scan.id]);
    const report = await api("/scans/" + scan.id + "/report", "POST");
    expect(report.status).toBe(201);
    expect((await api(path, "DELETE", undefined, other)).status).toBe(404);
    expect((await api(path, "DELETE")).status).toBe(204);
    expect((await api(path, "DELETE")).status).toBe(404);
    expect((await api("/reports/" + report.body.id)).body).toMatchObject({ websiteId: null, scanId: scan.id });
    for (const table of ["scans", "monitoring_config", "alerts"]) {
      expect((await pool.query("select id from " + table + " where website_id=$1", [body.id])).rows).toEqual([]);
    }
    expect((await pool.query("select id from scan_findings where scan_id=$1", [scan.id])).rows).toEqual([]);
  });

  it("validates company profiles and atomically saves concurrent onboarding", async () => {
    const profile = { name: "Shop", size: "1-10", industry: "saas", country: "DE", primaryConcerns: ["gdpr"] };
    expect((await api("/onboarding/complete", "POST", { ...profile, size: "unknown" })).status).toBe(400);
    expect((await api("/onboarding/complete", "POST", { ...profile, country: "OTHER", websiteUrl: site.url })).status).toBe(201);
    const results = await Promise.all([1, 2].map(() => api("/onboarding/complete", "POST", profile)));
    expect(results.map(r => r.status)).toEqual([201, 201]);
    expect((await api("/onboarding/status")).body.organization.name).toBe("Shop");
    expect((await api("/organizations/me", "PATCH", { primaryConcerns: 1 })).status).toBe(400);
  });

  it("rejects invalid expiration, disallows key management by keys, records actor and honors revocation", async () => {
    const keys = "/developer/keys";
    const input = { name: "CI" };
    expect((await api(keys, "POST", { ...input, expiresAt: "2020-01-01T00:00:00Z" })).status).toBe(400);
    const created = await api(keys, "POST", input);
    expect(created.status).toBe(201);
    const { key, id } = created.body;
    expect((await api(keys, "POST", input, "", key)).status).toBe(403);
    expect((await api("/websites", "POST", site, "", key)).status).toBe(201);
    expect((await api(keys + "/" + id, "DELETE", undefined, other)).status).toBe(404);
    expect((await api(keys + "/" + id, "DELETE")).status).toBe(204);
    expect((await api("/websites", "GET", undefined, "", key)).status).toBe(401);
    await expect.poll(async () => (await api("/audit-logs")).body).toEqual(expect.arrayContaining([
      expect.objectContaining({ action: "website.create", metadata: expect.objectContaining({ actor: "api_key" }) }),
      expect.objectContaining({ action: "api_key.revoke", resourceId: String(id) }),
    ]));
  });

  it("persists one monitoring preference across website creation and both edit routes", async () => {
    const saved = await api("/websites", "POST", { ...site, monitoringEnabled: true, scanFrequency: "weekly" });
    const path = "/websites/" + saved.body.id;
    const config = path + "/monitoring";
    expect((await api(config)).body).toMatchObject({ enabled: true, frequency: "weekly" });
    expect((await api(config, "PUT", { frequency: "monthly" })).status).toBe(200);
    expect((await api(path)).body.scanFrequency).toBe("monthly");
    await api(path, "PATCH", { monitoringEnabled: false });
    expect((await api(config)).body.enabled).toBe(false);
    expect((await api(config, "PUT", { enabled: true }, other)).status).toBe(404);
  });

  it("tracks a release from API key to rescan, including the coverage of a zero-finding report", async () => {
    const { fetchWebsiteDocument } = await import("./lib/websiteDocument");
    const document = {
      finalUrl: site.url, status: 200,
      headers: { "content-security-policy": "default-src 'self'", "strict-transport-security": "max-age=31536000" },
      html: '<meta name="description" content="A shop"><img src="pack.jpg?token=omit-me"><img src="coat.jpg">',
    };
    vi.mocked(fetchWebsiteDocument)
      .mockResolvedValueOnce(document)
      .mockResolvedValueOnce({ ...document, html: document.html.replaceAll("img ", 'img alt="" ') })
      .mockResolvedValueOnce(document);
    const { body: { key } } = await api("/developer/keys", "POST", { name: "Release" }, other);
    const call = (path: string, method = "GET", data?: unknown) => api(path, method, data, "", key);
    const created = await call("/websites", "POST", site);
    expect(created.status).toBe(201);
    const base = "/websites/" + created.body.id;
    async function scan(scanTypes: string[]) {
      const start = await call(base + "/scans", "POST", { scanTypes });
      expect(start.status).toBe(201);
      const url = "/scans/" + start.body.id;
      await expect.poll(async () => (await call(url)).body.status).toBe("completed");
      return (await call(url)).body;
    }
    const first = await scan(["full"]);
    expect(first).toMatchObject({ findingsCount: 1, isFull: true, scannerVersion: "2" });
    const [finding] = (await call("/scans/" + first.id + "/findings")).body;
    expect(finding.category).toBe("accessibility");
    expect(finding.evidence).toMatchObject({
      total: 2,
      samples: [{ element: '<img src="pack.jpg">' }, { element: '<img src="coat.jpg">' }],
    });
    expect(JSON.stringify(finding)).not.toContain("omit-me");
    expect((await api("/scans/" + first.id + "/findings")).status).toBe(404);
    const marked = await call("/findings/" + finding.id + "/fix", "PATCH");
    expect(marked.body).toMatchObject({ isFixed: true, evidence: finding.evidence });
    const archived = await call("/scans/" + first.id + "/report", "POST");
    expect(archived.status).toBe(201);
    expect(archived.body.recommendations).toContain("2 affected elements");
    expect(archived.body.recommendations).toContain("coat.jpg");
    expect(archived.body.recommendations).not.toContain("omit-me");
    expect((await call(base)).body.riskScore).toBeGreaterThan(0);
    const second = await scan(["full"]);
    expect(second).toMatchObject({ scopeHash: first.scopeHash, findingsCount: 0, riskScore: 0 });
    expect(second.documentHash).not.toBe(first.documentHash);
    expect((await call(base)).body.riskScore).toBe(0);
    const partial = await scan(["seo"]);
    expect(partial).toMatchObject({ isFull: false, findingsCount: 0 });
    const report = await call("/scans/" + partial.id + "/report", "POST");
    expect(report.status).toBe(201);
    expect(report.body.executiveSummary).toContain("Partial scan · seo");
    expect(report.body.executiveSummary).toContain("Rules v" + partial.scannerVersion);
    expect(report.body.executiveSummary).toContain(partial.documentHash);
    expect((await api("/reports/" + report.body.id)).status).toBe(404);
  });

  it("serves the documented report route for finished scans owned by the caller", async () => {
    const saved = await api("/websites", "POST", site);
    const result = await pool.query("insert into scans (website_id,status,findings_count,completed_at) values ($1,'completed',0,now()) returning id", [saved.body.id]);
    expect((await api("/websites/" + saved.body.id, "PATCH", { url: "https://new.example.com" })).status).toBe(409);
    const path = "/scans/" + result.rows[0].id + "/report";
    const report = await api(path, "POST");
    expect(report.status).toBe(201);
    expect(report.body.status).toBe("ready");
    expect((await api(path, "POST", undefined, other)).status).toBe(404);
    expect((await api("/reports/" + report.body.id, "GET", undefined, other)).status).toBe(404);
  });
});
