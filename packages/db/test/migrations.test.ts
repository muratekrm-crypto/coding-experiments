import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import pg from 'pg';
import { afterAll, describe, expect, it } from 'vitest';
import { MIGRATIONS_DIR, runMigrations } from '../src/migrate';

/**
 * Migration tests: the journal is consistent, a fresh database migrates, re-running and
 * concurrent runs are no-ops, and upgrading a database that already holds data (from the schema
 * before the most recent migrations) preserves that data.
 */
const ADMIN =
  process.env.TEST_DATABASE_ADMIN_URL ?? 'postgres://nexus:nexus@localhost:5432/postgres';

interface JournalEntry {
  idx: number;
  when: number;
  tag: string;
}
const journal = JSON.parse(
  readFileSync(path.join(MIGRATIONS_DIR, 'meta/_journal.json'), 'utf8'),
) as { entries: JournalEntry[] };
const entries = journal.entries;

const created: string[] = [];
async function freshDatabase(label: string): Promise<string> {
  const name = `nexus_mig_${label}_${process.pid}`;
  const c = new pg.Client({ connectionString: ADMIN });
  await c.connect();
  await c.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
  await c.query(`CREATE DATABASE "${name}"`);
  await c.end();
  created.push(name);
  const u = new URL(ADMIN);
  u.pathname = `/${name}`;
  return u.toString();
}

afterAll(async () => {
  const c = new pg.Client({ connectionString: ADMIN });
  await c.connect();
  for (const name of created) await c.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
  await c.end();
});

async function query<T extends pg.QueryResultRow>(
  url: string,
  sql: string,
  params: unknown[] = [],
) {
  const c = new pg.Client({ connectionString: url });
  await c.connect();
  try {
    return (await c.query<T>(sql, params)).rows;
  } finally {
    await c.end();
  }
}

const appliedCount = async (url: string) =>
  Number(
    (await query<{ n: string }>(url, 'SELECT count(*) AS n FROM drizzle.__drizzle_migrations'))[0]!
      .n,
  );

/** A migrations folder holding only the first `n` journal entries (an older release). */
function migrationsUpTo(n: number): string {
  const dir = mkdtempSync(path.join(tmpdir(), 'nexus-migrations-'));
  mkdirSync(path.join(dir, 'meta'));
  for (const e of entries.slice(0, n))
    copyFileSync(path.join(MIGRATIONS_DIR, `${e.tag}.sql`), path.join(dir, `${e.tag}.sql`));
  writeFileSync(
    path.join(dir, 'meta/_journal.json'),
    JSON.stringify({ ...journal, entries: entries.slice(0, n) }),
  );
  return dir;
}

describe('migration journal', () => {
  it('is sequential, time-ordered and matches the SQL files one to one', () => {
    expect(entries.map((e) => e.idx)).toEqual(entries.map((_, i) => i));
    // The migrator applies entries newer than the last applied one by timestamp: an entry whose
    // `when` is not increasing would be silently skipped on upgraded databases.
    for (let i = 1; i < entries.length; i++)
      expect(entries[i]!.when, entries[i]!.tag).toBeGreaterThan(entries[i - 1]!.when);
    for (const e of entries) {
      expect(e.tag).toMatch(new RegExp(`^${String(e.idx).padStart(4, '0')}_[a-z0-9_]+$`));
      expect(existsSync(path.join(MIGRATIONS_DIR, `${e.tag}.sql`)), e.tag).toBe(true);
    }
    const sqlFiles = readdirSync(MIGRATIONS_DIR).filter((f) => f.endsWith('.sql'));
    expect(sqlFiles.sort()).toEqual(entries.map((e) => `${e.tag}.sql`).sort());
  });
});

describe('applying migrations', () => {
  it('migrates an empty database, and a second run is a no-op', async () => {
    const url = await freshDatabase('fresh');
    await runMigrations(url);
    expect(await appliedCount(url)).toBe(entries.length);
    const tables = await query<{ n: string }>(
      url,
      "SELECT count(*) AS n FROM information_schema.tables WHERE table_schema = 'public'",
    );
    expect(Number(tables[0]!.n)).toBeGreaterThan(40);
    await runMigrations(url);
    expect(await appliedCount(url)).toBe(entries.length);
  }, 120_000);

  it('concurrent deploys apply every migration exactly once (advisory lock)', async () => {
    const url = await freshDatabase('concurrent');
    await Promise.all([runMigrations(url), runMigrations(url), runMigrations(url)]);
    expect(await appliedCount(url)).toBe(entries.length);
  }, 120_000);

  it('upgrades a database holding data from the schema before the latest migrations', async () => {
    // The release before the database review: 0000–0005.
    const base = entries.findIndex((e) => e.tag.startsWith('0006_'));
    expect(base).toBeGreaterThan(0);
    const url = await freshDatabase('upgrade');
    await runMigrations(url, migrationsUpTo(base));
    expect(await appliedCount(url)).toBe(base);

    // Representative rows written by the previous release.
    await query(
      url,
      `WITH u AS (INSERT INTO users (id, email, name) VALUES (gen_random_uuid(), 'old@example.test', 'Old User') RETURNING id),
       o AS (INSERT INTO organizations (id, name, slug, settings) VALUES (gen_random_uuid(), 'Old Org', 'old-org', '{}') RETURNING id),
       m AS (INSERT INTO memberships (id, organization_id, user_id, role) SELECT gen_random_uuid(), o.id, u.id, 'owner' FROM o, u RETURNING id),
       t AS (INSERT INTO teams (id, organization_id, name, key) SELECT gen_random_uuid(), o.id, 'Core', 'CORE' FROM o RETURNING id, organization_id),
       s AS (INSERT INTO workflow_states (id, organization_id, team_id, name, type, color) SELECT gen_random_uuid(), t.organization_id, t.id, 'Todo', 'unstarted', '#999999' FROM t RETURNING id, team_id, organization_id),
       i AS (INSERT INTO issues (id, organization_id, team_id, number, title, state_id) SELECT gen_random_uuid(), s.organization_id, s.team_id, 1, 'Survives the upgrade', s.id FROM s RETURNING id),
       n AS (INSERT INTO notifications (id, organization_id, user_id, type, entity_type, entity_id, group_key, archived_at, created_at)
             SELECT gen_random_uuid(), o.id, u.id, 'mention', 'issue', i.id, 'issue:1', now() - interval '400 days', now() - interval '400 days' FROM o, u, i RETURNING id),
       sp AS (INSERT INTO spaces (id, organization_id, name) SELECT gen_random_uuid(), o.id, 'Docs' FROM o RETURNING id, organization_id),
       d AS (INSERT INTO documents (id, organization_id, space_id, title) SELECT gen_random_uuid(), sp.organization_id, sp.id, 'Old page' FROM sp RETURNING id, organization_id),
       v AS (INSERT INTO document_versions (id, organization_id, document_id, version, title, reason) SELECT gen_random_uuid(), d.organization_id, d.id, 1, 'Old page', 'autosave' FROM d RETURNING id),
       w AS (INSERT INTO webhook_endpoints (id, organization_id, url, events, secret_encrypted, secret_prefix) SELECT gen_random_uuid(), o.id, 'https://example.test/hook', ARRAY['issue.created'], 'ciphertext', 'whsec_abcd' FROM o RETURNING id, organization_id)
       INSERT INTO webhook_deliveries (id, organization_id, endpoint_id, event_id, event_type, payload)
       SELECT gen_random_uuid(), w.organization_id, w.id, gen_random_uuid(), 'issue.created', '{"ok":true}' FROM w`,
    );
    const counts = `SELECT
        (SELECT count(*) FROM users) AS users, (SELECT count(*) FROM issues) AS issues,
        (SELECT count(*) FROM notifications) AS notifications,
        (SELECT count(*) FROM document_versions) AS versions,
        (SELECT count(*) FROM webhook_deliveries) AS deliveries`;
    const before = (await query(url, counts))[0];

    await runMigrations(url);
    expect(await appliedCount(url)).toBe(entries.length);
    expect((await query(url, counts))[0]).toEqual(before);
    expect((await query<{ title: string }>(url, 'SELECT title FROM issues'))[0]!.title).toBe(
      'Survives the upgrade',
    );
    // Columns added by the upgrade take their defaults on existing rows.
    expect(
      (
        await query<{ locked_until: Date | null }>(
          url,
          'SELECT locked_until FROM webhook_deliveries',
        )
      )[0]!.locked_until,
    ).toBeNull();
    // Indexes added by the upgrade exist and are valid.
    const indexes = await query<{ indexname: string }>(
      url,
      `SELECT c.relname AS indexname FROM pg_index x JOIN pg_class c ON c.oid = x.indexrelid
        WHERE x.indisvalid AND c.relname = ANY($1)`,
      [
        [
          'issues_team_sort_order_idx',
          'notifications_created_idx',
          'document_versions_autosave_created_idx',
        ],
      ],
    );
    expect(indexes).toHaveLength(3);
  }, 180_000);
});
