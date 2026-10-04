import { and, eq } from 'drizzle-orm';
import { beforeAll, describe, expect, it } from 'vitest';
import { MAX_AUTOMATION_DEPTH } from '@nexus/shared/automation';
import { schema } from '@nexus/db';
import { coreMaintenance, RETENTION } from '../../src/jobs/core-maintenance';
import { processJob } from '../../src/jobs/process';
import { apiClient, createTestApp, type TestApp } from '../helpers/app';
import { createOrgFixture, type OrgFixture } from '../helpers/fixtures';
import { createIssue, createTeam, issuesUrl, outboxEvents } from '../issues/helpers';
import {
  automationRow,
  automationsUrl,
  createAutomation,
  issueLabels,
  issueRow,
  outboxDrainer,
  runsOf,
} from './helpers';

const RUNS_PER_MINUTE = 3;
const DISABLE_THRESHOLD = 2;

let t: TestApp;
let f: OrgFixture;
let drain: (orgId: string) => Promise<number>;
const api = () => apiClient(t.app);

beforeAll(async () => {
  t = await createTestApp({
    env: {
      AUTOMATION_RUNS_PER_MINUTE: String(RUNS_PER_MINUTE),
      AUTOMATION_FAILURE_DISABLE_THRESHOLD: String(DISABLE_THRESHOLD),
    },
  });
  f = await createOrgFixture(t, 'Automation Safety');
  drain = outboxDrainer(t);
});

const freshTeam = () => createTeam(t, f.orgId, { members: [{ id: f.member.id }] });

async function patchIssue(issueId: string, body: Record<string, unknown>) {
  const res = await api()
    .as(f.owner)
    .patch(`${issuesUrl(f.orgId)}/${issueId}`, body);
  expect(res.statusCode, res.body).toBe(200);
}

const priorityRule = (teamId: string, from: number, to: number) => ({
  name: `priority ${from} → ${to}`,
  teamId,
  rule: {
    trigger: 'issue.updated',
    conditions: [{ field: 'priority', op: 'changed_to', value: from }],
    actions: [{ type: 'set_priority', priority: to }],
  },
});

describe('recursion prevention', () => {
  it('two rules that would ping-pong forever terminate (A → B → A is a cycle)', async () => {
    const tm = await freshTeam();
    const a = await createAutomation(t, f, priorityRule(tm.id, 1, 2));
    const b = await createAutomation(t, f, priorityRule(tm.id, 2, 1));
    const issue = await createIssue(t, f.orgId, f.member, { teamId: tm.id, title: 'ping' });
    await patchIssue(issue.id, { priority: 1 });
    await drain(f.orgId); // throws if the outbox never quiesces

    const aRuns = await runsOf(t, a.id);
    const bRuns = await runsOf(t, b.id);
    expect(aRuns.map((r) => [r.status, r.reason, r.depth])).toEqual([
      ['succeeded', null, 0],
      ['skipped', 'cycle', 2],
    ]);
    expect(bRuns.map((r) => [r.status, r.reason, r.depth])).toEqual([['succeeded', null, 1]]);
    expect((await issueRow(t, issue.id)).priority).toBe(1);
    const chain = (await outboxEvents(t, issue.id)).filter((e) => e.actor.type === 'automation');
    expect(chain.map((e) => e.causation)).toEqual([
      { depth: 1, automationIds: [a.id] },
      { depth: 2, automationIds: [a.id, b.id] },
    ]);
  });

  it('an automation never re-triggers itself on its own change', async () => {
    const tm = await freshTeam();
    const label = (
      await t.ctx.db
        .insert(schema.labels)
        .values({ organizationId: f.orgId, teamId: tm.id, name: 'auto', color: '#00ff00' })
        .returning({ id: schema.labels.id })
    )[0]!.id;
    // No conditions: every update matches — including the automation's own.
    const self = await createAutomation(t, f, {
      teamId: tm.id,
      rule: { trigger: 'issue.updated', actions: [{ type: 'add_label', labelId: label }] },
    });
    const issue = await createIssue(t, f.orgId, f.member, { teamId: tm.id, title: 'self' });
    await patchIssue(issue.id, { title: 'self (renamed)' });
    await drain(f.orgId);
    expect((await runsOf(t, self.id)).map((r) => [r.status, r.reason])).toEqual([
      ['succeeded', null],
      ['skipped', 'cycle'],
    ]);
    expect(await issueLabels(t, issue.id)).toEqual([label]);
  });

  it(`chains stop at depth ${MAX_AUTOMATION_DEPTH}`, async () => {
    const tm = await freshTeam();
    const r1 = await createAutomation(t, f, priorityRule(tm.id, 1, 2));
    const r2 = await createAutomation(t, f, priorityRule(tm.id, 2, 3));
    const r3 = await createAutomation(t, f, priorityRule(tm.id, 3, 4));
    const r4 = await createAutomation(t, f, priorityRule(tm.id, 4, 0));
    const issue = await createIssue(t, f.orgId, f.member, { teamId: tm.id, title: 'chain' });
    await patchIssue(issue.id, { priority: 1 });
    await drain(f.orgId);
    for (const r of [r1, r2, r3])
      expect(
        (await runsOf(t, r.id)).map((x) => x.status),
        r.name,
      ).toEqual(['succeeded']);
    expect((await runsOf(t, r4.id)).map((x) => [x.status, x.reason, x.depth])).toEqual([
      ['skipped', 'max_depth', MAX_AUTOMATION_DEPTH],
    ]);
    expect((await issueRow(t, issue.id)).priority).toBe(4);
  });
});

describe('execution budget', () => {
  it(`runs at most ${RUNS_PER_MINUTE} times per minute per rule; the rest is skipped`, async () => {
    const tm = await freshTeam();
    const rule = await createAutomation(t, f, {
      teamId: tm.id,
      rule: { trigger: 'issue.created', actions: [{ type: 'set_priority', priority: 3 }] },
    });
    const issues = [];
    for (let i = 0; i < RUNS_PER_MINUTE + 2; i++)
      issues.push(await createIssue(t, f.orgId, f.member, { teamId: tm.id, title: `b${i}` }));
    await drain(f.orgId);
    const runs = await runsOf(t, rule.id);
    expect(runs.filter((r) => r.status === 'succeeded')).toHaveLength(RUNS_PER_MINUTE);
    expect(runs.filter((r) => r.status === 'skipped' && r.reason === 'rate_limited')).toHaveLength(
      2,
    );
    const priorities = await Promise.all(
      issues.map(async (i) => (await issueRow(t, i.id)).priority),
    );
    expect(priorities.filter((p) => p === 3)).toHaveLength(RUNS_PER_MINUTE);
    // Skipped runs are not executions.
    expect((await automationRow(t, rule.id)).runCount).toBe(RUNS_PER_MINUTE);
  });
});

describe('auto-disable', () => {
  it(`disables a rule after ${DISABLE_THRESHOLD} consecutive failures (audited); enabling resets it`, async () => {
    const tm = await freshTeam(); // no lead: assign team_lead always fails
    const rule = await createAutomation(t, f, {
      name: 'Needs a lead',
      teamId: tm.id,
      rule: { trigger: 'issue.created', actions: [{ type: 'assign', assignee: 'team_lead' }] },
    });
    for (let i = 0; i < DISABLE_THRESHOLD; i++)
      await createIssue(t, f.orgId, f.member, { teamId: tm.id, title: `f${i}` });
    await drain(f.orgId);

    const row = await automationRow(t, rule.id);
    expect(row).toMatchObject({
      enabled: false,
      consecutiveFailures: DISABLE_THRESHOLD,
      failureCount: DISABLE_THRESHOLD,
    });
    expect(row.disabledReason).toMatch(/consecutive failed runs/);
    expect(row.disabledReason).toMatch(/no lead/);
    const [audit] = await t.ctx.db
      .select()
      .from(schema.auditLogs)
      .where(
        and(
          eq(schema.auditLogs.targetId, rule.id),
          eq(schema.auditLogs.action, 'automation.auto_disabled'),
        ),
      );
    expect(audit).toMatchObject({ actorType: 'automation', actorUserId: null });

    // Disabled: further events do not run it.
    await createIssue(t, f.orgId, f.member, { teamId: tm.id, title: 'ignored' });
    await drain(f.orgId);
    expect(await runsOf(t, rule.id)).toHaveLength(DISABLE_THRESHOLD);

    const res = await api()
      .as(f.admin)
      .post(`${automationsUrl(f.orgId)}/${rule.id}/enable`);
    expect(res.statusCode, res.body).toBe(200);
    expect(res.json().data).toMatchObject({
      enabled: true,
      consecutiveFailures: 0,
      disabledReason: null,
      failureCount: DISABLE_THRESHOLD,
    });
  });

  it('a success resets the failure streak', async () => {
    const tm = await freshTeam();
    const rule = await createAutomation(t, f, {
      teamId: tm.id,
      rule: {
        trigger: 'issue.created',
        conditions: [{ field: 'title', op: 'contains', value: 'lead' }],
        actions: [{ type: 'assign', assignee: 'team_lead' }],
      },
    });
    await createIssue(t, f.orgId, f.member, { teamId: tm.id, title: 'needs lead 1' });
    await drain(f.orgId);
    expect((await automationRow(t, rule.id)).consecutiveFailures).toBe(1);
    await t.ctx.db
      .insert(schema.teamMembers)
      .values({ teamId: tm.id, userId: f.admin.id, organizationId: f.orgId, role: 'lead' });
    const ok = await createIssue(t, f.orgId, f.member, { teamId: tm.id, title: 'needs lead 2' });
    await drain(f.orgId);
    expect((await issueRow(t, ok.id)).assigneeId).toBe(f.admin.id);
    expect(await automationRow(t, rule.id)).toMatchObject({
      enabled: true,
      consecutiveFailures: 0,
      failureCount: 1,
      runCount: 2,
    });
  });
});

describe('redelivery of a skipped run', () => {
  it('does not consume budget or change the recorded outcome', async () => {
    const tm = await freshTeam();
    const a = await createAutomation(t, f, priorityRule(tm.id, 1, 2));
    const b = await createAutomation(t, f, priorityRule(tm.id, 2, 1));
    const issue = await createIssue(t, f.orgId, f.member, { teamId: tm.id, title: 'again' });
    await patchIssue(issue.id, { priority: 1 });
    await drain(f.orgId);
    const events = await outboxEvents(t, issue.id);
    for (const e of events) await processJob(t.ctx, 'automations:event', { eventId: e.id });
    expect(await runsOf(t, a.id)).toHaveLength(2);
    expect(await runsOf(t, b.id)).toHaveLength(1);
  });
});

describe('retention', () => {
  it('purges runs older than the retention period and keeps recent ones', async () => {
    const tm = await freshTeam();
    const rule = await createAutomation(t, f, {
      teamId: tm.id,
      rule: { trigger: 'issue.created', actions: [{ type: 'set_priority', priority: 2 }] },
    });
    const issue = await createIssue(t, f.orgId, f.member, { teamId: tm.id, title: 'old' });
    await drain(f.orgId);
    await t.ctx.db.insert(schema.automationRuns).values({
      organizationId: f.orgId,
      automationId: rule.id,
      eventId: crypto.randomUUID(),
      eventType: 'issue.updated',
      entityId: issue.id,
      status: 'succeeded',
      createdAt: new Date(Date.now() - RETENTION.automationRunMs - 60_000),
    });
    expect(await runsOf(t, rule.id)).toHaveLength(2);
    await coreMaintenance.retention(t.ctx);
    const left = await runsOf(t, rule.id);
    expect(left).toHaveLength(1);
    expect(left[0]!.eventType).toBe('issue.created');
  });
});
