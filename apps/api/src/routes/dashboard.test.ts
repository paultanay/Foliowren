import { randomUUID } from "node:crypto";
import { once } from "node:events";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import express from "express";
import { eq, inArray } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import type { RequestWithApiKeyUser } from "../lib/auth";

describe.skipIf(!process.env.TEST_DATABASE_URL)(
  "dashboard evidence (PostgreSQL)",
  () => {
    const owner = randomUUID();
    const other = randomUUID();
    const empty = randomUUID();
    let database: typeof import("@business-shield/db");
    let server: Server;
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    const date = (daysAgo: number, offset = 0) =>
      new Date(today.getTime() - daysAgo * 86400000 + offset);

    async function get(path: string, userId = owner) {
      const { port } = server.address() as AddressInfo;
      const response = await fetch(`http://127.0.0.1:${port}/${path}`, {
        headers: { "x-test-user": userId },
      });
      expect(response.status).toBe(200);
      return response.json();
    }

    beforeAll(async () => {
      vi.stubEnv("DATABASE_URL", process.env.TEST_DATABASE_URL!);
      database = await import("@business-shield/db");
      const { db, websitesTable, scansTable, scanFindingsTable, alertsTable } =
        database;
      const [first, second, foreign] = await db
        .insert(websitesTable)
        .values(
          [owner, owner, other].map((userId, index) => ({
            userId,
            name: "Site " + index,
            url: `https://${userId}-${index}.example.com`,
            riskScore: 79,
          })),
        )
        .returning();
      const full = ["accessibility", "privacy", "security", "seo"];
      const legacy = [...full, "ssl", "performance"];
      const scan = (
        websiteId: number,
        completedAt: Date | null,
        riskScore: number,
        scanTypes = full,
        status = "completed",
      ) => ({
        websiteId,
        completedAt,
        riskScore,
        complianceScore: 100 - riskScore,
        scanTypes,
        status,
      });
      const scans = await db
        .insert(scansTable)
        .values([
          scan(first.id, date(7), 12),
          scan(first.id, date(6), 0, ["full"]),
          scan(first.id, date(2, -1), 10),
          scan(first.id, date(2), 20),
          scan(first.id, date(2), 100, ["accessibility", "security", "seo"]),
          scan(second.id, date(2), 0, legacy),
          scan(second.id, date(1), 60, ["security"]),
          scan(second.id, date(1), 80, full, "failed"),
          scan(second.id, null, 87),
          scan(foreign.id, date(1), 90),
          // The profile also required privacy checks. This subset must not count as full.
          { ...scan(second.id, date(1), 100, ["accessibility", "security", "seo"]), isFull: false },
        ])
        .returning();
      const finding = {
        category: "security",
        severity: "critical",
        title: "Test",
        description: "Test",
      };
      await db
        .insert(scanFindingsTable)
        .values([
          ...scans
            .filter((_, i) => i !== 5)
            .map(({ id }) => ({ ...finding, scanId: id })),
          {
            ...finding,
            scanId: scans[4].id,
            category: "accessibility",
            isFixed: true,
          },
        ]);
      await db.insert(alertsTable).values({
        userId: owner,
        websiteId: foreign.id,
        type: "security_issue",
        severity: "critical",
        title: "Read alert",
        message: "Test",
        isRead: true,
      });
      const app = express();
      app.use((req: RequestWithApiKeyUser, _res, next) => {
        req.apiKeyUserId = req.get("x-test-user");
        next();
      });
      app.use((await import("./dashboard")).default);
      server = app.listen(0, "127.0.0.1");
      await once(server, "listening");
    });

    afterAll(async () => {
      server?.close();
      vi.unstubAllEnvs();
      if (!database) return;
      const {
        db,
        pool,
        websitesTable,
        scansTable,
        scanFindingsTable,
        alertsTable,
      } = database;
      const sites = db
        .select({ id: websitesTable.id })
        .from(websitesTable)
        .where(inArray(websitesTable.userId, [owner, other]));
      const scans = db
        .select({ id: scansTable.id })
        .from(scansTable)
        .where(inArray(scansTable.websiteId, sites));
      await db.delete(alertsTable).where(eq(alertsTable.userId, owner));
      await db
        .delete(scanFindingsTable)
        .where(inArray(scanFindingsTable.scanId, scans));
      await db.delete(scansTable).where(inArray(scansTable.websiteId, sites));
      await db
        .delete(websitesTable)
        .where(inArray(websitesTable.userId, [owner, other]));
      await pool.end();
    });

    it("averages one full result per site including zero, independent of alert read state", async () => {
      expect(await get("summary")).toMatchObject({
        totalWebsites: 2,
        totalScans: 10,
        avgComplianceScore: 50,
        avgRiskScore: 50,
        criticalIssues: 1,
        unreadAlerts: 0,
        websitesAtRisk: 1,
        lastScanAt: date(2).toISOString(),
      });
    });

    it("shows UTC days with gaps and chooses the last full scan per site on each day", async () => {
      expect(await get("compliance-trend")).toEqual(
        [0, null, null, 10, 50, null, null].map((riskScore, i) => ({
          date: date(6 - i)
            .toISOString()
            .slice(0, 10),
          riskScore,
          complianceScore: riskScore === null ? null : 100 - riskScore,
        })),
      );
    });

    it("excludes historical and manually closed findings and avoids unsupported category scores", async () => {
      expect(await get("risk-breakdown")).toEqual([
        { category: "Security", score: 70, issueCount: 1, change: null },
      ]);
    });

    it("preserves empty states without borrowing data from other users", async () => {
      expect(await get("summary", empty)).toMatchObject({
        avgRiskScore: null,
        avgComplianceScore: null,
        lastScanAt: null,
        criticalIssues: 0,
      });
      expect(await get("risk-breakdown", empty)).toEqual([]);
    });

    it("maps unknown activity types and hides website references belonging to other accounts", async () => {
      expect(await get("activity", owner)).toMatchObject([
        { type: "alert_created", websiteName: null, websiteId: null },
      ]);
    });
  },
);
