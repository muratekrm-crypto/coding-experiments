import { and, asc, eq } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';
import { automationsContract, notificationsContract } from '@nexus/shared/contracts';
import { schema } from '@nexus/db';
import { RecordingRealtimePublisher } from '../../src/realtime/publisher';
import { apiClient, createTestApp, type TestApp } from '../helpers/app';
import { addTeamMember, createOrgFixture, type OrgFixture } from '../helpers/fixtures';
import {
  activitiesOf,
  createIssue,
  createLabel,
  createProject,
  createTeam,
  defaultTeam,
  issuesUrl,
  outboxEvents,
  type TeamFixture,
} from '../issues/helpers';
import {
  automationNotifications,
  automationRow,
  createAutomation,
  issueLabels,
  issueRow,
  outboxDrainer,
  runsOf,
} from './helpers';

let t: TestApp;
let f: OrgFixture;
let team: TeamFixture;
let realtime: RecordingRealtimePublisher;
let drain: (orgId: string) => Promise<number>;
const api = () => apiClient(t.app);

beforeAll(async () => {
  realtime = new RecordingRealtimePublisher();
  t = await createTestApp({ overrides: { realtime } });
  f = await createOrgFixture(t, 'Automation Engine');
  team = await defaultTeam(t, f);
  await addTeamMember(t, f.orgId, team.id, f.member.id);
  drain = outboxDrainer(t);
});

/** A fresh team per test keeps rules of different tests from seeing each other's issues. */
async function freshTeam(lead?: string) {
  return createTeam(t, f.orgId, {
    members: [{ id: f.member.id }, ...(lead ? [{ id: lead, role: 'lead' as const }] : [])],
  });
}

async function patchIssue(issueId: string, body: Record<string, unknown>, as = f.owner) {
  const res = await api()
    .as(as)
    .patch(`${issuesUrl(f.orgId)}/${issueId}`, body);
  expect(res.statusCode, res.body).toBe(200);
  return res.json().data;
}

describe('trigger → conditions → actions, end to end through the outbox', () => {
  it('WHEN status becomes Done → notify watchers (readers only, realtime after commit)', async () => {
    const tm = await freshTeam();
    const rule = await createAutomation(t, f, {
      name: 'Done → watchers',
      teamId: tm.id,
      rule: {
        trigger: 'issue.updated',
        conditions: [{ field: 'stateType', op: 'changed_to', value: 'completed' }],
        actions: [{ type: 'notify_watchers', message: 'Shipped!' }],
      },
    });
    const issue = await createIssue(t, f.orgId, f.member, { teamId: tm.id, title: 'Ship it' });
    // admin watches; the guest watches too but cannot read the team.
    for (const userId of [f.admin.id, f.guest.id])
      await t.ctx.db
        .insert(schema.issueSubscribers)
        .values({ issueId: issue.id, userId, organizationId: f.orgId })
        .onConflictDoNothing();
    await drain(f.orgId);

    // Not done yet: no run.
    await patchIssue(issue.id, { priority: 2 });
    await drain(f.orgId);
    expect(await runsOf(t, rule.id)).toHaveLength(0);

    const before = realtime.published.length;
    await patchIssue(issue.id, { stateId: tm.states.done });
    await drain(f.orgId);

    const [run] = await runsOf(t, rule.id);
    expect(run).toMatchObject({
      status: 'succeeded',
      eventType: 'issue.updated',
      entityId: issue.id,
      depth: 0,
      actionsResult: [
        { index: 0, type: 'notify_watchers', status: 'succeeded', code: null, message: null },
      ],
    });
    const notes = await automationNotifications(t, f.member.id, issue.id);
    expect(notes).toHaveLength(1);
    expect(notes[0]).toMatchObject({
      actorId: null,
      eventId: run!.id,
      data: {
        title: 'Ship it',
        identifier: issue.identifier,
        url: `/issue/${issue.identifier}`,
        excerpt: 'Shipped!',
        automationId: rule.id,
        automationName: 'Done → watchers',
      },
    });
    expect(await automationNotifications(t, f.admin.id, issue.id)).toHaveLength(1);
    expect(await automationNotifications(t, f.guest.id, issue.id)).toHaveLength(0);
    const pushes = realtime.published
      .slice(before)
      .filter((p) => p.event.type === 'notification.created');
    expect(pushes.map((p) => p.rooms[0]).sort()).toEqual(
      [`user:${f.admin.id}`, `user:${f.member.id}`].sort(),
    );
    notificationsContract.notificationSchema.parse(pushes[0]!.event.data);

    const counters = await automationRow(t, rule.id);
    expect(counters).toMatchObject({ runCount: 1, failureCount: 0, consecutiveFailures: 0 });
    expect(counters.lastRunAt).not.toBeNull();
  });

  it('WHEN priority becomes Urgent → assign the team lead (activity + causal event as the automation)', async () => {
    const tm = await freshTeam(f.admin.id);
    const rule = await createAutomation(t, f, {
      teamId: tm.id,
      rule: {
        trigger: 'issue.updated',
        conditions: [{ field: 'priority', op: 'changed_to', value: 1 }],
        actions: [{ type: 'assign', assignee: 'team_lead' }],
      },
    });
    const issue = await createIssue(t, f.orgId, f.member, { teamId: tm.id, title: 'Outage' });
    await patchIssue(issue.id, { priority: 1 }, f.member);
    await drain(f.orgId);

    expect((await issueRow(t, issue.id)).assigneeId).toBe(f.admin.id);
    const activity = (await activitiesOf(t, issue.id)).at(-1)!;
    expect(activity).toMatchObject({ actorType: 'automation', actorId: null, action: 'updated' });
    expect(activity.changes).toMatchObject({ assignee: { from: null, to: f.admin.id } });

    const events = await outboxEvents(t, issue.id);
    const caused = events.at(-1)!;
    expect(caused.type).toBe('issue.updated');
    expect(caused.actor).toEqual({ type: 'automation', id: rule.id });
    expect(caused.causation).toEqual({ depth: 1, automationIds: [rule.id] });
    const [run] = await runsOf(t, rule.id);
    expect(run!.status).toBe('succeeded');
  });

  it('WHEN issue created with label X → move to project Y (other issues untouched)', async () => {
    const tm = await freshTeam();
    const label = await createLabel(t, f.orgId, { teamId: tm.id });
    const project = await createProject(t, f.orgId, { teamIds: [tm.id] });
    const rule = await createAutomation(t, f, {
      teamId: tm.id,
      rule: {
        trigger: 'issue.created',
        conditions: [{ field: 'labelIds', op: 'contains', value: label }],
        actions: [{ type: 'move_to_project', projectId: project.id }],
      },
    });
    const labelled = await createIssue(t, f.orgId, f.member, {
      teamId: tm.id,
      title: 'Labelled',
      labelIds: [label],
    });
    const plain = await createIssue(t, f.orgId, f.member, { teamId: tm.id, title: 'Plain' });
    await drain(f.orgId);
    expect((await issueRow(t, labelled.id)).projectId).toBe(project.id);
    expect((await issueRow(t, plain.id)).projectId).toBeNull();
    const runs = await runsOf(t, rule.id);
    expect(runs.map((r) => [r.entityId, r.status])).toEqual([[labelled.id, 'succeeded']]);
  });

  it('runs every action type in order in one transaction', async () => {
    const tm = await freshTeam();
    const [keep, drop] = [
      await createLabel(t, f.orgId, { teamId: tm.id }),
      await createLabel(t, f.orgId),
    ];
    const rule = await createAutomation(t, f, {
      name: 'Triage',
      teamId: tm.id,
      rule: {
        trigger: 'issue.created',
        actions: [
          { type: 'set_priority', priority: 2 },
          { type: 'set_state', stateId: tm.states.inProgress },
          { type: 'add_label', labelId: keep },
          { type: 'remove_label', labelId: drop },
          { type: 'assign', assignee: 'creator' },
          { type: 'add_comment', body: 'Triaged automatically.\nThanks!' },
          { type: 'notify_users', userIds: [f.owner.id], message: 'New issue triaged' },
          { type: 'move_to_project', projectId: null },
        ],
      },
    });
    const issue = await createIssue(t, f.orgId, f.member, {
      teamId: tm.id,
      title: 'Everything',
      labelIds: [drop],
    });
    await drain(f.orgId);

    const row = await issueRow(t, issue.id);
    expect(row).toMatchObject({
      priority: 2,
      stateId: tm.states.inProgress,
      assigneeId: f.member.id,
    });
    expect(row.startedAt).not.toBeNull();
    expect(await issueLabels(t, issue.id)).toEqual([keep]);
    const comments = await t.ctx.db
      .select()
      .from(schema.comments)
      .where(eq(schema.comments.issueId, issue.id));
    expect(comments).toHaveLength(1);
    expect(comments[0]).toMatchObject({
      authorId: null,
      bodyText: expect.stringContaining('Triaged automatically.'),
    });
    expect(await automationNotifications(t, f.owner.id, issue.id)).toHaveLength(1);

    const [run] = await runsOf(t, rule.id);
    expect(run!.status).toBe('succeeded');
    expect(run!.actionsResult.map((r) => [r.type, r.status])).toEqual([
      ['set_priority', 'succeeded'],
      ['set_state', 'succeeded'],
      ['add_label', 'succeeded'],
      ['remove_label', 'succeeded'],
      ['assign', 'succeeded'],
      ['add_comment', 'succeeded'],
      ['notify_users', 'succeeded'],
      ['move_to_project', 'noop'],
    ]);
    // The comment by the automation is visible through the API without an author.
    const list = await api()
      .as(f.member)
      .get(`${issuesUrl(f.orgId)}/${issue.id}/comments`);
    expect(list.statusCode).toBe(200);
    expect(list.json().data[0]).toMatchObject({ author: null, bodyText: expect.any(String) });
  });

  it('comment.created trigger evaluates the issue as it is now; noop actions emit nothing', async () => {
    const tm = await freshTeam();
    const rule = await createAutomation(t, f, {
      teamId: tm.id,
      rule: {
        trigger: 'comment.created',
        conditions: [{ field: 'stateType', op: 'in', value: ['backlog', 'unstarted'] }],
        actions: [
          { type: 'set_state', stateId: tm.states.inProgress },
          { type: 'set_priority', priority: 0 },
        ],
      },
    });
    const issue = await createIssue(t, f.orgId, f.member, { teamId: tm.id, title: 'Discuss' });
    await drain(f.orgId);
    const eventsBefore = (await outboxEvents(t, issue.id)).length;
    const res = await api()
      .as(f.member)
      .post(`${issuesUrl(f.orgId)}/${issue.id}/comments`, {
        body: {
          type: 'doc',
          content: [{ type: 'paragraph', content: [{ type: 'text', text: 'hi' }] }],
        },
      });
    expect(res.statusCode, res.body).toBe(201);
    await drain(f.orgId);
    expect((await issueRow(t, issue.id)).stateId).toBe(tm.states.inProgress);
    const [run] = await runsOf(t, rule.id);
    expect(run!.actionsResult.map((r) => r.status)).toEqual(['succeeded', 'noop']);
    // One issue.updated by the automation (the noop priority change emitted nothing).
    const automationEvents = (await outboxEvents(t, issue.id))
      .slice(eventsBefore)
      .filter((e) => e.actor.type === 'automation');
    expect(automationEvents.map((e) => e.type)).toEqual(['issue.updated']);
  });

  it('is scoped: never fires for another team or another organization', async () => {
    const mine = await freshTeam();
    const other = await freshTeam();
    const g = await createOrgFixture(t, 'Automation Other Org');
    const gTeam = await defaultTeam(t, g);
    const scoped = await createAutomation(t, f, {
      teamId: mine.id,
      rule: { trigger: 'issue.created', actions: [{ type: 'set_priority', priority: 4 }] },
    });
    const foreign = await createAutomation(t, g, {
      rule: { trigger: 'issue.created', actions: [{ type: 'set_priority', priority: 3 }] },
    });
    const inMine = await createIssue(t, f.orgId, f.member, { teamId: mine.id, title: 'a' });
    const inOther = await createIssue(t, f.orgId, f.member, { teamId: other.id, title: 'b' });
    await drain(f.orgId);
    await drain(g.orgId);
    expect((await issueRow(t, inMine.id)).priority).toBe(4);
    expect((await issueRow(t, inOther.id)).priority).toBe(0);
    expect((await runsOf(t, scoped.id)).map((r) => r.entityId)).toEqual([inMine.id]);
    expect(await runsOf(t, foreign.id)).toHaveLength(0);
    // And the other org's rule does fire for its own issues.
    const theirs = await createIssue(t, g.orgId, g.owner, { teamId: gTeam.id, title: 'c' });
    await drain(g.orgId);
    expect((await issueRow(t, theirs.id)).priority).toBe(3);
  });

  it('skips an issue that left the rule team before the run (out_of_scope)', async () => {
    const mine = await freshTeam();
    const other = await freshTeam();
    const rule = await createAutomation(t, f, {
      teamId: mine.id,
      rule: { trigger: 'issue.created', actions: [{ type: 'set_priority', priority: 1 }] },
    });
    const issue = await createIssue(t, f.orgId, f.member, { teamId: mine.id, title: 'mover' });
    await patchIssue(issue.id, { teamId: other.id });
    await drain(f.orgId);
    const [run] = await runsOf(t, rule.id);
    expect(run).toMatchObject({ status: 'skipped', reason: 'out_of_scope' });
    expect((await issueRow(t, issue.id)).priority).toBe(0);
  });
});

describe('failures', () => {
  it('a deleted label fails the run cleanly: everything rolled back, reason recorded', async () => {
    const tm = await freshTeam();
    const label = await createLabel(t, f.orgId, { teamId: tm.id });
    const rule = await createAutomation(t, f, {
      teamId: tm.id,
      rule: {
        trigger: 'issue.created',
        actions: [
          { type: 'set_priority', priority: 1 },
          { type: 'add_label', labelId: label },
          { type: 'add_comment', body: 'never posted' },
        ],
      },
    });
    await t.ctx.db.delete(schema.labels).where(eq(schema.labels.id, label));
    const issue = await createIssue(t, f.orgId, f.member, { teamId: tm.id, title: 'x' });
    const eventsBefore = (await outboxEvents(t, issue.id)).length;
    await drain(f.orgId);

    const [run] = await runsOf(t, rule.id);
    expect(run).toMatchObject({ status: 'failed', reason: 'action_failed' });
    expect(run!.error).toMatch(/label not found/i);
    expect(run!.error).not.toMatch(/at .*\.ts|constraint/);
    expect(run!.actionsResult).toEqual([
      { index: 0, type: 'set_priority', status: 'rolled_back', code: null, message: null },
      {
        index: 1,
        type: 'add_label',
        status: 'failed',
        code: 'not_found',
        message: expect.stringMatching(/label not found/i),
      },
      { index: 2, type: 'add_comment', status: 'not_run', code: null, message: null },
    ]);
    expect((await issueRow(t, issue.id)).priority).toBe(0);
    expect((await outboxEvents(t, issue.id)).length).toBe(eventsBefore);
    expect(await automationRow(t, rule.id)).toMatchObject({
      runCount: 1,
      failureCount: 1,
      consecutiveFailures: 1,
      enabled: true,
    });

    // The run history endpoint reports the same.
    const res = await api().as(f.admin).get(`/api/v1/orgs/${f.orgId}/automations/${rule.id}/runs`);
    expect(res.statusCode).toBe(200);
    const runs = automationsContract.automationRunSchema.array().parse(res.json().data);
    expect(runs[0]).toMatchObject({ status: 'failed', issue: { id: issue.id } });
  });

  it('assign team_lead without a lead fails with a clear code', async () => {
    const tm = await freshTeam();
    const rule = await createAutomation(t, f, {
      teamId: tm.id,
      rule: { trigger: 'issue.created', actions: [{ type: 'assign', assignee: 'team_lead' }] },
    });
    await createIssue(t, f.orgId, f.member, { teamId: tm.id, title: 'x' });
    await drain(f.orgId);
    const [run] = await runsOf(t, rule.id);
    expect(run!.status).toBe('failed');
    expect(run!.actionsResult[0]).toMatchObject({ status: 'failed', code: 'team_has_no_lead' });
  });

  it('a deleted issue is skipped without failing the rule', async () => {
    const tm = await freshTeam();
    const rule = await createAutomation(t, f, {
      teamId: tm.id,
      rule: { trigger: 'issue.created', actions: [{ type: 'set_priority', priority: 1 }] },
    });
    const issue = await createIssue(t, f.orgId, f.member, { teamId: tm.id, title: 'gone' });
    await t.ctx.db.delete(schema.issues).where(eq(schema.issues.id, issue.id));
    await drain(f.orgId);
    const [run] = await runsOf(t, rule.id);
    expect(run).toMatchObject({ status: 'skipped', reason: 'issue_not_found' });
    expect((await automationRow(t, rule.id)).failureCount).toBe(0);
  });
});

describe('idempotency', () => {
  it('redelivery is a no-op and concurrent duplicate deliveries execute once', async () => {
    const tm = await freshTeam();
    const rule = await createAutomation(t, f, {
      teamId: tm.id,
      rule: {
        trigger: 'issue.created',
        actions: [
          { type: 'add_comment', body: 'exactly once' },
          { type: 'notify_users', userIds: [f.owner.id] },
        ],
      },
    });
    const issue = await createIssue(t, f.orgId, f.member, { teamId: tm.id, title: 'dup' });
    const [created] = (await outboxEvents(t, issue.id)).filter((e) => e.type === 'issue.created');
    const { processJob } = await import('../../src/jobs/process');
    const deliver = () => processJob(t.ctx, 'automations:event', { eventId: created!.id });
    await Promise.all([deliver(), deliver(), deliver(), deliver()]);
    await deliver();

    expect(await runsOf(t, rule.id)).toHaveLength(1);
    const comments = await t.ctx.db
      .select()
      .from(schema.comments)
      .where(and(eq(schema.comments.issueId, issue.id)))
      .orderBy(asc(schema.comments.id));
    expect(comments).toHaveLength(1);
    expect(await automationNotifications(t, f.owner.id, issue.id)).toHaveLength(1);
    expect((await automationRow(t, rule.id)).runCount).toBe(1);
  });
});
