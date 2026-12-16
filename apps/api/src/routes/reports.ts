import { Router } from "express";
import { getAuthContext } from "../lib/auth";
import { db, reportsTable, scansTable, scanFindingsTable, websitesTable, alertsTable } from "@business-shield/db";
import { eq, and, desc } from "drizzle-orm";
import { buildReport } from "../lib/report";

const router = Router();

router.get("/reports", async (req, res) => {
  const { userId } = getAuthContext(req);
  if (!userId) return res.status(401).json({ error: "Unauthorized" });

  const reports = await db
    .select()
    .from(reportsTable)
    .where(eq(reportsTable.userId, userId))
    .orderBy(desc(reportsTable.createdAt));

  return res.json(reports);
});

router.get("/reports/:id", async (req, res) => {
  const { userId } = getAuthContext(req);
  if (!userId) return res.status(401).json({ error: "Unauthorized" });

  const id = Number(req.params.id);
  const [report] = await db
    .select()
    .from(reportsTable)
    .where(and(eq(reportsTable.id, id), eq(reportsTable.userId, userId)));

  if (!report) return res.status(404).json({ error: "Not found" });
  return res.json(report);
});

// Keep the old nested path working for clients that used it before the OpenAPI route was wired up.
router.post(["/scans/:scanId/report", "/reports/scans/:scanId/report"], async (req, res) => {
  const { userId } = getAuthContext(req);
  if (!userId) return res.status(401).json({ error: "Unauthorized" });

  const scanId = Number(req.params.scanId);
  const [source] = await db
    .select({ scan: scansTable, website: websitesTable })
    .from(scansTable)
    .innerJoin(websitesTable, eq(scansTable.websiteId, websitesTable.id))
    .where(and(eq(scansTable.id, scanId), eq(websitesTable.userId, userId)));
  if (!source) return res.status(404).json({ error: "Scan not found" });

  const { scan, website } = source;
  if (scan.status !== "completed") {
    return res.status(409).json({ error: "Choose a completed scan." });
  }

  const findings = await db
    .select()
    .from(scanFindingsTable)
    .where(eq(scanFindingsTable.scanId, scanId))
    .orderBy(scanFindingsTable.id);
  if (scan.findingsCount != null && scan.findingsCount !== findings.length) {
    return res.status(409).json({ error: "Some findings are missing. Run a new scan before generating a report." });
  }

  const report = await db.transaction(async (tx) => {
    const [saved] = await tx
      .insert(reportsTable)
      .values({ userId, scanId, websiteId: website.id, ...buildReport(scan, website, findings) })
      .returning();

    await tx.insert(alertsTable).values({
      userId,
      websiteId: website.id,
      type: "report_generated",
      severity: "info",
      title: "Report Ready",
      message: `The report for ${website.name} (scan #${scanId}) is ready to view.`,
    });
    return saved;
  });

  return res.status(201).json(report);
});

export default router;
