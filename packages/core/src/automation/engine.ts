import { createHash } from 'node:crypto';
import { isUniqueViolation } from '@nexus/db';
import {
  automationGate,
  automationRuleDefinitionSchema,
  matchesConditions,
  matchesTrigger,
  parseCausation,
  type AutomationAction,
  type AutomationEvent,
  type IssueSnapshot,
} from '@nexus/shared';
import { plainTextToRichText } from '@nexus/shared/rich-text';
import { canDo, loadPrincipal, teamAttrs } from '../authz.js';
import type { Actor, OrgContext } from '../context.js';
import type { CoreDeps } from '../deps.js';
import type { OutboxEvent } from '../events.js';
import { asJson } from '../presenters.js';
import { createComment } from '../services/comments.js';
import { resolveIssue } from '../services/issues/common.js';
import { updateIssue } from '../services/issues/mutations.js';
import { createNotifications } from '../services/notifications.js';

/*
 * Automation engine (runs in the worker for every relayed outbox event).
 *
 * Safety properties:
 *  - Idempotent: one AutomationRun per (rule, event) — a re-delivered event finds the
 *    run and does nothing. Side effects that could duplicate (comments, notifications)
 *    carry keys derived from (rule, event, action index) and are de-duplicated too.
 *  - Terminating: events produced by an action carry the causation chain; a rule never
 *    runs twice in one chain and chains stop at MAX_AUTOMATION_DEPTH (automationGate).
 *  - No privilege escalation: actions execute with the *current* permissions of the
 *    rule's creator (who had to be a team lead/admin to create it). If the creator left
 *    the organization or lost access, the action fails and the run records why.
 */

export interface EngineResult {
  matched: number;
  succeeded: number;
  failed: number;
  skipped: number;
}

interface ActionOutcome {
  type: AutomationAction['type'];
  status: 'ok' | 'failed' | 'noop';
  error?: string;
}

async function toAutomationEvent(
  deps: CoreDeps,
  event: OutboxEvent,
): Promise<AutomationEvent | null> {
  const p = event.payload;
  switch (event.type) {
    case 'issue.created':
      return p['issue'] ? { type: 'issue.created', issue: p['issue'] as IssueSnapshot } : null;
    case 'issue.updated':
      return p['issue']
        ? {
            type: 'issue.updated',
            issue: p['issue'] as IssueSnapshot,
            previous: (p['previous'] ?? {}) as Partial<IssueSnapshot>,
            labelsAdded: (p['labelsAdded'] ?? []) as string[],
          }
        : null;
    case 'comment.created': {
      if (p['targetType'] !== 'issue' || typeof p['targetId'] !== 'string') return null;
      const issue = await deps.db.issue.findFirst({
        where: { id: p['targetId'], organizationId: event.organizationId, deletedAt: null },
        select: {
          id: true,
          teamId: true,
          projectId: true,
          stateId: true,
          priority: true,
          assigneeId: true,
          creatorId: true,
          estimate: true,
          title: true,
          state: { select: { type: true } },
          labels: { select: { labelId: true } },
        },
      });
      if (!issue) return null;
      const snapshot: IssueSnapshot = {
        id: issue.id,
        teamId: issue.teamId,
        projectId: issue.projectId,
        stateId: issue.stateId,
        stateType: issue.state.type,
        priority: issue.priority,
        assigneeId: issue.assigneeId,
        creatorId: issue.creatorId,
        labelIds: issue.labels.map((l) => l.labelId),
        estimate: issue.estimate,
        title: issue.title,
      };
      return { type: 'comment.created', issue: snapshot, commentAuthorId: event.actorId };
    }
    default:
      return null;
  }
}

function dedupeKey(ruleId: string, eventId: string, index: number): string {
  return createHash('sha256')
    .update(`${ruleId}:${eventId}:${index}`)
    .digest('base64url')
    .slice(0, 40);
}

export async function runAutomationsForEvent(
  deps: CoreDeps,
  event: OutboxEvent,
  metadata: Record<string, unknown>,
): Promise<EngineResult> {
  const result: EngineResult = { matched: 0, succeeded: 0, failed: 0, skipped: 0 };
  const automationEvent = await toAutomationEvent(deps, event);
  if (!automationEvent) return result;
  const rules = await deps.db.automationRule.findMany({
    where: {
      organizationId: event.organizationId,
      enabled: true,
      OR: [{ teamId: null }, { teamId: automationEvent.issue.teamId }],
    },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    select: { id: true, name: true, definition: true, createdById: true },
  });
  if (rules.length === 0) return result;
  const causation = parseCausation(metadata['causation']);

  for (const rule of rules) {
    const parsed = automationRuleDefinitionSchema.safeParse(rule.definition);
    if (!parsed.success) continue;
    const def = parsed.data;
    if (
      !matchesTrigger(def.trigger, automationEvent) ||
      !matchesConditions(def.conditions, automationEvent.issue)
    )
      continue;
    result.matched++;
    const existing = await deps.db.automationRun.findUnique({
      where: { ruleId_eventId: { ruleId: rule.id, eventId: event.id } },
      select: { id: true },
    });
    if (existing) continue;

    const started = Date.now();
    const gate = automationGate(rule.id, causation);
    if (!gate.run) {
      await recordRun(deps, event, rule.id, {
        status: 'SKIPPED',
        skipReason: gate.reason,
        depth: causation.depth,
        actions: [],
        error: null,
        durationMs: 0,
      });
      result.skipped++;
      continue;
    }

    let outcomes: ActionOutcome[] = [];
    let error: string | null = null;
    const ctx = rule.createdById
      ? await executionContext(deps, event.organizationId, rule.createdById, {
          type: 'AUTOMATION',
          userId: rule.createdById,
          automationRuleId: rule.id,
          causation: gate.next,
        })
      : null;
    if (!ctx) {
      error = 'The rule creator is no longer a member of this organization';
    } else {
      outcomes = await executeActions(deps, ctx, rule, event, automationEvent.issue, def.actions);
      const failed = outcomes.find((o) => o.status === 'failed');
      if (failed) error = failed.error ?? 'Action failed';
    }
    const status = error ? 'FAILED' : 'SUCCEEDED';
    const recorded = await recordRun(deps, event, rule.id, {
      status,
      skipReason: null,
      depth: gate.next.depth,
      actions: outcomes,
      error,
      durationMs: Date.now() - started,
    });
    if (recorded) {
      await deps.db.automationRule.update({
        where: { id: rule.id },
        data: { lastRunAt: deps.now(), runCount: { increment: 1 } },
      });
    }
    deps.metrics.increment('automation_runs_total', { status });
    if (error) result.failed++;
    else result.succeeded++;
  }
  return result;
}

async function executionContext(
  deps: CoreDeps,
  orgId: string,
  userId: string,
  actor: Actor,
): Promise<OrgContext | null> {
  const loaded = await loadPrincipal(deps.db, userId, orgId);
  if (!loaded) return null;
  return { orgId, principal: loaded.principal, actor };
}

async function recordRun(
  deps: CoreDeps,
  event: OutboxEvent,
  ruleId: string,
  run: {
    status: 'SUCCEEDED' | 'FAILED' | 'SKIPPED';
    skipReason: string | null;
    depth: number;
    actions: ActionOutcome[];
    error: string | null;
    durationMs: number;
  },
): Promise<boolean> {
  try {
    await deps.db.automationRun.create({
      data: {
        organizationId: event.organizationId,
        ruleId,
        eventId: event.id,
        status: run.status,
        skipReason: run.skipReason,
        depth: run.depth,
        actions: asJson(run.actions),
        error: run.error?.slice(0, 1000) ?? null,
        durationMs: run.durationMs,
      },
    });
    return true;
  } catch (err) {
    if (isUniqueViolation(err)) return false; // a concurrent worker recorded this run
    throw err;
  }
}

async function executeActions(
  deps: CoreDeps,
  ctx: OrgContext,
  rule: { id: string; name: string },
  event: OutboxEvent,
  issue: IssueSnapshot,
  actions: readonly AutomationAction[],
): Promise<ActionOutcome[]> {
  const outcomes: ActionOutcome[] = [];
  for (const [index, action] of actions.entries()) {
    try {
      const status = await executeAction(deps, ctx, rule, event, issue, action, index);
      outcomes.push({ type: action.type, status });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      outcomes.push({ type: action.type, status: 'failed', error: message.slice(0, 300) });
      // Later actions may depend on earlier ones; stop at the first failure.
      break;
    }
  }
  return outcomes;
}

async function executeAction(
  deps: CoreDeps,
  ctx: OrgContext,
  rule: { id: string; name: string },
  event: OutboxEvent,
  issue: IssueSnapshot,
  action: AutomationAction,
  index: number,
): Promise<'ok' | 'noop'> {
  switch (action.type) {
    case 'set_priority':
      await updateIssue(deps, ctx, issue.id, { priority: action.priority });
      return 'ok';
    case 'set_state':
      await updateIssue(deps, ctx, issue.id, { stateId: action.stateId });
      return 'ok';
    case 'move_to_project':
      await updateIssue(deps, ctx, issue.id, { projectId: action.projectId });
      return 'ok';
    case 'assign': {
      let assigneeId: string | null = null;
      if (action.target === 'CREATOR') assigneeId = issue.creatorId;
      else if (action.target === 'USER') assigneeId = action.userId ?? null;
      else if (action.target === 'TEAM_LEAD') {
        const lead = await deps.db.teamMembership.findFirst({
          where: { teamId: issue.teamId, role: 'LEAD' },
          orderBy: { createdAt: 'asc' },
          select: { userId: true },
        });
        if (!lead) return 'noop';
        assigneeId = lead.userId;
      }
      if (action.target !== 'UNASSIGN' && !assigneeId) return 'noop';
      await updateIssue(deps, ctx, issue.id, { assigneeId });
      return 'ok';
    }
    case 'add_label':
    case 'remove_label': {
      const current = await resolveIssue(deps, ctx, issue.id);
      const labels = new Set(current.labels.map((l) => l.labelId));
      const had = labels.has(action.labelId);
      if (action.type === 'add_label' ? had : !had) return 'noop';
      if (action.type === 'add_label') labels.add(action.labelId);
      else labels.delete(action.labelId);
      await updateIssue(deps, ctx, issue.id, { labelIds: [...labels] });
      return 'ok';
    }
    case 'add_comment':
      await createComment(
        deps,
        ctx,
        { issueId: issue.id },
        {
          body: plainTextToRichText(action.body),
          clientMutationId: `auto_${dedupeKey(rule.id, event.id, index)}`,
        },
      );
      return 'ok';
    case 'notify_watchers':
    case 'notify_users': {
      const current = await resolveIssue(deps, ctx, issue.id);
      let recipients: string[];
      if (action.type === 'notify_users') {
        recipients = action.userIds;
      } else {
        const subs = await deps.db.issueSubscriber.findMany({
          where: { issueId: issue.id },
          select: { userId: true },
        });
        recipients = subs.map((s) => s.userId);
      }
      // Only people who can see the issue are notified.
      const visible: string[] = [];
      for (const userId of new Set(recipients)) {
        const p = await loadPrincipal(deps.db, userId, ctx.orgId);
        if (
          p &&
          canDo(p.principal, 'read', {
            kind: 'issue',
            team: teamAttrs(current.team),
            issue: { creatorId: current.creatorId },
          })
        )
          visible.push(userId);
      }
      if (visible.length === 0) return 'noop';
      const identifier = `${current.team.key}-${current.number}`;
      await createNotifications(
        deps,
        visible.map((userId) => ({
          orgId: ctx.orgId,
          userId,
          type: 'AUTOMATION' as const,
          // Attributed to the rule, not to the person who created it.
          actorId: null,
          entityType: 'issue',
          entityId: issue.id,
          groupKey: `issue:${issue.id}`,
          data: {
            identifier,
            title: current.title,
            ruleId: rule.id,
            ruleName: rule.name,
            message: action.message ?? null,
          },
          sourceEventId: event.id,
        })),
      );
      return 'ok';
    }
  }
}
