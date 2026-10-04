import { and, eq } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';
import { automationsContract } from '@nexus/shared/contracts';
import { schema } from '@nexus/db';
import { apiClient, createTestApp, type TestApp, type TestUser } from '../helpers/app';
import { createOrgFixture, type OrgFixture } from '../helpers/fixtures';
import {
  createIssue,
  createLabel,
  createProject,
  createTeam,
  defaultTeam,
  type TeamFixture,
} from '../issues/helpers';
import { automationsUrl, createAutomation, outboxDrainer, runsOf } from './helpers';

let t: TestApp;
let f: OrgFixture;
let g: OrgFixture;
let team: TeamFixture;
/** Public team led by the org member (team-scoped rules are theirs to manage). */
let ledTeam: TeamFixture;
/** Private team the member does not belong to. */
let privateTeam: TeamFixture;
const api = () => apiClient(t.app);

const simpleRule = {
  trigger: 'issue.updated',
  conditions: [{ field: 'priority', op: 'changed_to', value: 1 }],
  actions: [{ type: 'notify_watchers' }],
};

beforeAll(async () => {
  t = await createTestApp();
  [f, g] = await Promise.all([
    createOrgFixture(t, 'Automations CRUD'),
    createOrgFixture(t, 'Automations Other'),
  ]);
  team = await defaultTeam(t, f);
  ledTeam = await createTeam(t, f.orgId, { members: [{ id: f.member.id, role: 'lead' }] });
  privateTeam = await createTeam(t, f.orgId, { visibility: 'private' });
});

const url = (fx: OrgFixture = f) => automationsUrl(fx.orgId);
const one = (id: string, fx: OrgFixture = f) => `${url(fx)}/${id}`;

function issuesOf(res: { json: () => any }): Array<{ path: string; message: string }> {
  return res.json().error?.details?.issues ?? [];
}

describe('create', () => {
  it('creates an org-wide automation with defaults and an audit record', async () => {
    const res = await api().as(f.admin).post(url(), {
      name: '  Urgent → notify  ',
      description: 'Ping watchers\non urgent issues',
      rule: simpleRule,
    });
    expect(res.statusCode, res.body).toBe(201);
    const created = automationsContract.automationSchema.parse(res.json().data);
    expect(created).toMatchObject({
      name: 'Urgent → notify',
      description: 'Ping watchers\non urgent issues',
      enabled: true,
      teamId: null,
      rule: { ...simpleRule, match: 'all' },
      createdBy: { id: f.admin.id },
      lastRunAt: null,
      runCount: 0,
      failureCount: 0,
      consecutiveFailures: 0,
      disabledReason: null,
      version: 1,
    });
    const [audit] = await t.ctx.db
      .select()
      .from(schema.auditLogs)
      .where(
        and(
          eq(schema.auditLogs.targetId, created.id),
          eq(schema.auditLogs.action, 'automation.created'),
        ),
      );
    expect(audit).toMatchObject({ actorType: 'user', actorUserId: f.admin.id });
    expect(audit!.metadata).toMatchObject({
      name: 'Urgent → notify',
      trigger: 'issue.updated',
      actions: ['notify_watchers'],
    });
  });

  it('strips values from valueless operators', async () => {
    const created = await createAutomation(t, f, {
      rule: {
        trigger: 'issue.updated',
        conditions: [{ field: 'assigneeId', op: 'is_empty', value: null }],
        actions: [{ type: 'notify_watchers' }],
      },
    });
    expect(created.rule.conditions).toEqual([{ field: 'assigneeId', op: 'is_empty' }]);
  });

  it.each([
    ['unknown trigger', { trigger: 'issue.exploded', actions: [{ type: 'notify_watchers' }] }],
    ['no actions', { trigger: 'issue.created', actions: [] }],
    [
      'too many actions',
      { trigger: 'issue.created', actions: Array(11).fill({ type: 'notify_watchers' }) },
    ],
    ['unknown action', { trigger: 'issue.created', actions: [{ type: 'delete_issue' }] }],
    [
      'operator not available for the field',
      {
        trigger: 'issue.created',
        conditions: [{ field: 'labelIds', op: 'eq', value: 'x' }],
        actions: [{ type: 'notify_watchers' }],
      },
    ],
    [
      'transition operator on a creation',
      {
        trigger: 'issue.created',
        conditions: [{ field: 'priority', op: 'changed' }],
        actions: [{ type: 'notify_watchers' }],
      },
    ],
    [
      'missing value',
      {
        trigger: 'issue.updated',
        conditions: [{ field: 'priority', op: 'eq' }],
        actions: [{ type: 'notify_watchers' }],
      },
    ],
    [
      'wrong value type',
      {
        trigger: 'issue.updated',
        conditions: [{ field: 'priority', op: 'eq', value: 'urgent' }],
        actions: [{ type: 'notify_watchers' }],
      },
    ],
    [
      'unknown state type',
      {
        trigger: 'issue.updated',
        conditions: [{ field: 'stateType', op: 'changed_to', value: 'done' }],
        actions: [{ type: 'notify_watchers' }],
      },
    ],
    [
      'in without an array',
      {
        trigger: 'issue.updated',
        conditions: [{ field: 'priority', op: 'in', value: 1 }],
        actions: [{ type: 'notify_watchers' }],
      },
    ],
    [
      'extra field in an action',
      { trigger: 'issue.created', actions: [{ type: 'set_priority', priority: 1, force: true }] },
    ],
  ])('rejects an invalid rule: %s', async (_label, rule) => {
    const res = await api().as(f.admin).post(url(), { name: 'x', rule });
    expect(res.statusCode, res.body).toBe(400);
    expect(res.json().error.code).toBe('validation_error');
  });

  it.each([
    ['missing name', { rule: simpleRule }],
    ['unknown field', { name: 'x', rule: simpleRule, runCount: 5 }],
    ['description too long', { name: 'x', rule: simpleRule, description: 'x'.repeat(1001) }],
  ])('rejects an invalid body: %s', async (_label, body) => {
    const res = await api().as(f.admin).post(url(), body);
    expect(res.statusCode).toBe(400);
  });

  it('checks every referenced id against the org and the team scope (400 with paths)', async () => {
    const otherTeam = await createTeam(t, f.orgId);
    const otherTeamLabel = await createLabel(t, f.orgId, { teamId: otherTeam.id });
    const teamLabel = await createLabel(t, f.orgId, { teamId: ledTeam.id });
    const foreignLabel = await createLabel(t, g.orgId);
    const foreignProject = await createProject(t, g.orgId);
    const res = await api()
      .as(f.admin)
      .post(url(), {
        name: 'refs',
        teamId: ledTeam.id,
        rule: {
          trigger: 'issue.updated',
          conditions: [
            { field: 'stateId', op: 'changed_to', value: otherTeam.states.done },
            { field: 'teamId', op: 'eq', value: otherTeam.id },
            { field: 'assigneeId', op: 'in', value: [f.member.id, g.member.id] },
          ],
          actions: [
            { type: 'set_state', stateId: otherTeam.states.done },
            { type: 'add_label', labelId: otherTeamLabel },
            { type: 'add_label', labelId: foreignLabel },
            { type: 'add_label', labelId: teamLabel },
            { type: 'move_to_project', projectId: foreignProject.id },
            { type: 'notify_users', userIds: [f.viewer.id, f.outsider.id] },
            { type: 'assign', assignee: f.guest.id },
          ],
        },
      });
    expect(res.statusCode, res.body).toBe(400);
    const paths = issuesOf(res).map((i) => i.path);
    expect(paths.sort()).toEqual(
      [
        'body.rule.conditions.0.value',
        'body.rule.conditions.1.value',
        'body.rule.conditions.2.value.1',
        'body.rule.actions.0.stateId',
        'body.rule.actions.1.labelId',
        'body.rule.actions.2.labelId',
        'body.rule.actions.4.projectId',
        'body.rule.actions.5.userIds.1',
        'body.rule.actions.6.assignee',
      ].sort(),
    );
    expect(JSON.stringify(res.json())).not.toContain(g.orgId);
  });

  it('org-wide rules cannot set states or add team labels', async () => {
    const teamLabel = await createLabel(t, f.orgId, { teamId: team.id });
    const archived = await createLabel(t, f.orgId, { archived: true });
    const res = await api()
      .as(f.admin)
      .post(url(), {
        name: 'org-wide',
        rule: {
          trigger: 'issue.created',
          actions: [
            { type: 'set_state', stateId: team.states.done },
            { type: 'add_label', labelId: teamLabel },
            { type: 'add_label', labelId: archived },
            { type: 'remove_label', labelId: teamLabel },
          ],
        },
      });
    expect(res.statusCode).toBe(400);
    expect(issuesOf(res).map((i) => i.path)).toEqual([
      'body.rule.actions.0.stateId',
      'body.rule.actions.1.labelId',
      'body.rule.actions.2.labelId',
    ]);
    expect(issuesOf(res)[0]!.message).toMatch(/team-scoped/);
  });

  it('a team from another organization is 404', async () => {
    const gTeam = await defaultTeam(t, g);
    const res = await api()
      .as(f.admin)
      .post(url(), { name: 'x', teamId: gTeam.id, rule: simpleRule });
    expect(res.statusCode).toBe(404);
  });

  it('rejects rules of an archived team (422)', async () => {
    const archivedTeam = await createTeam(t, f.orgId, { archived: true });
    const res = await api()
      .as(f.admin)
      .post(url(), { name: 'x', teamId: archivedTeam.id, rule: simpleRule });
    expect(res.statusCode).toBe(422);
  });
});

describe('authorization', () => {
  const roles = ['owner', 'admin', 'member', 'guest', 'viewer', 'none'] as const;
  const status = (res: { statusCode: number }) => res.statusCode;

  it('org-wide rules: owners/admins manage, members read, guests/viewers 403, outsiders 404', async () => {
    const rule = await createAutomation(t, f, { rule: simpleRule });
    const expected = {
      owner: { create: 201, read: 200, update: 200, del: 204 },
      admin: { create: 201, read: 200, update: 200, del: 204 },
      member: { create: 403, read: 200, update: 403, del: 403 },
      guest: { create: 403, read: 403, update: 403, del: 403 },
      viewer: { create: 403, read: 403, update: 403, del: 403 },
      none: { create: 404, read: 404, update: 404, del: 404 },
    };
    for (const role of roles) {
      const user = f.byRole[role];
      const target = await createAutomation(t, f, { rule: simpleRule });
      const got = {
        create: status(await api().as(user).post(url(), { name: role, rule: simpleRule })),
        read: status(await api().as(user).get(one(rule.id))),
        update: status(await api().as(user).patch(one(target.id), { name: 'renamed' })),
        del: status(await api().as(user).delete(one(target.id))),
      };
      expect(got, role).toEqual(expected[role]);
      expect(status(await api().as(user).get(url())), role).toBe(expected[role].read);
      expect(
        status(
          await api()
            .as(user)
            .get(`${one(rule.id)}/runs`),
        ),
        role,
      ).toBe(expected[role].read);
    }
  });

  it('team-scoped rules: the team lead (a member) manages them; other members only read', async () => {
    const created = await createAutomation(
      t,
      f,
      { teamId: ledTeam.id, rule: simpleRule },
      f.member,
    );
    expect(created.createdBy?.id).toBe(f.member.id);
    const patch = await api().as(f.member).patch(one(created.id), { name: 'mine' });
    expect(patch.statusCode, patch.body).toBe(200);

    // Not lead of the default team: cannot create or manage its rules.
    const notLead = await api()
      .as(f.member)
      .post(url(), { name: 'x', teamId: team.id, rule: simpleRule });
    expect(notLead.statusCode).toBe(403);
    const adminRule = await createAutomation(t, f, { teamId: team.id, rule: simpleRule });
    expect((await api().as(f.member).get(one(adminRule.id))).statusCode).toBe(200);
    expect((await api().as(f.member).delete(one(adminRule.id))).statusCode).toBe(403);
    // A lead cannot widen a rule to org-wide scope: the scope is immutable.
    const widen = await api().as(f.member).patch(one(created.id), { teamId: null });
    expect(widen.statusCode).toBe(400);
  });

  it('rules of a private team are invisible to members who cannot read it (404, not listed)', async () => {
    const hidden = await createAutomation(t, f, { teamId: privateTeam.id, rule: simpleRule });
    expect((await api().as(f.member).get(one(hidden.id))).statusCode).toBe(404);
    expect((await api().as(f.member).patch(one(hidden.id), { name: 'x' })).statusCode).toBe(404);
    expect(
      (
        await api()
          .as(f.member)
          .get(`${one(hidden.id)}/runs`)
      ).statusCode,
    ).toBe(404);
    const list = await api().as(f.member).get(`${url()}?limit=100`);
    expect(list.json().data.map((a: { id: string }) => a.id)).not.toContain(hidden.id);
    const adminList = await api().as(f.admin).get(`${url()}?teamId=${privateTeam.id}`);
    expect(adminList.json().data.map((a: { id: string }) => a.id)).toContain(hidden.id);
  });

  it('cross-tenant ids are 404 on every endpoint (IDOR)', async () => {
    const theirs = await createAutomation(t, g, { rule: simpleRule });
    const issue = await createIssue(t, f.orgId, f.owner, { teamId: team.id, title: 'mine' });
    for (const res of [
      await api().as(f.admin).get(one(theirs.id)),
      await api().as(f.admin).patch(one(theirs.id), { name: 'pwned' }),
      await api().as(f.admin).delete(one(theirs.id)),
      await api()
        .as(f.admin)
        .post(`${one(theirs.id)}/enable`),
      await api()
        .as(f.admin)
        .post(`${one(theirs.id)}/disable`),
      await api()
        .as(f.admin)
        .get(`${one(theirs.id)}/runs`),
      await api()
        .as(f.admin)
        .post(`${one(theirs.id)}/test`, { issue: issue.id }),
    ])
      expect(res.statusCode).toBe(404);
    const [row] = await t.ctx.db
      .select()
      .from(schema.automations)
      .where(eq(schema.automations.id, theirs.id));
    expect(row!.name).toBe('Rule');
    // Their org's id with our rule id is 404 too.
    const ours = await createAutomation(t, f, { rule: simpleRule });
    expect((await api().as(g.admin).get(one(ours.id, g))).statusCode).toBe(404);
  });

  it('API keys: the read scope lists, managing needs the admin scope', async () => {
    const keyRes = await api()
      .as(f.admin)
      .post(`/api/v1/orgs/${f.orgId}/api-keys`, { name: 'auto', scopes: ['read', 'issues:write'] });
    expect(keyRes.statusCode, keyRes.body).toBe(201);
    const key = { accessToken: keyRes.json().data.key as string } as TestUser;
    expect((await api().as(key).get(url())).statusCode).toBe(200);
    const create = await api().as(key).post(url(), { name: 'k', rule: simpleRule });
    expect(create.statusCode).toBe(403);
  });
});

describe('update, enable/disable, delete', () => {
  it('updates name, description and rule; bumps the version; audits the fields', async () => {
    const rule = await createAutomation(t, f, { rule: simpleRule });
    const res = await api()
      .as(f.admin)
      .patch(one(rule.id), {
        name: 'Renamed',
        description: null,
        version: 1,
        rule: { trigger: 'issue.created', actions: [{ type: 'set_priority', priority: 2 }] },
      });
    expect(res.statusCode, res.body).toBe(200);
    expect(res.json().data).toMatchObject({
      name: 'Renamed',
      description: null,
      version: 2,
      rule: { trigger: 'issue.created', match: 'all', conditions: [] },
    });
    const [audit] = await t.ctx.db
      .select()
      .from(schema.auditLogs)
      .where(
        and(
          eq(schema.auditLogs.targetId, rule.id),
          eq(schema.auditLogs.action, 'automation.updated'),
        ),
      );
    expect((audit!.metadata as { fields: string[] }).fields.sort()).toEqual(
      ['description', 'name', 'rule'].sort(),
    );
  });

  it('stale versions get 409 version_conflict with the current automation', async () => {
    const rule = await createAutomation(t, f, { rule: simpleRule });
    await api().as(f.admin).patch(one(rule.id), { name: 'first', version: 1 });
    const res = await api().as(f.owner).patch(one(rule.id), { name: 'second', version: 1 });
    expect(res.statusCode).toBe(409);
    expect(res.json().error.code).toBe('version_conflict');
    expect(res.json().error.details.current).toMatchObject({ name: 'first', version: 2 });
  });

  it('validates references of an updated rule against the existing scope', async () => {
    const scoped = await createAutomation(t, f, { teamId: ledTeam.id, rule: simpleRule });
    const res = await api()
      .as(f.admin)
      .patch(one(scoped.id), {
        rule: {
          trigger: 'issue.created',
          actions: [{ type: 'set_state', stateId: team.states.done }],
        },
      });
    expect(res.statusCode).toBe(400);
    expect(issuesOf(res)[0]!.path).toBe('body.rule.actions.0.stateId');
    expect(
      (
        await api()
          .as(f.admin)
          .patch(one(scoped.id), {
            rule: {
              trigger: 'issue.created',
              actions: [{ type: 'set_state', stateId: ledTeam.states.done }],
            },
          })
      ).statusCode,
    ).toBe(200);
  });

  it('rejects empty updates', async () => {
    const rule = await createAutomation(t, f, { rule: simpleRule });
    expect((await api().as(f.admin).patch(one(rule.id), {})).statusCode).toBe(400);
    expect((await api().as(f.admin).patch(one(rule.id), { version: 1 })).statusCode).toBe(400);
  });

  it('enable / disable endpoints toggle the rule and are audited as such', async () => {
    const rule = await createAutomation(t, f, { rule: simpleRule });
    const off = await api()
      .as(f.admin)
      .post(`${one(rule.id)}/disable`);
    expect(off.statusCode, off.body).toBe(200);
    expect(off.json().data).toMatchObject({ enabled: false, disabledReason: null });
    const on = await api()
      .as(f.admin)
      .post(`${one(rule.id)}/enable`);
    expect(on.json().data.enabled).toBe(true);
    const actions = await t.ctx.db
      .select({ action: schema.auditLogs.action })
      .from(schema.auditLogs)
      .where(eq(schema.auditLogs.targetId, rule.id));
    expect(actions.map((a) => a.action).sort()).toEqual(
      ['automation.created', 'automation.disabled', 'automation.enabled'].sort(),
    );
    expect(
      (
        await api()
          .as(f.member)
          .post(`${one(rule.id)}/disable`)
      ).statusCode,
    ).toBe(403);
  });

  it('deletes the rule with its runs (audited)', async () => {
    const tm = await createTeam(t, f.orgId);
    const rule = await createAutomation(t, f, {
      teamId: tm.id,
      rule: { trigger: 'issue.created', actions: [{ type: 'set_priority', priority: 1 }] },
    });
    await createIssue(t, f.orgId, f.owner, { teamId: tm.id, title: 'run me' });
    await outboxDrainer(t)(f.orgId);
    expect(await runsOf(t, rule.id)).toHaveLength(1);
    const res = await api().as(f.admin).delete(one(rule.id));
    expect(res.statusCode).toBe(204);
    expect(await runsOf(t, rule.id)).toHaveLength(0);
    expect((await api().as(f.admin).get(one(rule.id))).statusCode).toBe(404);
    const [audit] = await t.ctx.db
      .select()
      .from(schema.auditLogs)
      .where(
        and(
          eq(schema.auditLogs.targetId, rule.id),
          eq(schema.auditLogs.action, 'automation.deleted'),
        ),
      );
    expect(audit).toBeDefined();
  });
});

describe('listing', () => {
  it('filters by team, scope, enabled and trigger; keyset pagination is complete', async () => {
    const h = await createOrgFixture(t, 'Automations List');
    const hTeam = await defaultTeam(t, h);
    const made: string[] = [];
    for (let i = 0; i < 5; i++)
      made.push(
        (
          await createAutomation(t, h, {
            name: `r${i}`,
            teamId: i % 2 === 0 ? hTeam.id : null,
            enabled: i !== 4,
            rule:
              i === 3
                ? { trigger: 'issue.created', actions: [{ type: 'notify_watchers' }] }
                : simpleRule,
          })
        ).id,
      );
    const ids = async (query: string) => {
      const res = await api()
        .as(h.admin)
        .get(`${url(h)}${query}`);
      expect(res.statusCode, res.body).toBe(200);
      return res.json().data.map((a: { id: string }) => a.id) as string[];
    };
    expect(await ids('')).toEqual([...made].reverse());
    expect(await ids(`?teamId=${hTeam.id}`)).toEqual([made[4], made[2], made[0]]);
    expect(await ids('?teamId=none')).toEqual([made[3], made[1]]);
    expect(await ids('?enabled=false')).toEqual([made[4]]);
    expect(await ids('?trigger=issue.created')).toEqual([made[3]]);

    const seen: string[] = [];
    let cursor: string | null = null;
    do {
      const res = await api()
        .as(h.admin)
        .get(`${url(h)}?limit=2${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`);
      const body = automationsContract.automationSchema.array().parse(res.json().data);
      seen.push(...body.map((a) => a.id));
      cursor = res.json().pageInfo.nextCursor;
    } while (cursor);
    expect(seen).toEqual([...made].reverse());
    expect(
      (
        await api()
          .as(h.admin)
          .get(`${url(h)}?limit=101`)
      ).statusCode,
    ).toBe(400);
  });
});
