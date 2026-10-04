import { randomBytes } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import { apiClient, createTestApp, type TestApp, type TestUser } from '../helpers/app';
import { createOrgFixture, type OrgFixture } from '../helpers/fixtures';
import { PNG, upload } from '../attachments/support';
import { rich, type Ids } from './seed';

/**
 * Automated scanner for concealed resources INSIDE one organization.
 *
 * The cross-tenant scanner proves org A cannot reach org B; this one proves that members of the
 * same organization cannot reach what the policy hides from them: content of a private team
 * (issues, comments, relations, attachments, projects, labels, templates, custom fields, saved
 * views, automations), of a private space (documents, versions, databases) and of a private
 * channel (messages). Every resource carries a unique marker in its user-visible text.
 *
 * Then EVERY org-scoped operation of the OpenAPI document is called by a member, a viewer and a
 * guest who belong to none of the private containers, with the concealed ids in the path. No
 * call may succeed and no response may contain the marker. Every list endpoint of the
 * organization is probed for the marker too.
 */

let MARK = '';
let t: TestApp;
let f: OrgFixture;
const hidden: Ids = {};
const created: string[] = [];
const notCreated: string[] = [];

async function seedConcealed(): Promise<void> {
  MARK = `XHIDE${randomBytes(6).toString('hex')}`;
  const api = apiClient(t.app).as(f.owner);
  const base = `/api/v1/orgs/${f.orgId}`;
  const make = async (
    name: string,
    path: string,
    body: unknown,
    pick = (j: { data: { id: string } }) => j.data.id,
  ) => {
    const res = await api.post(`${base}${path}`, body);
    if (res.statusCode >= 200 && res.statusCode < 300) {
      created.push(name);
      return pick(res.json());
    }
    notCreated.push(`${name} (${res.statusCode} ${res.body.slice(0, 200)})`);
    return undefined;
  };

  // Private containers, created by the owner (who becomes their only member).
  hidden.teamId = await make('team', '/teams', {
    name: `${MARK} team`.slice(0, 60),
    key: `H${randomBytes(2).toString('hex').toUpperCase()}`,
    visibility: 'private',
  });
  hidden.spaceId = await make('space', '/spaces', {
    name: `${MARK} space`,
    visibility: 'private',
  });
  hidden.channelId = await make('channel', '/channels', {
    type: 'private',
    name: `hidden-${randomBytes(3).toString('hex')}`,
    topic: `${MARK} topic`,
  });
  if (!hidden.teamId || !hidden.spaceId || !hidden.channelId) return;

  hidden.issueId = await make('issue', '/issues', {
    teamId: hidden.teamId,
    title: `${MARK} issue`,
  });
  const other = await make('issue2', '/issues', {
    teamId: hidden.teamId,
    title: `${MARK} other`,
  });
  if (hidden.issueId && other) {
    hidden.relationId = await make('relation', `/issues/${hidden.issueId}/relations`, {
      type: 'relates',
      relatedIssueId: other,
    });
    hidden.commentId = await make('comment', `/issues/${hidden.issueId}/comments`, {
      body: rich(`${MARK} comment`),
    });
    const file = await upload(
      t,
      f.owner,
      f.orgId,
      { filename: `${MARK}.png`, data: PNG, contentType: 'image/png' },
      { query: `?targetType=issue&targetId=${hidden.issueId}` },
    );
    if (file.statusCode === 201) {
      created.push('attachment');
      hidden.attachmentId = file.json().data.id;
    } else notCreated.push(`attachment (${file.statusCode})`);
  }
  hidden.projectId = await make('project', '/projects', {
    name: `${MARK} project`,
    teamIds: [hidden.teamId],
  });
  hidden.dependsOnProjectId = await make('project2', '/projects', {
    name: `${MARK} dep`,
    teamIds: [hidden.teamId],
  });
  if (hidden.projectId) {
    hidden.milestoneId = await make('milestone', `/projects/${hidden.projectId}/milestones`, {
      name: `${MARK} milestone`,
    });
    hidden.updateId = await make('projectUpdate', `/projects/${hidden.projectId}/updates`, {
      health: 'on_track',
      body: rich(`${MARK} update`),
    });
  }
  if (hidden.projectId && hidden.milestoneId) {
    // A PUBLIC issue linked to the hidden project and milestone: readers of the issue must not
    // learn their names (SR-09). Its id is not concealed, so it only feeds the leak checks.
    await make('publicIssueInHiddenProject', '/issues', {
      teamId: f.teamId,
      title: 'Public issue',
      projectId: hidden.projectId,
      milestoneId: hidden.milestoneId,
    });
  }
  hidden.labelId = await make('label', '/labels', {
    name: `${MARK}`.slice(0, 30),
    color: '#ff0000',
    teamId: hidden.teamId,
  });
  hidden.templateId = await make('template', `/teams/${hidden.teamId}/templates`, {
    name: `${MARK} template`,
    title: `${MARK} t`,
  });
  hidden.fieldId = await make('customField', '/custom-fields', {
    name: `${MARK} field`.slice(0, 40),
    type: 'text',
    teamId: hidden.teamId,
  });
  hidden.viewId = await make('savedView', '/views', {
    name: `${MARK} view`,
    teamId: hidden.teamId,
    shared: true,
  });
  hidden.automationId = await make('automation', '/automations', {
    name: `${MARK} automation`,
    teamId: hidden.teamId,
    rule: {
      trigger: 'issue.updated',
      conditions: [{ field: 'priority', op: 'changed_to', value: 1 }],
      actions: [{ type: 'notify_watchers' }],
    },
  });
  hidden.documentId = await make('document', `/spaces/${hidden.spaceId}/documents`, {
    title: `${MARK} doc`,
  });
  if (hidden.documentId)
    hidden.versionId = await make('version', `/documents/${hidden.documentId}/versions`, {});
  hidden.databaseId = await make('database', '/databases', {
    spaceId: hidden.spaceId,
    title: `${MARK} db`,
  });
  if (hidden.databaseId) {
    hidden.propertyId = await make('property', `/databases/${hidden.databaseId}/properties`, {
      name: `${MARK} prop`,
      type: 'text',
    });
    hidden.rowId = await make('row', `/databases/${hidden.databaseId}/rows`, {
      title: `${MARK} row`,
    });
  }
  hidden.messageId = await make('message', `/channels/${hidden.channelId}/messages`, {
    body: `${MARK} message`,
  });
  const states = await api.get(`${base}/teams/${hidden.teamId}/states`);
  hidden.stateId = states.json().data?.[0]?.id;
}

beforeAll(async () => {
  t = await createTestApp();
  f = await createOrgFixture(t, 'Concealed Org');
  await seedConcealed();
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

/** Path with the concealed ids filled in (null when the path needs an id we do not hide). */
function fill(path: string): string | null {
  let missing = false;
  const url = path.replace(/\{(\w+)\}/g, (_, name: string) => {
    if (name === 'orgId') return f.orgId;
    if (name === 'emoji') return encodeURIComponent('👍');
    const v = hidden[name];
    if (!v) missing = true;
    return v ?? '';
  });
  return missing ? null : url;
}

const BODIES: unknown[] = [{}, { name: 'x', title: 'x' }];

/**
 * Operations that answer 2xx for a concealed id because they only touch the caller's own rows
 * and answer identically for an unknown id (checked below), so they are no existence oracle.
 */
const SELF_SCOPED: Record<string, string> = {
  'DELETE /api/v1/orgs/{orgId}/document-favorites/{documentId}':
    "removes only the caller's own favorite row (user + org scoped); 204 for any id",
};

async function scan(user: TestUser): Promise<{ findings: string[]; probed: number }> {
  const api = apiClient(t.app).as(user);
  const findings: string[] = [];
  let probed = 0;
  for (const op of await orgOperations()) {
    if (!/\{(?!orgId|emoji)\w+\}/.test(op.path)) continue; // no resource id → list scan below
    // Leaving the org would end the scan; members are not concealed anyway.
    if (op.path.includes('{userId}')) continue;
    const url = fill(op.path);
    if (url === null) continue;
    probed++;
    const key = `${op.method} ${op.path}`;
    for (const body of op.method === 'GET' || op.method === 'DELETE' ? [undefined] : BODIES) {
      const res = await api.request(op.method, url, body);
      if (SELF_SCOPED[key]) {
        const control = await api.request(
          op.method,
          op.path.replace(/\{(\w+)\}/g, (_, n: string) =>
            n === 'orgId' ? f.orgId : crypto.randomUUID(),
          ),
          body,
        );
        if (control.statusCode !== res.statusCode || control.body !== res.body)
          findings.push(`${key} answers differently for a concealed id than for a random id`);
      } else if (res.statusCode < 400) findings.push(`${key} → ${res.statusCode}`);
      if (res.statusCode === 403) {
        // A 403 on a concealed object reveals that it exists (policy: concealed → 404).
        const control = await api.request(
          op.method,
          op.path.replace(/\{(\w+)\}/g, (_, n: string) =>
            n === 'orgId'
              ? f.orgId
              : n === 'emoji'
                ? encodeURIComponent('👍')
                : crypto.randomUUID(),
          ),
          body,
        );
        if (control.statusCode !== 403) findings.push(`${key} → 403 reveals the resource exists`);
      }
      if (res.body.includes(MARK)) findings.push(`${key} leaked marker (${res.statusCode})`);
      expect(res.statusCode, key).toBeLessThan(500);
    }
  }
  return { findings, probed };
}

async function listLeaks(user: TestUser): Promise<string[]> {
  const api = apiClient(t.app).as(user);
  const base = `/api/v1/orgs/${f.orgId}`;
  const leaks: string[] = [];
  const now = new Date();
  const from = new Date(now.getTime() - 30 * 86_400_000).toISOString().slice(0, 10);
  const to = new Date(now.getTime() + 30 * 86_400_000).toISOString().slice(0, 10);
  const extra = [
    `/search?q=${MARK}`,
    `/search?q=${MARK}&types=issue,document,message,project,comment`,
    `/issues?q=${MARK}`,
    `/calendar/issues?from=${from}&to=${to}`,
    `/calendar/projects?from=${from}&to=${to}`,
    `/members?q=${MARK}`,
  ];
  const lists = (await orgOperations())
    .filter((op) => op.method === 'GET' && !/\{(?!orgId)\w+\}/.test(op.path))
    .map((op) => op.path.replace('/api/v1/orgs/{orgId}', ''));
  for (const path of [...new Set([...lists, ...extra])]) {
    const res = await api.get(`${base}${path}`);
    expect(res.statusCode, path).toBeLessThan(500);
    if (res.body.includes(MARK)) leaks.push(`GET ${path} leaked marker (${res.statusCode})`);
  }
  return leaks;
}

describe('concealed resources scanner', () => {
  it('seeded every concealed resource kind', () => {
    expect(notCreated.join('; ')).toBe('');
    expect(created.length).toBeGreaterThanOrEqual(24);
  });

  it.each(['member', 'viewer', 'guest'] as const)(
    'a %s outside the private team/space/channel cannot reach or detect their content',
    async (role) => {
      const { findings, probed } = await scan(f[role]);
      expect(findings.join('\n')).toBe('');
      expect(probed).toBeGreaterThan(80);
      expect((await listLeaks(f[role])).join('\n')).toBe('');
    },
    300_000,
  );

  it('the owner (a member of every private container) does see the content (control)', async () => {
    const api = apiClient(t.app).as(f.owner);
    const res = await api.get(`/api/v1/orgs/${f.orgId}/issues/${hidden.issueId}`);
    expect(res.statusCode).toBe(200);
    expect(res.body).toContain(MARK);
  });
});
