import { Router } from "express";
import { getAuthContext } from "../lib/auth";
import { db, websitesTable, monitoringConfigTable } from "@business-shield/db";
import { eq, and } from "drizzle-orm";
import { UpsertMonitoringConfigBody } from "@business-shield/api-zod";

const router = Router();

router.get("/websites/:websiteId/monitoring", async (req, res) => {
  const { userId } = getAuthContext(req);
  if (!userId) return res.status(401).json({ error: "Unauthorized" });

  const websiteId = parseInt(req.params.websiteId);
  const [website] = await db
    .select()
    .from(websitesTable)
    .where(and(eq(websitesTable.id, websiteId), eq(websitesTable.userId, userId)));

  if (!website) return res.status(404).json({ error: "Website not found" });

  const [config] = await db.select().from(monitoringConfigTable)
    .where(eq(monitoringConfigTable.websiteId, websiteId));
  if (config) return res.json(config);

  // Legacy websites may not have a preferences row yet.
  const [created] = await db.insert(monitoringConfigTable).values({
    websiteId, enabled: website.monitoringEnabled,
    frequency: website.scanFrequency ?? "weekly", emailAlerts: false,
  }).onConflictDoNothing().returning();
  if (created) return res.json(created);
  const [current] = await db.select().from(monitoringConfigTable)
    .where(eq(monitoringConfigTable.websiteId, websiteId));
  return res.json(current);
});

router.put("/websites/:websiteId/monitoring", async (req, res) => {
  const { userId } = getAuthContext(req);
  if (!userId) return res.status(401).json({ error: "Unauthorized" });
  const websiteId = Number(req.params.websiteId);
  const parsed = UpsertMonitoringConfigBody.safeParse(req.body);
  if (!parsed.success || !Object.keys(parsed.data).length) return res.status(400).json({ error: "Invalid preferences" });
  const { emailAlerts, discordWebhookUrl, slackWebhookUrl, sslExpiryWarningDays } = parsed.data;
  if (emailAlerts || discordWebhookUrl || slackWebhookUrl || sslExpiryWarningDays !== undefined) {
    return res.status(400).json({ error: "Only in-app scan alerts are supported" });
  }
  const config = await db.transaction(async tx => {
    const [site] = await tx.select().from(websitesTable)
      .where(and(eq(websitesTable.id, websiteId), eq(websitesTable.userId, userId))).for("update");
    if (!site) return;
    const enabled = parsed.data.enabled ?? site.monitoringEnabled;
    const frequency = parsed.data.frequency ?? site.scanFrequency ?? "weekly";
    const patch = { enabled, frequency, emailAlerts: false, discordWebhookUrl: null, slackWebhookUrl: null };
    const [saved] = await tx.insert(monitoringConfigTable).values({ websiteId, ...patch })
      .onConflictDoUpdate({ target: monitoringConfigTable.websiteId, set: patch }).returning();
    const changed = enabled !== site.monitoringEnabled || frequency !== site.scanFrequency;
    await tx.update(websitesTable).set({
      monitoringEnabled: enabled, scanFrequency: frequency, ...(changed && { nextScanAt: null }),
    }).where(eq(websitesTable.id, websiteId));
    return saved;
  });
  if (!config) return res.status(404).json({ error: "Website not found" });
  return res.json(config);
});

export default router;
