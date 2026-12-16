import { startWebsiteScan, expireStaleWebsiteScans } from "../lib/websiteScanJob";
import { Router } from "express";
import { getAuthContext } from "../lib/auth";
import { db, websitesTable, scansTable, scanFindingsTable } from "@business-shield/db";
import { eq, and, desc, sql } from "drizzle-orm";
import { TriggerScanBody } from "@business-shield/api-zod";

const router = Router({ mergeParams: true });

router.get("/websites/:websiteId/scans", async (req, res) => {
  const { userId } = getAuthContext(req);
  if (!userId) return res.status(401).json({ error: "Unauthorized" });

  const websiteId = parseInt(req.params.websiteId, 10);
  const [website] = await db
    .select()
    .from(websitesTable)
    .where(and(eq(websitesTable.id, websiteId), eq(websitesTable.userId, userId)));

  if (!website) return res.status(404).json({ error: "Website not found" });

  await expireStaleWebsiteScans(websiteId);
  const scans = await db
    .select()
    .from(scansTable)
    .where(eq(scansTable.websiteId, websiteId))
    .orderBy(desc(scansTable.createdAt));

  return res.json(scans);
});

router.post("/websites/:websiteId/scans", async (req, res) => {
  const { userId } = getAuthContext(req);
  if (!userId) return res.status(401).json({ error: "Unauthorized" });

  const websiteId = parseInt(req.params.websiteId, 10);
  const parsed = TriggerScanBody.safeParse(req.body === undefined ? {} : req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid scan request" });
  const requested = req.body?.scanTypes === undefined ? undefined : parsed.data.scanTypes;
  const result = await startWebsiteScan(websiteId, userId, requested);
  if (!result.ok) return res.status(result.status).json({ error: result.error });

  result.done.catch(() => req.log?.error({ scanId: result.scan.id }, "Could not record scan failure"));
  return res.status(201).json(result.scan);
});

router.get("/scans/:id", async (req, res) => {
  const { userId } = getAuthContext(req);
  if (!userId) return res.status(401).json({ error: "Unauthorized" });

  const id = parseInt(req.params.id, 10);
  const [scan] = await db.select().from(scansTable).where(eq(scansTable.id, id));
  if (!scan) return res.status(404).json({ error: "Not found" });

  const [website] = await db
    .select()
    .from(websitesTable)
    .where(and(eq(websitesTable.id, scan.websiteId), eq(websitesTable.userId, userId)));

  if (!website) return res.status(403).json({ error: "Forbidden" });
  if (scan.status === "running") {
    const expired = await expireStaleWebsiteScans(scan.websiteId);
    return res.json(expired.find((row) => row.id === scan.id) ?? scan);
  }
  return res.json(scan);
});

router.get("/scans/:id/findings", async (req, res) => {
  const { userId } = getAuthContext(req);
  if (!userId) return res.status(401).json({ error: "Unauthorized" });

  const id = parseInt(req.params.id, 10);
  const [scan] = await db.select().from(scansTable).where(eq(scansTable.id, id));
  if (!scan) return res.status(404).json({ error: "Not found" });

  const [website] = await db
    .select()
    .from(websitesTable)
    .where(and(eq(websitesTable.id, scan.websiteId), eq(websitesTable.userId, userId)));

  if (!website) return res.status(403).json({ error: "Forbidden" });

  const findings = await db
    .select()
    .from(scanFindingsTable)
    .where(eq(scanFindingsTable.scanId, id))
    .orderBy(
      sql`CASE severity WHEN 'critical' THEN 1 WHEN 'high' THEN 2 WHEN 'medium' THEN 3 WHEN 'low' THEN 4 ELSE 5 END`,
    );

  return res.json(findings);
});

router.patch("/findings/:findingId/fix", async (req, res) => {
  const { userId } = getAuthContext(req);
  if (!userId) return res.status(401).json({ error: "Unauthorized" });

  const findingId = parseInt(req.params.findingId, 10);
  const [finding] = await db
    .select()
    .from(scanFindingsTable)
    .where(eq(scanFindingsTable.id, findingId));

  if (!finding) return res.status(404).json({ error: "Finding not found" });

  const [scan] = await db.select().from(scansTable).where(eq(scansTable.id, finding.scanId));
  if (!scan) return res.status(404).json({ error: "Scan not found" });

  const [website] = await db
    .select()
    .from(websitesTable)
    .where(and(eq(websitesTable.id, scan.websiteId), eq(websitesTable.userId, userId)));

  if (!website) return res.status(403).json({ error: "Forbidden" });

  const [updated] = await db
    .update(scanFindingsTable)
    .set({ isFixed: true })
    .where(eq(scanFindingsTable.id, findingId))
    .returning();

  return res.json(updated);
});

export default router;
