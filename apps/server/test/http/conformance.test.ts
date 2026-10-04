import { errorResponseSchema } from '@nexus/shared/contracts';
import { beforeAll, describe, expect, it } from 'vitest';
import { apiClient, createTestApp, type TestApp } from '../helpers/app';
import { createOrgFixture, type OrgFixture } from '../helpers/fixtures';
import { seedEveryResource, type Ids } from '../security/seed';

/**
 * API conformance scanner: same tenant, as the owner, with every resource kind seeded.
 *
 * Drives every org-scoped operation of the OpenAPI document with degenerate input and checks the
 * uniform contract: client mistakes are 4xx (never 5xx) with the standard error envelope
 * `{ error: { code, message, status, requestId } }`.
 */

let t: TestApp;
let org: OrgFixture;
let ids: Ids = {};

beforeAll(async () => {
  t = await createTestApp();
  org = await createOrgFixture(t, 'Conformance Org');
  ({ ids } = await seedEveryResource(t, org));
}, 120_000);

interface Operation {
  method: string;
  path: string;
  hasBody: boolean;
}

async function operations(): Promise<Operation[]> {
  const spec = (await t.app.inject({ method: 'GET', url: '/api/v1/openapi.json' })).json() as {
    paths: Record<string, Record<string, { requestBody?: unknown }>>;
  };
  const ops: Operation[] = [];
  for (const [path, methods] of Object.entries(spec.paths)) {
    if (!path.startsWith('/api/v1/orgs/{orgId}')) continue;
    for (const [method, op] of Object.entries(methods)) {
      ops.push({ method: method.toUpperCase(), path, hasBody: op.requestBody !== undefined });
    }
  }
  return ops;
}

/** Fills path parameters from the seeded ids (`override` replaces every non-org parameter). */
function fill(path: string, override?: string): string | null {
  let missing = false;
  const url = path.replace(/\{(\w+)\}/g, (_, name: string) => {
    if (name === 'orgId') return org.orgId;
    if (override !== undefined) return override;
    if (name === 'emoji') return encodeURIComponent('👍');
    const v = ids[name];
    if (!v) missing = true;
    return v ?? '';
  });
  return missing ? null : url;
}

function expectErrorEnvelope(body: string, status: number, label: string) {
  const parsed = errorResponseSchema.safeParse(JSON.parse(body));
  expect(parsed.success, `${label}: error envelope ${body}`).toBe(true);
  if (parsed.success) {
    expect(parsed.data.error.status, label).toBe(status);
    expect(parsed.data.error.requestId, label).toBeTruthy();
  }
}

describe('API conformance', () => {
  it('PATCH with an empty body is a validation error on every endpoint (never a 5xx or a silent write)', async () => {
    const api = apiClient(t.app).as(org.owner);
    const unexpected: string[] = [];
    let probed = 0;
    for (const op of await operations()) {
      if (op.method !== 'PATCH') continue;
      const url = fill(op.path);
      if (!url) continue;
      probed++;
      const res = await api.request('PATCH', url, {});
      if (res.statusCode !== 400) unexpected.push(`${res.statusCode} PATCH ${op.path}`);
      else expectErrorEnvelope(res.body, 400, op.path);
    }
    // Personal profile (not org scoped).
    const profile = await api.patch('/api/v1/account/profile', {});
    if (profile.statusCode !== 400) unexpected.push(`${profile.statusCode} PATCH /account/profile`);
    expect(unexpected).toEqual([]);
    expect(probed).toBeGreaterThanOrEqual(25);
  });

  it('a malformed id in any path parameter is a 4xx with the error envelope, never a 5xx', async () => {
    const api = apiClient(t.app).as(org.owner);
    const failures: string[] = [];
    let probed = 0;
    for (const op of await operations()) {
      if (!/\{(?!orgId\})\w+\}/.test(op.path)) continue;
      const url = fill(op.path, 'not-a-uuid');
      if (!url) continue;
      probed++;
      const res = await api.request(op.method, url, op.hasBody ? {} : undefined);
      if (res.statusCode >= 500 || res.statusCode < 400) {
        failures.push(`${res.statusCode} ${op.method} ${op.path}`);
      } else {
        expectErrorEnvelope(res.body, res.statusCode, `${op.method} ${op.path}`);
      }
    }
    expect(failures).toEqual([]);
    expect(probed).toBeGreaterThan(100);
  });

  it('unknown body fields are rejected on every write endpoint (mass-assignment defense)', async () => {
    const api = apiClient(t.app).as(org.owner);
    const accepted: string[] = [];
    let probed = 0;
    for (const op of await operations()) {
      if (!op.hasBody) continue;
      const url = fill(op.path);
      if (!url) continue;
      probed++;
      // A field no contract declares, plus fields an attacker would like to set.
      const res = await api.request(op.method, url, {
        organizationId: crypto.randomUUID(),
        __proto__: { admin: true },
        zzUnknownField: 1,
      });
      if (res.statusCode < 400 || res.statusCode >= 500) {
        accepted.push(`${res.statusCode} ${op.method} ${op.path}`);
      }
    }
    expect(accepted).toEqual([]);
    expect(probed).toBeGreaterThan(80);
  });

  it('malformed JSON and unsupported content types are 4xx with the error envelope', async () => {
    const url = `/api/v1/orgs/${org.orgId}/issues`;
    const auth = { authorization: `Bearer ${org.owner.accessToken}` };
    const malformed = await t.app.inject({
      method: 'POST',
      url,
      headers: { ...auth, 'content-type': 'application/json' },
      payload: '{"teamId": ',
    });
    expect(malformed.statusCode).toBe(400);
    expectErrorEnvelope(malformed.body, 400, 'malformed JSON');

    const form = await t.app.inject({
      method: 'POST',
      url,
      headers: { ...auth, 'content-type': 'application/x-www-form-urlencoded' },
      payload: 'title=x',
    });
    expect(form.statusCode).toBe(415);
    expectErrorEnvelope(form.body, 415, 'form body');

    const array = await apiClient(t.app)
      .as(org.owner)
      .post(url, [{ title: 'x' }]);
    expect(array.statusCode).toBe(400);
    expectErrorEnvelope(array.body, 400, 'array body');
  });
});
