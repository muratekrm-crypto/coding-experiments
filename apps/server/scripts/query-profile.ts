/**
 * Query profile of the hot read endpoints (N+1 detector), run in-process against a seeded
 * database — local only:
 *
 *   DATABASE_URL=postgres://nexus:nexus@localhost:5432/nexus_perf REDIS_KEY_PREFIX=nexus:qp: \
 *     pnpm --filter @nexus/server exec tsx scripts/query-profile.ts
 *
 * For every endpoint it counts the SQL statements of one request, at two page sizes where the
 * endpoint is paginated: a statement count that grows with the page size is an N+1. It also
 * reports the median in-process latency of 15 sequential requests (no network, no proxy). Exits
 * non-zero when an N+1 is found. Expects the large seed (`pnpm db:seed --size large`).
 */
import type pg from 'pg';
import { loadEnv } from '../src/config/env';
import { buildApp } from '../src/app';
import { closeAppContext, createAppContext } from '../src/bootstrap';
import { NoopRateLimiter } from '../src/lib/rate-limit';

const EMAIL = process.env.PROFILE_EMAIL ?? 'owner@nexus.test';
const PASSWORD = process.env.PROFILE_PASSWORD ?? 'nexus-demo-password';
const RUNS = Number(process.env.PROFILE_RUNS ?? 15);

const env = loadEnv({ ...process.env, LOG_LEVEL: 'warn', RATE_LIMIT_ENABLED: 'false' });
if (!/@(localhost|127\.0\.0\.1)[:/]/.test(env.DATABASE_URL)) {
  throw new Error('Refusing to profile a non-local database');
}
const ctx = createAppContext(env, 'script', {
  rateLimiter: new NoopRateLimiter(),
  collectDefaultMetrics: false,
});

// Count every statement sent by any pooled client (pool.query and transactions alike).
let statements = 0;
const wrapped = new WeakSet<pg.PoolClient>();
ctx.pool.on('connect', (client) => {
  if (wrapped.has(client)) return;
  wrapped.add(client);
  const query = client.query.bind(client) as (...args: unknown[]) => unknown;
  (client as unknown as { query: (...args: unknown[]) => unknown }).query = (
    ...args: unknown[]
  ) => {
    statements++;
    return query(...args);
  };
});

process.stderr.write('building app\n');
const app = await buildApp(ctx, { logger: false });
await app.ready();

async function call(method: string, url: string, token: string, body?: unknown) {
  const res = await app.inject({
    method: method as 'GET',
    url,
    headers: {
      authorization: `Bearer ${token}`,
      ...(body !== undefined ? { 'content-type': 'application/json' } : {}),
    },
    payload: body !== undefined ? JSON.stringify(body) : undefined,
  });
  if (res.statusCode >= 400) throw new Error(`${method} ${url} → ${res.statusCode} ${res.body}`);
  return res.json() as any;
}

process.stderr.write('signing in\n');
const login = await app.inject({
  method: 'POST',
  url: '/api/v1/auth/login',
  headers: { 'content-type': 'application/json' },
  payload: JSON.stringify({ email: EMAIL, password: PASSWORD, tokenTransport: 'body' }),
});
const token = (login.json() as { accessToken: string }).accessToken;
const orgId = (await call('GET', '/api/v1/orgs', token)).data[0].organizationId as string;
const base = `/api/v1/orgs/${orgId}`;
const team = (await call('GET', `${base}/teams?mine=true`, token)).data[0];
const issue = (await call('GET', `${base}/issues?teamId=${team.id}&limit=1`, token)).data[0];
// The issue with the most comments, so the thread is a real page.
const busiest = await ctx.pool.query<{ id: string }>(
  `SELECT i.id FROM issues i JOIN comments c ON c.issue_id = i.id
    WHERE i.organization_id = $1 GROUP BY i.id ORDER BY count(*) DESC LIMIT 1`,
  [orgId],
);
const busyIssueId = busiest.rows[0]?.id ?? issue.id;
const channel = (await call('GET', `${base}/channels`, token)).data[0];
const space = (await call('GET', `${base}/spaces`, token)).data[0];
const project = (await call('GET', `${base}/projects?limit=1`, token)).data[0];
const databases = await ctx.pool.query<{ id: string }>(
  `SELECT id FROM databases WHERE organization_id = $1 LIMIT 1`,
  [orgId],
);

interface Probe {
  name: string;
  /** `{limit}` is replaced by the page size; omitted → measured once. */
  path: string;
  method?: 'GET' | 'POST';
  body?: (limit: number) => unknown;
}

const graphql = (limit: number) => ({
  query: `query($id: ID!, $first: Int!) { organization(id: $id) { issues(first: $first) {
    nodes { identifier title state { name type } assignee { name } creator { name }
      labels { name } project { name } team { key } parent { identifier } commentCount
      subIssueCounts { total completed } } } } }`,
  variables: { id: orgId, first: limit },
});

const probes: Probe[] = [
  { name: 'issues: team list', path: `${base}/issues?teamId=${team.id}&limit={limit}` },
  {
    name: 'issues: priority sort + filter',
    path: `${base}/issues?teamId=${team.id}&priorities=1,2,3&sort=priority&limit={limit}`,
  },
  { name: 'issues: my issues', path: `${base}/issues?assigneeId=me&limit={limit}` },
  {
    name: 'issues: counts by state',
    path: `${base}/issues/counts?teamId=${team.id}&groupBy=state`,
  },
  { name: 'issue: detail', path: `${base}/issues/${issue.identifier}` },
  { name: 'issue: comments', path: `${base}/issues/${busyIssueId}/comments?limit={limit}` },
  {
    name: 'issue: activity',
    path: `${base}/activity?entityType=issue&entityId=${busyIssueId}&limit={limit}`,
  },
  {
    name: 'project: activity (aggregated)',
    path: `${base}/activity?entityType=project&entityId=${project.id}&limit={limit}`,
  },
  { name: 'search: word', path: `${base}/search?q=login&limit={limit}` },
  { name: 'notifications: inbox', path: `${base}/notifications?limit={limit}` },
  { name: 'notifications: unread count', path: `${base}/notifications/unread-count` },
  { name: 'chat: channel history', path: `${base}/channels/${channel.id}/messages?limit={limit}` },
  { name: 'chat: channels', path: `${base}/channels?limit={limit}` },
  { name: 'docs: space tree', path: `${base}/spaces/${space.id}/documents?limit={limit}` },
  { name: 'projects: list', path: `${base}/projects?limit={limit}` },
  { name: 'project: detail', path: `${base}/projects/${project.id}` },
  { name: 'members: list', path: `${base}/members?limit={limit}` },
  { name: 'activity: org feed', path: `${base}/activity/recent?limit={limit}` },
  { name: 'audit log', path: `${base}/audit-logs?limit={limit}` },
  { name: 'labels', path: `${base}/labels` },
  { name: 'teams', path: `${base}/teams` },
  { name: 'dashboards', path: `${base}/dashboards?limit={limit}` },
  ...(databases.rows[0]
    ? [
        {
          name: 'database: rows',
          path: `${base}/databases/${databases.rows[0].id}/rows?limit={limit}`,
        },
      ]
    : []),
  { name: 'graphql: issues + relations', path: '/graphql', method: 'POST', body: graphql },
];

function median(values: number[]): number {
  const s = [...values].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)]!;
}

const SMALL = 10;
const LARGE = 50;
const rows: string[] = [];
const nPlusOne: string[] = [];
for (const p of probes) {
  const paged = p.path.includes('{limit}') || p.body !== undefined;
  const url = (limit: number) => p.path.replace('{limit}', String(limit));
  const run = async (limit: number) => {
    statements = 0;
    const res = await call(p.method ?? 'GET', url(limit), token, p.body?.(limit));
    if (res?.errors) throw new Error(`${p.name}: ${JSON.stringify(res.errors)}`);
    const items = Array.isArray(res?.data)
      ? res.data.length
      : (res?.data?.organization?.issues?.nodes?.length ?? 1);
    return { statements, items };
  };
  process.stderr.write(`profiling ${p.name}\n`);
  await run(LARGE); // warm caches and prepared plans
  const large = await run(LARGE);
  const small = paged ? await run(SMALL) : large;
  const times: number[] = [];
  for (let i = 0; i < RUNS; i++) {
    const t0 = performance.now();
    await call(p.method ?? 'GET', url(LARGE), token, p.body?.(LARGE));
    times.push(performance.now() - t0);
  }
  // A batch load that only runs when the page contains something to load (parents, labels…)
  // adds a constant statement or two; an N+1 adds statements in proportion to the extra items.
  const extraItems = large.items - small.items;
  const grows = paged && extraItems >= 10 && large.statements - small.statements > 2;
  if (grows) nPlusOne.push(p.name);
  rows.push(
    `| ${p.name} | ${paged ? `${small.statements} (${small.items})` : '—'} | ${large.statements} (${large.items}) | ${median(times).toFixed(1)} | ${grows ? '**N+1**' : 'ok'} |`,
  );
}

console.log(
  `| Endpoint | Statements @${SMALL} (items) | Statements @${LARGE} (items) | Median ms @${LARGE} | |`,
);
console.log('| --- | --: | --: | --: | --- |');
for (const r of rows) console.log(r);

await app.close();
await closeAppContext(ctx);
if (nPlusOne.length > 0) console.error(`N+1 suspected: ${nPlusOne.join(', ')}`);
// Exit explicitly: the realtime/queue clients of the in-process app keep timers alive.
process.exit(nPlusOne.length > 0 ? 1 : 0);
