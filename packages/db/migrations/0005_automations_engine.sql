-- Automation engine: rule metadata (description, failure counters, auto-disable reason, version)
-- and run history fields. automation_runs is empty before this migration (the engine was a stub),
-- so event_type can be added as NOT NULL without a default.
DROP INDEX "automation_runs_automation_created_idx";--> statement-breakpoint
ALTER TABLE "automation_runs" ADD COLUMN "event_type" varchar(64) NOT NULL;--> statement-breakpoint
ALTER TABLE "automations" ADD COLUMN "description" varchar(1000);--> statement-breakpoint
ALTER TABLE "automations" ADD COLUMN "failure_count" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "automations" ADD COLUMN "consecutive_failures" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "automations" ADD COLUMN "disabled_reason" varchar(300);--> statement-breakpoint
ALTER TABLE "automations" ADD COLUMN "version" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
CREATE INDEX "automation_runs_automation_id_idx" ON "automation_runs" USING btree ("automation_id","id");--> statement-breakpoint
CREATE INDEX "automation_runs_created_idx" ON "automation_runs" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "automations_team_idx" ON "automations" USING btree ("team_id") WHERE "automations"."team_id" IS NOT NULL;--> statement-breakpoint
ALTER TABLE "automations" ADD CONSTRAINT "automations_counters_nonneg" CHECK ("automations"."run_count" >= 0 AND "automations"."failure_count" >= 0 AND "automations"."consecutive_failures" >= 0);