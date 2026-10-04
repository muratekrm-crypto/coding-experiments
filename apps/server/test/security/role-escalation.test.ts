import { beforeAll, describe, expect, it } from 'vitest';
import { apiClient, createTestApp, type TestApp, type TestUser } from '../helpers/app';
import { createOrgFixture, type OrgFixture } from '../helpers/fixtures';
import { seedEveryResource, type Ids } from './seed';

/**
 * Automated privilege-escalation scanner: every state-changing org operation in the OpenAPI
 * document is invoked by low-privilege members against resources the owner created. Successes
 * must be on an explicit allow-list derived from the authorization policy (personal data,
 * documented guest/viewer capabilities). Anything else is a missing authorization check.
 */

let t: TestApp;
let f: OrgFixture;
let ids: Ids = {};

beforeAll(async () => {
  t = await createTestApp();
  f = await createOrgFixture(t, 'Escalation Org');
  ({ ids } = await seedEveryResource(t, f));
}, 120_000);

const MUTATING = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/** Operations a viewer may perform successfully (personal state only). */
const VIEWER_ALLOWED = new Set([
  'POST /api/v1/orgs/{orgId}/notifications/read',
  'POST /api/v1/orgs/{orgId}/notifications/unread',
  'POST /api/v1/orgs/{orgId}/notifications/archive',
  'POST /api/v1/orgs/{orgId}/notifications/read-all',
  'PUT /api/v1/orgs/{orgId}/notifications/settings',
  'PUT /api/v1/orgs/{orgId}/document-favorites/{documentId}',
  'DELETE /api/v1/orgs/{orgId}/document-favorites/{documentId}',
  'POST /api/v1/orgs/{orgId}/document-favorites/{documentId}/move',
  'POST /api/v1/orgs/{orgId}/search/recent',
  'DELETE /api/v1/orgs/{orgId}/search/recent',
  'POST /api/v1/orgs/{orgId}/dashboards',
  'POST /api/v1/orgs/{orgId}/views',
  'PUT /api/v1/orgs/{orgId}/issues/{issueId}/watchers/me',
  'DELETE /api/v1/orgs/{orgId}/issues/{issueId}/watchers/me',
  'POST /api/v1/orgs/{orgId}/channels/read-all',
  'POST /api/v1/orgs/{orgId}/channels/{channelId}/read',
  'POST /api/v1/orgs/{orgId}/channels/{channelId}/mute',
  'POST /api/v1/orgs/{orgId}/channels/{channelId}/leave',
  'POST /api/v1/orgs/{orgId}/channels/{channelId}/join',
  'POST /api/v1/orgs/{orgId}/channels/direct',
  'POST /api/v1/orgs/{orgId}/spaces/{spaceId}/join',
  'POST /api/v1/orgs/{orgId}/spaces/{spaceId}/leave',
  'POST /api/v1/orgs/{orgId}/teams/{teamId}/join',
  'POST /api/v1/orgs/{orgId}/teams/{teamId}/leave',
  'POST /api/v1/orgs/{orgId}/attachments',
]);

/**
 * Operations a read-only API key may perform successfully: none. (Personal inbox / favorite /
 * recent-search writes refuse API keys altogether.)
 */
const READ_ONLY_KEY_ALLOWED = new Set<string>([]);

function fill(path: string, orgId: string): string {
  return path.replace(/\{(\w+)\}/g, (_, name: string) => {
    if (name === 'orgId') return orgId;
    if (name === 'emoji') return encodeURIComponent('👍');
    return ids[name] ?? crypto.randomUUID();
  });
}

async function mutatingOps(): Promise<Array<{ method: string; path: string }>> {
  const spec = (await t.app.inject({ method: 'GET', url: '/api/v1/openapi.json' })).json() as {
    paths: Record<string, Record<string, unknown>>;
  };
  const out: Array<{ method: string; path: string }> = [];
  for (const [path, methods] of Object.entries(spec.paths)) {
    if (!path.startsWith('/api/v1/orgs/{orgId}')) continue;
    for (const m of Object.keys(methods)) {
      const method = m.toUpperCase();
      if (MUTATING.has(method)) out.push({ method, path });
    }
  }
  return out;
}

const BODIES: unknown[] = [{}, { name: 'escalation', title: 'escalation' }];

async function scan(user: TestUser, allowed: ReadonlySet<string>) {
  const api = apiClient(t.app).as(user);
  const unexpected: string[] = [];
  let denied = 0;
  let total = 0;
  for (const op of await mutatingOps()) {
    // Deleting the user's own membership (leaving) would end the scan early.
    if (op.path.endsWith('/members/{userId}') && op.method === 'DELETE') continue;
    total++;
    for (const body of op.method === 'DELETE' ? [undefined] : BODIES) {
      const res = await api.request(op.method, fill(op.path, f.orgId), body);
      const key = `${op.method} ${op.path}`;
      if (res.statusCode < 400 && !allowed.has(key)) unexpected.push(`${key} → ${res.statusCode}`);
      if (res.statusCode === 403 || res.statusCode === 404) denied++;
      expect(res.statusCode, key).toBeLessThan(500);
    }
  }
  return { unexpected, denied, total };
}

describe('privilege escalation scanner', () => {
  it('a viewer cannot change anything except their own personal state', async () => {
    const { unexpected, total } = await scan(f.viewer, VIEWER_ALLOWED);
    expect(total).toBeGreaterThan(100);
    expect(unexpected.join('\n')).toBe('');
  }, 300_000);

  it('a guest outside every team, space and channel cannot change anything except personal state', async () => {
    // Guests may additionally create DMs and personal dashboards are denied (policy: guests
    // cannot create dashboards/views), so the viewer allow-list applies minus those.
    const guestAllowed = new Set(
      [...VIEWER_ALLOWED].filter(
        (k) =>
          !k.endsWith('/dashboards') &&
          !k.endsWith('/views') &&
          !k.includes('/channels/{channelId}/join') &&
          !k.includes('/spaces/{spaceId}/join') &&
          !k.includes('/teams/{teamId}/join'),
      ),
    );
    const { unexpected } = await scan(f.guest, guestAllowed);
    expect(unexpected.join('\n')).toBe('');
  }, 300_000);

  it("an owner's read-only API key cannot change anything (scopes are enforced on every write)", async () => {
    const created = await apiClient(t.app)
      .as(f.owner)
      .post(`/api/v1/orgs/${f.orgId}/api-keys`, { name: 'read only', scopes: ['read'] });
    expect(created.statusCode).toBe(201);
    const key = { ...f.owner, accessToken: created.json().data.key as string };
    const { unexpected, total } = await scan(key, READ_ONLY_KEY_ALLOWED);
    expect(total).toBeGreaterThan(100);
    expect(unexpected.join('\n')).toBe('');
  }, 300_000);

  it('the owner’s seeded resources survive the low-privilege scans', async () => {
    const api = apiClient(t.app).as(f.owner);
    const base = `/api/v1/orgs/${f.orgId}`;
    for (const [path, id] of [
      ['issues', ids.issueId],
      ['projects', ids.projectId],
      ['documents', ids.documentId],
      ['webhooks', ids.webhookId],
      ['labels', ids.labelId],
    ] as const) {
      if (!id) continue;
      expect((await api.get(`${base}/${path}/${id}`)).statusCode, path).toBe(200);
    }
  });
});
