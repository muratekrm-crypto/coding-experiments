-- Database review (docs/reviews/database-review.md): indexes, a webhook delivery lease column and
-- planner statistics. Every statement is safe with the previous application version running
-- (one nullable column, new indexes, three indexes replaced by indexes serving the same queries,
-- statistics objects).
--
-- Production runbook (large tables): the migrator applies migrations inside one transaction, and
-- a plain CREATE INDEX blocks writes to its table while it builds. Build the indexes first,
-- outside a transaction, then deploy; the IF NOT EXISTS / IF EXISTS forms below are then no-ops:
--   CREATE INDEX CONCURRENTLY IF NOT EXISTS "issues_team_sort_order_idx" ON "issues" ("team_id","sort_order","id") WHERE "archived_at" IS NULL;
--   CREATE INDEX CONCURRENTLY IF NOT EXISTS "activities_team_idx" ON "activities" ("team_id") WHERE "team_id" IS NOT NULL;
--   CREATE INDEX CONCURRENTLY IF NOT EXISTS "documents_space_parent_position_idx" ON "documents" ("space_id","parent_id","position");
--   CREATE INDEX CONCURRENTLY IF NOT EXISTS "database_rows_db_position_idx" ON "database_rows" ("database_id","position");
--   CREATE INDEX CONCURRENTLY IF NOT EXISTS "document_favorites_document_idx" ON "document_favorites" ("document_id");
--   CREATE INDEX CONCURRENTLY IF NOT EXISTS "attachments_org_idx" ON "attachments" ("organization_id");
--   CREATE INDEX CONCURRENTLY IF NOT EXISTS "webhook_deliveries_endpoint_id_idx" ON "webhook_deliveries" ("endpoint_id","id");
--   CREATE INDEX CONCURRENTLY IF NOT EXISTS "webhook_deliveries_created_idx" ON "webhook_deliveries" ("created_at");
--   CREATE INDEX CONCURRENTLY IF NOT EXISTS "integration_events_integration_id_idx" ON "integration_events" ("integration_id","id");
--   CREATE INDEX CONCURRENTLY IF NOT EXISTS "integration_events_created_idx" ON "integration_events" ("created_at");
--   DROP INDEX CONCURRENTLY IF EXISTS "documents_space_parent_idx";
--   DROP INDEX CONCURRENTLY IF EXISTS "database_rows_db_idx";
--   DROP INDEX CONCURRENTLY IF EXISTS "webhook_deliveries_endpoint_created_idx";
-- (A failed CONCURRENTLY build leaves an INVALID index: drop it and rebuild before deploying.)
ALTER TABLE "webhook_deliveries" ADD COLUMN "locked_until" timestamp with time zone;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "issues_team_sort_order_idx" ON "issues" USING btree ("team_id","sort_order","id") WHERE "issues"."archived_at" IS NULL;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "activities_team_idx" ON "activities" USING btree ("team_id") WHERE "activities"."team_id" IS NOT NULL;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "document_favorites_document_idx" ON "document_favorites" USING btree ("document_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "attachments_org_idx" ON "attachments" USING btree ("organization_id");--> statement-breakpoint
-- Replacements are created before the index they supersede is dropped.
CREATE INDEX IF NOT EXISTS "documents_space_parent_position_idx" ON "documents" USING btree ("space_id","parent_id","position");--> statement-breakpoint
DROP INDEX IF EXISTS "documents_space_parent_idx";--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "database_rows_db_position_idx" ON "database_rows" USING btree ("database_id","position");--> statement-breakpoint
DROP INDEX IF EXISTS "database_rows_db_idx";--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "webhook_deliveries_endpoint_id_idx" ON "webhook_deliveries" USING btree ("endpoint_id","id");--> statement-breakpoint
DROP INDEX IF EXISTS "webhook_deliveries_endpoint_created_idx";--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "webhook_deliveries_created_idx" ON "webhook_deliveries" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "integration_events_integration_id_idx" ON "integration_events" USING btree ("integration_id","id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "integration_events_created_idx" ON "integration_events" USING btree ("created_at");--> statement-breakpoint
-- Hand-written (drizzle-kit does not model statistics objects, so they never show up as drift).
-- Every tenant query repeats `organization_id = $org` next to a column that already determines
-- the organization. Without these the planner multiplies both selectivities, underestimates a
-- channel's / team's rows by roughly the number of tenants and picks bitmap scan + sort of the
-- whole channel or team instead of reading one page from the ordered index
-- (chat history at seed scale: 10.5 ms → 0.34 ms).
CREATE STATISTICS IF NOT EXISTS "messages_channel_org_stx" (dependencies) ON "channel_id", "organization_id" FROM "messages";--> statement-breakpoint
CREATE STATISTICS IF NOT EXISTS "issues_team_org_stx" (dependencies) ON "team_id", "organization_id" FROM "issues";--> statement-breakpoint
-- Build them now: autovacuum re-analyzes a large table only after ~10% of it changed. Sampled,
-- and SHARE UPDATE EXCLUSIVE only (reads and writes continue).
ANALYZE "messages" ("channel_id", "organization_id");--> statement-breakpoint
ANALYZE "issues" ("team_id", "organization_id");
