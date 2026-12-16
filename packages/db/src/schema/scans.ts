import { index, pgTable, text, serial, timestamp, integer, boolean, json } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const scansTable = pgTable("scans", {
  id: serial("id").primaryKey(),
  websiteId: integer("website_id").notNull(),
  status: text("status").notNull().default("queued"),
  scanTypes: json("scan_types").$type<string[]>().notNull().default(["accessibility", "security", "privacy", "seo"]),
  isFull: boolean("is_full"),
  scannerVersion: text("scanner_version"),
  scopeHash: text("scope_hash"),
  documentHash: text("document_hash"),
  riskScore: integer("risk_score"),
  complianceScore: integer("compliance_score"),
  summary: text("summary"),
  findingsCount: integer("findings_count"),
  criticalCount: integer("critical_count"),
  highCount: integer("high_count"),
  mediumCount: integer("medium_count"),
  lowCount: integer("low_count"),
  completedAt: timestamp("completed_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
  index("scans_websiteId_createdAt_idx").on(table.websiteId, table.createdAt),
  index("scans_status_createdAt_idx").on(table.status, table.createdAt),
]);

export const insertScanSchema = createInsertSchema(scansTable).omit({ id: true, createdAt: true });
export type InsertScan = z.infer<typeof insertScanSchema>;
export type Scan = typeof scansTable.$inferSelect;
