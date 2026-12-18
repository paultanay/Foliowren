import { createHash } from "node:crypto";
import { db, websitesTable, scansTable, scanFindingsTable, alertsTable, organizationsTable, type Scan } from "@business-shield/db";
import { eq, and, gt, lt, sql } from "drizzle-orm";
import { fetchWebsiteDocument, ScanDocumentError } from "./websiteDocument";
import { analyzeWebsiteDocument, resolveScanTypes, toInsertScanFindings } from "./websiteScanner";

// Bump when check semantics, finding titles or scoring change.
const scannerVersion = "2";

function fingerprint(values: unknown[]) {
  return createHash("sha256").update(JSON.stringify(values)).digest("hex");
}

export type WebsiteScanJob = {
  scanId: number;
  websiteId: number;
  url: string;
  userId: string;
  industry: string;
  country: string;
  primaryConcerns: string[];
  scanTypes: string[];
};

export const staleScanCutoff = sql`now() - interval '2 minutes'`;

export async function expireStaleWebsiteScans(
  websiteId: number,
  connection: Pick<typeof db, "update"> = db,
) {
  // A fetch has a 15 second deadline. Allow extra time for parsing and writes
  // before treating an abandoned in-process job as failed.
  return connection.update(scansTable)
    .set({ status: "failed", summary: "Scan stopped before completion.", completedAt: new Date() })
    .where(and(
      eq(scansTable.websiteId, websiteId),
      eq(scansTable.status, "running"),
      lt(scansTable.createdAt, staleScanCutoff),
    ))
    .returning();
}

type StartResult =
  | { ok: false; status: 400 | 404 | 409; error: string }
  | { ok: true; scan: Scan; done: Promise<void> };

export async function startWebsiteScan(
  websiteId: number,
  userId: string,
  requestedTypes?: string[],
): Promise<StartResult> {
  const result = await db.transaction((tx) => prepareWebsiteScan(tx, websiteId, userId, requestedTypes));
  if (!result.ok) return result;
  return { ok: true, scan: result.scan, done: runWebsiteScan(result.job) };
}

// The caller must commit the reservation before starting network work.
export async function prepareWebsiteScan(
  tx: Pick<typeof db, "select" | "insert" | "update">,
  websiteId: number,
  userId: string,
  requestedTypes?: string[],
) {
  const [site] = await tx.select({ url: websitesTable.url, status: websitesTable.status }).from(websitesTable)
    .where(and(eq(websitesTable.id, websiteId), eq(websitesTable.userId, userId)))
    .for("update");
  if (!site) return { ok: false, status: 404, error: "Website not found" } as const;

  if (site.status === "paused") return { ok: false, status: 409, error: "Resume this website before scanning" } as const;

  const [org] = await tx.select().from(organizationsTable).where(eq(organizationsTable.userId, userId));
  const scanTypes = resolveScanTypes(requestedTypes, org ?? {});
  if (!scanTypes) return { ok: false, status: 400, error: "Unsupported or inapplicable scan type" } as const;

  await expireStaleWebsiteScans(websiteId, tx);
  const [active] = await tx.select({ id: scansTable.id }).from(scansTable)
    .where(and(eq(scansTable.websiteId, websiteId), eq(scansTable.status, "running"))).limit(1);
  if (active) return { ok: false, status: 409, error: "A scan is already running" } as const;

  const [scan] = await tx.insert(scansTable).values({ websiteId, scanTypes, status: "running" }).returning();
  const job = {
    scanId: scan.id, userId, websiteId, scanTypes, url: site.url,
    industry: org?.industry ?? "other",
    country: org?.country ?? "OTHER",
    primaryConcerns: org?.primaryConcerns ?? [],
  };
  return { ok: true, scan, job } as const;
}

export async function runWebsiteScan(job: WebsiteScanJob) {
  const running = and(
    eq(scansTable.id, job.scanId),
    eq(scansTable.websiteId, job.websiteId),
    eq(scansTable.status, "running"),
  );
  try {
    const document = await fetchWebsiteDocument(job.url);
    const { findings, scores, summary, coverage } = analyzeWebsiteDocument({ ...job, ...document });
    const privacy = job.scanTypes.includes("privacy")
      ? [coverage.appliesGdpr, coverage.appliesEprivacy, coverage.appliesCcpa]
      : null;
    const scopeHash = fingerprint([
      job.url, document.finalUrl, [...job.scanTypes].sort(), job.industry, privacy,
    ]);
    const documentHash = fingerprint([
      document.html, document.headers["content-security-policy"], document.headers["strict-transport-security"],
    ]);
    const rows = toInsertScanFindings(job.scanId, findings);
    const full = job.scanTypes.length === resolveScanTypes(undefined, job)!.length;
    const completedAt = new Date();

    // Keep network access outside the transaction. Acquire the website lock
    // first, in the same order used to start a scan.
    await db.transaction(async (tx) => {
      const [site] = await tx.select({ url: websitesTable.url }).from(websitesTable)
        .where(and(eq(websitesTable.id, job.websiteId), eq(websitesTable.userId, job.userId)))
        .for("update");
      const [newer] = await tx.select({ id: scansTable.id }).from(scansTable)
        .where(and(eq(scansTable.websiteId, job.websiteId), gt(scansTable.id, job.scanId)))
        .limit(1);
      if (!site || site.url !== job.url || newer) {
        await tx.update(scansTable)
          .set({ status: "failed", summary: "Scan superseded or website changed.", completedAt })
          .where(running);
        return;
      }

      const [completed] = await tx.update(scansTable)
        .set({ status: "completed", ...scores, summary, findingsCount: rows.length,
          isFull: full, scannerVersion, scopeHash, documentHash, completedAt })
        .where(running)
        .returning({ id: scansTable.id });
      if (!completed) return;

      if (rows.length) await tx.insert(scanFindingsTable).values(rows);
      if (full) {
        await tx.update(websitesTable)
          .set({ riskScore: scores.riskScore, complianceScore: scores.complianceScore, lastScannedAt: completedAt })
          .where(eq(websitesTable.id, job.websiteId));
      }
      await tx.insert(alertsTable).values({
        userId: job.userId,
        websiteId: job.websiteId,
        type: "scan_complete",
        severity: scores.riskScore > 70 ? "high" : scores.riskScore > 40 ? "medium" : "info",
        title: full ? "Scan Complete" : "Partial Scan Complete",
        message: summary,
      });
    });
  } catch (error) {
    const message = error instanceof ScanDocumentError ? error.message : "Could not complete the scan.";
    // Persist the terminal state even if the alerts table is unavailable.
    const [failed] = await db.update(scansTable)
      .set({ status: "failed", summary: `Scan failed. ${message}`, completedAt: new Date() })
      .where(running)
      .returning({ id: scansTable.id });
    if (!failed) return;
    await db.insert(alertsTable).values({
      userId: job.userId,
      websiteId: job.websiteId,
      type: "info",
      severity: "high",
      title: "Scan Failed",
      message,
    });
  }
}
