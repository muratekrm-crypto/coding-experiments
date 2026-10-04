/**
 * Search benchmark.
 *
 *   cd apps/server && npx tsx scripts/bench-search.ts [--issues=20000] [--documents=5000]
 *     [--messages=50000] [--iterations=30] [--keep]
 *
 * Creates a throwaway database (CREATE DATABASE + migrations), seeds one benchmark
 * organization with realistic volumes using SQL generate_series (Zipf-like vocabulary so
 * common words are really common), then measures p50/p95/p99 latency of representative
 * queries through PostgresSearchProvider (statements + highlighting), as a restricted member
 * and as an admin. Prints EXPLAIN (ANALYZE, BUFFERS) for the slowest statement of the slowest
 * query and writes everything to apps/server/reports/search-benchmark.json. The database is
 * dropped at the end unless --keep is given.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import { sql } from 'drizzle-orm';
import pg from 'pg';
import { createDb, runMigrations } from '@nexus/db';
import type { OrgRole } from '@nexus/shared';
import type { OrgContext } from '../src/http/route';
import { buildSearchScope } from '../src/modules/search/service';
import { PostgresSearchProvider } from '../src/search/postgres';
import type { SearchEntityType, SearchQuery, SearchScope } from '../src/search/provider';

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, v] = a.replace(/^--/, '').split('=');
    return [k!, v ?? 'true'];
  }),
);
const ISSUES = Number(args.issues ?? 20_000);
const DOCUMENTS = Number(args.documents ?? 5_000);
const MESSAGES = Number(args.messages ?? 50_000);
const ITERATIONS = Number(args.iterations ?? 30);
const WARMUP = 3;
const USERS = 300;
const TEAMS = 12;
const PRIVATE_TEAMS = 3;
const SPACES = 8;
const CHANNELS = 30;
const PROJECTS = 60;

const ADMIN_URL =
  process.env.TEST_DATABASE_ADMIN_URL ?? 'postgres://nexus:nexus@localhost:5432/postgres';
const DB_NAME = `nexus_bench_search_${process.pid}_${Date.now().toString(36)}`;
const REPORT = path.resolve(import.meta.dirname, '../reports/search-benchmark.json');

const urlFor = (db: string) => {
  const u = new URL(ADMIN_URL);
  u.pathname = `/${db}`;
  return u.toString();
};

async function admin(statement: string): Promise<void> {
  const c = new pg.Client({ connectionString: ADMIN_URL });
  await c.connect();
  try {
    await c.query(statement);
  } finally {
    await c.end();
  }
}

/** Engineering / product vocabulary; earlier words are drawn more often (Zipf-like). */
const VOCAB = (
  'the fix add update login error page user api deploy build test bug crash slow ' +
  'performance dashboard search issue project team release mobile android ios web server ' +
  'database query cache redis postgres index migration schema auth token session oauth ' +
  'payment gateway invoice billing subscription checkout cart order customer email ' +
  'notification webhook integration github slack import export csv report analytics ' +
  'chart metric latency timeout retry queue worker job cron scheduler pipeline ci docker ' +
  'kubernetes helm terraform aws region outage incident postmortem alert monitoring logs ' +
  'tracing memory leak cpu regression flaky onboarding signup password reset profile ' +
  'avatar upload image resize storage s3 cdn dns certificate ssl security vulnerability ' +
  'permission role admin settings preferences dark theme accessibility keyboard shortcut ' +
  'modal dialog button form validation input dropdown table pagination sort filter ' +
  'calendar timezone date recurring reminder comment mention thread reaction emoji ' +
  'markdown editor collaboration realtime presence cursor conflict sync offline draft ' +
  'version history rollback feature flag experiment rollout beta launch roadmap quarter ' +
  'okr planning estimate sprint backlog triage priority urgent blocker dependency ' +
  'refactor cleanup deprecate legacy upgrade library typescript react nextjs graphql rest ' +
  'endpoint contract docs readme tutorial guide faq support ticket escalation sla ' +
  'zephyr quantum nebula falcon orion atlas phoenix aurora'
).split(/\s+/);

const FIRST =
  'maria john aylin mehmet sofia liam emma noah olivia lucas zeynep can elif burak mia leo ana ivan yuki chen'.split(
    ' ',
  );
const LAST =
  'smith yilmaz garcia kaya muller rossi tanaka kim novak silva demir costa berg ali sato wang lopez petrov dubois khan'.split(
    ' ',
  );

/** SQL expression for a vocabulary word chosen deterministically from (seed, k). */
const word = (seed: string, k: string, vocab = '$1') =>
  `(${vocab}::text[])[1 + floor(array_length(${vocab}::text[], 1) * power(((hashint8(${seed}::bigint * 7919 + ${k}) & 2147483647)::float8 / 2147483648.0), 1.6))::int]`;
/** Body text: domain words plus a long tail of 3,000 rare tokens (40% of words). */
const bodyWord = (seed: string, k: string, vocab = '$1') =>
  `(CASE WHEN (hashint8(${seed}::bigint * 104729 + ${k}) & 2147483647) % 10 < 4 THEN 'w' || (hashint8(${seed}::bigint * 15485863 + ${k}) & 2147483647) % 3000 ELSE ${word(seed, k, vocab)} END)`;
/** Deterministic pseudo-random bucket in [0, mod) for a pair of ids. */
const bucket = (a: string, b: string, mod: number) =>
  `((hashtext(${a}::text || ${b}::text) & 2147483647) % ${mod})`;

async function seed(pool: pg.Pool): Promise<{ orgId: string; memberId: string; adminId: string }> {
  const q = (text: string, params: unknown[] = []) => pool.query(text, params);
  const t0 = performance.now();
  const org = await q(
    `INSERT INTO organizations (id, name, slug, settings) VALUES (gen_random_uuid(), 'Bench Org', $1, '{}') RETURNING id`,
    [`bench-${Date.now().toString(36)}`],
  );
  const orgId = org.rows[0].id as string;

  await q(
    `INSERT INTO users (id, email, name)
     SELECT gen_random_uuid(), 'bench' || n || '@example.test',
            initcap(($1::text[])[1 + n % array_length($1::text[], 1)]) || ' ' ||
            initcap(($2::text[])[1 + (n / array_length($1::text[], 1)) % array_length($2::text[], 1)]) || ' ' || n
     FROM generate_series(1, ${USERS}) n`,
    [FIRST, LAST],
  );
  // bench1 = owner, 2..16 admins, ~5% guests, ~5% viewers, the rest members.
  await q(
    `INSERT INTO memberships (id, organization_id, user_id, role)
     SELECT gen_random_uuid(), $1, u.id,
            (CASE WHEN n = 1 THEN 'owner' WHEN n <= 16 THEN 'admin'
                  WHEN n % 20 = 0 THEN 'guest' WHEN n % 20 = 1 THEN 'viewer' ELSE 'member' END)::org_role
     FROM (SELECT id, substring(email from 'bench([0-9]+)@')::int AS n FROM users WHERE email LIKE 'bench%@example.test') u`,
    [orgId],
  );
  await q(
    `INSERT INTO teams (id, organization_id, name, key, visibility, description)
     SELECT gen_random_uuid(), $1, 'Team ' || n, 'T' || lpad(n::text, 2, '0'),
            (CASE WHEN n <= ${PRIVATE_TEAMS} THEN 'private' ELSE 'public' END)::visibility,
            'Owns the ' || ($2::text[])[1 + n * 5 % 50] || ' area'
     FROM generate_series(1, ${TEAMS}) n`,
    [orgId, VOCAB],
  );
  await q(
    `INSERT INTO team_members (team_id, user_id, organization_id, role)
     SELECT t.id, u.id, $1, 'member'
     FROM teams t, users u
     WHERE t.organization_id = $1 AND u.email LIKE 'bench%@example.test'
       AND ${bucket('t.id', 'u.id', 8)} < 2
     ON CONFLICT DO NOTHING`,
    [orgId],
  );
  await q(
    `INSERT INTO workflow_states (id, organization_id, team_id, name, type, color, position, is_default)
     SELECT gen_random_uuid(), $1, t.id, s.name, s.type::workflow_state_type, '#888888', s.pos, s.is_default
     FROM teams t,
          (VALUES ('Backlog','backlog',0,true), ('Todo','unstarted',0,false), ('In Progress','started',0,false),
                  ('In Review','started',1,false), ('Done','completed',0,false), ('Canceled','canceled',0,false))
            AS s(name, type, pos, is_default)
     WHERE t.organization_id = $1`,
    [orgId],
  );
  await q(
    `INSERT INTO projects (id, organization_id, name, description_text, status)
     SELECT gen_random_uuid(), $1,
            initcap(${word('n', '1', '$2')}) || ' ' || initcap(${word('n', '2', '$2')}) || ' ' || n,
            (SELECT string_agg(${bodyWord('n', 'k', '$2')}, ' ') FROM generate_series(10, 60) k),
            'started'
     FROM generate_series(1, ${PROJECTS}) n`,
    [orgId, VOCAB],
  );
  await q(
    `INSERT INTO project_teams (project_id, team_id, organization_id)
     SELECT p.id, t.id, $1
     FROM (SELECT id, row_number() OVER (ORDER BY id) AS n FROM projects WHERE organization_id = $1) p
     JOIN (SELECT id, row_number() OVER (ORDER BY key) AS n FROM teams WHERE organization_id = $1) t
       ON t.n = 1 + p.n % ${TEAMS}
     WHERE p.n % 6 <> 0`,
    [orgId],
  );

  // Issues: per-team numbering, Zipf-distributed words, a fifth completed.
  await q(
    `WITH tm AS (
       SELECT id, row_number() OVER (ORDER BY key) AS n FROM teams WHERE organization_id = $2
     ), st AS (
       SELECT team_id, array_agg(id ORDER BY type, position) AS ids FROM workflow_states
       WHERE organization_id = $2 GROUP BY team_id
     ), us AS (
       SELECT array_agg(id ORDER BY email) AS ids FROM users WHERE email LIKE 'bench%@example.test'
     ), src AS (
       SELECT n, 1 + n % ${TEAMS} AS team_n FROM generate_series(1, ${ISSUES}) n
     )
     INSERT INTO issues (id, organization_id, team_id, number, title, description_text, state_id,
                         priority, assignee_id, creator_id, created_at, updated_at, completed_at, due_date)
     SELECT gen_random_uuid(), $2, tm.id,
            row_number() OVER (PARTITION BY tm.id ORDER BY src.n),
            initcap(${word('src.n', '1')}) || ' ' || ${word('src.n', '2')} || ' ' || ${word('src.n', '3')} || ' ' || ${word('src.n', '4')},
            (SELECT string_agg(${bodyWord('src.n', 'k')}, ' ') FROM generate_series(10, 40 + src.n % 90) k),
            st.ids[1 + src.n % 6],
            src.n % 5,
            CASE WHEN src.n % 4 = 0 THEN NULL ELSE us.ids[1 + src.n % ${USERS}] END,
            us.ids[1 + (src.n * 7) % ${USERS}],
            now() - ((src.n % 400) || ' days')::interval,
            now() - ((src.n % 30) || ' hours')::interval,
            CASE WHEN 1 + src.n % 6 = 5 THEN now() - ((src.n % 200) || ' days')::interval END,
            CASE WHEN src.n % 3 = 0 THEN (current_date + (src.n % 60 - 20)) END
     FROM src JOIN tm ON tm.n = src.team_n JOIN st ON st.team_id = tm.id, us`,
    [VOCAB, orgId],
  );
  await q(
    `UPDATE teams t SET issue_counter = c.max FROM (SELECT team_id, max(number) AS max FROM issues GROUP BY team_id) c
     WHERE c.team_id = t.id`,
  );

  await q(
    `INSERT INTO spaces (id, organization_id, name, visibility)
     SELECT gen_random_uuid(), $1, 'Space ' || n, (CASE WHEN n <= 2 THEN 'private' ELSE 'public' END)::visibility
     FROM generate_series(1, ${SPACES}) n`,
    [orgId],
  );
  await q(
    `WITH sp AS (SELECT id, row_number() OVER (ORDER BY name) AS n FROM spaces WHERE organization_id = $2)
     INSERT INTO documents (id, organization_id, space_id, title, content_text, created_at, updated_at)
     SELECT gen_random_uuid(), $2, sp.id,
            initcap(${word('d', '11')}) || ' ' || ${word('d', '12')} || ' ' || ${word('d', '13')},
            (SELECT string_agg(${bodyWord('d', 'k')}, ' ') FROM generate_series(100, 250 + d % 400) k),
            now() - ((d % 300) || ' days')::interval, now() - ((d % 50) || ' days')::interval
     FROM generate_series(1, ${DOCUMENTS}) d JOIN sp ON sp.n = 1 + d % ${SPACES}`,
    [VOCAB, orgId],
  );

  await q(
    `INSERT INTO channels (id, organization_id, type, name, topic)
     SELECT gen_random_uuid(), $1, (CASE WHEN n <= 5 THEN 'private' ELSE 'public' END)::channel_type,
            'channel-' || n, 'Talk about ' || ($2::text[])[1 + n * 3 % 60]
     FROM generate_series(1, ${CHANNELS}) n`,
    [orgId, VOCAB],
  );
  await q(
    `INSERT INTO channel_members (channel_id, user_id, organization_id)
     SELECT c.id, u.id, $1 FROM channels c, users u
     WHERE c.organization_id = $1 AND u.email LIKE 'bench%@example.test'
       AND (c.type = 'public' OR ${bucket('c.id', 'u.id', 4)} = 0)
       AND ${bucket('u.id', 'c.id', 2)} = 0`,
    [orgId],
  );
  await q(
    `WITH ch AS (SELECT id, row_number() OVER (ORDER BY name) AS n FROM channels WHERE organization_id = $2),
          us AS (SELECT array_agg(id ORDER BY email) AS ids FROM users WHERE email LIKE 'bench%@example.test')
     INSERT INTO messages (id, organization_id, channel_id, seq, author_id, body, created_at, updated_at, deleted_at)
     SELECT gen_random_uuid(), $2, ch.id, row_number() OVER (PARTITION BY ch.id ORDER BY m),
            us.ids[1 + m % ${USERS}],
            (SELECT string_agg(${bodyWord('m', 'k')}, ' ') FROM generate_series(1, 4 + m % 36) k),
            now() - ((m % 90000) || ' minutes')::interval, now() - ((m % 90000) || ' minutes')::interval,
            CASE WHEN m % 97 = 0 THEN now() END
     FROM generate_series(1, ${MESSAGES}) m JOIN ch ON ch.n = 1 + m % ${CHANNELS}, us`,
    [VOCAB, orgId],
  );
  await q(
    `UPDATE channels c SET last_message_seq = s.max FROM (SELECT channel_id, max(seq) AS max FROM messages GROUP BY channel_id) s
     WHERE s.channel_id = c.id`,
  );
  // Steady state: flush GIN pending lists and set visibility maps like autovacuum would.
  await q('VACUUM ANALYZE');

  // A plain member (restricted scope) and an admin (sees every team).
  const member = await q(
    `SELECT u.id FROM users u JOIN memberships m ON m.user_id = u.id
     WHERE m.organization_id = $1 AND m.role = 'member' ORDER BY u.email LIMIT 1`,
    [orgId],
  );
  const adminRow = await q(
    `SELECT user_id AS id FROM memberships WHERE organization_id = $1 AND role = 'admin' LIMIT 1`,
    [orgId],
  );
  console.log(`seeded in ${((performance.now() - t0) / 1000).toFixed(1)}s`);
  return { orgId, memberId: member.rows[0].id, adminId: adminRow.rows[0].id };
}

function percentile(sorted: number[], p: number): number {
  const rank = Math.ceil((p / 100) * sorted.length) - 1;
  return sorted[Math.min(sorted.length - 1, Math.max(0, rank))]!;
}

const round = (ms: number) => Math.round(ms * 100) / 100;

interface Case {
  name: string;
  text: string;
  types?: SearchEntityType[];
}

const CASES: Case[] = [
  { name: 'common word', text: 'login' },
  { name: 'two words', text: 'deploy pipeline' },
  { name: 'prefix while typing', text: 'dashb' },
  { name: 'exact identifier', text: 'T05-1234' },
  { name: 'three words', text: 'performance regression memory' },
  { name: 'typo (trigram)', text: 'onbaording' },
  { name: 'phrase', text: '"payment gateway"' },
  { name: 'no match', text: 'xylophone' },
  { name: 'very common word, issues only', text: 'the', types: ['issue'] },
  { name: 'people', text: 'maria', types: ['user'] },
  { name: 'messages only', text: 'cache timeout', types: ['message'] },
];

async function main(): Promise<void> {
  console.log(`creating ${DB_NAME}`);
  await admin(`CREATE DATABASE "${DB_NAME}"`);
  const { db, pool } = createDb({ url: urlFor(DB_NAME), max: 10, applicationName: 'bench-search' });
  try {
    await runMigrations(urlFor(DB_NAME));
    const ids = await seed(pool);
    const counts = (
      await pool.query(`SELECT (SELECT count(*) FROM issues) AS issues, (SELECT count(*) FROM documents) AS documents,
                               (SELECT count(*) FROM messages) AS messages, (SELECT count(*) FROM users) AS users,
                               (SELECT count(*) FROM teams) AS teams, (SELECT count(*) FROM projects) AS projects,
                               (SELECT count(*) FROM channels) AS channels`)
    ).rows[0] as Record<string, number>;
    const provider = new PostgresSearchProvider(db);

    const orgOf = (userId: string, role: OrgRole): OrgContext => ({
      id: ids.orgId,
      slug: 'bench',
      name: 'Bench Org',
      role,
      subject: { userId, role },
    });
    const scopes: Array<{ name: string; scope: SearchScope }> = [
      { name: 'member', scope: await buildSearchScope(db, orgOf(ids.memberId, 'member')) },
      { name: 'admin', scope: await buildSearchScope(db, orgOf(ids.adminId, 'admin')) },
    ];

    const results: Array<Record<string, unknown>> = [];
    let slowest: { p95: number; scope: SearchScope; scopeName: string; query: SearchQuery } | null =
      null;
    for (const { name: scopeName, scope } of scopes) {
      for (const c of CASES) {
        const query: SearchQuery = { text: c.text, types: c.types ?? [], limit: 20 };
        let hits = 0;
        for (let i = 0; i < WARMUP; i++) hits = (await provider.search(scope, query)).length;
        const times: number[] = [];
        for (let i = 0; i < ITERATIONS; i++) {
          const start = performance.now();
          await provider.search(scope, query);
          times.push(performance.now() - start);
        }
        times.sort((a, b) => a - b);
        const row = {
          scope: scopeName,
          case: c.name,
          query: c.text,
          types: c.types ?? 'all',
          hits,
          p50: round(percentile(times, 50)),
          p95: round(percentile(times, 95)),
          p99: round(percentile(times, 99)),
          mean: round(times.reduce((s, x) => s + x, 0) / times.length),
          min: round(times[0]!),
          max: round(times.at(-1)!),
        };
        results.push(row);
        console.log(
          `${scopeName.padEnd(6)} ${c.name.padEnd(32)} hits=${String(hits).padStart(2)} p50=${row.p50}ms p95=${row.p95}ms p99=${row.p99}ms`,
        );
        if (!slowest || row.p95 > slowest.p95) slowest = { p95: row.p95, scope, scopeName, query };
      }
    }

    // EXPLAIN ANALYZE every statement of the slowest query; print the slowest statement's plan.
    const explains: Array<{ type: string; ms: number; plan: string }> = [];
    if (slowest) {
      for (const s of provider.buildStatements(slowest.scope, slowest.query)) {
        const rows = await provider.run(s, (q) => sql`EXPLAIN (ANALYZE, BUFFERS) ${q}`);
        const plan = rows.map((r) => String(Object.values(r)[0])).join('\n');
        const ms = Number(/Execution Time: ([\d.]+) ms/.exec(plan)?.[1] ?? 0);
        explains.push({ type: s.type, ms, plan });
      }
      explains.sort((a, b) => b.ms - a.ms);
      const top = explains[0];
      if (top) {
        console.log(
          `\nslowest query: "${slowest.query.text}" as ${slowest.scopeName} (p95 ${slowest.p95}ms); slowest statement: ${top.type} (${top.ms}ms)\n`,
        );
        console.log(top.plan);
      }
    }

    const version = (await pool.query('SELECT version()')).rows[0].version as string;
    mkdirSync(path.dirname(REPORT), { recursive: true });
    writeFileSync(
      REPORT,
      JSON.stringify(
        {
          generatedAt: new Date().toISOString(),
          postgres: version,
          dataset: counts,
          iterations: ITERATIONS,
          warmup: WARMUP,
          limit: 20,
          note: 'Wall-clock latency of PostgresSearchProvider.search (all type statements in parallel + highlighting) on a shared development machine.',
          results,
          slowest: slowest
            ? {
                query: slowest.query.text,
                scope: slowest.scopeName,
                p95: slowest.p95,
                statements: explains,
              }
            : null,
        },
        null,
        2,
      ),
    );
    console.log(`\nreport written to ${REPORT}`);
  } finally {
    await pool.end();
    if (args.keep === 'true') console.log(`kept database ${DB_NAME}`);
    else await admin(`DROP DATABASE IF EXISTS "${DB_NAME}" WITH (FORCE)`);
  }
}

main().catch((err: unknown) => {
  console.error(err);
  process.exitCode = 1;
});
