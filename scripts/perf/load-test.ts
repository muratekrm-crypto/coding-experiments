/**
 * HTTP load test against a running NEXUS API (local only — never point this at infrastructure
 * you do not own). Signs in as a seeded demo user with body token transport, discovers ids, then
 * runs one autocannon scenario per hot endpoint and prints a markdown table.
 *
 *   API_URL=http://localhost:4300 DURATION=15 CONNECTIONS=20 pnpm exec tsx scripts/perf/load-test.ts
 *
 * Expects the large seed (`pnpm db:seed --size large`) and the API started with
 * RATE_LIMIT_ENABLED=false (otherwise the per-principal budget is what gets measured).
 */
import autocannon, { type Result } from 'autocannon';
import { mkdirSync, writeFileSync } from 'node:fs';

const API = process.env.API_URL ?? 'http://localhost:4300';
const DURATION = Number(process.env.DURATION ?? 15);
const CONNECTIONS = Number(process.env.CONNECTIONS ?? 20);
const EMAIL = process.env.LOAD_EMAIL ?? 'owner@nexus.test';
const PASSWORD = process.env.LOAD_PASSWORD ?? 'nexus-demo-password';

if (!/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(API)) {
  throw new Error(`Refusing to load-test a non-local target: ${API}`);
}

async function json<T>(path: string, init: RequestInit = {}, token?: string): Promise<T> {
  const res = await fetch(API + path, {
    ...init,
    headers: {
      'content-type': 'application/json',
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...(init.headers ?? {}),
    },
  });
  if (!res.ok)
    throw new Error(`${init.method ?? 'GET'} ${path} → ${res.status} ${await res.text()}`);
  return (await res.json()) as T;
}

interface Scenario {
  name: string;
  method?: 'GET' | 'POST' | 'PATCH';
  path: string | (() => string);
  body?: () => string;
}

async function main() {
  const login = await json<{ accessToken: string }>('/api/v1/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: EMAIL, password: PASSWORD, tokenTransport: 'body' }),
  });
  const token = login.accessToken;
  const orgs = await json<{ data: Array<{ organizationId: string; slug: string }> }>(
    '/api/v1/orgs',
    {},
    token,
  );
  const orgId = orgs.data[0]!.organizationId;
  const base = `/api/v1/orgs/${orgId}`;
  const teams = await json<{ data: Array<{ id: string; key: string }> }>(
    `${base}/teams?mine=true`,
    {},
    token,
  );
  const team = teams.data[0]!;
  const issues = await json<{ data: Array<{ id: string; identifier: string; version: number }> }>(
    `${base}/issues?teamId=${team.id}&limit=50`,
    {},
    token,
  );
  const issue = issues.data[0]!;
  const channels = await json<{ data: Array<{ id: string }> }>(`${base}/channels`, {}, token);
  const spaces = await json<{ data: Array<{ id: string }> }>(`${base}/spaces`, {}, token);
  const states = await json<{ data: Array<{ id: string }> }>(
    `${base}/teams/${team.id}/states`,
    {},
    token,
  );

  let n = 0;
  const scenarios: Scenario[] = [
    {
      name: 'issues: team list (50, updated desc)',
      path: `${base}/issues?teamId=${team.id}&limit=50`,
    },
    {
      name: 'issues: filtered + priority sort',
      path: `${base}/issues?teamId=${team.id}&priorities=1,2&sort=priority&limit=50`,
    },
    { name: 'issues: my issues', path: `${base}/issues?assigneeId=me&limit=50` },
    {
      name: 'issues: counts by state',
      path: `${base}/issues/counts?teamId=${team.id}&groupBy=state`,
    },
    { name: 'issue: detail by identifier', path: `${base}/issues/${issue.identifier}` },
    { name: 'comments: issue thread', path: `${base}/issues/${issue.id}/comments` },
    { name: 'search: "login"', path: `${base}/search?q=login&limit=20` },
    { name: 'search: identifier', path: `${base}/search?q=${issue.identifier}&limit=20` },
    { name: 'notifications: inbox page', path: `${base}/notifications?limit=50` },
    { name: 'notifications: unread count', path: `${base}/notifications/unread-count` },
    {
      name: 'chat: channel history (50)',
      path: `${base}/channels/${channels.data[0]!.id}/messages?limit=50`,
    },
    { name: 'docs: space tree root', path: `${base}/spaces/${spaces.data[0]!.id}/documents` },
    { name: 'projects: list', path: `${base}/projects?limit=50` },
    { name: 'analytics: issues by state', path: `${base}/analytics/issues?groupBy=state` },
    {
      name: 'write: create issue',
      method: 'POST',
      path: `${base}/issues`,
      body: () => JSON.stringify({ teamId: team.id, title: `Load test issue ${++n}` }),
    },
    {
      name: 'write: update issue state',
      method: 'PATCH',
      path: `${base}/issues/${issue.id}`,
      body: () => JSON.stringify({ stateId: states.data[++n % states.data.length]!.id }),
    },
  ];

  const results: Array<{ name: string; result: Result }> = [];
  for (const s of scenarios) {
    const result = await autocannon({
      url: API,
      connections: CONNECTIONS,
      duration: DURATION,
      requests: [
        {
          method: s.method ?? 'GET',
          path: typeof s.path === 'string' ? s.path : s.path(),
          headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
          ...(s.body ? { setupRequest: (req) => ({ ...req, body: s.body!() }) } : {}),
        },
      ],
    });
    results.push({ name: s.name, result });
    process.stderr.write(`done: ${s.name}\n`);
  }

  const rows = results.map(({ name, result: r }) => {
    const errors = r.errors + r.timeouts + r.non2xx;
    return `| ${name} | ${Math.round(r.requests.average)} | ${r.latency.p50} | ${r.latency.p90} | ${r.latency.p99} | ${errors} |`;
  });
  const table = [
    `Load test: ${CONNECTIONS} connections × ${DURATION}s per scenario against ${API} (user ${EMAIL})`,
    '',
    '| Scenario | req/s | p50 ms | p90 ms | p99 ms | errors/non-2xx |',
    '| --- | ---: | ---: | ---: | ---: | ---: |',
    ...rows,
  ].join('\n');
  console.log(table);
  mkdirSync('reports', { recursive: true });
  writeFileSync(
    'reports/load-test.json',
    JSON.stringify(
      results.map(({ name, result: r }) => ({
        name,
        rps: r.requests.average,
        latency: r.latency,
        errors: r.errors,
        timeouts: r.timeouts,
        non2xx: r.non2xx,
        statusCodeStats: r.statusCodeStats,
      })),
      null,
      2,
    ),
  );
}

main().catch((err: unknown) => {
  console.error(err);
  process.exit(1);
});
