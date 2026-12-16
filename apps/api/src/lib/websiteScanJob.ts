import { db, websitesTable, scansTable, scanFindingsTable, alertsTable } from "@business-shield/db";
import { eq, and, gt } from "drizzle-orm";
import { fetchWebsiteDocument, ScanDocumentError } from "./websiteDocument";
import { analyzeWebsiteDocument, resolveScanTypes, toInsertScanFindings } from "./websiteScanner";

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

export async function runWebsiteScan(job: WebsiteScanJob) {
  const running = and(
    eq(scansTable.id, job.scanId),
    eq(scansTable.websiteId, job.websiteId),
    eq(scansTable.status, "running"),
  );
  try {
    const document = await fetchWebsiteDocument(job.url);
    const { findings, scores, summary } = analyzeWebsiteDocument({ ...job, ...document });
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
        .set({ status: "completed", ...scores, summary, findingsCount: rows.length, completedAt })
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
