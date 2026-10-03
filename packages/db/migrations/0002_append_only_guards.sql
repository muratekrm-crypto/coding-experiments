-- Immutable records: activity history, audit logs, document versions and webhook delivery
-- attempts may be inserted and (for retention / tenant purge) deleted, but never modified.
CREATE OR REPLACE FUNCTION nexus_forbid_update() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'table % is append-only', TG_TABLE_NAME USING ERRCODE = 'insufficient_privilege';
END;
$$;
--> statement-breakpoint
CREATE TRIGGER activities_append_only BEFORE UPDATE ON activities
  FOR EACH ROW EXECUTE FUNCTION nexus_forbid_update();
--> statement-breakpoint
CREATE TRIGGER audit_logs_append_only BEFORE UPDATE ON audit_logs
  FOR EACH ROW EXECUTE FUNCTION nexus_forbid_update();
--> statement-breakpoint
CREATE TRIGGER document_versions_append_only BEFORE UPDATE ON document_versions
  FOR EACH ROW EXECUTE FUNCTION nexus_forbid_update();
--> statement-breakpoint
CREATE TRIGGER webhook_delivery_attempts_append_only BEFORE UPDATE ON webhook_delivery_attempts
  FOR EACH ROW EXECUTE FUNCTION nexus_forbid_update();
