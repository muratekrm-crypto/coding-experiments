-- Permanently deleting an issue, page, comment or message used to cascade-delete its attachment
-- rows, leaving the files in storage with nothing pointing at them. The targets are now set to
-- NULL instead: a linked attachment without a target is orphaned, and the cleanup job deletes its
-- bytes before the row.
ALTER TABLE "attachments" DROP CONSTRAINT "attachments_issue_id_issues_id_fk";
--> statement-breakpoint
ALTER TABLE "attachments" DROP CONSTRAINT "attachments_comment_id_comments_id_fk";
--> statement-breakpoint
ALTER TABLE "attachments" DROP CONSTRAINT "attachments_message_fk";
--> statement-breakpoint
ALTER TABLE "attachments" DROP CONSTRAINT "attachments_document_fk";
--> statement-breakpoint
ALTER TABLE "attachments" ADD CONSTRAINT "attachments_issue_id_issues_id_fk" FOREIGN KEY ("issue_id") REFERENCES "public"."issues"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "attachments" ADD CONSTRAINT "attachments_comment_id_comments_id_fk" FOREIGN KEY ("comment_id") REFERENCES "public"."comments"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "attachments" ADD CONSTRAINT "attachments_message_fk" FOREIGN KEY ("message_id") REFERENCES "public"."messages"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
ALTER TABLE "attachments" ADD CONSTRAINT "attachments_document_fk" FOREIGN KEY ("document_id") REFERENCES "public"."documents"("id") ON DELETE set null ON UPDATE no action;
--> statement-breakpoint
CREATE INDEX "attachments_orphaned_idx" ON "attachments" USING btree ("created_at") WHERE "attachments"."status" = 'linked' AND "attachments"."deleted_at" IS NULL AND "attachments"."issue_id" IS NULL AND "attachments"."comment_id" IS NULL AND "attachments"."message_id" IS NULL AND "attachments"."document_id" IS NULL;
