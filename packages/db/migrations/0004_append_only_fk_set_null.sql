-- Generalizes 0003: every append-only table may receive exactly one kind of UPDATE — a foreign
-- key column becoming NULL through ON DELETE SET NULL (deleting a user, project or team must not
-- be blocked by history rows that mention them). The allowed columns are passed as trigger
-- arguments; any other change is rejected.
CREATE OR REPLACE FUNCTION nexus_append_only_guard() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  col text;
  allowed text[] := TG_ARGV;
  new_row jsonb := to_jsonb(NEW);
  old_row jsonb := to_jsonb(OLD);
BEGIN
  FOREACH col IN ARRAY allowed LOOP
    IF new_row -> col <> 'null'::jsonb AND (new_row -> col) IS DISTINCT FROM (old_row -> col) THEN
      RAISE EXCEPTION 'table % is append-only', TG_TABLE_NAME USING ERRCODE = 'insufficient_privilege';
    END IF;
  END LOOP;
  IF (new_row - allowed) = (old_row - allowed) THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'table % is append-only', TG_TABLE_NAME USING ERRCODE = 'insufficient_privilege';
END;
$$;
--> statement-breakpoint
DROP TRIGGER IF EXISTS activities_append_only ON activities;
--> statement-breakpoint
CREATE TRIGGER activities_append_only BEFORE UPDATE ON activities
  FOR EACH ROW EXECUTE FUNCTION nexus_append_only_guard('project_id', 'team_id', 'actor_id');
--> statement-breakpoint
DROP FUNCTION IF EXISTS nexus_activities_guard();
--> statement-breakpoint
DROP TRIGGER IF EXISTS audit_logs_append_only ON audit_logs;
--> statement-breakpoint
CREATE TRIGGER audit_logs_append_only BEFORE UPDATE ON audit_logs
  FOR EACH ROW EXECUTE FUNCTION nexus_append_only_guard('actor_user_id');
--> statement-breakpoint
DROP TRIGGER IF EXISTS document_versions_append_only ON document_versions;
--> statement-breakpoint
CREATE TRIGGER document_versions_append_only BEFORE UPDATE ON document_versions
  FOR EACH ROW EXECUTE FUNCTION nexus_append_only_guard('created_by_id');
--> statement-breakpoint
DROP TRIGGER IF EXISTS webhook_delivery_attempts_append_only ON webhook_delivery_attempts;
--> statement-breakpoint
CREATE TRIGGER webhook_delivery_attempts_append_only BEFORE UPDATE ON webhook_delivery_attempts
  FOR EACH ROW EXECUTE FUNCTION nexus_append_only_guard();
