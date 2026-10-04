import { beforeAll, describe, expect, it } from 'vitest';
import { apiClient, createTestApp, type TestApp } from '../helpers/app';
import { createOrgFixture, type OrgFixture } from '../helpers/fixtures';
import { findIntegrityViolations } from '../helpers/integrity';
import { seedEveryResource, type Ids } from './seed';

/**
 * Automated IDOR / tenant-isolation scanner.
 *
 * Org B ("victim") is populated with one resource of every kind, each carrying a unique marker
 * in its user-visible text. Then EVERY org-scoped operation in the OpenAPI document is called by
 * the owner of org A ("attacker"):
 *   1. with org A's id in the path and org B's resource ids for every other path parameter, and
 *   2. with org B's id in the path (A is not a member of B).
 * No call may succeed (2xx/3xx) and no response — success or error — may contain a marker.
 * Finally B's resources are checked to still exist (no cross-tenant deletes went through).
 */

let MARK = '';
let t: TestApp;
let a: OrgFixture;
let b: OrgFixture;
let victim: Ids = {};
let created: string[] = [];
let notCreated: string[] = [];

beforeAll(async () => {
  t = await createTestApp();
  a = await createOrgFixture(t, 'Attacker Org');
  b = await createOrgFixture(t, 'Victim Org');
  ({ marker: MARK, ids: victim, created, notCreated } = await seedEveryResource(t, b));
}, 120_000);

interface Operation {
  method: string;
  path: string;
}

async function orgOperations(): Promise<Operation[]> {
  const spec = (await t.app.inject({ method: 'GET', url: '/api/v1/openapi.json' })).json() as {
    paths: Record<string, Record<string, unknown>>;
  };
  const ops: Operation[] = [];
  for (const [path, methods] of Object.entries(spec.paths)) {
    if (!path.startsWith('/api/v1/orgs/{orgId}')) continue;
    for (const method of Object.keys(methods)) ops.push({ method: method.toUpperCase(), path });
  }
  return ops;
}

function fill(path: string, ids: Ids): string | null {
  let missing = false;
  const url = path.replace(/\{(\w+)\}/g, (_, name: string) => {
    if (name === 'emoji') return encodeURIComponent('👍');
    const v = ids[name];
    if (!v) missing = true;
    return v ?? crypto.randomUUID();
  });
  return missing ? null : url;
}

const BODIES: unknown[] = [{}, { name: 'x', title: 'x' }];

/**
 * Operations allowed to answer 2xx for another tenant's id, with the reason. Each must respond
 * identically for a random id (checked below), so the response is not an existence oracle.
 */
const IDEMPOTENT_SELF_SCOPED: Record<string, string> = {
  'DELETE /api/v1/orgs/{orgId}/document-favorites/{documentId}':
    "removes only the caller's own favorite row (user + org scoped); 204 for any id",
};

describe('cross-tenant isolation scanner', () => {
  it('seeded the victim organization with every resource kind', () => {
    // Visibility into the scanner's reach; creation failures would reduce coverage silently.
    expect(notCreated.join('; ')).toBe('');
    expect(created.length).toBeGreaterThanOrEqual(20);
  });

  it('no org-A request using org-B resource ids succeeds or leaks data', async () => {
    const api = apiClient(t.app).as(a.owner);
    const ops = await orgOperations();
    expect(ops.length).toBeGreaterThan(150);
    const findings: string[] = [];
    let conclusive = 0;
    let probed = 0;
    for (const op of ops) {
      const url = fill(op.path, { ...victim, orgId: a.orgId });
      if (url === null) continue; // a parameter we hold no victim id for
      if (!/\{(?!orgId)\w+\}/.test(op.path)) continue; // no resource id → nothing cross-tenant to probe
      probed++;
      for (const body of op.method === 'GET' || op.method === 'DELETE' ? [undefined] : BODIES) {
        const res = await api.request(op.method, url, body);
        const key = `${op.method} ${op.path}`;
        if (IDEMPOTENT_SELF_SCOPED[key]) {
          const control = await api.request(
            op.method,
            fill(op.path, { orgId: a.orgId, documentId: crypto.randomUUID() }) ?? url,
            body,
          );
          if (control.statusCode !== res.statusCode || control.body !== res.body)
            findings.push(`${key} answers differently for a foreign id than for a random id`);
        } else if (res.statusCode < 400) findings.push(`${key} → ${res.statusCode}`);
        if (res.body.includes(MARK))
          findings.push(`${op.method} ${op.path} leaked marker (${res.statusCode})`);
        if ([403, 404, 422].includes(res.statusCode)) conclusive++;
      }
    }
    expect(findings.join('\n')).toBe('');
    expect(probed).toBeGreaterThan(100);
    expect(conclusive).toBeGreaterThan(probed * 0.6);
  }, 300_000);

  it('a non-member gets 404 (or a validation error) on every route of another organization, with no leaks', async () => {
    const api = apiClient(t.app).as(a.owner);
    const findings: string[] = [];
    for (const op of await orgOperations()) {
      const url =
        fill(op.path, victim) ??
        op.path.replace(/\{(\w+)\}/g, (_, n: string) =>
          n === 'orgId' ? b.orgId : crypto.randomUUID(),
        );
      const res = await api.request(
        op.method,
        url,
        op.method === 'GET' || op.method === 'DELETE' ? undefined : {},
      );
      if (res.statusCode < 400) findings.push(`${op.method} ${op.path} → ${res.statusCode}`);
      if (res.statusCode === 403)
        findings.push(`${op.method} ${op.path} → 403 reveals the organization exists`);
      if (res.body.includes(MARK)) findings.push(`${op.method} ${op.path} leaked marker`);
    }
    expect(findings.join('\n')).toBe('');
  }, 300_000);

  it('global search and list endpoints in org A never return org-B content', async () => {
    const api = apiClient(t.app).as(a.owner);
    const base = `/api/v1/orgs/${a.orgId}`;
    for (const path of [
      `/search?q=${MARK}`,
      `/issues?q=${MARK}`,
      '/issues',
      '/projects',
      '/labels',
      '/custom-fields',
      '/channels',
      '/spaces',
      '/dashboards',
      '/views',
      '/api-keys',
      '/webhooks',
      '/integrations',
      '/invitations',
      '/members',
      '/activity/recent',
      '/audit-logs',
      '/notifications',
      '/document-favorites',
      '/recent-documents',
    ]) {
      const res = await api.get(`${base}${path}`);
      expect(res.statusCode, path).toBeLessThan(500);
      expect(res.body.includes(MARK), path).toBe(false);
    }
  });

  it("org B's resources are intact after the scan", async () => {
    const api = apiClient(t.app).as(b.owner);
    const base = `/api/v1/orgs/${b.orgId}`;
    for (const [path, id] of [
      ['issues', victim.issueId],
      ['projects', victim.projectId],
      ['documents', victim.documentId],
      ['webhooks', victim.webhookId],
      ['dashboards', victim.dashboardId],
      ['views', victim.viewId],
      ['labels', victim.labelId],
    ] as const) {
      if (!id) continue;
      expect((await api.get(`${base}/${path}/${id}`)).statusCode, path).toBe(200);
    }
  });

  it('both organizations are consistent after the scan (no cross-tenant reference was stored)', async () => {
    expect(await findIntegrityViolations(t.ctx.db, { orgIds: [a.orgId, b.orgId] })).toEqual([]);
  });
});
