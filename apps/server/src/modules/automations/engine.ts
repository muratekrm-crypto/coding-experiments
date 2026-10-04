import { and, asc, eq, isNull, or, sql } from 'drizzle-orm';
import type { DomainEventType } from '@nexus/shared';
import {
  AUTOMATION_TRIGGERS,
  automationRuleSchema,
  checkRecursion,
  childCausation,
  explainRule,
  type AutomationAction,
  type AutomationEvent,
  type AutomationRule,
  type AutomationTrigger,
  type IssueSnapshot,
} from '@nexus/shared/automation';
import { schema, uuidv7, type Executor } from '@nexus/db';
import type { AutomationActionResultData } from '@nexus/db/schema';
import type { Redis } from 'ioredis';
import { inTransaction, type AfterCommit, type AppContext } from '../../context';
import { recordAudit } from '../../events/audit';
import { isEvent, type IssueSnapshotPayload, type OutboxEvent } from '../../events/catalog';
import type { EventActor } from '../../events/outbox';
import type { OrgContext } from '../../http/route';
import { RATE_LIMITS, RedisRateLimiter, type RateLimiter } from '../../lib/rate-limit';
import { loadSnapshot } from '../issues/dto';
import {
  ActionError,
  currentIssue,
  describeFailure,
  executeAction,
  isTransientError,
  type ActionEnv,
} from './actions';
import type { AutomationRow } from './dto';
import { issueColumns } from '../../authz/resources';

/**
 * The automation engine (outbox consumer side).
 *
 * For each trigger event: load the organization's enabled rules for that trigger and the issue's
 * team (one query), evaluate them purely against the event's snapshots, and execute the matching
 * ones. Per (automation, event):
 *
 *  - idempotent: the automation_runs row keyed by (automation_id, event_id) is claimed with
 *    INSERT … ON CONFLICT DO NOTHING inside the run transaction (which also holds the rule's
 *    row lock), so redeliveries and concurrent duplicate deliveries execute the actions once;
 *  - recursion-safe: events caused by automations carry their causal chain (outbox `causation`,
 *    propagated through the automation actor); a rule never runs twice in one chain (cycles,
 *    self-triggering) and chains stop at MAX_AUTOMATION_DEPTH — such runs are recorded as skipped;
 *  - budgeted: each rule may execute AUTOMATION_RUNS_PER_MINUTE runs per minute (Redis window
 *    shared by all workers); the excess is recorded as skipped `rate_limited`;
 *  - all-or-nothing: actions run in order inside a savepoint; the first failure rolls them all
 *    back and the run is recorded as failed (redacted message) — after
 *    AUTOMATION_FAILURE_DISABLE_THRESHOLD consecutive failures the rule is disabled (audited).
 *
 * Transient infrastructure errors (serialization failures, deadlocks, database unavailable) are
 * rethrown so the job is retried with nothing recorded.
 */

export const AUTOMATION_EVENT_TYPES: ReadonlySet<DomainEventType> = new Set<DomainEventType>(
  AUTOMATION_TRIGGERS,
);

const a = schema.automations;
const runs = schema.automationRuns;

export type RunOutcome = 'no_match' | 'duplicate' | 'disabled' | 'skipped' | 'succeeded' | 'failed';

export interface EngineSummary {
  candidates: number;
  outcomes: Record<string, RunOutcome>;
}

export function toIssueSnapshot(p: IssueSnapshotPayload): IssueSnapshot {
  return {
    stateId: p.stateId,
    stateType: p.stateType,
    priority: p.priority,
    assigneeId: p.assigneeId,
    labelIds: p.labelIds,
    projectId: p.projectId,
    teamId: p.teamId,
    estimate: p.estimate,
    title: p.title,
  };
}

/** What a trigger event is about: the issue, its team, and (lazily) the snapshots to evaluate. */
interface Subject {
  trigger: AutomationTrigger;
  issueId: string;
  teamId: string;
  evaluation: (db: Executor) => Promise<AutomationEvent | null>;
}

export function subjectOf(event: OutboxEvent): Subject | null {
  if (isEvent(event, 'issue.created')) {
    const { issue } = event.payload;
    return {
      trigger: 'issue.created',
      issueId: issue.id,
      teamId: issue.teamId,
      evaluation: async () => ({
        type: 'issue.created',
        before: null,
        after: toIssueSnapshot(issue),
      }),
    };
  }
  if (isEvent(event, 'issue.updated')) {
    const { issue, previous } = event.payload;
    return {
      trigger: 'issue.updated',
      issueId: issue.id,
      teamId: issue.teamId,
      evaluation: async () => ({
        type: 'issue.updated',
        before: toIssueSnapshot(previous),
        after: toIssueSnapshot(issue),
      }),
    };
  }
  if (isEvent(event, 'comment.created')) {
    const { target } = event.payload;
    if (target.type !== 'issue' || !target.teamId) return null;
    const orgId = event.organizationId;
    return {
      trigger: 'comment.created',
      issueId: target.id,
      teamId: target.teamId,
      // Comments carry no issue snapshot: conditions see the issue as it is now.
      evaluation: async (db) => {
        const [row] = await db
          .select(issueColumns)
          .from(schema.issues)
          .where(and(eq(schema.issues.id, target.id), eq(schema.issues.organizationId, orgId)))
          .limit(1);
        if (!row) return null;
        const after = toIssueSnapshot(await loadSnapshot(db, orgId, row));
        return { type: 'comment.created', before: null, after };
      },
    };
  }
  return null;
}

// ------------------------------------------------------------------------------ budget

const limiters = new WeakMap<Redis, RateLimiter>();

/** Per-automation execution budget (fixed one-minute window in Redis, shared by all workers). */
export async function consumeBudget(ctx: AppContext, automationId: string): Promise<boolean> {
  let limiter = limiters.get(ctx.redis);
  if (!limiter) {
    limiter = new RedisRateLimiter(ctx.redis, (err) =>
      ctx.logger.warn({ err }, 'automation budget fell back to memory'),
    );
    limiters.set(ctx.redis, limiter);
  }
  const rule = { ...RATE_LIMITS.automationRuns, limit: ctx.env.AUTOMATION_RUNS_PER_MINUTE };
  return (await limiter.consume(rule, automationId)).allowed;
}

// ------------------------------------------------------------------------- org context

interface OrgRow {
  id: string;
  slug: string;
  name: string;
}

/**
 * The automation's authorization context: system privileges (owner role) bound to its own
 * organization. Every loader the services use is tenant-scoped by `id`, and the engine
 * re-checks the rule's team scope before each action.
 */
export function automationOrgContext(org: OrgRow, automationId: string): OrgContext {
  return {
    id: org.id,
    slug: org.slug,
    name: org.name,
    role: 'owner',
    subject: { userId: automationId, role: 'owner' },
  };
}

export async function loadLiveOrg(db: Executor, orgId: string): Promise<OrgRow | null> {
  const [org] = await db
    .select({
      id: schema.organizations.id,
      slug: schema.organizations.slug,
      name: schema.organizations.name,
    })
    .from(schema.organizations)
    .where(and(eq(schema.organizations.id, orgId), isNull(schema.organizations.deletedAt)))
    .limit(1);
  return org ?? null;
}

// ---------------------------------------------------------------------------- actions

/** Raised inside the actions savepoint so it rolls back; carries the per-action results. */
class ActionsFailed extends Error {
  constructor(
    readonly results: AutomationActionResultData[],
    readonly failure: { code: string; message: string },
  ) {
    super(failure.message);
  }
}

/**
 * Run the actions in order. On the first failure: earlier actions are reported `rolled_back`,
 * later ones `not_run`, and ActionsFailed is thrown (the caller's savepoint undoes everything).
 */
export async function executeActions(
  env: ActionEnv,
  actions: readonly AutomationAction[],
): Promise<AutomationActionResultData[]> {
  const results: AutomationActionResultData[] = [];
  for (const [index, action] of actions.entries()) {
    try {
      const outcome = await executeAction(env, action);
      results.push({ index, type: action.type, status: outcome.status, code: null, message: null });
    } catch (err) {
      if (isTransientError(err)) throw err;
      const failure = describeFailure(err);
      if (failure.code === 'internal_error')
        env.ctx.logger.error(
          { err, automationId: env.automation.id, action: action.type },
          'automation action failed unexpectedly',
        );
      const done = results.map((r) => ({ ...r, status: 'rolled_back' as const }));
      const rest = actions.slice(index + 1).map((x, j) => ({
        index: index + 1 + j,
        type: x.type,
        status: 'not_run' as const,
        code: null,
        message: null,
      }));
      throw new ActionsFailed(
        [...done, { index, type: action.type, status: 'failed', ...failure }, ...rest],
        failure,
      );
    }
  }
  return results;
}

class DryRunRollback extends Error {}

export interface ActionPreview {
  index: number;
  type: AutomationAction['type'];
  status: 'would_succeed' | 'would_noop' | 'would_fail';
  code: string | null;
  message: string | null;
  details: Record<string, unknown>;
}

/**
 * Dry run of a rule's actions on an issue: the same executors as real runs, each in its own
 * savepoint (a failing action is reported and the next one still simulated), inside a
 * transaction that is always rolled back. After-commit hooks are discarded, so nothing is
 * changed, emitted, notified or published.
 */
export async function simulateActions(
  ctx: AppContext,
  org: OrgRow,
  automation: Pick<AutomationRow, 'id' | 'name' | 'teamId'>,
  issueId: string,
  actions: readonly AutomationAction[],
): Promise<ActionPreview[]> {
  const previews: ActionPreview[] = [];
  try {
    await ctx.db.transaction(async (tx) => {
      const env: ActionEnv = {
        tx,
        hooks: { afterCommit: () => undefined },
        ctx,
        org: automationOrgContext(org, automation.id),
        actor: {
          type: 'automation',
          id: automation.id,
          causation: childCausation(automation.id, null),
        },
        automation: { id: automation.id, name: automation.name, teamId: automation.teamId },
        issueId,
        notificationKey: uuidv7(),
      };
      for (const [index, action] of actions.entries()) {
        try {
          const outcome = await tx.transaction((sp) => executeAction({ ...env, tx: sp }, action));
          const { commentId: _discarded, ...details } = outcome.details;
          previews.push({
            index,
            type: action.type,
            status: outcome.status === 'noop' ? 'would_noop' : 'would_succeed',
            code: null,
            message: null,
            details,
          });
        } catch (err) {
          if (isTransientError(err)) throw err;
          const failure = describeFailure(err);
          previews.push({
            index,
            type: action.type,
            status: 'would_fail',
            ...failure,
            details: {},
          });
        }
      }
      throw new DryRunRollback();
    });
  } catch (err) {
    if (!(err instanceof DryRunRollback)) throw err;
  }
  return previews;
}

// -------------------------------------------------------------------------------- runs

interface RunBase {
  organizationId: string;
  automationId: string;
  eventId: string;
  eventType: string;
  entityId: string;
  depth: number;
}

async function runExists(db: Executor, automationId: string, eventId: string): Promise<boolean> {
  const [row] = await db
    .select({ id: runs.id })
    .from(runs)
    .where(and(eq(runs.automationId, automationId), eq(runs.eventId, eventId)))
    .limit(1);
  return !!row;
}

async function recordSkipped(db: Executor, base: RunBase, reason: string): Promise<boolean> {
  const rows = await db
    .insert(runs)
    .values({ ...base, status: 'skipped', reason })
    .onConflictDoNothing({ target: [runs.automationId, runs.eventId] })
    .returning({ id: runs.id });
  return rows.length > 0;
}

function parseRule(raw: unknown): AutomationRule | null {
  const parsed = automationRuleSchema.safeParse(raw);
  return parsed.success ? parsed.data : null;
}

/** Evaluate and (when it matches) execute one automation for one event. */
async function runAutomation(
  ctx: AppContext,
  org: OrgRow,
  automation: AutomationRow,
  event: OutboxEvent,
  subject: Subject,
  evaluation: AutomationEvent,
): Promise<RunOutcome> {
  const rule = parseRule(automation.rule);
  const base: RunBase = {
    organizationId: org.id,
    automationId: automation.id,
    eventId: event.id,
    eventType: event.type,
    entityId: subject.issueId,
    depth: event.causation?.depth ?? 0,
  };
  if (rule && !explainRule(rule, evaluation).matches) return 'no_match';
  if (await runExists(ctx.db, automation.id, event.id)) return 'duplicate';

  const recursion = checkRecursion(automation.id, event.causation);
  if (!recursion.run) {
    return (await recordSkipped(ctx.db, base, recursion.reason)) ? 'skipped' : 'duplicate';
  }
  if (!(await consumeBudget(ctx, automation.id))) {
    return (await recordSkipped(ctx.db, base, 'rate_limited')) ? 'skipped' : 'duplicate';
  }

  return inTransaction(ctx, async (tx, hooks) => {
    // Serializes the runs of this rule (exact counters) and sees edits made since evaluation.
    const [current] = await tx
      .select()
      .from(a)
      .where(and(eq(a.id, automation.id), eq(a.organizationId, org.id)))
      .for('update');
    if (!current || !current.enabled) return 'disabled';
    const currentRule = current.version === automation.version ? rule : parseRule(current.rule);
    if (currentRule && !explainRule(currentRule, evaluation).matches) return 'no_match';

    const [claimed] = await tx
      .insert(runs)
      .values({ ...base, status: 'succeeded' })
      .onConflictDoNothing({ target: [runs.automationId, runs.eventId] })
      .returning({ id: runs.id });
    if (!claimed) return 'duplicate';

    const finish = async (
      status: 'succeeded' | 'failed' | 'skipped',
      fields: {
        reason?: string | null;
        error?: string | null;
        actionsResult?: AutomationActionResultData[];
      },
    ) => {
      await tx
        .update(runs)
        .set({
          status,
          reason: fields.reason ?? null,
          error: fields.error ?? null,
          actionsResult: fields.actionsResult ?? [],
        })
        .where(eq(runs.id, claimed.id));
    };

    if (!currentRule) {
      await finish('failed', {
        reason: 'invalid_rule',
        error: 'The stored rule is no longer valid',
      });
      await recordExecution(ctx, tx, current, 'The stored rule is no longer valid');
      return 'failed';
    }
    const actions = currentRule.actions;

    const env: ActionEnv = {
      tx,
      hooks,
      ctx,
      org: automationOrgContext(org, current.id),
      actor: {
        type: 'automation',
        id: current.id,
        causation: childCausation(current.id, event.causation),
      },
      automation: { id: current.id, name: current.name, teamId: current.teamId },
      issueId: subject.issueId,
      notificationKey: claimed.id,
    };

    // The issue may have been deleted or moved out of the rule's team since the event.
    try {
      await currentIssue(env);
    } catch (err) {
      if (err instanceof ActionError) {
        await finish('skipped', { reason: err.code });
        return 'skipped';
      }
      throw err;
    }

    const pending: Array<() => Promise<void> | void> = [];
    const savepointHooks: AfterCommit = { afterCommit: (cb) => void pending.push(cb) };
    try {
      const results = await tx.transaction((sp) =>
        executeActions({ ...env, tx: sp, hooks: savepointHooks }, actions),
      );
      for (const cb of pending) hooks.afterCommit(cb);
      await finish('succeeded', { actionsResult: results });
      await recordExecution(ctx, tx, current, null);
      return 'succeeded';
    } catch (err) {
      if (!(err instanceof ActionsFailed)) throw err;
      await finish('failed', {
        reason: err.failure.code === 'internal_error' ? 'internal_error' : 'action_failed',
        error: err.failure.message,
        actionsResult: err.results,
      });
      await recordExecution(ctx, tx, current, err.failure.message);
      return 'failed';
    }
  });
}

/**
 * Counters after an executed run (the rule row is locked by the caller). A failure increments
 * the consecutive-failure streak and disables the rule at the threshold; a success resets it.
 */
async function recordExecution(
  ctx: AppContext,
  tx: Executor,
  current: AutomationRow,
  failure: string | null,
): Promise<void> {
  const streak = failure ? current.consecutiveFailures + 1 : 0;
  const disable = failure !== null && streak >= ctx.env.AUTOMATION_FAILURE_DISABLE_THRESHOLD;
  const disabledReason = disable
    ? `Disabled after ${streak} consecutive failed runs. Last error: ${failure}`.slice(0, 300)
    : current.disabledReason;
  await tx
    .update(a)
    .set({
      runCount: current.runCount + 1,
      failureCount: current.failureCount + (failure ? 1 : 0),
      consecutiveFailures: streak,
      lastRunAt: ctx.clock.now(),
      ...(disable ? { enabled: false, disabledReason, version: current.version + 1 } : {}),
      // Runs are not edits of the rule.
      updatedAt: disable ? ctx.clock.now() : sql`${a.updatedAt}`,
    })
    .where(eq(a.id, current.id));
  if (disable) {
    ctx.logger.warn(
      { automationId: current.id, organizationId: current.organizationId, streak },
      'automation disabled after repeated failures',
    );
    const actor: EventActor = { type: 'automation', id: current.id };
    await recordAudit(tx, {
      organizationId: current.organizationId,
      actor,
      action: 'automation.auto_disabled',
      targetType: 'automation',
      targetId: current.id,
      metadata: { name: current.name, consecutiveFailures: streak, lastError: failure },
    });
  }
}

/** Outbox entry point: evaluate every candidate rule of the event's organization. */
export async function processEvent(ctx: AppContext, event: OutboxEvent): Promise<EngineSummary> {
  const summary: EngineSummary = { candidates: 0, outcomes: {} };
  const subject = subjectOf(event);
  if (!subject) return summary;
  const candidates = await ctx.db
    .select()
    .from(a)
    .where(
      and(
        eq(a.organizationId, event.organizationId),
        eq(a.enabled, true),
        sql`${a.rule}->>'trigger' = ${subject.trigger}`,
        or(isNull(a.teamId), eq(a.teamId, subject.teamId)),
      ),
    )
    .orderBy(asc(a.createdAt), asc(a.id));
  summary.candidates = candidates.length;
  if (candidates.length === 0) return summary;
  const org = await loadLiveOrg(ctx.db, event.organizationId);
  if (!org) return summary;
  const evaluation = await subject.evaluation(ctx.db);
  if (!evaluation) return summary;

  for (const automation of candidates) {
    summary.outcomes[automation.id] = await runAutomation(
      ctx,
      org,
      automation,
      event,
      subject,
      evaluation,
    );
  }
  return summary;
}
