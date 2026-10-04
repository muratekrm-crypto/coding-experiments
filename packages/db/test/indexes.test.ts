import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { resetDatabase } from '../src/reset';

/**
 * Catalog and planner checks from the database review (docs/reviews/database-review.md):
 *  - every foreign key has an index its ON DELETE action (or the parent's delete check) can use,
 *    apart from the documented exceptions below;
 *  - the dependency statistics of migration 0006 exist and steer the planner.
 */
const ADMIN =
  process.env.TEST_DATABASE_ADMIN_URL ?? 'postgres://nexus:nexus@localhost:5432/postgres';
const name = `nexus_indexes_${process.pid}`;
let client: pg.Client;

beforeAll(async () => {
  const c = new pg.Client({ connectionString: ADMIN });
  await c.connect();
  await c.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
  await c.query(`CREATE DATABASE "${name}"`);
  await c.end();
  const u = new URL(ADMIN);
  u.pathname = `/${name}`;
  await resetDatabase(u.toString());
  client = new pg.Client({ connectionString: u.toString() });
  await client.connect();
});

afterAll(async () => {
  await client?.end();
  const c = new pg.Client({ connectionString: ADMIN });
  await c.connect();
  await c.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
  await c.end();
});

/**
 * Foreign keys whose columns do not lead any index that can serve `WHERE fk = $1` (a plain
 * index, or a partial one whose predicate is just `fk IS NOT NULL`). Without one, every
 * deleted parent row makes PostgreSQL scan the whole child table.
 */
const UNINDEXED_FKS = `
  WITH fks AS (
    SELECT c.conrelid, c.confrelid, c.conkey, array_length(c.conkey, 1) AS n
      FROM pg_constraint c
     WHERE c.contype = 'f' AND c.connamespace = 'public'::regnamespace
  ), idx AS (
    SELECT i.indrelid, i.indkey::int2[] AS keys, pg_get_expr(i.indpred, i.indrelid) AS pred
      FROM pg_index i
  )
  SELECT f.conrelid::regclass::text AS tbl, f.confrelid::regclass::text AS parent,
         (SELECT string_agg(attname, ',') FROM pg_attribute a
           WHERE a.attrelid = f.conrelid AND a.attnum = ANY (f.conkey)) AS cols
    FROM fks f
   WHERE NOT EXISTS (
     SELECT 1 FROM idx
      WHERE idx.indrelid = f.conrelid
        AND idx.keys[0:f.n - 1] @> f.conkey AND f.conkey @> idx.keys[0:f.n - 1]
        AND (idx.pred IS NULL OR idx.pred ~ '^\\(\\w+ IS NOT NULL\\)$'))
   ORDER BY 1, 3`;

/**
 * Accepted exceptions, each because the parent is (almost) never deleted:
 *  - users: accounts are soft-deleted (users.deleted_at); no code path deletes a users row.
 *  - organizations: deleted only by the purge job, one row per run; that is one scan per
 *    child table, and the job empties the high-volume tables through indexes beforehand
 *    (purgeScopes in apps/server/src/jobs/core-maintenance.ts).
 *  - the small configuration tables below reference teams (deleted only with their
 *    organization) or, for saved_views, projects (one scan of a per-user table per deletion).
 */
const ACCEPTED_SMALL_TABLE_FKS = [
  'channels.team_id',
  'custom_field_definitions.team_id',
  'issue_templates.team_id',
  'saved_views.project_id',
  'saved_views.team_id',
  'spaces.team_id',
];

describe('foreign key indexes', () => {
  it('every foreign key outside the documented exceptions has a usable index', async () => {
    const { rows } = await client.query<{ tbl: string; parent: string; cols: string }>(
      UNINDEXED_FKS,
    );
    const unexpected = rows
      .filter((r) => r.parent !== 'users' && r.parent !== 'organizations')
      .map((r) => `${r.tbl}.${r.cols}`);
    expect(unexpected).toEqual(ACCEPTED_SMALL_TABLE_FKS);
  });

  it('covers the cascades fixed by the review (regression)', async () => {
    const { rows } = await client.query<{ tbl: string; cols: string }>(UNINDEXED_FKS);
    const missing = new Set(rows.map((r) => `${r.tbl}.${r.cols}`));
    for (const fk of [
      'activities.team_id',
      'document_favorites.document_id',
      'database_rows.database_id',
      'webhook_deliveries.endpoint_id',
      'integration_events.integration_id',
    ])
      expect(missing.has(fk), fk).toBe(false);
  });
});

describe('tenant dependency statistics', () => {
  it('exist for the hot (parent, organization) pairs', async () => {
    const { rows } = await client.query<{ name: string; kinds: string[]; cols: string }>(`
      SELECT s.stxname AS name, s.stxkind::text[] AS kinds,
             (SELECT string_agg(attname, ',' ORDER BY attname) FROM pg_attribute a
               WHERE a.attrelid = s.stxrelid AND a.attnum = ANY (s.stxkeys)) AS cols
        FROM pg_statistic_ext s ORDER BY 1`);
    expect(rows).toEqual([
      { name: 'issues_team_org_stx', kinds: ['f'], cols: 'organization_id,team_id' },
      { name: 'messages_channel_org_stx', kinds: ['f'], cols: 'channel_id,organization_id' },
    ]);
  });

  it('chat history reads one page from (channel_id, seq) instead of sorting the channel', async () => {
    // 200 tenants with one 400-message channel each. Without the statistics the planner
    // multiplies the channel and organization selectivities (400 × 1/200 = 2 rows) and sorts
    // the whole channel for every page.
    await client.query(`
      INSERT INTO organizations (id, name, slug, settings)
        SELECT gen_random_uuid(), 'Org ' || g, 'stx-org-' || g, '{}' FROM generate_series(1, 200) g;
      INSERT INTO channels (id, organization_id, type, name)
        SELECT gen_random_uuid(), id, 'public', 'general' FROM organizations WHERE slug LIKE 'stx-org-%';
      INSERT INTO messages (id, organization_id, channel_id, seq, body)
        SELECT gen_random_uuid(), c.organization_id, c.id, g, 'message ' || g
          FROM channels c JOIN organizations o ON o.id = c.organization_id AND o.slug LIKE 'stx-org-%',
               generate_series(1, 400) g;
      ANALYZE messages;`);
    const {
      rows: [target],
    } = await client.query<{ org: string; channel: string }>(
      `SELECT organization_id AS org, id AS channel FROM channels ORDER BY id LIMIT 1`,
    );
    const plan = async () =>
      (
        await client.query<{ 'QUERY PLAN': string }>(
          `EXPLAIN SELECT * FROM messages
            WHERE organization_id = $1 AND channel_id = $2 AND thread_root_id IS NULL
            ORDER BY seq DESC LIMIT 51`,
          [target!.org, target!.channel],
        )
      ).rows
        .map((r) => r['QUERY PLAN'])
        .join('\n');

    const withStats = await plan();
    expect(withStats).toMatch(/Index Scan Backward using messages_channel_seq_key/);
    expect(withStats).not.toMatch(/Sort/);

    // Without them (what migration 0006 fixed) the same query sorts the channel.
    await client.query('BEGIN');
    try {
      await client.query('DROP STATISTICS messages_channel_org_stx');
      await client.query('ANALYZE messages');
      expect(await plan()).toMatch(/Sort/);
    } finally {
      await client.query('ROLLBACK');
      await client.query('ANALYZE messages');
    }
  });

  it('a team’s issue count is estimated from the team alone', async () => {
    await client.query(`
      INSERT INTO teams (id, organization_id, name, key)
        SELECT gen_random_uuid(), id, 'Team', 'TM' FROM organizations WHERE slug LIKE 'stx-org-%';
      INSERT INTO workflow_states (id, organization_id, team_id, name, type, color, is_default)
        SELECT gen_random_uuid(), organization_id, id, 'Todo', 'unstarted', '#999999', true FROM teams;
      INSERT INTO issues (id, organization_id, team_id, number, title, state_id)
        SELECT gen_random_uuid(), s.organization_id, s.team_id, g, 'Issue ' || g, s.id
          FROM workflow_states s, generate_series(1, 300) g;
      ANALYZE issues;`);
    const {
      rows: [team],
    } = await client.query<{ org: string; id: string }>(
      `SELECT organization_id AS org, id FROM teams ORDER BY id LIMIT 1`,
    );
    const {
      rows: [explained],
    } = await client.query<{ 'QUERY PLAN': string }>(
      `EXPLAIN SELECT 1 FROM issues WHERE organization_id = $1 AND team_id = $2`,
      [team!.org, team!.id],
    );
    const estimate = Number(/rows=(\d+)/.exec(explained!['QUERY PLAN'])?.[1]);
    // 300 actual; independent selectivities would give ~2.
    expect(estimate).toBeGreaterThan(150);
  });

  it('a board page reads (team_id, sort_order, id) instead of sorting the team', async () => {
    const {
      rows: [state],
    } = await client.query<{ org: string; team: string; id: string }>(
      `SELECT organization_id AS org, team_id AS team, id FROM workflow_states ORDER BY team_id LIMIT 1`,
    );
    // Grow one team to 3300 issues.
    await client.query(
      `INSERT INTO issues (id, organization_id, team_id, number, title, state_id, sort_order)
         SELECT gen_random_uuid(), $1, $2, 300 + g, 'Board ' || g, $3, g * 1024.0
           FROM generate_series(1, 3000) g`,
      [state!.org, state!.team, state!.id],
    );
    await client.query('ANALYZE issues');
    const plan = async () =>
      (
        await client.query<{ 'QUERY PLAN': string }>(
          `EXPLAIN SELECT * FROM issues
            WHERE organization_id = $1 AND team_id IN ($2) AND archived_at IS NULL
            ORDER BY sort_order ASC, id ASC LIMIT 101`,
          [state!.org, state!.team],
        )
      ).rows
        .map((r) => r['QUERY PLAN'])
        .join('\n');
    const withIndex = await plan();
    expect(withIndex).toMatch(/Index Scan using issues_team_sort_order_idx/);
    expect(withIndex).not.toMatch(/Sort/);

    await client.query('BEGIN');
    try {
      await client.query('DROP INDEX issues_team_sort_order_idx');
      expect(await plan()).toMatch(/Sort/);
    } finally {
      await client.query('ROLLBACK');
    }
  });
});
