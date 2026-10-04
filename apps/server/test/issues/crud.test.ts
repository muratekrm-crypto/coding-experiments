import { and, eq } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';
import { issuesContract } from '@nexus/shared/contracts';
import { schema } from '@nexus/db';
import { apiClient, createTestApp, type TestApp } from '../helpers/app';
import { addTeamMember, createOrgFixture, type OrgFixture } from '../helpers/fixtures';
import {
  activitiesOf,
  createIssue,
  createLabel,
  createProject,
  createTeam,
  defaultTeam,
  expectError,
  issuesUrl,
  outboxEvents,
  type TeamFixture,
} from './helpers';

let t: TestApp;
let f: OrgFixture;
let team: TeamFixture;
let url: string;
const api = () => apiClient(t.app);
const doc = (text: string) => ({
  type: 'doc',
  content: [{ type: 'paragraph', content: [{ type: 'text', text }] }],
});

beforeAll(async () => {
  t = await createTestApp();
  f = await createOrgFixture(t, 'Issues CRUD');
  team = await defaultTeam(t, f);
  url = issuesUrl(f.orgId);
  await addTeamMember(t, f.orgId, team.id, f.member.id);
});

describe('create', () => {
  it('creates an issue with defaults, numbering, subscriptions, activity and event', async () => {
    const issue = await createIssue(t, f.orgId, f.member, {
      teamId: team.id,
      title: '  Fix login  ',
      description: doc('Steps to reproduce'),
    });
    expect(issue.title).toBe('Fix login');
    expect(issue.identifier).toBe(`${team.key}-${issue.number}`);
    expect(issue.team).toEqual({ id: team.id, key: team.key, name: expect.any(String) });
    expect(issue.state).toMatchObject({ id: team.states.backlog, type: 'backlog' });
    expect(issue.priority).toBe(0);
    expect(issue.creator?.id).toBe(f.member.id);
    expect(issue.assignee).toBeNull();
    expect(issue.version).toBe(1);
    expect(issue.isWatching).toBe(true);
    expect(issue.watcherCount).toBe(1);
    expect(issue.subIssues).toEqual({ total: 0, completed: 0 });
    expect(issue.description).toEqual(doc('Steps to reproduce'));

    const [row] = await t.ctx.db.select().from(schema.issues).where(eq(schema.issues.id, issue.id));
    expect(row!.descriptionText).toBe('Steps to reproduce');

    const events = await outboxEvents(t, issue.id);
    expect(events.map((e) => e.type)).toEqual(['issue.created']);
    expect(events[0]!.payload).toMatchObject({
      issue: { id: issue.id, identifier: issue.identifier, stateType: 'backlog', labelIds: [] },
    });
    const acts = await activitiesOf(t, issue.id);
    expect(acts.map((a) => a.action)).toEqual(['created']);
  });

  it('accepts every optional field and validates them', async () => {
    const label = await createLabel(t, f.orgId);
    const teamLabel = await createLabel(t, f.orgId, { teamId: team.id });
    const project = await createProject(t, f.orgId, { teamIds: [team.id] });
    const parent = await createIssue(t, f.orgId, f.member, { teamId: team.id, title: 'Parent' });
    const [def] = await t.ctx.db
      .insert(schema.customFieldDefinitions)
      .values([
        { organizationId: f.orgId, name: 'Points', type: 'number' },
        {
          organizationId: f.orgId,
          teamId: team.id,
          name: 'Size',
          type: 'select',
          options: [{ id: 'xl', name: 'XL' }],
        },
      ])
      .returning();
    const sizeDef = (
      await t.ctx.db
        .select()
        .from(schema.customFieldDefinitions)
        .where(
          and(
            eq(schema.customFieldDefinitions.organizationId, f.orgId),
            eq(schema.customFieldDefinitions.name, 'Size'),
          ),
        )
    )[0]!;
    const issue = await createIssue(t, f.orgId, f.member, {
      teamId: team.id,
      title: 'Full',
      stateId: team.states.inProgress,
      priority: 1,
      assigneeId: f.owner.id,
      labelIds: [label, teamLabel],
      projectId: project.id,
      milestoneId: project.milestoneId,
      parentId: parent.id,
      estimate: 3,
      startDate: '2026-01-01',
      dueDate: '2026-01-31',
      customFields: { [def!.id]: 5, [sizeDef.id]: 'xl' },
      recurrence: { frequency: 'weekly', interval: 1, startDate: '2026-01-05' },
    });
    expect(issue.state.type).toBe('started');
    expect(issue.startedAt).not.toBeNull();
    expect(issue.assignee?.id).toBe(f.owner.id);
    expect(issue.labels.map((l) => l.id).sort()).toEqual([label, teamLabel].sort());
    expect(issue.project?.id).toBe(project.id);
    expect(issue.milestone?.id).toBe(project.milestoneId);
    expect(issue.parent?.id).toBe(parent.id);
    expect(issue.customFields).toEqual({ [def!.id]: 5, [sizeDef.id]: 'xl' });
    expect(issue.recurrence?.rule.frequency).toBe('weekly');
    expect(issue.recurrence?.nextDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(issue.isRecurring).toBe(true);
    // Creator and assignee are both subscribed.
    expect(issue.watcherCount).toBe(2);

    const parentNow = await api().as(f.member).get(`${url}/${parent.id}`);
    expect(parentNow.json().data.subIssues).toEqual({ total: 1, completed: 0 });
  });

  it('rejects invalid payloads', async () => {
    const cases: Array<[Record<string, unknown>, number]> = [
      [{ teamId: team.id }, 400], // no title, no template
      [{ teamId: team.id, title: '' }, 400],
      [{ teamId: team.id, title: 'x'.repeat(256) }, 400],
      [{ teamId: team.id, title: 'ok', priority: 7 }, 400],
      [{ teamId: team.id, title: 'ok', estimate: -1 }, 400],
      [{ teamId: team.id, title: 'ok', dueDate: '2026-02-30' }, 400],
      [{ teamId: team.id, title: 'ok', startDate: '2026-03-02', dueDate: '2026-03-01' }, 400],
      [{ teamId: team.id, title: 'ok', unknownField: 1 }, 400],
      [
        {
          teamId: team.id,
          title: 'ok',
          labelIds: Array.from({ length: 21 }, () => crypto.randomUUID()),
        },
        400,
      ],
      [{ teamId: team.id, title: 'ok', description: { type: 'paragraph' } }, 400],
      [
        {
          teamId: team.id,
          title: 'ok',
          recurrence: { frequency: 'hourly', interval: 1, startDate: '2026-01-01' },
        },
        400,
      ],
      [{ teamId: 'not-a-uuid', title: 'ok' }, 400],
    ];
    for (const [body, status] of cases) {
      const res = await api().as(f.member).post(url, body);
      expect(res.statusCode, JSON.stringify(body).slice(0, 80)).toBe(status);
    }
  });

  it('rejects references that do not fit the team', async () => {
    const other = await createTeam(t, f.orgId);
    const otherLabel = await createLabel(t, f.orgId, { teamId: other.id });
    const archivedLabel = await createLabel(t, f.orgId, { archived: true });
    const project = await createProject(t, f.orgId);
    const otherProject = await createProject(t, f.orgId);
    const base = { teamId: team.id, title: 'x' };
    expectError(
      await api()
        .as(f.member)
        .post(url, { ...base, stateId: other.states.todo }),
      400,
    );
    expectError(
      await api()
        .as(f.member)
        .post(url, { ...base, labelIds: [otherLabel] }),
      400,
    );
    expectError(
      await api()
        .as(f.member)
        .post(url, { ...base, labelIds: [archivedLabel] }),
      400,
    );
    expectError(
      await api()
        .as(f.member)
        .post(url, { ...base, projectId: project.id, milestoneId: otherProject.milestoneId }),
      400,
    );
    expectError(
      await api()
        .as(f.member)
        .post(url, { ...base, milestoneId: project.milestoneId }),
      400,
    );
    // Guest is an org member but cannot read this (public) team.
    expectError(
      await api()
        .as(f.member)
        .post(url, { ...base, assigneeId: f.guest.id }),
      400,
    );
    const [cf] = await t.ctx.db
      .insert(schema.customFieldDefinitions)
      .values({ organizationId: f.orgId, name: 'Flag', type: 'checkbox' })
      .returning();
    expectError(
      await api()
        .as(f.member)
        .post(url, { ...base, customFields: { [cf!.id]: 'yes' } }),
      400,
    );
    expectError(
      await api()
        .as(f.member)
        .post(url, { ...base, customFields: { [crypto.randomUUID()]: 1 } }),
      404,
    );
  });

  it('applies template defaults, explicit fields win', async () => {
    const label = await createLabel(t, f.orgId, { name: 'tpl-label' });
    const [tpl] = await t.ctx.db
      .insert(schema.issueTemplates)
      .values({
        organizationId: f.orgId,
        teamId: team.id,
        name: 'Bug',
        title: 'Bug report',
        description: doc('Template body') as never,
        defaults: { priority: 2, labelIds: [label], estimate: 2, stateId: team.states.todo },
      })
      .returning();
    const fromTemplate = await createIssue(t, f.orgId, f.member, {
      teamId: team.id,
      templateId: tpl!.id,
    });
    expect(fromTemplate.title).toBe('Bug report');
    expect(fromTemplate.priority).toBe(2);
    expect(fromTemplate.estimate).toBe(2);
    expect(fromTemplate.state.id).toBe(team.states.todo);
    expect(fromTemplate.labels.map((l) => l.id)).toEqual([label]);
    expect(fromTemplate.description).toEqual(doc('Template body'));

    const overridden = await createIssue(t, f.orgId, f.member, {
      teamId: team.id,
      templateId: tpl!.id,
      title: 'Specific',
      priority: 4,
      labelIds: [],
    });
    expect(overridden.title).toBe('Specific');
    expect(overridden.priority).toBe(4);
    expect(overridden.labels).toEqual([]);

    const other = await createTeam(t, f.orgId, { members: [{ id: f.member.id }] });
    expectError(await api().as(f.member).post(url, { teamId: other.id, templateId: tpl!.id }), 400);
  });

  it('links pending attachments uploaded by the caller', async () => {
    const [att] = await t.ctx.db
      .insert(schema.attachments)
      .values({
        organizationId: f.orgId,
        uploaderId: f.member.id,
        storageKey: `${f.orgId}/test/${crypto.randomUUID()}`,
        filename: 'a.png',
        contentType: 'image/png',
        sizeBytes: 10,
        sha256: 'a'.repeat(64),
      })
      .returning();
    const issue = await createIssue(t, f.orgId, f.member, {
      teamId: team.id,
      title: 'With file',
      attachmentIds: [att!.id],
    });
    const [linked] = await t.ctx.db
      .select()
      .from(schema.attachments)
      .where(eq(schema.attachments.id, att!.id));
    expect(linked).toMatchObject({ status: 'linked', issueId: issue.id });
    // Someone else's (or an already linked) upload cannot be attached.
    expectError(
      await api()
        .as(f.owner)
        .post(url, { teamId: team.id, title: 'steal', attachmentIds: [att!.id] }),
      400,
    );
  });
});

describe('idempotency', () => {
  it('returns the same issue for a duplicate submission', async () => {
    const key = `idem-${crypto.randomUUID()}`;
    const body = { teamId: team.id, title: 'Idempotent' };
    const a = await api().as(f.member).post(url, body, { 'idempotency-key': key });
    const b = await api().as(f.member).post(url, body, { 'idempotency-key': key });
    expect(a.statusCode).toBe(201);
    expect(b.statusCode).toBe(201);
    expect(b.headers['idempotent-replayed']).toBe('true');
    expect(b.json().data.id).toBe(a.json().data.id);
    const rows = await t.ctx.db
      .select()
      .from(schema.issues)
      .where(and(eq(schema.issues.teamId, team.id), eq(schema.issues.title, 'Idempotent')));
    expect(rows).toHaveLength(1);
  });

  it('concurrent duplicates create exactly one issue', async () => {
    const key = `idem-${crypto.randomUUID()}`;
    const body = { teamId: team.id, title: 'Idempotent concurrent' };
    const results = await Promise.all(
      Array.from({ length: 5 }, () =>
        api().as(f.member).post(url, body, { 'idempotency-key': key }),
      ),
    );
    expect(results.map((r) => r.statusCode)).toEqual([201, 201, 201, 201, 201]);
    expect(new Set(results.map((r) => r.json().data.id)).size).toBe(1);
  });

  it('scopes keys per principal and rejects reuse with a different payload', async () => {
    const key = `idem-${crypto.randomUUID()}`;
    const a = await api()
      .as(f.member)
      .post(url, { teamId: team.id, title: 'One' }, { 'idempotency-key': key });
    expectError(
      await api()
        .as(f.member)
        .post(url, { teamId: team.id, title: 'Two' }, { 'idempotency-key': key }),
      422,
    );
    const other = await api()
      .as(f.owner)
      .post(url, { teamId: team.id, title: 'One' }, { 'idempotency-key': key });
    expect(other.statusCode).toBe(201);
    expect(other.json().data.id).not.toBe(a.json().data.id);
    expectError(
      await api()
        .as(f.member)
        .post(url, { teamId: team.id, title: 'x' }, { 'idempotency-key': 'bad key' }),
      400,
    );
  });

  it('a failed request does not burn the key', async () => {
    const key = `idem-${crypto.randomUUID()}`;
    const bad = { teamId: team.id, title: 'x', stateId: crypto.randomUUID() };
    expectError(await api().as(f.member).post(url, bad, { 'idempotency-key': key }), 404);
    const ok = await api()
      .as(f.member)
      .post(url, { teamId: team.id, title: 'x' }, { 'idempotency-key': key });
    expect(ok.statusCode).toBe(201);
  });
});

describe('read', () => {
  it('reads by uuid and by identifier (case-insensitive key)', async () => {
    const issue = await createIssue(t, f.orgId, f.member, { teamId: team.id, title: 'Readable' });
    const byId = await api().as(f.viewer).get(`${url}/${issue.id}`);
    expect(byId.statusCode).toBe(200);
    issuesContract.issueResponse.parse(byId.json());
    const byIdent = await api().as(f.viewer).get(`${url}/${issue.identifier.toLowerCase()}`);
    expect(byIdent.statusCode).toBe(200);
    expect(byIdent.json().data.id).toBe(issue.id);
    expect(byIdent.json().data.isWatching).toBe(false);
    expectError(await api().as(f.viewer).get(`${url}/${team.key}-999999`), 404);
    expectError(await api().as(f.viewer).get(`${url}/not an id`), 404);
  });
});

describe('update', () => {
  it('updates fields, maintains lifecycle timestamps, records activity and events', async () => {
    const issue = await createIssue(t, f.orgId, f.member, { teamId: team.id, title: 'Lifecycle' });
    const r1 = await api()
      .as(f.member)
      .patch(`${url}/${issue.id}`, { stateId: team.states.inProgress, priority: 2 });
    expect(r1.statusCode).toBe(200);
    const started = r1.json().data;
    expect(started.version).toBe(2);
    expect(started.startedAt).not.toBeNull();
    expect(started.completedAt).toBeNull();

    const done = (
      await api().as(f.member).patch(`${url}/${issue.id}`, { stateId: team.states.done })
    ).json().data;
    expect(done.completedAt).not.toBeNull();
    expect(done.startedAt).toBe(started.startedAt);

    const canceled = (
      await api().as(f.member).patch(`${url}/${issue.id}`, { stateId: team.states.canceled })
    ).json().data;
    expect(canceled.canceledAt).not.toBeNull();
    expect(canceled.completedAt).toBeNull();

    const reopened = (
      await api().as(f.member).patch(`${url}/${issue.id}`, { stateId: team.states.todo })
    ).json().data;
    expect([reopened.startedAt, reopened.completedAt, reopened.canceledAt]).toEqual([
      null,
      null,
      null,
    ]);

    const events = await outboxEvents(t, issue.id);
    const updated = events.filter((e) => e.type === 'issue.updated');
    expect(updated).toHaveLength(4);
    expect(updated[0]!.payload).toMatchObject({
      changedFields: ['stateId', 'priority'],
      previous: { stateType: 'backlog', priority: 0 },
      issue: { stateType: 'started', priority: 2 },
    });
    const acts = await activitiesOf(t, issue.id);
    expect(acts[1]!.changes).toMatchObject({
      state: { from: 'Backlog', to: 'In Progress' },
      priority: { from: 0, to: 2 },
    });
  });

  it('never stores description content in activity', async () => {
    const issue = await createIssue(t, f.orgId, f.member, {
      teamId: team.id,
      title: 'Secretive',
      description: doc('old secret'),
    });
    await api()
      .as(f.member)
      .patch(`${url}/${issue.id}`, { description: doc('new secret') });
    const acts = await activitiesOf(t, issue.id);
    expect(JSON.stringify(acts)).not.toContain('secret');
    expect(acts.at(-1)!.changes).toEqual({ description: { from: null, to: null } });
  });

  it('labels: replace, add/remove, limit and assignee auto-subscription', async () => {
    const [a, b, c] = await Promise.all([
      createLabel(t, f.orgId),
      createLabel(t, f.orgId),
      createLabel(t, f.orgId),
    ]);
    const issue = await createIssue(t, f.orgId, f.member, {
      teamId: team.id,
      title: 'Labels',
      labelIds: [a],
    });
    const r = await api()
      .as(f.member)
      .patch(`${url}/${issue.id}`, {
        addLabelIds: [b, c],
        removeLabelIds: [a],
        assigneeId: f.admin.id,
      });
    expect(r.statusCode).toBe(200);
    expect(
      r
        .json()
        .data.labels.map((l: { id: string }) => l.id)
        .sort(),
    ).toEqual([b, c].sort());
    const watchers = await api().as(f.member).get(`${url}/${issue.id}/watchers`);
    expect(
      watchers
        .json()
        .data.map((w: { id: string }) => w.id)
        .sort(),
    ).toEqual([f.member.id, f.admin.id].sort());
    expectError(
      await api()
        .as(f.member)
        .patch(`${url}/${issue.id}`, { labelIds: [a], addLabelIds: [b] }),
      400,
    );
    expectError(await api().as(f.member).patch(`${url}/${issue.id}`, {}), 400);
    expectError(await api().as(f.member).patch(`${url}/${issue.id}`, { version: 1 }), 400);
  });

  it('changing the project clears a milestone of the old project', async () => {
    const p1 = await createProject(t, f.orgId);
    const p2 = await createProject(t, f.orgId);
    const issue = await createIssue(t, f.orgId, f.member, {
      teamId: team.id,
      title: 'Milestones',
      projectId: p1.id,
      milestoneId: p1.milestoneId,
    });
    const moved = (
      await api().as(f.member).patch(`${url}/${issue.id}`, { projectId: p2.id })
    ).json().data;
    expect(moved.project.id).toBe(p2.id);
    expect(moved.milestone).toBeNull();
    expectError(
      await api().as(f.member).patch(`${url}/${issue.id}`, { milestoneId: p1.milestoneId }),
      400,
    );
  });

  it('validates merged dates', async () => {
    const issue = await createIssue(t, f.orgId, f.member, {
      teamId: team.id,
      title: 'Dates',
      dueDate: '2026-05-10',
    });
    expectError(
      await api().as(f.member).patch(`${url}/${issue.id}`, { startDate: '2026-05-11' }),
      400,
    );
    expect(
      (await api().as(f.member).patch(`${url}/${issue.id}`, { startDate: '2026-05-01' }))
        .statusCode,
    ).toBe(200);
  });
});

describe('sub-issues', () => {
  it('converts to a sub-issue and back, rejecting cycles', async () => {
    const a = await createIssue(t, f.orgId, f.member, { teamId: team.id, title: 'A' });
    const b = await createIssue(t, f.orgId, f.member, {
      teamId: team.id,
      title: 'B',
      parentId: a.id,
    });
    const c = await createIssue(t, f.orgId, f.member, {
      teamId: team.id,
      title: 'C',
      parentId: b.id,
    });
    // A under C would make A → C → B → A.
    expectError(await api().as(f.member).patch(`${url}/${a.id}`, { parentId: c.id }), 400);
    expectError(await api().as(f.member).patch(`${url}/${a.id}`, { parentId: a.id }), 400);
    const top = await api().as(f.member).patch(`${url}/${c.id}`, { parentId: null });
    expect(top.json().data.parent).toBeNull();
    const nowUnder = await api().as(f.member).patch(`${url}/${a.id}`, { parentId: c.id });
    expect(nowUnder.statusCode).toBe(200);
    expect(nowUnder.json().data.parent.id).toBe(c.id);
  });

  it('concurrent opposite re-parenting cannot create a cycle', async () => {
    const x = await createIssue(t, f.orgId, f.member, { teamId: team.id, title: 'X' });
    const y = await createIssue(t, f.orgId, f.member, { teamId: team.id, title: 'Y' });
    const [r1, r2] = await Promise.all([
      api().as(f.member).patch(`${url}/${x.id}`, { parentId: y.id }),
      api().as(f.member).patch(`${url}/${y.id}`, { parentId: x.id }),
    ]);
    expect([r1.statusCode, r2.statusCode].sort()).toEqual([200, 400]);
  });

  it('counts completed sub-issues and detaches children on delete', async () => {
    const parent = await createIssue(t, f.orgId, f.member, { teamId: team.id, title: 'P' });
    await createIssue(t, f.orgId, f.member, {
      teamId: team.id,
      title: 'done',
      parentId: parent.id,
      stateId: team.states.done,
    });
    const child = await createIssue(t, f.orgId, f.member, {
      teamId: team.id,
      title: 'open',
      parentId: parent.id,
    });
    const p = (await api().as(f.member).get(`${url}/${parent.id}`)).json().data;
    expect(p.subIssues).toEqual({ total: 2, completed: 1 });
    expect((await api().as(f.owner).delete(`${url}/${parent.id}`)).statusCode).toBe(204);
    const orphan = (await api().as(f.member).get(`${url}/${child.id}`)).json().data;
    expect(orphan.parent).toBeNull();
  });
});

describe('archive, restore, delete, duplicate', () => {
  it('archives and restores with events, idempotently', async () => {
    const issue = await createIssue(t, f.orgId, f.member, { teamId: team.id, title: 'Archive me' });
    const a = await api().as(f.member).post(`${url}/${issue.id}/archive`);
    expect(a.json().data.archivedAt).not.toBeNull();
    const again = await api().as(f.member).post(`${url}/${issue.id}/archive`);
    expect(again.json().data.version).toBe(a.json().data.version);
    const r = await api().as(f.member).post(`${url}/${issue.id}/restore`);
    expect(r.json().data.archivedAt).toBeNull();
    const types = (await outboxEvents(t, issue.id)).map((e) => e.type);
    expect(types).toEqual(['issue.created', 'issue.archived', 'issue.restored']);
  });

  it('delete follows the policy and is audited', async () => {
    const mine = await createIssue(t, f.orgId, f.member, { teamId: team.id, title: 'mine' });
    const theirs = await createIssue(t, f.orgId, f.owner, { teamId: team.id, title: 'theirs' });
    expectError(await api().as(f.member).delete(`${url}/${theirs.id}`), 403);
    expectError(await api().as(f.viewer).delete(`${url}/${mine.id}`), 403);
    expect((await api().as(f.member).delete(`${url}/${mine.id}`)).statusCode).toBe(204);
    expectError(await api().as(f.member).get(`${url}/${mine.id}`), 404);
    const [audit] = await t.ctx.db
      .select()
      .from(schema.auditLogs)
      .where(
        and(eq(schema.auditLogs.action, 'issue.deleted'), eq(schema.auditLogs.targetId, mine.id)),
      );
    expect(audit).toBeDefined();
    expect((await outboxEvents(t, mine.id)).map((e) => e.type)).toContain('issue.deleted');
    expect((await api().as(f.admin).delete(`${url}/${theirs.id}`)).statusCode).toBe(204);
  });

  it('duplicates into the same team with a new number and default state', async () => {
    const label = await createLabel(t, f.orgId);
    const src = await createIssue(t, f.orgId, f.member, {
      teamId: team.id,
      title: 'Original',
      labelIds: [label],
      priority: 3,
      stateId: team.states.done,
      description: doc('copy me'),
    });
    const res = await api().as(f.member).post(`${url}/${src.id}/duplicate`, { title: 'Copy' });
    expect(res.statusCode).toBe(201);
    const copy = issuesContract.issueSchema.parse(res.json().data);
    expect(copy.id).not.toBe(src.id);
    expect(copy.number).toBeGreaterThan(src.number);
    expect(copy.title).toBe('Copy');
    expect(copy.state.type).toBe('backlog');
    expect(copy.priority).toBe(3);
    expect(copy.labels.map((l) => l.id)).toEqual([label]);
    expect(copy.description).toEqual(doc('copy me'));
    expectError(await api().as(f.viewer).post(`${url}/${src.id}/duplicate`, {}), 403);
  });
});

describe('team moves', () => {
  it('moves an issue: new number, mapped state, team labels dropped, org labels kept', async () => {
    const target = await createTeam(t, f.orgId, { members: [{ id: f.member.id }] });
    const orgLabel = await createLabel(t, f.orgId);
    const sourceLabel = await createLabel(t, f.orgId, { teamId: team.id });
    const issue = await createIssue(t, f.orgId, f.member, {
      teamId: team.id,
      title: 'Mover',
      stateId: team.states.inReview,
      labelIds: [orgLabel, sourceLabel],
      assigneeId: f.member.id,
    });
    const res = await api()
      .as(f.member)
      .patch(`${url}/${issue.id}`, { teamId: target.id, version: issue.version });
    expect(res.statusCode).toBe(200);
    const moved = res.json().data;
    expect(moved.team.id).toBe(target.id);
    expect(moved.identifier).toBe(`${target.key}-1`);
    expect(moved.state).toMatchObject({ id: target.states.inProgress, type: 'started' });
    expect(moved.labels.map((l: { id: string }) => l.id)).toEqual([orgLabel]);
    expect(moved.assignee.id).toBe(f.member.id);
    // The former identifier keeps resolving to the moved issue (links, notifications, commits).
    expect((await api().as(f.member).get(`${url}/${issue.identifier}`)).json().data).toMatchObject({
      id: issue.id,
      identifier: `${target.key}-1`,
    });
    expect((await api().as(f.member).get(`${url}/${target.key}-1`)).json().data.id).toBe(issue.id);
    const ev = (await outboxEvents(t, issue.id)).at(-1)!;
    expect(ev.payload).toMatchObject({
      changedFields: expect.arrayContaining(['teamId', 'stateId', 'labelIds']),
      previous: { teamId: team.id },
      issue: { teamId: target.id, identifier: `${target.key}-1` },
    });
  });

  it('requires create permission in the target team and valid target state', async () => {
    const privateTeam = await createTeam(t, f.orgId, { visibility: 'private' });
    const archived = await createTeam(t, f.orgId, { archived: true });
    const target = await createTeam(t, f.orgId);
    const issue = await createIssue(t, f.orgId, f.member, { teamId: team.id, title: 'Stay' });
    expectError(
      await api().as(f.member).patch(`${url}/${issue.id}`, { teamId: privateTeam.id }),
      404,
    );
    expectError(await api().as(f.member).patch(`${url}/${issue.id}`, { teamId: archived.id }), 422);
    expectError(
      await api()
        .as(f.member)
        .patch(`${url}/${issue.id}`, { teamId: target.id, stateId: team.states.todo }),
      400,
    );
    const ok = await api()
      .as(f.member)
      .patch(`${url}/${issue.id}`, { teamId: target.id, stateId: target.states.done });
    expect(ok.json().data.state.id).toBe(target.states.done);
  });

  it('unassigns an assignee who cannot access the target team', async () => {
    const privateTeam = await createTeam(t, f.orgId, {
      visibility: 'private',
      members: [{ id: f.member.id }],
    });
    const issue = await createIssue(t, f.orgId, f.member, {
      teamId: team.id,
      title: 'Private move',
      assigneeId: f.admin.id,
    });
    const viewerAssigned = await createIssue(t, f.orgId, f.member, {
      teamId: team.id,
      title: 'Viewer assigned',
      assigneeId: f.viewer.id,
    });
    expect(
      (await api().as(f.member).patch(`${url}/${issue.id}`, { teamId: privateTeam.id })).json().data
        .assignee.id,
    ).toBe(f.admin.id);
    const moved = await api()
      .as(f.member)
      .patch(`${url}/${viewerAssigned.id}`, { teamId: privateTeam.id });
    expect(moved.json().data.assignee).toBeNull();
  });
});
