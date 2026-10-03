import { createHash } from 'node:crypto';
import { sql } from 'drizzle-orm';
import pg from 'pg';
import { afterAll, describe, expect, it } from 'vitest';
import { createDb } from '../src/client';
import { resetDatabase } from '../src/cli/reset';
import { Rng } from '../src/seed/random';
import { seed } from '../src/seed';

const ADMIN =
  process.env.TEST_DATABASE_ADMIN_URL ?? 'postgres://nexus:nexus@localhost:5432/postgres';
const urlFor = (db: string) => {
  const u = new URL(ADMIN);
  u.pathname = `/${db}`;
  return u.toString();
};
const created: string[] = [];

async function freshDb(name: string): Promise<string> {
  const c = new pg.Client({ connectionString: ADMIN });
  await c.connect();
  await c.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
  await c.query(`CREATE DATABASE "${name}"`);
  await c.end();
  created.push(name);
  const url = urlFor(name);
  await resetDatabase(url);
  return url;
}

afterAll(async () => {
  const c = new pg.Client({ connectionString: ADMIN });
  await c.connect();
  for (const n of created) await c.query(`DROP DATABASE IF EXISTS "${n}" WITH (FORCE)`);
  await c.end();
});

async function fingerprint(url: string): Promise<string> {
  const { db, pool } = createDb({ url, max: 2 });
  try {
    const h = createHash('sha256');
    for (const table of [
      'users',
      'organizations',
      'teams',
      'issues',
      'comments',
      'messages',
      'documents',
    ]) {
      const rows = (await db.execute(sql.raw(`SELECT id FROM ${table} ORDER BY id`)))
        .rows as Array<{ id: string }>;
      h.update(table).update(rows.map((r) => r.id).join(','));
    }
    const titles = (await db.execute(sql`SELECT title FROM issues ORDER BY id`)).rows as Array<{
      title: string;
    }>;
    h.update(titles.map((r) => r.title).join('|'));
    return h.digest('hex');
  } finally {
    await pool.end();
  }
}

describe('seed generator', () => {
  it('Rng is deterministic per seed', () => {
    const a = new Rng(42);
    const b = new Rng(42);
    expect(Array.from({ length: 20 }, () => a.next())).toEqual(
      Array.from({ length: 20 }, () => b.next()),
    );
    expect(new Rng(1).uuid(0)).not.toEqual(new Rng(2).uuid(0));
    expect(new Rng(1).uuid(Date.UTC(2026, 0, 1))).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
  });

  it('produces identical data for the same seed, and a consistent dataset', async () => {
    const pid = process.pid;
    const [u1, u2] = await Promise.all([
      freshDb(`nexus_seed_a_${pid}`),
      freshDb(`nexus_seed_b_${pid}`),
    ]);
    for (const url of [u1, u2]) {
      const { db, pool } = createDb({ url, max: 2 });
      await seed(db, { size: 'small', seed: 7 });
      await pool.end();
    }
    expect(await fingerprint(u1)).toEqual(await fingerprint(u2));

    const { db, pool } = createDb({ url: u1, max: 2 });
    try {
      // Issue numbers are 1..counter per team, and counters match.
      const bad = await db.execute(sql`
        SELECT t.id FROM teams t
        LEFT JOIN (SELECT team_id, max(number) AS m, count(*) AS c FROM issues GROUP BY team_id) i ON i.team_id = t.id
        WHERE coalesce(i.m, 0) <> t.issue_counter OR coalesce(i.c, 0) <> t.issue_counter`);
      expect(bad.rows).toEqual([]);
      // Message sequences are gapless per channel and match last_message_seq.
      const badSeq = await db.execute(sql`
        SELECT c.id FROM channels c
        LEFT JOIN (SELECT channel_id, max(seq) AS m, count(*) AS n FROM messages GROUP BY channel_id) m ON m.channel_id = c.id
        WHERE coalesce(m.m, 0) <> c.last_message_seq OR coalesce(m.n, 0) <> c.last_message_seq`);
      expect(badSeq.rows).toEqual([]);
      // Exactly one owner per organization.
      const owners = await db.execute(
        sql`SELECT organization_id FROM memberships WHERE role = 'owner' GROUP BY organization_id HAVING count(*) <> 1`,
      );
      expect(owners.rows).toEqual([]);
      // Refuses to seed a non-empty database.
      await expect(seed(db, { size: 'small' })).rejects.toThrow(/not empty/);
    } finally {
      await pool.end();
    }
  });
});
