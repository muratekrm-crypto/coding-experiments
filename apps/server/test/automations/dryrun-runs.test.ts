import { beforeAll, describe, expect, it } from 'vitest';
import { automationsContract } from '@nexus/shared/contracts';
import { RecordingRealtimePublisher } from '../../src/realtime/publisher';
import { apiClient, createTestApp, type TestApp } from '../helpers/app';
import { createOrgFixture, type OrgFixture } from '../helpers/fixtures';
import { createIssue, createLabel, createTeam, type TeamFixture } from '../issues/helpers';
import {
  automationsUrl,
  createAutomation,
  issueRow,
  outboxDrainer,
  sideEffectCounts,
} from './helpers';

let t: TestApp;
let f: OrgFixture;
let tm: TeamFixture;
let realtime: RecordingRealtimePublisher;
const api = () => apiClient(t.app);

beforeAll(async () => {
  realtime = new RecordingRealtimePublisher();
  t = await createTestApp({ overrides: { realtime } });
  f = await createOrgFixture(t, 'Automation Dry Run');
  tm = await createTeam(t, f.orgId, {
    members: [
      { id: f.member.id, role: 'lead' },
      { id: f.admin.id, role: 'member' },
    ],
  });
});

const testUrl = (id: string) => `${automationsUrl(f.orgId)}/${id}/test`;

describe('dry run (POST /automations/:id/test)', () => {
  it('explains conditions and simulates every action without any side effect', async () => {
    const label = await createLabel(t, f.orgId, { teamId: tm.id });
    const rule = await createAutomation(t, f, {
      teamId: tm.id,
      rule: {
        trigger: 'issue.updated',
        conditions: [
          { field: 'stateType', op: 'changed_to', value: 'completed' },
          { field: 'priority', op: 'eq', value: 2 },
        ],
        actions: [
          { type: 'set_priority', priority: 2 },
          { type: 'add_label', labelId: label },
          { type: 'assign', assignee: 'team_lead' },
          { type: 'add_comment', body: 'Closed by automation' },
          { type: 'notify_watchers' },
        ],
      },
    });
    const issue = await createIssue(t, f.orgId, f.admin, {
      teamId: tm.id,
      title: 'Dry',
      priority: 2,
      stateId: tm.states.done,
    });
    const issueBefore = await issueRow(t, issue.id);
    const counts = await sideEffectCounts(t, f.orgId);
    const published = realtime.published.length;

    const res = await api()
      .as(f.admin)
      .post(testUrl(rule.id), {
        issue: issue.identifier,
        previous: { stateId: tm.states.inProgress },
      });
    expect(res.statusCode, res.body).toBe(200);
    const result = automationsContract.automationTestResultSchema.parse(res.json().data);
    expect(result).toMatchObject({
      wouldRun: true,
      conditionsMatch: true,
      inScope: true,
      trigger: 'issue.updated',
      issue: { id: issue.id, identifier: issue.identifier, title: 'Dry', teamId: tm.id },
    });
    expect(result.conditions).toEqual([
      {
        index: 0,
        field: 'stateType',
        op: 'changed_to',
        value: 'completed',
        result: true,
        actual: 'completed',
        previous: 'started',
      },
      { index: 1, field: 'priority', op: 'eq', value: 2, result: true, actual: 2, previous: 2 },
    ]);
    expect(result.actions.map((a) => [a.type, a.status, a.details])).toEqual([
      ['set_priority', 'would_noop', { priority: 2 }],
      ['add_label', 'would_succeed', { labelId: label }],
      ['assign', 'would_succeed', { assigneeId: f.member.id }],
      ['add_comment', 'would_succeed', {}],
      // Simulated in order: the creator (admin) watches, and the assignment above subscribed the
      // new assignee (member) earlier in the same simulated transaction.
      ['notify_watchers', 'would_succeed', { recipients: 2 }],
    ]);

    // Nothing happened.
    expect(await sideEffectCounts(t, f.orgId)).toEqual(counts);
    expect(await issueRow(t, issue.id)).toEqual(issueBefore);
    expect(realtime.published.length).toBe(published);
  });

  it('reports conditions that do not match and actions that would fail', async () => {
    const lonely = await createTeam(t, f.orgId); // no lead
    const rule = await createAutomation(t, f, {
      teamId: lonely.id,
      rule: {
        trigger: 'issue.updated',
        conditions: [{ field: 'priority', op: 'changed_to', value: 1 }],
        actions: [
          { type: 'assign', assignee: 'team_lead' },
          { type: 'set_state', stateId: lonely.states.done },
        ],
      },
    });
    const issue = await createIssue(t, f.orgId, f.owner, { teamId: lonely.id, title: 'x' });
    const res = await api().as(f.admin).post(testUrl(rule.id), { issue: issue.id });
    expect(res.statusCode, res.body).toBe(200);
    const result = res.json().data as automationsContract.AutomationTestResult;
    // Without `previous` nothing changed: changed_to cannot match.
    expect(result.wouldRun).toBe(false);
    expect(result.conditions[0]).toMatchObject({ result: false, actual: 0, previous: 0 });
    expect(result.actions.map((a) => [a.status, a.code])).toEqual([
      ['would_fail', 'team_has_no_lead'],
      // Each action is simulated independently of earlier failures.
      ['would_succeed', null],
    ]);
    expect((await issueRow(t, issue.id)).stateId).not.toBe(lonely.states.done);
  });

  it('flags issues outside the rule scope', async () => {
    const other = await createTeam(t, f.orgId);
    const rule = await createAutomation(t, f, {
      teamId: tm.id,
      rule: { trigger: 'issue.created', actions: [{ type: 'set_priority', priority: 1 }] },
    });
    const issue = await createIssue(t, f.orgId, f.owner, { teamId: other.id, title: 'other' });
    const res = await api().as(f.admin).post(testUrl(rule.id), { issue: issue.id });
    expect(res.json().data).toMatchObject({
      wouldRun: false,
      conditionsMatch: true,
      inScope: false,
    });
    expect(res.json().data.actions[0]).toMatchObject({
      status: 'would_fail',
      code: 'out_of_scope',
    });
  });

  it('requires managing the rule and reading the issue', async () => {
    const rule = await createAutomation(t, f, {
      teamId: tm.id,
      rule: { trigger: 'issue.created', actions: [{ type: 'set_priority', priority: 1 }] },
    });
    const orgWide = await createAutomation(t, f, {
      rule: { trigger: 'issue.created', actions: [{ type: 'set_priority', priority: 1 }] },
    });
    const issue = await createIssue(t, f.orgId, f.owner, { teamId: tm.id, title: 'authz' });
    const secret = await createTeam(t, f.orgId, { visibility: 'private' });
    const hidden = await createIssue(t, f.orgId, f.owner, { teamId: secret.id, title: 'hidden' });

    // Team lead (member) may test the team rule…
    expect((await api().as(f.member).post(testUrl(rule.id), { issue: issue.id })).statusCode).toBe(
      200,
    );
    // …but not against an issue they cannot read (404), nor test an org-wide rule (403).
    expect(
      (await api().as(f.member).post(testUrl(rule.id), { issue: hidden.identifier })).statusCode,
    ).toBe(404);
    expect(
      (await api().as(f.member).post(testUrl(orgWide.id), { issue: issue.id })).statusCode,
    ).toBe(403);
    // Viewers read the public team (403); guests are not team members, so the rule is hidden.
    expect((await api().as(f.viewer).post(testUrl(rule.id), { issue: issue.id })).statusCode).toBe(
      403,
    );
    expect((await api().as(f.guest).post(testUrl(rule.id), { issue: issue.id })).statusCode).toBe(
      404,
    );
    expect(
      (await api().as(f.outsider).post(testUrl(rule.id), { issue: issue.id })).statusCode,
    ).toBe(404);
    // Validation.
    expect((await api().as(f.admin).post(testUrl(rule.id), {})).statusCode).toBe(400);
    const onUpdate = await createAutomation(t, f, {
      teamId: tm.id,
      rule: {
        trigger: 'issue.updated',
        conditions: [{ field: 'stateId', op: 'changed' }],
        actions: [{ type: 'set_priority', priority: 1 }],
      },
    });
    const unknownState = await api()
      .as(f.admin)
      .post(testUrl(onUpdate.id), { issue: issue.id, previous: { stateId: crypto.randomUUID() } });
    expect(unknownState.statusCode).toBe(400);
    expect(unknownState.json().error.details.issues[0].path).toBe('body.previous.stateId');
    expect((await api().as(f.admin).post(testUrl(rule.id), { issue: 'NOPE-1' })).statusCode).toBe(
      404,
    );
  });
});

describe('run history (GET /automations/:id/runs)', () => {
  it('pages newest first, filters by status and hides issues the viewer cannot read', async () => {
    const led = await createTeam(t, f.orgId, { members: [{ id: f.member.id, role: 'lead' }] });
    const secret = await createTeam(t, f.orgId, { visibility: 'private' }); // no lead
    const rule = await createAutomation(t, f, {
      rule: {
        trigger: 'issue.created',
        conditions: [{ field: 'title', op: 'contains', value: 'run' }],
        actions: [{ type: 'assign', assignee: 'team_lead' }],
      },
    });
    const visible: string[] = [];
    for (let i = 0; i < 3; i++)
      visible.push(
        (await createIssue(t, f.orgId, f.owner, { teamId: led.id, title: `run ${i}` })).id,
      );
    const hidden = await createIssue(t, f.orgId, f.owner, { teamId: secret.id, title: 'run x' });
    await createIssue(t, f.orgId, f.owner, { teamId: led.id, title: 'no match' });
    await outboxDrainer(t)(f.orgId);

    const base = `${automationsUrl(f.orgId)}/${rule.id}/runs`;
    const all: automationsContract.AutomationRun[] = [];
    let cursor: string | null = null;
    do {
      const res = await api()
        .as(f.admin)
        .get(`${base}?limit=2${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`);
      expect(res.statusCode, res.body).toBe(200);
      all.push(...automationsContract.automationRunSchema.array().parse(res.json().data));
      cursor = res.json().pageInfo.nextCursor;
    } while (cursor);
    expect(all.map((r) => r.entityId)).toEqual([hidden.id, ...[...visible].reverse()]);
    expect(all.map((r) => r.status)).toEqual(['failed', 'succeeded', 'succeeded', 'succeeded']);
    expect(all[0]).toMatchObject({
      issue: { id: hidden.id, title: 'run x' },
      reason: 'action_failed',
      eventType: 'issue.created',
      actions: [{ type: 'assign', status: 'failed', code: 'team_has_no_lead' }],
    });

    const failed = await api().as(f.admin).get(`${base}?status=failed,skipped`);
    expect(failed.json().data.map((r: { entityId: string }) => r.entityId)).toEqual([hidden.id]);
    expect((await api().as(f.admin).get(`${base}?status=bogus`)).statusCode).toBe(400);

    // A member sees the run but not the private team's issue.
    const asMember = await api().as(f.member).get(base);
    expect(asMember.statusCode).toBe(200);
    const runs = asMember.json().data as automationsContract.AutomationRun[];
    expect(runs[0]).toMatchObject({ issue: null, entityId: null, status: 'failed' });
    expect(runs[1]!.issue).toMatchObject({ id: visible[2] });
    expect(JSON.stringify(asMember.json())).not.toContain('run x');
  });
});
