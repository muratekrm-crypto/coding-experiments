import { randomBytes } from 'node:crypto';
import type { TestApp } from '../helpers/app';
import { apiClient } from '../helpers/app';
import type { OrgFixture } from '../helpers/fixtures';

/**
 * Populates an organization with one resource of every kind (created by its owner), each with a
 * unique marker in its user-visible text, for the security scanners.
 */
export const rich = (text: string) => ({
  type: 'doc',
  content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
});

export type Ids = Partial<Record<string, string>>;

export interface SeededOrg {
  marker: string;
  ids: Ids;
  created: string[];
  notCreated: string[];
}

export async function seedEveryResource(t: TestApp, b: OrgFixture): Promise<SeededOrg> {
  const MARK = `XSEED${randomBytes(6).toString('hex')}`;
  const victim: Ids = {};
  const created: string[] = [];
  const notCreated: string[] = [];

  const api = apiClient(t.app).as(b.owner);
  const base = `/api/v1/orgs/${b.orgId}`;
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
    notCreated.push(`${name} (${res.statusCode})`);
    return undefined;
  };

  victim.orgId = b.orgId;
  victim.teamId = b.teamId;
  victim.spaceId = b.spaceId;
  victim.channelId = b.channelId;
  victim.userId = b.member.id;
  victim.issueId = await make('issue', '/issues', { teamId: b.teamId, title: `${MARK} issue` });
  const other = await make('issue2', '/issues', { teamId: b.teamId, title: `${MARK} other` });
  if (victim.issueId && other) {
    victim.relationId = await make('relation', `/issues/${victim.issueId}/relations`, {
      type: 'relates',
      relatedIssueId: other,
    });
  }
  if (victim.issueId)
    victim.commentId = await make('comment', `/issues/${victim.issueId}/comments`, {
      body: rich(`${MARK} comment`),
    });
  victim.projectId = await make('project', '/projects', {
    name: `${MARK} project`,
    teamIds: [b.teamId],
  });
  const dep = await make('project2', '/projects', { name: `${MARK} dep`, teamIds: [b.teamId] });
  victim.dependsOnProjectId = dep;
  if (victim.projectId) {
    victim.milestoneId = await make('milestone', `/projects/${victim.projectId}/milestones`, {
      name: `${MARK} milestone`,
    });
    victim.updateId = await make('projectUpdate', `/projects/${victim.projectId}/updates`, {
      health: 'on_track',
      body: rich(`${MARK} update`),
    });
  }
  victim.labelId = await make('label', '/labels', {
    name: `${MARK}lbl`.slice(0, 30),
    color: '#ff0000',
  });
  victim.templateId = await make('template', `/teams/${b.teamId}/templates`, {
    name: `${MARK} template`,
    title: `${MARK} t`,
  });
  victim.fieldId = await make('customField', '/custom-fields', {
    name: `${MARK} field`.slice(0, 40),
    type: 'text',
  });
  victim.documentId = await make('document', `/spaces/${b.spaceId}/documents`, {
    title: `${MARK} doc`,
  });
  if (victim.documentId) {
    victim.versionId = await make('version', `/documents/${victim.documentId}/versions`, {});
  }
  victim.databaseId = await make('database', '/databases', {
    spaceId: b.spaceId,
    title: `${MARK} db`,
  });
  if (victim.databaseId) {
    victim.propertyId = await make('property', `/databases/${victim.databaseId}/properties`, {
      name: `${MARK} prop`,
      type: 'text',
    });
    victim.rowId = await make('row', `/databases/${victim.databaseId}/rows`, {
      title: `${MARK} row`,
    });
  }
  victim.messageId = await make('message', `/channels/${b.channelId}/messages`, {
    body: `${MARK} message`,
  });
  victim.webhookId = await make('webhook', '/webhooks', {
    url: 'https://hooks.example.com/x',
    events: ['*'],
    description: `${MARK} hook`,
  });
  victim.keyId = await make('apiKey', '/api-keys', {
    name: `${MARK} key`,
    scopes: ['read'],
  });
  victim.dashboardId = await make('dashboard', '/dashboards', {
    name: `${MARK} dash`,
    shared: true,
  });
  victim.viewId = await make('savedView', '/views', {
    name: `${MARK} view`,
    teamId: b.teamId,
    shared: true,
  });
  victim.invitationId = await make('invitation', '/invitations', {
    email: `${MARK.toLowerCase()}@example.test`,
    role: 'member',
  });
  victim.integrationId = await make('integration', '/integrations', {
    provider: 'webhook',
    name: `${MARK} integration`,
    config: { url: 'https://hooks.example.com/y', events: ['issue.created'] },
  });
  const states = await api.get(`${base}/teams/${b.teamId}/states`);
  victim.stateId = states.json().data?.[0]?.id;
  return { marker: MARK, ids: victim, created, notCreated };
}
