-- Activity history is append-only, but three of its columns are ON DELETE SET NULL foreign keys
-- (project_id, team_id, actor_id). Postgres implements SET NULL with an UPDATE on the
-- referencing rows, which the generic append-only trigger rejected — so deleting a project
-- (or team / user) that had any activity failed. The activities guard now allows exactly that
-- update: referencing columns becoming NULL, every other column unchanged.
CREATE OR REPLACE FUNCTION nexus_activities_guard() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  refs CONSTANT text[] := ARRAY['project_id', 'team_id', 'actor_id'];
BEGIN
  IF (NEW.project_id IS NULL OR NEW.project_id IS NOT DISTINCT FROM OLD.project_id)
     AND (NEW.team_id IS NULL OR NEW.team_id IS NOT DISTINCT FROM OLD.team_id)
     AND (NEW.actor_id IS NULL OR NEW.actor_id IS NOT DISTINCT FROM OLD.actor_id)
     AND (to_jsonb(NEW) - refs) = (to_jsonb(OLD) - refs) THEN
    RETURN NEW;
  END IF;
  RAISE EXCEPTION 'table % is append-only', TG_TABLE_NAME USING ERRCODE = 'insufficient_privilege';
END;
$$;
--> statement-breakpoint
DROP TRIGGER IF EXISTS activities_append_only ON activities;
--> statement-breakpoint
CREATE TRIGGER activities_append_only BEFORE UPDATE ON activities
  FOR EACH ROW EXECUTE FUNCTION nexus_activities_guard();
