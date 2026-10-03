-- Hand-written migration: search document builder.
--
-- nexus_search_reindex(org, type, entity) upserts search_documents rows for one
-- organization from the source tables and removes rows whose source no longer exists
-- (or was soft-deleted). With only `org` it rebuilds the whole organization (seed,
-- maintenance); with `type` + `entity` it refreshes a single entity (worker, on
-- domain events). The search_documents trigger computes tsvector / search_title.
-- This is the PostgreSQL implementation behind the SearchProvider interface.

CREATE OR REPLACE FUNCTION nexus_search_reindex(
  p_org uuid,
  p_type search_entity_type DEFAULT NULL,
  p_entity uuid DEFAULT NULL
) RETURNS integer
LANGUAGE plpgsql AS $$
DECLARE
  total integer := 0;
  n integer;
BEGIN
  IF p_entity IS NOT NULL AND p_type IS NULL THEN
    RAISE EXCEPTION 'nexus_search_reindex: p_type is required when p_entity is given';
  END IF;

  -- MEMBER -------------------------------------------------------------------------
  IF p_type IS NULL OR p_type = 'MEMBER' THEN
    INSERT INTO search_documents AS sd (id, organization_id, entity_type, entity_id, title, body, meta, entity_updated_at, indexed_at)
    SELECT gen_random_uuid(), m.organization_id, 'MEMBER', m.id, u.name, u.email,
           jsonb_build_object('userId', u.id, 'avatarUrl', u.avatar_url, 'role', m.role),
           greatest(m.updated_at, u.updated_at), now()
      FROM memberships m
      JOIN users u ON u.id = m.user_id
     WHERE m.organization_id = p_org
       AND (p_entity IS NULL OR m.id = p_entity)
    ON CONFLICT (entity_type, entity_id) DO UPDATE
       SET title = EXCLUDED.title, body = EXCLUDED.body, meta = EXCLUDED.meta,
           entity_updated_at = EXCLUDED.entity_updated_at, indexed_at = now();
    GET DIAGNOSTICS n = ROW_COUNT; total := total + n;
    DELETE FROM search_documents sd
     WHERE sd.organization_id = p_org AND sd.entity_type = 'MEMBER'
       AND (p_entity IS NULL OR sd.entity_id = p_entity)
       AND NOT EXISTS (SELECT 1 FROM memberships m WHERE m.id = sd.entity_id);
  END IF;

  -- TEAM ---------------------------------------------------------------------------
  IF p_type IS NULL OR p_type = 'TEAM' THEN
    INSERT INTO search_documents AS sd (id, organization_id, entity_type, entity_id, title, body, team_id, meta, entity_updated_at, indexed_at)
    SELECT gen_random_uuid(), t.organization_id, 'TEAM', t.id, t.name,
           t.key || ' ' || coalesce(t.description, ''), t.id,
           jsonb_build_object('key', t.key, 'visibility', t.visibility, 'archived', t.archived_at IS NOT NULL, 'icon', t.icon, 'color', t.color),
           t.updated_at, now()
      FROM teams t
     WHERE t.organization_id = p_org AND (p_entity IS NULL OR t.id = p_entity)
    ON CONFLICT (entity_type, entity_id) DO UPDATE
       SET title = EXCLUDED.title, body = EXCLUDED.body, team_id = EXCLUDED.team_id, meta = EXCLUDED.meta,
           entity_updated_at = EXCLUDED.entity_updated_at, indexed_at = now();
    GET DIAGNOSTICS n = ROW_COUNT; total := total + n;
    DELETE FROM search_documents sd
     WHERE sd.organization_id = p_org AND sd.entity_type = 'TEAM'
       AND (p_entity IS NULL OR sd.entity_id = p_entity)
       AND NOT EXISTS (SELECT 1 FROM teams t WHERE t.id = sd.entity_id);
  END IF;

  -- PROJECT ------------------------------------------------------------------------
  IF p_type IS NULL OR p_type = 'PROJECT' THEN
    INSERT INTO search_documents AS sd (id, organization_id, entity_type, entity_id, title, body, project_id, meta, entity_updated_at, indexed_at)
    SELECT gen_random_uuid(), p.organization_id, 'PROJECT', p.id, p.name, p.description_text, p.id,
           jsonb_build_object(
             'teamIds', coalesce((SELECT jsonb_agg(pt.team_id) FROM project_teams pt WHERE pt.project_id = p.id), '[]'::jsonb),
             'memberIds', coalesce((SELECT jsonb_agg(pm.user_id) FROM project_members pm WHERE pm.project_id = p.id), '[]'::jsonb),
             'leadId', p.lead_id, 'status', p.status, 'icon', p.icon, 'color', p.color,
             'archived', p.archived_at IS NOT NULL),
           p.updated_at, now()
      FROM projects p
     WHERE p.organization_id = p_org AND p.deleted_at IS NULL AND (p_entity IS NULL OR p.id = p_entity)
    ON CONFLICT (entity_type, entity_id) DO UPDATE
       SET title = EXCLUDED.title, body = EXCLUDED.body, project_id = EXCLUDED.project_id, meta = EXCLUDED.meta,
           entity_updated_at = EXCLUDED.entity_updated_at, indexed_at = now();
    GET DIAGNOSTICS n = ROW_COUNT; total := total + n;
    DELETE FROM search_documents sd
     WHERE sd.organization_id = p_org AND sd.entity_type = 'PROJECT'
       AND (p_entity IS NULL OR sd.entity_id = p_entity)
       AND NOT EXISTS (SELECT 1 FROM projects p WHERE p.id = sd.entity_id AND p.deleted_at IS NULL);
  END IF;

  -- ISSUE --------------------------------------------------------------------------
  IF p_type IS NULL OR p_type = 'ISSUE' THEN
    INSERT INTO search_documents AS sd (id, organization_id, entity_type, entity_id, title, body, team_id, project_id, meta, entity_updated_at, indexed_at)
    SELECT gen_random_uuid(), i.organization_id, 'ISSUE', i.id,
           t.key || '-' || i.number || ' ' || i.title, i.description_text, i.team_id, i.project_id,
           jsonb_build_object('identifier', t.key || '-' || i.number, 'stateType', ws.type, 'stateName', ws.name,
                              'stateColor', ws.color, 'priority', i.priority, 'assigneeId', i.assignee_id,
                              'archived', i.archived_at IS NOT NULL),
           i.updated_at, now()
      FROM issues i
      JOIN teams t ON t.organization_id = i.organization_id AND t.id = i.team_id
      JOIN workflow_states ws ON ws.organization_id = i.organization_id AND ws.id = i.state_id
     WHERE i.organization_id = p_org AND i.deleted_at IS NULL AND (p_entity IS NULL OR i.id = p_entity)
    ON CONFLICT (entity_type, entity_id) DO UPDATE
       SET title = EXCLUDED.title, body = EXCLUDED.body, team_id = EXCLUDED.team_id, project_id = EXCLUDED.project_id,
           meta = EXCLUDED.meta, entity_updated_at = EXCLUDED.entity_updated_at, indexed_at = now();
    GET DIAGNOSTICS n = ROW_COUNT; total := total + n;
    DELETE FROM search_documents sd
     WHERE sd.organization_id = p_org AND sd.entity_type = 'ISSUE'
       AND (p_entity IS NULL OR sd.entity_id = p_entity)
       AND NOT EXISTS (SELECT 1 FROM issues i WHERE i.id = sd.entity_id AND i.deleted_at IS NULL);
  END IF;

  -- DOCUMENT -----------------------------------------------------------------------
  IF p_type IS NULL OR p_type = 'DOCUMENT' THEN
    INSERT INTO search_documents AS sd (id, organization_id, entity_type, entity_id, title, body, space_id, project_id, meta, entity_updated_at, indexed_at)
    SELECT gen_random_uuid(), d.organization_id, 'DOCUMENT', d.id,
           coalesce(nullif(d.title, ''), 'Untitled'), d.content_text, d.space_id, d.project_id,
           jsonb_build_object('kind', d.kind, 'icon', d.icon, 'parentId', d.parent_id, 'archived', d.archived_at IS NOT NULL),
           d.updated_at, now()
      FROM documents d
     WHERE d.organization_id = p_org AND d.deleted_at IS NULL AND (p_entity IS NULL OR d.id = p_entity)
    ON CONFLICT (entity_type, entity_id) DO UPDATE
       SET title = EXCLUDED.title, body = EXCLUDED.body, space_id = EXCLUDED.space_id, project_id = EXCLUDED.project_id,
           meta = EXCLUDED.meta, entity_updated_at = EXCLUDED.entity_updated_at, indexed_at = now();
    GET DIAGNOSTICS n = ROW_COUNT; total := total + n;
    DELETE FROM search_documents sd
     WHERE sd.organization_id = p_org AND sd.entity_type = 'DOCUMENT'
       AND (p_entity IS NULL OR sd.entity_id = p_entity)
       AND NOT EXISTS (SELECT 1 FROM documents d WHERE d.id = sd.entity_id AND d.deleted_at IS NULL);
  END IF;

  -- CHANNEL (named channels only; DMs are found by person) ---------------------------
  IF p_type IS NULL OR p_type = 'CHANNEL' THEN
    INSERT INTO search_documents AS sd (id, organization_id, entity_type, entity_id, title, body, channel_id, meta, entity_updated_at, indexed_at)
    SELECT gen_random_uuid(), c.organization_id, 'CHANNEL', c.id, c.name,
           coalesce(c.topic, '') || ' ' || coalesce(c.description, ''), c.id,
           jsonb_build_object('type', c.type, 'archived', c.archived_at IS NOT NULL),
           c.updated_at, now()
      FROM channels c
     WHERE c.organization_id = p_org AND c.type IN ('PUBLIC', 'PRIVATE') AND (p_entity IS NULL OR c.id = p_entity)
    ON CONFLICT (entity_type, entity_id) DO UPDATE
       SET title = EXCLUDED.title, body = EXCLUDED.body, channel_id = EXCLUDED.channel_id, meta = EXCLUDED.meta,
           entity_updated_at = EXCLUDED.entity_updated_at, indexed_at = now();
    GET DIAGNOSTICS n = ROW_COUNT; total := total + n;
    DELETE FROM search_documents sd
     WHERE sd.organization_id = p_org AND sd.entity_type = 'CHANNEL'
       AND (p_entity IS NULL OR sd.entity_id = p_entity)
       AND NOT EXISTS (SELECT 1 FROM channels c WHERE c.id = sd.entity_id);
  END IF;

  -- MESSAGE ------------------------------------------------------------------------
  IF p_type IS NULL OR p_type = 'MESSAGE' THEN
    INSERT INTO search_documents AS sd (id, organization_id, entity_type, entity_id, title, body, channel_id, meta, entity_updated_at, indexed_at)
    SELECT gen_random_uuid(), m.organization_id, 'MESSAGE', m.id,
           CASE WHEN c.name IS NULL THEN 'Direct message' ELSE '#' || c.name END,
           m.body, m.channel_id,
           jsonb_build_object('channelName', c.name, 'channelType', c.type, 'authorId', m.author_id,
                              'seq', m.seq, 'parentId', m.parent_id, 'createdAt', m.created_at),
           m.updated_at, now()
      FROM messages m
      JOIN channels c ON c.organization_id = m.organization_id AND c.id = m.channel_id
     WHERE m.organization_id = p_org AND m.deleted_at IS NULL AND (p_entity IS NULL OR m.id = p_entity)
    ON CONFLICT (entity_type, entity_id) DO UPDATE
       SET title = EXCLUDED.title, body = EXCLUDED.body, channel_id = EXCLUDED.channel_id, meta = EXCLUDED.meta,
           entity_updated_at = EXCLUDED.entity_updated_at, indexed_at = now();
    GET DIAGNOSTICS n = ROW_COUNT; total := total + n;
    DELETE FROM search_documents sd
     WHERE sd.organization_id = p_org AND sd.entity_type = 'MESSAGE'
       AND (p_entity IS NULL OR sd.entity_id = p_entity)
       AND NOT EXISTS (SELECT 1 FROM messages m WHERE m.id = sd.entity_id AND m.deleted_at IS NULL);
  END IF;

  RETURN total;
END
$$;
