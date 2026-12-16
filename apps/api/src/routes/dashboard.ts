import { Router } from "express";
import { and, count, desc, eq, gte, isNotNull, lt, sql } from "drizzle-orm";
import {
  db,
  websitesTable,
  scansTable,
  alertsTable,
  scanFindingsTable,
} from "@business-shield/db";
import { getAuthContext } from "../lib/auth";

const router = Router();

// Current full scans can omit privacy when the coverage profile has no matching rules.
// Older builds stored ["full"] or a longer list that also included SSL and performance.
function latestScans(userId: string, range?: { start: Date; end: Date }) {
  const day = sql<string>`to_char(${scansTable.completedAt} AT TIME ZONE 'UTC', 'YYYY-MM-DD')`;
  const keys = range ? [scansTable.websiteId, day] : [scansTable.websiteId];
  return db
    .selectDistinctOn(keys, {
      id: scansTable.id,
      day: day.as("day"),
      completedAt: scansTable.completedAt,
      riskScore: scansTable.riskScore,
      complianceScore: scansTable.complianceScore,
    })
    .from(scansTable)
    .innerJoin(websitesTable, eq(scansTable.websiteId, websitesTable.id))
    .where(
      and(
        eq(websitesTable.userId, userId),
        eq(scansTable.status, "completed"),
        isNotNull(scansTable.completedAt),
        sql`coalesce(${scansTable.isFull}, ${scansTable.scanTypes}::jsonb = '["full"]'::jsonb OR
            ${scansTable.scanTypes}::jsonb @> '["accessibility","security","seo"]'::jsonb)`,
        range && gte(scansTable.completedAt, range.start),
        range && lt(scansTable.completedAt, range.end),
      ),
    )
    .orderBy(...keys, desc(scansTable.completedAt), desc(scansTable.id))
    .as("latest");
}

function openFindings(userId: string) {
  const latest = latestScans(userId);
  return db
    .select({
      severity: scanFindingsTable.severity,
      category: scanFindingsTable.category,
    })
    .from(scanFindingsTable)
    .innerJoin(latest, eq(scanFindingsTable.scanId, latest.id))
    .where(eq(scanFindingsTable.isFixed, false))
    .as("open_findings");
}

router.get("/summary", async (req, res) => {
  const { userId } = getAuthContext(req);
  if (!userId) return res.status(401).json({ error: "Unauthorized" });

  const latest = latestScans(userId);
  const open = openFindings(userId);
  const [[sites], [scans], [scores], [alerts], [critical]] = await Promise.all([
    db
      .select({
        totalWebsites: count(),
        activeWebsites: sql<number>`count(*) filter (where ${websitesTable.status} = 'active')::int`,
      })
      .from(websitesTable)
      .where(eq(websitesTable.userId, userId)),
    db
      .select({ totalScans: count() })
      .from(scansTable)
      .innerJoin(websitesTable, eq(scansTable.websiteId, websitesTable.id))
      .where(eq(websitesTable.userId, userId)),
    db
      .select({
        avgRiskScore: sql<number | null>`round(avg(${latest.riskScore}))::int`,
        avgComplianceScore: sql<
          number | null
        >`round(avg(${latest.complianceScore}))::int`,
        websitesAtRisk: sql<number>`count(*) filter (where ${latest.riskScore} > 60)::int`,
        lastScanAt: sql`max(${latest.completedAt})`.mapWith(
          scansTable.completedAt,
        ),
      })
      .from(latest),
    db
      .select({ unreadAlerts: count() })
      .from(alertsTable)
      .where(
        and(eq(alertsTable.userId, userId), eq(alertsTable.isRead, false)),
      ),
    db
      .select({ criticalIssues: count() })
      .from(open)
      .where(eq(open.severity, "critical")),
  ]);

  return res.json({ ...sites, ...scans, ...scores, ...alerts, ...critical });
});

const activityTypes = new Set([
  "scan_complete",
  "report_generated",
  "website_added",
  "policy_generated",
]);

router.get("/activity", async (req, res) => {
  const { userId } = getAuthContext(req);
  if (!userId) return res.status(401).json({ error: "Unauthorized" });

  const limit = Math.max(
    1,
    Math.min(parseInt(req.query.limit as string) || 20, 50),
  );
  const alerts = await db
    .select({
      id: alertsTable.id,
      type: alertsTable.type,
      title: alertsTable.title,
      description: alertsTable.message,
      websiteId: websitesTable.id,
      websiteName: websitesTable.name,
      severity: alertsTable.severity,
      createdAt: alertsTable.createdAt,
    })
    .from(alertsTable)
    .leftJoin(
      websitesTable,
      and(
        eq(alertsTable.websiteId, websitesTable.id),
        eq(websitesTable.userId, userId),
      ),
    )
    .where(eq(alertsTable.userId, userId))
    .orderBy(desc(alertsTable.createdAt), desc(alertsTable.id))
    .limit(limit);

  return res.json(
    alerts.map((alert) => ({
      ...alert,
      type: activityTypes.has(alert.type) ? alert.type : "alert_created",
    })),
  );
});

router.get("/compliance-trend", async (req, res) => {
  const { userId } = getAuthContext(req);
  if (!userId) return res.status(401).json({ error: "Unauthorized" });

  const dayMs = 86_400_000;
  const start = new Date();
  start.setUTCHours(0, 0, 0, 0);
  start.setUTCDate(start.getUTCDate() - 6);
  const latest = latestScans(userId, {
    start,
    end: new Date(start.getTime() + 7 * dayMs),
  });

  const points = await db
    .select({
      date: latest.day,
      complianceScore: sql<
        number | null
      >`round(avg(${latest.complianceScore}))::int`,
      riskScore: sql<number | null>`round(avg(${latest.riskScore}))::int`,
    })
    .from(latest)
    .groupBy(latest.day);

  return res.json(
    Array.from({ length: 7 }, (_, index) => {
      const date = new Date(start.getTime() + index * dayMs)
        .toISOString()
        .slice(0, 10);
      return (
        points.find((point) => point.date === date) ?? {
          date,
          complianceScore: null,
          riskScore: null,
        }
      );
    }),
  );
});

const categoryLabels: Record<string, string> = {
  accessibility: "Accessibility",
  security: "Security",
  privacy: "Privacy",
  gdpr: "Privacy",
  ssl: "SSL/TLS",
  seo: "SEO",
  performance: "Performance",
  legal: "Legal",
  hipaa: "Healthcare",
  pci: "Payment security",
};
const penalties: Record<string, number> = {
  critical: 30,
  high: 15,
  medium: 7,
  low: 3,
  info: 0,
};

router.get("/risk-breakdown", async (req, res) => {
  const { userId } = getAuthContext(req);
  if (!userId) return res.status(401).json({ error: "Unauthorized" });

  const open = openFindings(userId);
  const groups = await db
    .select({
      category: open.category,
      severity: open.severity,
      issues: count(),
    })
    .from(open)
    .groupBy(open.category, open.severity);

  // A missing finding cannot prove that a category was tested. Only score observed groups.
  const breakdown = new Map<
    string,
    { category: string; score: number; issueCount: number; change: null }
  >();
  for (const { category, severity, issues } of groups) {
    const label = categoryLabels[category.toLowerCase()] ?? category;
    const row = breakdown.get(label) ?? {
      category: label,
      score: 100,
      issueCount: 0,
      change: null,
    };
    row.issueCount += issues;
    row.score = Math.max(0, row.score - (penalties[severity] ?? 7) * issues);
    breakdown.set(label, row);
  }
  return res.json(
    [...breakdown.values()].sort(
      (a, b) =>
        b.issueCount - a.issueCount || a.category.localeCompare(b.category),
    ),
  );
});

export default router;
