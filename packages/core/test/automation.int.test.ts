import { describe, expect, it } from 'vitest';
import type { AutomationRuleDefinition } from '@nexus/shared';
import { runAutomationsForEvent } from '../src/automation/engine.js';
import type { OutboxEvent } from '../src/events.js';
import { AppError } from '../src/errors.js';
import * as automations from '../src/services/automations.js';
import * as issues from '../src/services/issues/mutations.js';
import { addMember, createOrg, setupCore, type TestOrg } from './support/harness.js';

const { deps } = setupCore();

async function latestEvent(
  orgId: string,
  type: string,
  entityId?: string,
): Promise<{ event: OutboxEvent; metadata: Record<string, unknown> }> {
  const row = await deps.db.domainEvent.findFirstOrThrow({
    where: { organizationId: orgId, type, ...(entityId ? { entityId } : {}) },
    orderBy: { createdAt: 'desc' },
  });
  return {
    event: { ...row, payload: row.payload as Record<string, unknown> },
    metadata: row.metadata as Record<string, unknown>,
  };
}

/** Relays outbox events through the engine until quiescent (like the worker would). */
async function drain(org: TestOrg, fromEventId: string): Promise<number> {
  let processed = 0;
  const seen = new Set<string>();
  for (let round = 0; round < 20; round++) {
    const pending = await deps.db.domainEvent.findMany({
      where: { organizationId: org.id, id: { gte: fromEventId } },
      orderBy: { id: 'asc' },
    });
    const fresh = pending.filter((e) => !seen.has(e.id));
    if (fresh.length === 0) return processed;
    for (const e of fresh) {
      seen.add(e.id);
      await runAutomationsForEvent(
        deps,
        { ...e, payload: e.payload as Record<string, unknown> },
        e.metadata as Record<string, unknown>,
      );
      processed++;
    }
  }
  throw new Error('automation chain did not terminate');
}

async function states(org: TestOrg) {
  const team = await deps.db.team.findUniqueOrThrow({
    where: { id: org.generalTeamId },
    select: { workflowId: true },
  });
  return deps.db.workflowState.findMany({
    where: { workflowId: team.workflowId },
    orderBy: { position: 'asc' },
  });
}

describe('automation engine', () => {
  it('runs matching rules once per event, recording the run', async () => {
    const org = await createOrg(deps);
    const definition: AutomationRuleDefinition = {
      trigger: { type: 'issue.created' },
      conditions: [{ field: 'title', op: 'contains', value: 'urgent' }],
      actions: [{ type: 'set_priority', priority: 1 }],
    };
    const rule = await automations.createAutomation(deps, org.ownerCtx, {
      name: 'Urgent → P1',
      teamId: org.generalTeamId,
      enabled: true,
      definition,
    });
    const matching = await issues.createIssue(deps, org.ownerCtx, {
      teamId: org.generalTeamId,
      title: 'URGENT: prod down',
      priority: 0,
      labelIds: [],
    });
    const other = await issues.createIssue(deps, org.ownerCtx, {
      teamId: org.generalTeamId,
      title: 'Polish copy',
      priority: 0,
      labelIds: [],
    });
    const created = await latestEvent(org.id, 'issue.created', matching.id);
    const first = await runAutomationsForEvent(deps, created.event, created.metadata);
    expect(first).toMatchObject({ matched: 1, succeeded: 1 });
    // Re-delivery of the same event is a no-op.
    const second = await runAutomationsForEvent(deps, created.event, created.metadata);
    expect(second.succeeded).toBe(0);
    const runs = await deps.db.automationRun.findMany({ where: { ruleId: rule.id } });
    expect(runs).toHaveLength(1);
    expect((await deps.db.issue.findUniqueOrThrow({ where: { id: matching.id } })).priority).toBe(
      1,
    );
    const otherEvent = await latestEvent(org.id, 'issue.created', other.id);
    expect(
      (await runAutomationsForEvent(deps, otherEvent.event, otherEvent.metadata)).matched,
    ).toBe(0);
    // The change is attributed to the automation, not to a person.
    const activity = await deps.db.activity.findFirst({
      where: { entityId: matching.id, action: 'issue.updated' },
    });
    expect(activity?.actorType).toBe('AUTOMATION');
  });

  it('terminates ping-pong rules via cycle detection and depth limits', async () => {
    const org = await createOrg(deps);
    const [backlog, todo] = await states(org);
    // A: priority → urgent moves to todo; B: entering todo sets priority low; C: priority low → urgent.
    await automations.createAutomation(deps, org.ownerCtx, {
      name: 'A',
      teamId: org.generalTeamId,
      enabled: true,
      definition: {
        trigger: { type: 'issue.priority_changed', toPriority: 1 },
        conditions: [],
        actions: [{ type: 'set_state', stateId: todo!.id }],
      },
    });
    await automations.createAutomation(deps, org.ownerCtx, {
      name: 'B',
      teamId: org.generalTeamId,
      enabled: true,
      definition: {
        trigger: { type: 'issue.status_changed', toStateId: todo!.id },
        conditions: [],
        actions: [{ type: 'set_priority', priority: 4 }],
      },
    });
    await automations.createAutomation(deps, org.ownerCtx, {
      name: 'C',
      teamId: org.generalTeamId,
      enabled: true,
      definition: {
        trigger: { type: 'issue.priority_changed', toPriority: 4 },
        conditions: [],
        actions: [{ type: 'set_priority', priority: 1 }],
      },
    });
    const issue = await issues.createIssue(deps, org.ownerCtx, {
      teamId: org.generalTeamId,
      title: 'loop',
      stateId: backlog!.id,
      priority: 0,
      labelIds: [],
    });
    await issues.updateIssue(deps, org.ownerCtx, issue.id, { priority: 1 });
    const start = await latestEvent(org.id, 'issue.updated', issue.id);
    const processed = await drain(org, start.event.id);
    expect(processed).toBeGreaterThan(1);
    const skipped = await deps.db.automationRun.findMany({
      where: { organizationId: org.id, status: 'SKIPPED' },
    });
    expect(skipped.length).toBeGreaterThan(0);
    expect(skipped.every((r) => r.skipReason === 'CYCLE' || r.skipReason === 'MAX_DEPTH')).toBe(
      true,
    );
  });

  it('acts with the creator current permissions and fails when they left', async () => {
    const org = await createOrg(deps);
    const admin = await addMember(deps, org, 'ADMIN');
    await automations.createAutomation(deps, admin.ctx, {
      name: 'Comment',
      teamId: null,
      enabled: true,
      definition: {
        trigger: { type: 'issue.created' },
        conditions: [],
        actions: [{ type: 'add_comment', body: 'Thanks!' }],
      },
    });
    await deps.db.membership.delete({
      where: { organizationId_userId: { organizationId: org.id, userId: admin.user.id } },
    });
    const issue = await issues.createIssue(deps, org.ownerCtx, {
      teamId: org.generalTeamId,
      title: 'x',
      priority: 0,
      labelIds: [],
    });
    const e = await latestEvent(org.id, 'issue.created', issue.id);
    const result = await runAutomationsForEvent(deps, e.event, e.metadata);
    // Rules outlive their creator's membership, but can no longer act.
    expect(result.failed).toBe(1);
    const run = await deps.db.automationRun.findFirstOrThrow({ where: { organizationId: org.id } });
    expect(run.status).toBe('FAILED');
    expect(run.error).toMatch(/no longer a member/);
    expect(await deps.db.comment.count({ where: { issueId: issue.id } })).toBe(0);
  });

  it('add_comment is idempotent across retries of the same event', async () => {
    const org = await createOrg(deps);
    const rule = await automations.createAutomation(deps, org.ownerCtx, {
      name: 'Ack',
      teamId: null,
      enabled: true,
      definition: {
        trigger: { type: 'issue.created' },
        conditions: [],
        actions: [{ type: 'add_comment', body: 'Acknowledged' }],
      },
    });
    const issue = await issues.createIssue(deps, org.ownerCtx, {
      teamId: org.generalTeamId,
      title: 'y',
      priority: 0,
      labelIds: [],
    });
    const e = await latestEvent(org.id, 'issue.created', issue.id);
    await runAutomationsForEvent(deps, e.event, e.metadata);
    // Simulate a crash after the action but before the run was recorded.
    await deps.db.automationRun.deleteMany({ where: { ruleId: rule.id } });
    await runAutomationsForEvent(deps, e.event, e.metadata);
    expect(await deps.db.comment.count({ where: { issueId: issue.id } })).toBe(1);
  });

  it('only team leads and admins manage rules, and references are validated', async () => {
    const org = await createOrg(deps);
    const member = await addMember(deps, org, 'MEMBER', [org.generalTeamId]);
    const definition: AutomationRuleDefinition = {
      trigger: { type: 'issue.created' },
      conditions: [],
      actions: [{ type: 'set_priority', priority: 2 }],
    };
    await expect(
      automations.createAutomation(deps, member.ctx, {
        name: 'nope',
        teamId: org.generalTeamId,
        enabled: true,
        definition,
      }),
    ).rejects.toSatisfy((e: unknown) => e instanceof AppError && e.code === 'FORBIDDEN');
    const foreign = {
      ...definition,
      actions: [{ type: 'set_state' as const, stateId: '0190a1b2-c3d4-7e5f-8a9b-0c1d2e3f4a5b' }],
    };
    await expect(
      automations.createAutomation(deps, org.ownerCtx, {
        name: 'bad ref',
        teamId: org.generalTeamId,
        enabled: true,
        definition: foreign,
      }),
    ).rejects.toSatisfy((e: unknown) => e instanceof AppError && e.code === 'VALIDATION_FAILED');
  });
});
