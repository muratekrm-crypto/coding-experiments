import { randomBytes } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { schema } from '@nexus/db';
import { RATE_LIMITS } from '../../src/lib/rate-limit';
import { apiClient, createTestApp, uniqueEmail, type TestApp } from '../helpers/app';
import { createOrgFixture, type OrgFixture } from '../helpers/fixtures';
import { createIssue, defaultTeam } from '../issues/helpers';
import { errorCodes, expectError, gql, ok } from './helpers';

let t: TestApp;
let f: OrgFixture;

beforeAll(async () => {
  t = await createTestApp();
  f = await createOrgFixture(t, 'GQL Security');
});

const post = (body: string, headers: Record<string, string> = {}) =>
  t.app.inject({
    method: 'POST',
    url: '/graphql',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${f.member.accessToken}`,
      ...headers,
    },
    payload: body,
  });

describe('authentication', () => {
  it('rejects unauthenticated requests with 401 UNAUTHENTICATED (whole request)', async () => {
    for (const auth of [
      null,
      { accessToken: 'not-a-jwt' },
      { accessToken: 'nxk_aaaaaaaa_bbbbbbbb' },
    ]) {
      const res = await gql(t, auth, '{ viewer { user { id } } }');
      expectError(res, 'UNAUTHENTICATED', 401);
      expect(res.data).toBeUndefined();
    }
  });

  it('requires the CSRF double-submit header for cookie sessions', async () => {
    const reg = await apiClient(t.app).post('/api/v1/auth/register', {
      email: uniqueEmail('cookie'),
      password: 'cookie password 123',
      name: 'Cookie',
    });
    const at = reg.cookies.find((c) => c.name === 'nx_at')!.value;
    const csrf = reg.cookies.find((c) => c.name === 'nx_csrf')!.value;
    const send = (headers: Record<string, string>) =>
      t.app.inject({
        method: 'POST',
        url: '/graphql',
        headers: {
          'content-type': 'application/json',
          cookie: `nx_at=${at}; nx_csrf=${csrf}`,
          ...headers,
        },
        payload: JSON.stringify({ query: '{ viewer { user { name } } }' }),
      });
    const missing = await send({});
    expect(missing.statusCode).toBe(403);
    expect(missing.json().errors[0].extensions).toMatchObject({
      code: 'FORBIDDEN',
      restCode: 'csrf_failed',
    });
    const wrong = await send({ 'x-csrf-token': 'x'.repeat(32) });
    expect(wrong.statusCode).toBe(403);
    const good = await send({ 'x-csrf-token': csrf });
    expect(good.statusCode).toBe(200);
    expect(good.json().data.viewer.user.name).toBe('Cookie');
  });
});

describe('transport', () => {
  it('only accepts POST (no GET, so never mutations over GET)', async () => {
    const res = await t.app.inject({
      method: 'GET',
      url: `/graphql?query=${encodeURIComponent('mutation { __typename }')}`,
      headers: { authorization: `Bearer ${f.member.accessToken}` },
    });
    expect(res.statusCode).toBe(405);
    expect(res.headers.allow).toBe('POST');
    expect(res.json().errors[0].extensions.code).toBe('METHOD_NOT_ALLOWED');
  });

  it('requires application/json and well-formed bodies', async () => {
    const text = await post('{ viewer { user { id } } }', { 'content-type': 'text/plain' });
    expect(text.statusCode).toBe(415);
    expect(text.json().errors[0].extensions.code).toBe('UNSUPPORTED_MEDIA_TYPE');
    const malformed = await post('{"query": ');
    expect(malformed.statusCode).toBe(400);
    expect(malformed.json().errors[0].extensions.code).toBe('BAD_REQUEST');
    const noQuery = await post(JSON.stringify({ variables: {} }));
    expect(noQuery.statusCode).toBe(400);
  });

  it('rejects batched operations', async () => {
    const res = await post(
      JSON.stringify([{ query: '{ __typename }' }, { query: '{ __typename }' }]),
    );
    expect(res.statusCode).toBe(400);
    expect(res.json().errors[0]).toMatchObject({
      extensions: { code: 'BAD_REQUEST' },
      message: expect.stringContaining('Batched'),
    });
  });

  it('limits the body size and the document size (bytes) and tokens', async () => {
    const huge = await post(
      JSON.stringify({ query: '{ __typename }', variables: { x: 'y'.repeat(1_100_000) } }),
    );
    expect(huge.statusCode).toBe(413);
    expect(huge.json().errors[0].extensions.code).toBe('PAYLOAD_TOO_LARGE');

    const longDoc = await post(JSON.stringify({ query: `{ __typename }\n#${'x'.repeat(17_000)}` }));
    expect(longDoc.statusCode).toBe(413);
    expect(longDoc.json().errors[0].extensions).toMatchObject({
      code: 'PAYLOAD_TOO_LARGE',
      limit: 'documentBytes',
    });

    const manyTokens = await gql(t, f.member, `{ viewer { user { ${'id '.repeat(3_100)} } } }`);
    const err = expectError(manyTokens, 'GRAPHQL_PARSE_FAILED', 400);
    expect(err.message).toContain('tokens');
  });

  it('reports parse errors, unknown operations and subscriptions as 400', async () => {
    expectError(await gql(t, f.member, '{ viewer { '), 'GRAPHQL_PARSE_FAILED', 400);
    const two = 'query A { __typename } query B { viewer { user { id } } }';
    expectError(await gql(t, f.member, two), 'BAD_REQUEST', 400);
    const res = await post(JSON.stringify({ query: two, operationName: 'B' }));
    expect(res.statusCode).toBe(200);
    expect(res.json().data.viewer.user.id).toBe(f.member.id);
    expect((await gql(t, f.member, 'subscription { x }')).status).toBe(400);
  });

  it('propagates the request id (header and extensions)', async () => {
    const id = 'gql-test-request-0001';
    const res = await gql(t, f.member, '{ __typename }', undefined, { 'x-request-id': id });
    expect(res.headers['x-request-id']).toBe(id);
    expect(res.extensions?.requestId).toBe(id);
    expect(res.headers['cache-control']).toBe('no-store');
    const generated = await gql(t, f.member, '{ __typename }');
    expect(generated.extensions?.requestId).toBe(generated.headers['x-request-id']);
  });
});

describe('query limits', () => {
  it('limits depth', async () => {
    const nested = (n: number) => `${'parent { '.repeat(n)}id${' }'.repeat(n)}`;
    const q = (n: number) =>
      `query($org: ID!) { organization(id: $org) { issues(first: 1) { nodes { ${nested(n)} } } } }`;
    ok(await gql(t, f.member, q(6), { org: f.orgId })); // depth 10
    const deep = await gql(t, f.member, q(7), { org: f.orgId }); // depth 11
    const err = expectError(deep, 'GRAPHQL_VALIDATION_FAILED', 400);
    expect(err.extensions).toMatchObject({ limit: 'depth', value: 11, max: 10 });
  });

  it('counts depth through fragments', async () => {
    const q = `query($org: ID!) { organization(id: $org) { ...O } }
      fragment O on Organization { issues(first: 1) { nodes { ...P } } }
      fragment P on Issue { parent { parent { parent { parent { parent { parent { parent { id } } } } } } } }`;
    expect(
      expectError(await gql(t, f.member, q, { org: f.orgId }), 'GRAPHQL_VALIDATION_FAILED', 400)
        .extensions,
    ).toMatchObject({ limit: 'depth' });
  });

  it('limits aliases and root fields', async () => {
    const aliases = Array.from({ length: 21 }, (_, i) => `a${i}: __typename`).join(' ');
    const res = await gql(t, f.member, `{ viewer { ${aliases} } }`);
    expect(expectError(res, 'GRAPHQL_VALIDATION_FAILED', 400).extensions).toMatchObject({
      limit: 'aliases',
      value: 21,
    });
    // Fragments are counted once per use.
    const frag = `fragment F on Viewer { ${Array.from({ length: 6 }, (_, i) => `b${i}: __typename`).join(' ')} }`;
    const viaFragments = await gql(t, f.member, `{ viewer { ...F ...F ...F ...F } } ${frag}`);
    expect(expectError(viaFragments, 'GRAPHQL_VALIDATION_FAILED', 400).extensions).toMatchObject({
      limit: 'aliases',
      value: 24,
    });
    const roots = Array.from({ length: 11 }, (_, i) => `v${i}: viewer { user { id } }`).join(' ');
    expect(
      expectError(await gql(t, f.member, `{ ${roots} }`), 'GRAPHQL_VALIDATION_FAILED', 400)
        .extensions,
    ).toMatchObject({ limit: 'rootFields', value: 11, max: 10 });
  });

  it('limits the estimated cost (connections weighted by first, variables included)', async () => {
    const q = `query($org: ID!, $n: Int) { organization(id: $org) { issues(first: $n) {
      nodes { id children(first: $n) { nodes { id assignee { id } } } } } } }`;
    // organization (1) + issues (1) + n × (nodes (1) + children (1) + n × (nodes (1) + assignee (1)))
    const expected = (n: number) => 2 + n * (2 + n * 2);
    const small = await gql(t, f.member, q, { org: f.orgId, n: 10 });
    ok(small);
    expect(small.extensions?.cost).toEqual({ requested: expected(10), limit: 5000 });
    const big = await gql(t, f.member, q, { org: f.orgId, n: 100 });
    const err = expectError(big, 'QUERY_TOO_COMPLEX', 400);
    expect(err.extensions).toMatchObject({ cost: expected(100), maxCost: 5000 });
    expect(big.data).toBeUndefined();
    // Default page size (50) applies when first is omitted.
    const defaults = await gql(t, f.member, q, { org: f.orgId });
    expectError(defaults, 'QUERY_TOO_COMPLEX', 400);
  });

  it('enables introspection outside production', async () => {
    const res = ok(await gql(t, f.member, '{ __schema { queryType { name } } }'));
    expect(res.__schema.queryType.name).toBe('Query');
    const typo = await gql(t, f.member, '{ viewr { user { id } } }');
    expect(expectError(typo, 'GRAPHQL_VALIDATION_FAILED', 400).message).toContain(
      'Did you mean "viewer"?',
    );
  });
});

describe('error masking', () => {
  /** Make the next statement touching `issues` fail with `error` (simulated database failure). */
  function failIssuesQuery(error: Error) {
    const pool = t.ctx.pool as unknown as { query: (...args: unknown[]) => unknown };
    const original = pool.query;
    pool.query = (...args: unknown[]) => {
      const config = args[0] as { text?: string } | string;
      const text = typeof config === 'string' ? config : (config.text ?? '');
      if (/from "issues"/.test(text)) {
        pool.query = original;
        return Promise.reject(error);
      }
      return original.apply(t.ctx.pool, args);
    };
    return () => (pool.query = original);
  }

  const q = `query($org: ID!) { organization(id: $org) { name issues(first: 1) { nodes { id } } } }`;

  it('hides internal errors (no message, SQL or stack) behind INTERNAL_SERVER_ERROR', async () => {
    const restore = failIssuesQuery(
      Object.assign(new Error('relation "issues_secret" does not exist'), { code: '42P01' }),
    );
    try {
      const res = await gql(
        t,
        f.member,
        q,
        { org: f.orgId },
        { 'x-request-id': 'gql-masking-test-01' },
      );
      const err = expectError(res, 'INTERNAL_SERVER_ERROR', 200);
      expect(err.message).toBe('Internal server error');
      expect(err.extensions.requestId).toBe('gql-masking-test-01');
      expect(err.path).toEqual(['organization', 'issues']);
      expect(res.raw).not.toMatch(/issues_secret|stack|42P01|at .*\.ts/);
      expect(res.data.organization).toBeNull();
    } finally {
      restore();
    }
  });

  it('maps backing-service outages to 503 SERVICE_UNAVAILABLE with Retry-After (like REST)', async () => {
    const restore = failIssuesQuery(
      Object.assign(new Error('connect ECONNREFUSED 127.0.0.1:5432'), { code: 'ECONNREFUSED' }),
    );
    try {
      const res = await gql(t, f.member, q, { org: f.orgId });
      const err = expectError(res, 'SERVICE_UNAVAILABLE', 503);
      expect(res.headers['retry-after']).toBe('5');
      expect(err.message).not.toContain('127.0.0.1');
    } finally {
      restore();
    }
  });

  it('keeps AppError messages and codes (NOT_FOUND / FORBIDDEN carry the REST status)', async () => {
    const res = await gql(
      t,
      f.member,
      `query($org: ID!) { organization(id: $org) { issue(identifier: "NOPE-1") { id } } }`,
      { org: f.orgId },
    );
    expect(expectError(res, 'NOT_FOUND').extensions).toMatchObject({
      status: 404,
      restCode: 'not_found',
    });
  });
});

describe('rate limiting', () => {
  it('limits requests and query cost per principal (429 RATE_LIMITED + Retry-After)', async () => {
    const limited = await createTestApp({ rateLimit: true });
    const g = await createOrgFixture(limited, 'GQL Rate');
    const q = '{ viewer { user { id } } }';
    const first = await gql(limited, g.member, q);
    expect(first.status).toBe(200);
    expect(first.headers['ratelimit-limit']).toBe(String(RATE_LIMITS.graphql.limit));

    await limited.ctx.rateLimiter.consume(
      RATE_LIMITS.graphql,
      g.member.id,
      RATE_LIMITS.graphql.limit,
    );
    const res = await gql(limited, g.member, q);
    expect(expectError(res, 'RATE_LIMITED', 429).extensions.retryAfterSeconds).toBeGreaterThan(0);
    expect(Number(res.headers['retry-after'])).toBeGreaterThan(0);
    // Another principal is unaffected.
    expect((await gql(limited, g.admin, q)).status).toBe(200);

    await limited.ctx.rateLimiter.consume(
      RATE_LIMITS.graphqlCost,
      g.admin.id,
      RATE_LIMITS.graphqlCost.limit,
    );
    expectError(await gql(limited, g.admin, q), 'RATE_LIMITED', 429);
  });

  it('applies the REST search rate limit to the search field', async () => {
    const limited = await createTestApp({ rateLimit: true });
    const g = await createOrgFixture(limited, 'GQL Search Rate');
    await limited.ctx.rateLimiter.consume(
      RATE_LIMITS.search,
      g.member.id,
      RATE_LIMITS.search.limit,
    );
    const res = await gql(
      limited,
      g.member,
      `query($org: ID!) { organization(id: $org) { name search(query: "x") { id } } }`,
      { org: g.orgId },
    );
    expectError(res, 'RATE_LIMITED');
    expect(res.data.organization).toBeNull();
  });
});

describe('API keys', () => {
  async function createKey(user: { accessToken: string }, orgId: string, scopes: string[]) {
    const res = await apiClient(t.app)
      .as(user)
      .post(`/api/v1/orgs/${orgId}/api-keys`, { name: `gql ${scopes.join('+')}`, scopes });
    expect(res.statusCode, res.body).toBe(201);
    return { accessToken: res.json().data.key as string };
  }

  it('enforces read vs write scopes and rejects keys on inbox writes', async () => {
    const team = await defaultTeam(t, f);
    const readKey = await createKey(f.member, f.orgId, ['read']);
    const writeKey = await createKey(f.member, f.orgId, ['issues:write']);
    const create = `mutation($org: ID!, $team: ID!) { createIssue(orgId: $org, input: { teamId: $team, title: "via key" }) { issue { id creator { id } } } }`;

    ok(
      await gql(
        t,
        readKey,
        `query($org: ID!) { organization(id: $org) { issues { nodes { id } } } }`,
        { org: f.orgId },
      ),
    );
    const denied = await gql(t, readKey, create, { org: f.orgId, team: team.id });
    expect(expectError(denied, 'FORBIDDEN').message).toContain('scope');
    const created = ok(await gql(t, writeKey, create, { org: f.orgId, team: team.id }));
    expect(created.createIssue.issue.creator).toEqual({ id: f.member.id });

    const mark = await gql(
      t,
      writeKey,
      `mutation($org: ID!) { markNotificationsRead(orgId: $org, all: true) { updated } }`,
      {
        org: f.orgId,
      },
    );
    expectError(mark, 'FORBIDDEN');
  });

  it('is bound to its organization (other orgs of the same user are NOT_FOUND)', async () => {
    const g = await createOrgFixture(t, 'GQL Other Org');
    await t.ctx.db
      .insert(schema.memberships)
      .values({ organizationId: g.orgId, userId: f.member.id, role: 'member' });
    const key = await createKey(f.member, f.orgId, ['read', 'issues:write']);
    const other = await createIssue(t, g.orgId, g.owner, { teamId: g.teamId, title: 'other org' });

    const viewer = ok(await gql(t, key, '{ viewer { memberships { organizationId } } }'));
    expect(viewer.viewer.memberships).toEqual([{ organizationId: f.orgId }]);
    const res = await gql(
      t,
      key,
      `query($org: ID!) { organization(id: $org) { issues { nodes { id } } } }`,
      {
        org: g.orgId,
      },
    );
    expectError(res, 'NOT_FOUND');
    const bySlug = await gql(t, key, `query($slug: String!) { organization(slug: $slug) { id } }`, {
      slug: g.slug,
    });
    expectError(bySlug, 'NOT_FOUND');
    const mutation = await gql(
      t,
      key,
      `mutation($org: ID!, $id: ID!) { updateIssue(orgId: $org, id: $id, input: { title: "pwned" }) { id } }`,
      { org: g.orgId, id: other.id },
    );
    expectError(mutation, 'NOT_FOUND');
    // The same user's session can read org B.
    ok(
      await gql(t, f.member, `query($org: ID!) { organization(id: $org) { id } }`, {
        org: g.orgId,
      }),
    );
    expect(errorCodes(res)).toEqual(['NOT_FOUND']);
  });
});

describe('production mode', () => {
  it('disables introspection and field suggestions', async () => {
    const prod = await createTestApp({
      env: {
        NODE_ENV: 'production',
        JWT_SECRET: randomBytes(32).toString('hex'),
        ENCRYPTION_KEY: randomBytes(32).toString('hex'),
        OAUTH_DEV_PROVIDER: 'false',
        WEBHOOKS_ALLOW_PRIVATE_URLS: 'false',
      },
    });
    const g = await createOrgFixture(prod, 'GQL Prod');
    const introspection = await gql(prod, g.member, '{ __schema { types { name } } }');
    expect(introspection.status).toBe(400);
    expect(new Set(errorCodes(introspection))).toEqual(new Set(['GRAPHQL_VALIDATION_FAILED']));
    expect(introspection.raw).not.toContain('"Issue"');
    const typeQuery = await gql(prod, g.member, '{ __type(name: "Issue") { name } }');
    expectError(typeQuery, 'GRAPHQL_VALIDATION_FAILED', 400);
    const typo = await gql(prod, g.member, '{ viewr { user { id } } }');
    const err = expectError(typo, 'GRAPHQL_VALIDATION_FAILED', 400);
    expect(err.message).toBe('Cannot query field "viewr" on type "Query".');
    const badEnum = await gql(
      prod,
      g.member,
      `query($org: ID!) { organization(id: $org) { members(role: OWNR) { nodes { role } } } }`,
      { org: g.orgId },
    );
    expect(badEnum.errors[0]!.message).not.toContain('Did you mean');
    // __typename stays available; regular queries work.
    expect(ok(await gql(prod, g.member, '{ __typename viewer { user { id } } }')).__typename).toBe(
      'Query',
    );
  });
});
