import { Router } from "express";
import { getAuthContext } from "../lib/auth";
import { websiteUrl } from "../lib/siteInput";
import { db, websitesTable, scansTable, alertsTable, monitoringConfigTable, scanFindingsTable, reportsTable, policiesTable } from "@business-shield/db";
import { eq, and, desc, inArray } from "drizzle-orm";
import {
  CreateWebsiteBody,
  UpdateWebsiteBody,
} from "@business-shield/api-zod";

const router = Router();

router.get("/", async (req, res) => {
  const { userId } = getAuthContext(req);
  if (!userId) return res.status(401).json({ error: "Unauthorized" });

  const websites = await db
    .select()
    .from(websitesTable)
    .where(eq(websitesTable.userId, userId))
    .orderBy(desc(websitesTable.createdAt));

  return res.json(websites);
});

router.post("/", async (req, res) => {
  const { userId } = getAuthContext(req);
  if (!userId) return res.status(401).json({ error: "Unauthorized" });

  const parsed = CreateWebsiteBody.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid body" });

  const { name, monitoringEnabled = false, scanFrequency = "weekly" } = parsed.data;
  const url = websiteUrl(parsed.data.url);
  if (!url || !name.trim() || name.length > 160) {
    return res.status(400).json({ error: "A name and public HTTP(S) URL are required" });
  }

  const website = await db.transaction(async tx => {
    const [created] = await tx.insert(websitesTable)
      .values({ userId, url, name: name.trim(), monitoringEnabled, scanFrequency }).returning();
    await tx.insert(monitoringConfigTable).values({
      websiteId: created.id, enabled: monitoringEnabled, frequency: scanFrequency, emailAlerts: false,
    });
    await tx.insert(alertsTable).values({
      userId, websiteId: created.id, type: "info", severity: "info", title: "Website Added",
      message: created.name + " has been added to your portfolio.",
    });
    return created;
  });

  return res.status(201).json(website);
});

router.get("/:id", async (req, res) => {
  const { userId } = getAuthContext(req);
  if (!userId) return res.status(401).json({ error: "Unauthorized" });

  const id = parseInt(req.params.id);
  const [website] = await db
    .select()
    .from(websitesTable)
    .where(and(eq(websitesTable.id, id), eq(websitesTable.userId, userId)));

  if (!website) return res.status(404).json({ error: "Not found" });
  return res.json(website);
});

router.patch("/:id", async (req, res) => {
  const { userId } = getAuthContext(req);
  if (!userId) return res.status(401).json({ error: "Unauthorized" });

  const id = parseInt(req.params.id);
  const parsed = UpdateWebsiteBody.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "Invalid body" });

  const data = parsed.data;
  if (!Object.keys(data).length ||
      (data.name !== undefined && (!data.name.trim() || data.name.length > 160)) ||
      (data.url !== undefined && !websiteUrl(data.url))) {
    return res.status(400).json({ error: "Invalid website update" });
  }
  if (data.url) data.url = websiteUrl(data.url);
  const updated = await db.transaction(async tx => {
    const [existing] = await tx.select().from(websitesTable)
      .where(and(eq(websitesTable.id, id), eq(websitesTable.userId, userId))).for("update");
    if (!existing) return;
    if (data.url && data.url !== existing.url) {
      const [history] = await tx.select({ id: scansTable.id }).from(scansTable).where(eq(scansTable.websiteId, id)).limit(1);
      if (history) return "history";
    }
    const [saved] = await tx.update(websitesTable)
      .set({ ...data, ...(data.scanFrequency || data.monitoringEnabled !== undefined ? { nextScanAt: null } : {}) })
      .where(eq(websitesTable.id, id)).returning();
    if (data.scanFrequency || data.monitoringEnabled !== undefined) {
      const patch = { enabled: saved.monitoringEnabled, frequency: saved.scanFrequency ?? "weekly" };
      await tx.insert(monitoringConfigTable).values({ websiteId: id, ...patch, emailAlerts: false })
        .onConflictDoUpdate({ target: monitoringConfigTable.websiteId, set: patch });
    }
    return saved;
  });
  if (!updated) return res.status(404).json({ error: "Not found" });
  if (updated === "history") return res.status(409).json({ error: "Add a new website to preserve scan history for the original URL" });
  return res.json(updated);
});

router.delete("/:id", async (req, res) => {
  const { userId } = getAuthContext(req);
  if (!userId) return res.status(401).json({ error: "Unauthorized" });

  const id = parseInt(req.params.id);
  const deleted = await db.transaction(async tx => {
    const [site] = await tx.select({ id: websitesTable.id }).from(websitesTable)
      .where(and(eq(websitesTable.id, id), eq(websitesTable.userId, userId))).for("update");
    if (!site) return false;

    const scans = tx.select({ id: scansTable.id }).from(scansTable).where(eq(scansTable.websiteId, id));
    await tx.delete(scanFindingsTable).where(inArray(scanFindingsTable.scanId, scans));
    await tx.delete(scansTable).where(eq(scansTable.websiteId, id));
    await tx.delete(monitoringConfigTable).where(eq(monitoringConfigTable.websiteId, id));
    // Keep independently saved snapshots and history without a broken website link.
    for (const table of [alertsTable, reportsTable, policiesTable]) {
      await tx.update(table).set({ websiteId: null })
        .where(and(eq(table.userId, userId), eq(table.websiteId, id)));
    }
    await tx.delete(websitesTable).where(eq(websitesTable.id, id));
    return true;
  });

  if (!deleted) return res.status(404).json({ error: "Website not found" });
  return res.status(204).send();
});

export default router;
