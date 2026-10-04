import { and, eq } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';
import { schema } from '@nexus/db';
import { apiClient, createTestApp, type TestApp } from '../helpers/app';
import { createOrgFixture, type OrgFixture } from '../helpers/fixtures';

let t: TestApp;
let f: OrgFixture;
let g: OrgFixture;

beforeAll(async () => {
  t = await createTestApp();
  [f, g] = await Promise.all([createOrgFixture(t, 'Recent'), createOrgFixture(t, 'Recent Other')]);
});

const api = () => apiClient(t.app);
const url = (orgId = f.orgId) => `/api/v1/orgs/${orgId}/search/recent`;

async function list(user: { accessToken: string }, orgId = f.orgId): Promise<string[]> {
  const res = await api().as(user).get(url(orgId));
  expect(res.statusCode, res.body).toBe(200);
  return (res.json().data as Array<{ query: string }>).map((r) => r.query);
}

async function add(user: { accessToken: string }, query: string, orgId = f.orgId) {
  return api().as(user).post(url(orgId), { query });
}

describe('recent searches', () => {
  it('records searches newest first and returns the stored row', async () => {
    const res = await add(f.member, '  roadmap   q4 ');
    expect(res.statusCode).toBe(201);
    expect(res.json().data).toMatchObject({ query: 'roadmap q4' });
    await add(f.member, 'billing');
    expect(await list(f.member)).toEqual(['billing', 'roadmap q4']);
  });

  it('deduplicates case-insensitively and moves the repeated query to the top', async () => {
    await add(f.admin, 'Alpha');
    await add(f.admin, 'beta');
    await add(f.admin, 'ALPHA');
    expect(await list(f.admin)).toEqual(['ALPHA', 'beta']);
  });

  it('keeps only the 10 newest entries', async () => {
    for (let i = 1; i <= 12; i++) expect((await add(f.owner, `query ${i}`)).statusCode).toBe(201);
    const queries = await list(f.owner);
    expect(queries).toHaveLength(10);
    expect(queries[0]).toBe('query 12');
    expect(queries.at(-1)).toBe('query 3');
    const rows = await t.ctx.db
      .select()
      .from(schema.recentSearches)
      .where(
        and(
          eq(schema.recentSearches.userId, f.owner.id),
          eq(schema.recentSearches.organizationId, f.orgId),
        ),
      );
    expect(rows).toHaveLength(10);
  });

  it('never exceeds the limit under concurrent submissions (including duplicates)', async () => {
    const queries = Array.from({ length: 16 }, (_, i) => `parallel ${i % 13}`);
    const results = await Promise.all(queries.map((q) => add(f.viewer, q)));
    expect(results.every((r) => r.statusCode === 201)).toBe(true);
    const stored = await list(f.viewer);
    expect(stored).toHaveLength(10);
    expect(new Set(stored.map((q) => q.toLowerCase())).size).toBe(10);
  });

  it('is private to the user and the organization', async () => {
    await add(f.guest, 'guest secret');
    expect(await list(f.member)).not.toContain('guest secret');
    // f.member also belongs to no other org; g's members have their own empty lists.
    expect(await list(g.member, g.orgId)).toEqual([]);
    await add(g.owner, 'other org query', g.orgId);
    expect(await list(f.owner)).not.toContain('other org query');
  });

  it('clears only my entries in this organization', async () => {
    await add(f.member, 'to be cleared');
    await add(g.member, 'kept elsewhere', g.orgId);
    const res = await api().as(f.member).delete(url());
    expect(res.statusCode).toBe(204);
    expect(await list(f.member)).toEqual([]);
    expect(await list(f.admin)).not.toEqual([]);
    expect(await list(g.member, g.orgId)).toEqual(['kept elsewhere']);
  });

  it('validates the query', async () => {
    for (const query of ['', '   ', 'bad\u0000char', 'line\nbreak', 'x'.repeat(201)]) {
      const res = await add(f.member, query);
      expect(res.statusCode, JSON.stringify(query)).toBe(400);
    }
    expect((await api().as(f.member).post(url(), { query: 'ok', extra: 1 })).statusCode).toBe(400);
  });

  it('non-members get 404', async () => {
    expect((await api().as(f.outsider).get(url())).statusCode).toBe(404);
    expect((await add(f.outsider, 'nope')).statusCode).toBe(404);
    expect((await api().as(g.member).delete(url())).statusCode).toBe(404);
  });
});
