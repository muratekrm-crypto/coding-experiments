-- Retention indexes for notifications and autosave document versions (see RETENTION in
-- apps/server/src/jobs/core-maintenance.ts). On large production tables build them first with
-- CREATE INDEX CONCURRENTLY IF NOT EXISTS … (same definitions), then run the migrator.
CREATE INDEX IF NOT EXISTS "document_versions_autosave_created_idx" ON "document_versions" USING btree ("created_at") WHERE "document_versions"."reason" = 'autosave';--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "notifications_created_idx" ON "notifications" USING btree ("created_at");