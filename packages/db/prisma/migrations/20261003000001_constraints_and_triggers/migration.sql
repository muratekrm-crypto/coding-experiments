-- Hand-written migration: database rules Prisma's schema language cannot express.
-- Prisma does not diff CHECK constraints, functions or triggers, so these do not cause
-- schema drift. Rationale for each rule is in docs/database.md#constraints.

CREATE EXTENSION IF NOT EXISTS "unaccent";

-- unaccent() is STABLE (depends on a dictionary); this pinned-dictionary wrapper is
-- IMMUTABLE so it may be used in triggers that feed indexes.
CREATE OR REPLACE FUNCTION nexus_unaccent(text) RETURNS text
  LANGUAGE sql IMMUTABLE PARALLEL SAFE STRICT
  AS $$ SELECT public.unaccent('public.unaccent'::regdictionary, $1) $$;

-- ---------------------------------------------------------------------------
-- CHECK constraints (last line of defence behind API validation)
-- ---------------------------------------------------------------------------
ALTER TABLE "users"
  ADD CONSTRAINT "users_email_lowercase" CHECK (email = lower(email)),
  ADD CONSTRAINT "users_week_start" CHECK (week_starts_on IN (0, 1));

ALTER TABLE "organizations"
  ADD CONSTRAINT "organizations_slug_format" CHECK (slug ~ '^[a-z0-9]([a-z0-9-]{0,46}[a-z0-9])?$' AND slug NOT LIKE '%--%');

ALTER TABLE "invitations"
  ADD CONSTRAINT "invitations_email_lowercase" CHECK (email = lower(email)),
  ADD CONSTRAINT "invitations_role_assignable" CHECK (role <> 'OWNER');

ALTER TABLE "teams"
  ADD CONSTRAINT "teams_key_format" CHECK (key ~ '^[A-Z][A-Z0-9]{1,6}$'),
  ADD CONSTRAINT "teams_issue_counter_non_negative" CHECK (issue_counter >= 0),
  ADD CONSTRAINT "teams_color_hex" CHECK (color ~ '^#[0-9a-fA-F]{6}$');

ALTER TABLE "workflow_states"
  ADD CONSTRAINT "workflow_states_color_hex" CHECK (color ~ '^#[0-9a-fA-F]{6}$');

ALTER TABLE "labels"
  ADD CONSTRAINT "labels_name_key_lower" CHECK (name_key = lower(name_key)),
  ADD CONSTRAINT "labels_color_hex" CHECK (color ~ '^#[0-9a-fA-F]{6}$');

ALTER TABLE "projects"
  ADD CONSTRAINT "projects_dates_ordered" CHECK (start_date IS NULL OR target_date IS NULL OR start_date <= target_date);

ALTER TABLE "project_dependencies"
  ADD CONSTRAINT "project_dependencies_not_self" CHECK (project_id <> depends_on_project_id);

ALTER TABLE "issues"
  ADD CONSTRAINT "issues_priority_range" CHECK (priority BETWEEN 0 AND 4),
  ADD CONSTRAINT "issues_estimate_range" CHECK (estimate IS NULL OR (estimate >= 0 AND estimate <= 1000)),
  ADD CONSTRAINT "issues_number_positive" CHECK (number > 0),
  ADD CONSTRAINT "issues_not_own_parent" CHECK (parent_id IS NULL OR parent_id <> id),
  ADD CONSTRAINT "issues_version_non_negative" CHECK (version >= 0);

ALTER TABLE "issue_relations"
  ADD CONSTRAINT "issue_relations_not_self" CHECK (issue_id <> related_issue_id);

ALTER TABLE "comments"
  ADD CONSTRAINT "comments_exactly_one_parent" CHECK (num_nonnulls(issue_id, document_id, project_update_id) = 1),
  ADD CONSTRAINT "comments_not_own_parent" CHECK (parent_id IS NULL OR parent_id <> id);

ALTER TABLE "favorites"
  ADD CONSTRAINT "favorites_exactly_one_target" CHECK (num_nonnulls(document_id, project_id, issue_id, view_id, channel_id) = 1);

ALTER TABLE "attachments"
  ADD CONSTRAINT "attachments_at_most_one_target" CHECK (num_nonnulls(issue_id, comment_id, document_id, message_id, project_update_id) <= 1),
  ADD CONSTRAINT "attachments_size_non_negative" CHECK (size >= 0);

ALTER TABLE "channels"
  ADD CONSTRAINT "channels_named_iff_room" CHECK ((type IN ('PUBLIC', 'PRIVATE')) = (name IS NOT NULL AND name_key IS NOT NULL)),
  ADD CONSTRAINT "channels_dm_key_iff_direct" CHECK ((type IN ('DM', 'GROUP_DM')) = (dm_key IS NOT NULL)),
  ADD CONSTRAINT "channels_message_seq_non_negative" CHECK (message_seq >= 0);

ALTER TABLE "channel_members"
  ADD CONSTRAINT "channel_members_read_seq_non_negative" CHECK (last_read_seq >= 0);

ALTER TABLE "messages"
  ADD CONSTRAINT "messages_seq_positive" CHECK (seq > 0),
  ADD CONSTRAINT "messages_not_own_parent" CHECK (parent_id IS NULL OR parent_id <> id),
  ADD CONSTRAINT "messages_reply_count_non_negative" CHECK (reply_count >= 0);

ALTER TABLE "api_keys"
  ADD CONSTRAINT "api_keys_scopes_not_empty" CHECK (cardinality(scopes) > 0);

ALTER TABLE "webhook_endpoints"
  ADD CONSTRAINT "webhook_endpoints_events_not_empty" CHECK (cardinality(events) > 0),
  ADD CONSTRAINT "webhook_endpoints_failures_non_negative" CHECK (consecutive_failures >= 0);

ALTER TABLE "webhook_deliveries"
  ADD CONSTRAINT "webhook_deliveries_attempts_non_negative" CHECK (attempt_count >= 0),
  ADD CONSTRAINT "webhook_deliveries_due_only_when_pending" CHECK (next_attempt_at IS NULL OR status IN ('PENDING', 'RETRYING'));

ALTER TABLE "database_properties"
  ADD CONSTRAINT "database_properties_config_object" CHECK (jsonb_typeof(config) = 'object');

ALTER TABLE "database_rows"
  ADD CONSTRAINT "database_rows_values_object" CHECK (jsonb_typeof("values") = 'object');

-- ---------------------------------------------------------------------------
-- Append-only history: UPDATE is rejected. DELETE remains possible for retention
-- jobs and organization-deletion cascades.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION nexus_reject_update() RETURNS trigger
  LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'table % is append-only', TG_TABLE_NAME USING ERRCODE = 'insufficient_privilege';
END
$$;

CREATE TRIGGER activities_append_only BEFORE UPDATE ON "activities"
  FOR EACH ROW EXECUTE FUNCTION nexus_reject_update();
CREATE TRIGGER audit_logs_append_only BEFORE UPDATE ON "audit_logs"
  FOR EACH ROW EXECUTE FUNCTION nexus_reject_update();
CREATE TRIGGER automation_runs_append_only BEFORE UPDATE ON "automation_runs"
  FOR EACH ROW EXECUTE FUNCTION nexus_reject_update();

-- ---------------------------------------------------------------------------
-- Search vector maintenance: weighted, accent-insensitive, language-neutral
-- ('simple' configuration — works for English and Turkish without stemming).
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION search_documents_refresh_vector() RETURNS trigger
  LANGUAGE plpgsql AS $$
BEGIN
  NEW.search_title := left(lower(nexus_unaccent(coalesce(NEW.title, ''))), 500);
  NEW.tsv :=
    setweight(to_tsvector('simple', nexus_unaccent(coalesce(NEW.title, ''))), 'A') ||
    setweight(to_tsvector('simple', nexus_unaccent(left(coalesce(NEW.body, ''), 100000))), 'B');
  RETURN NEW;
END
$$;

CREATE TRIGGER search_documents_vector BEFORE INSERT OR UPDATE OF title, body ON "search_documents"
  FOR EACH ROW EXECUTE FUNCTION search_documents_refresh_vector();
