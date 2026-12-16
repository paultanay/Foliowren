ALTER TABLE "scans" ADD COLUMN "is_full" boolean;--> statement-breakpoint
ALTER TABLE "scans" ADD COLUMN "scanner_version" text;--> statement-breakpoint
ALTER TABLE "scans" ADD COLUMN "scope_hash" text;--> statement-breakpoint
ALTER TABLE "scans" ADD COLUMN "document_hash" text;--> statement-breakpoint
CREATE INDEX "websites_userId_idx" ON "websites" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "websites_nextScanAt_idx" ON "websites" USING btree ("next_scan_at");--> statement-breakpoint
CREATE INDEX "scans_websiteId_createdAt_idx" ON "scans" USING btree ("website_id","created_at");--> statement-breakpoint
CREATE INDEX "scans_status_createdAt_idx" ON "scans" USING btree ("status","created_at");--> statement-breakpoint
CREATE INDEX "scanFindings_scanId_idx" ON "scan_findings" USING btree ("scan_id");--> statement-breakpoint
CREATE INDEX "alerts_userId_createdAt_idx" ON "alerts" USING btree ("user_id","created_at");--> statement-breakpoint
CREATE INDEX "apiKeys_keyHash_idx" ON "api_keys" USING btree ("key_hash");--> statement-breakpoint
CREATE INDEX "auditLogs_userId_createdAt_idx" ON "audit_logs" USING btree ("user_id","created_at");