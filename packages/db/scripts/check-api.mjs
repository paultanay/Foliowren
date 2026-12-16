// Exercise a keyless production build against a disposable local database.
// This script never requests a scan or contacts a customer site.
import assert from "node:assert/strict";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import pg from "pg";

const base = new URL(process.argv[2] ?? "http://127.0.0.1:28080");
const connectionString = process.env.TEST_DATABASE_URL;
assert(connectionString, "Set TEST_DATABASE_URL to a disposable local database");
assert.equal(new URL(connectionString).hostname, "127.0.0.1");
assert.equal(base.hostname, "127.0.0.1");
const user = randomUUID();
const key = "bsa_" + randomBytes(32).toString("hex");
const hash = createHash("sha256").update(key).digest("hex");
const client = new pg.Client({ connectionString });

async function request(path, expected, { auth = true, method = "GET", data } = {}) {
  const response = await fetch(new URL("/api" + path, base), {
    redirect: "error", method, signal: AbortSignal.timeout(5000),
    headers: { ...(auth && { authorization: "Bearer " + key }), "content-type": "application/json" },
    body: JSON.stringify(data),
  });
  assert.equal(response.status, expected, method + " " + path + " returned " + response.status);
  return response.status === 204 ? null : response.json();
}

await client.connect();
try {
  assert.deepEqual(await request("/healthz", 200, { auth: false }), { status: "ok" });
  await request("/websites", 503, { auth: false });
  await client.query("insert into api_keys(user_id,name,key_hash,key_prefix) values ($1,'Smoke',$2,$3)", [user, hash, key.slice(0,12)]);
  await request("/developer/keys", 403);
  assert.deepEqual(await request("/websites", 200), []);
  const site = await request("/websites", 201, { method: "POST", data: {
    name: "Fixture", url: "https://example.com/", monitoringEnabled: false,
  } });
  assert.equal(site.userId, user);
  const path = "/websites/" + site.id;
  assert.equal((await request(path + "/monitoring", 200)).enabled, false);
  assert.equal((await request("/dashboard/summary", 200)).totalWebsites, 1);
  await request(path, 204, { method: "DELETE" });
  await request(path, 404);
  for (let i = 0; i < 40; i++) {
    const logs = await request("/audit-logs", 200);
    if (logs.some(l => l.action === "website.delete" && l.metadata?.actor === "api_key")) break;
    if (i === 39) assert.fail("Deletion audit event did not arrive");
    await delay(50);
  }
  await client.query("update api_keys set is_active=false where user_id=$1", [user]);
  await request("/websites", 401);
  console.log("Passed built API checks with PostgreSQL and temporary developer key");
} finally {
  await client.query("delete from monitoring_config where website_id in (select id from websites where user_id=$1)", [user]);
  for (const table of ["websites", "alerts", "api_keys", "audit_logs"]) {
    await client.query("delete from " + table + " where user_id=$1", [user]);
  }
  await client.end();
}
