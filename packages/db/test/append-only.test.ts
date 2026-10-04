import { sql } from 'drizzle-orm';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createDb, type Database } from '../src/client';
import { resetDatabase } from '../src/reset';
import * as s from '../src/schema';

const ADMIN =
  process.env.TEST_DATABASE_ADMIN_URL ?? 'postgres://nexus:nexus@localhost:5432/postgres';
const name = `nexus_appendonly_${process.pid}`;
let db: Database;
let pool: pg.Pool;

beforeAll(async () => {
  const c = new pg.Client({ connectionString: ADMIN });
  await c.connect();
  await c.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
  await c.query(`CREATE DATABASE "${name}"`);
  await c.end();
  const u = new URL(ADMIN);
  u.pathname = `/${name}`;
  await resetDatabase(u.toString());
  ({ db, pool } = createDb({ url: u.toString(), max: 2 }));
});

afterAll(async () => {
  await pool?.end();
  const c = new pg.Client({ connectionString: ADMIN });
  await c.connect();
  await c.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
  await c.end();
});

/** Drizzle wraps driver errors ("Failed query: …"); the Postgres error is the cause. */
async function expectRejected(p: Promise<unknown>, pattern: RegExp) {
  const err = await p.then(
    () => null,
    (e: unknown) => e as Error & { cause?: Error },
  );
  expect(err, 'expected the statement to fail').not.toBeNull();
  expect(String(err!.cause?.message ?? err!.message)).toMatch(pattern);
}

async function fixture() {
  const [user] = await db
    .insert(s.users)
    .values({ email: `u${Date.now()}@x.test`, name: 'U' })
    .returning();
  const [org] = await db
    .insert(s.organizations)
    .values({ name: 'O', slug: `o-${Date.now()}`, settings: {} as never })
    .returning();
  const [space] = await db
    .insert(s.spaces)
    .values({ organizationId: org!.id, name: 'S' })
    .returning();
  const [doc] = await db
    .insert(s.documents)
    .values({ organizationId: org!.id, spaceId: space!.id, title: 'D' })
    .returning();
  await db
    .insert(s.activities)
    .values({
      organizationId: org!.id,
      actorType: 'user',
      actorId: user!.id,
      entityType: 'document',
      entityId: doc!.id,
      action: 'created',
    });
  await db
    .insert(s.auditLogs)
    .values({
      organizationId: org!.id,
      actorType: 'user',
      actorUserId: user!.id,
      action: 'org.created',
    });
  await db
    .insert(s.documentVersions)
    .values({
      organizationId: org!.id,
      documentId: doc!.id,
      version: 1,
      title: 'D',
      reason: 'manual',
      createdById: user!.id,
    });
  return { user: user!, org: org! };
}

describe('append-only history tables', () => {
  it('reject ordinary updates', async () => {
    await fixture();
    await expectRejected(db.execute(sql`UPDATE audit_logs SET action = 'tampered'`), /append-only/);
    await expectRejected(db.execute(sql`UPDATE activities SET action = 'tampered'`), /append-only/);
    await expectRejected(
      db.execute(sql`UPDATE document_versions SET title = 'tampered'`),
      /append-only/,
    );
    // Changing an allowed column to another non-null value is still forbidden.
    await expectRejected(
      db.execute(sql`UPDATE audit_logs SET actor_user_id = gen_random_uuid()`),
      /append-only|foreign key/,
    );
  });

  it('allow ON DELETE SET NULL so deleting a user keeps (anonymized) history', async () => {
    const { user, org } = await fixture();
    await db.execute(sql`DELETE FROM users WHERE id = ${user.id}`);
    const audit = await db.execute(
      sql`SELECT actor_user_id FROM audit_logs WHERE organization_id = ${org.id}`,
    );
    expect(audit.rows).toEqual([{ actor_user_id: null }]);
    const versions = await db.execute(
      sql`SELECT created_by_id FROM document_versions WHERE organization_id = ${org.id}`,
    );
    expect(versions.rows).toEqual([{ created_by_id: null }]);
  });

  it('allow tenant purge (cascading deletes)', async () => {
    const { org } = await fixture();
    await db.execute(sql`DELETE FROM organizations WHERE id = ${org.id}`);
    const left = await db.execute(
      sql`SELECT count(*)::int AS n FROM activities WHERE organization_id = ${org.id}`,
    );
    expect(left.rows[0]).toEqual({ n: 0 });
  });
});
