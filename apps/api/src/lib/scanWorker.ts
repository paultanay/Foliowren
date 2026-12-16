import { and, eq, gte, inArray, isNull, lt, lte, notExists, or, sql } from "drizzle-orm";
import { db, scansTable, websitesTable } from "@business-shield/db";
import { prepareWebsiteScan, runWebsiteScan, staleScanCutoff } from "./websiteScanJob";

const intervals = {
  hourly: "1 hour",
  daily: "1 day",
  weekly: "1 week",
  monthly: "1 month",
};

// Reserve and reschedule only one site per iteration. A database failure
// rolls back both writes. A failed fetch keeps the configured cadence.
export async function runDueScan(): Promise<boolean> {
  // After a restart, a claimed website may not be due again for a month.
  // Sweep a bounded batch without waiting for another worker's locks.
  const abandoned = db.select({ id: scansTable.id }).from(scansTable)
    .where(and(eq(scansTable.status, "running"), lt(scansTable.createdAt, staleScanCutoff)))
    .limit(50).for("update", { skipLocked: true });
  await db.update(scansTable)
    .set({ status: "failed", summary: "Scan stopped before completion.", completedAt: new Date() })
    .where(inArray(scansTable.id, abandoned));

  const job = await db.transaction(async (tx) => {
    const running = tx.select({ id: scansTable.id }).from(scansTable).where(and(
      eq(scansTable.websiteId, websitesTable.id),
      eq(scansTable.status, "running"),
      gte(scansTable.createdAt, staleScanCutoff),
    ));

    const [site] = await tx.select({
      id: websitesTable.id, userId: websitesTable.userId, frequency: websitesTable.scanFrequency,
    }).from(websitesTable).where(and(
      eq(websitesTable.status, "active"),
      eq(websitesTable.monitoringEnabled, true),
      or(isNull(websitesTable.nextScanAt), lte(websitesTable.nextScanAt, sql`now()`)),
      or(isNull(websitesTable.scanFrequency), inArray(websitesTable.scanFrequency, Object.keys(intervals))),
      notExists(running),
    )).orderBy(sql`${websitesTable.nextScanAt} NULLS FIRST`, websitesTable.id)
      .limit(1).for("update", { skipLocked: true });
    if (!site) return;

    const reservation = await prepareWebsiteScan(tx, site.id, site.userId);
    if (!reservation.ok) return;
    const interval = intervals[(site.frequency ?? "daily") as keyof typeof intervals];
    await tx.update(websitesTable)
      .set({ nextScanAt: sql`((now() AT TIME ZONE 'UTC') + ${interval}::interval) AT TIME ZONE 'UTC'` })
      .where(eq(websitesTable.id, site.id));
    return reservation.job;
  });
  if (!job) return false;
  await runWebsiteScan(job);
  return true;
}
