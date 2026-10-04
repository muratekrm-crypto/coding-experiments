import { and, asc, eq } from 'drizzle-orm';
import { formatIssueIdentifier, orgRoutes, textToDoc } from '@nexus/shared';
import type { AutomationAction } from '@nexus/shared/automation';
import { commentsContract, type issuesContract } from '@nexus/shared/contracts';
import { schema, type Executor } from '@nexus/db';
import type { AfterCommit, AppContext } from '../../context';
import type { EventActor } from '../../events/outbox';
import { loadIssue, type IssueRow, type TeamRow } from '../../authz/resources';
import type { OrgContext } from '../../http/route';
import {
  AppError,
  NotFoundError,
  ServiceUnavailableError,
  ValidationError,
} from '../../lib/errors';
import { isSerializationFailure, mapDbError } from '../../lib/db-errors';
import { redactString } from '../../lib/redact';
import { loadIssueTarget } from '../comments/access';
import { insertComment } from '../comments/service';
import { labelIdsOf } from '../issues/internal';
import { applyIssueUpdate } from '../issues/service';
import type { PlannedNotification } from '../notifications/plan';
import { deliverNotifications } from '../notifications/service';

/**
 * Action executors. Every action acts on the triggering issue only, through the owning
 * module's service (issues: `applyIssueUpdate`, comments: `insertComment`, notifications:
 * `deliverNotifications`), inside the run's transaction and with the automation as actor — so
 * business rules, activity history, domain events (carrying the causal chain) and realtime
 * publishes are exactly those of a person making the same change.
 *
 * Privileges: the engine passes a system authorization context (owner role) bound to the
 * automation's organization; before every action the issue is re-loaded tenant-scoped and its
 * team re-checked against the rule's scope, so a rule never touches another org's or another
 * team's issues.
 */

export interface ActionEnv {
  tx: Executor;
  hooks: AfterCommit;
  ctx: AppContext;
  /** System authorization context of the automation's organization. */
  org: OrgContext;
  actor: EventActor;
  automation: { id: string; name: string; teamId: string | null };
  issueId: string;
  /** Idempotency key for notifications (the run id: one notification per user per run). */
  notificationKey: string;
}

export type ActionOutcome = { status: 'succeeded' | 'noop'; details: Record<string, unknown> };

/** A failure the engine itself detects (as opposed to one raised by a service). */
export class ActionError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'ActionError';
  }
}

/** Transient infrastructure failures: the job should be retried instead of recording a failure. */
export function isTransientError(err: unknown): boolean {
  if (err instanceof ServiceUnavailableError) return true;
  return isSerializationFailure(err) || mapDbError(err) instanceof ServiceUnavailableError;
}

/** Map any action error to a public (redacted, stack-free) code + message. */
export function describeFailure(err: unknown): { code: string; message: string } {
  if (err instanceof ActionError) return { code: err.code, message: err.message };
  const mapped = mapDbError(err);
  if (mapped instanceof AppError) {
    const issues = mapped instanceof ValidationError ? fieldIssues(mapped) : [];
    const detail = issues.length ? `: ${issues.join('; ')}` : '';
    return {
      code: mapped.code,
      message: redactString(`${mapped.message}${detail}`).slice(0, 1000),
    };
  }
  return { code: 'internal_error', message: 'The action failed because of an internal error' };
}

function fieldIssues(err: ValidationError): string[] {
  const details = err.details as { issues?: Array<{ message?: string }> } | undefined;
  return (details?.issues ?? []).map((i) => String(i.message ?? '')).filter(Boolean);
}

interface CurrentIssue {
  issue: IssueRow;
  team: TeamRow;
}

/** The triggering issue, re-read inside the run (tenant-scoped) and checked against the scope. */
export async function currentIssue(env: ActionEnv): Promise<CurrentIssue> {
  let access;
  try {
    access = await loadIssue(env.tx, env.org, env.issueId);
  } catch (err) {
    if (err instanceof NotFoundError)
      throw new ActionError('issue_not_found', 'The issue no longer exists');
    throw err;
  }
  if (env.automation.teamId && access.issue.teamId !== env.automation.teamId)
    throw new ActionError('out_of_scope', "The issue is no longer in the automation's team");
  return { issue: access.issue, team: access.team };
}

async function teamLead(db: Executor, orgId: string, teamId: string): Promise<string | null> {
  const [lead] = await db
    .select({ userId: schema.teamMembers.userId })
    .from(schema.teamMembers)
    .where(
      and(
        eq(schema.teamMembers.organizationId, orgId),
        eq(schema.teamMembers.teamId, teamId),
        eq(schema.teamMembers.role, 'lead'),
      ),
    )
    .orderBy(asc(schema.teamMembers.createdAt), asc(schema.teamMembers.userId))
    .limit(1);
  return lead?.userId ?? null;
}

async function watchersOf(db: Executor, orgId: string, issueId: string): Promise<string[]> {
  const rows = await db
    .select({ userId: schema.issueSubscribers.userId })
    .from(schema.issueSubscribers)
    .where(
      and(
        eq(schema.issueSubscribers.organizationId, orgId),
        eq(schema.issueSubscribers.issueId, issueId),
      ),
    );
  return rows.map((r) => r.userId);
}

async function update(
  env: ActionEnv,
  body: issuesContract.UpdateIssueBody,
): Promise<'succeeded' | 'noop'> {
  const { changedFields } = await applyIssueUpdate(
    env.tx,
    env.hooks,
    env.ctx,
    env.org,
    env.actor,
    env.issueId,
    body,
  );
  return changedFields.length > 0 ? 'succeeded' : 'noop';
}

async function notify(
  env: ActionEnv,
  current: CurrentIssue,
  userIds: readonly string[],
  message: string | undefined,
): Promise<ActionOutcome> {
  const { issue, team } = current;
  const identifier = formatIssueIdentifier(team.key, issue.number);
  const planned: PlannedNotification[] = [...new Set(userIds)].map((userId) => ({
    userId,
    type: 'automation',
    entityType: 'issue',
    entityId: issue.id,
    groupKey: `issue:${issue.id}`,
    data: {
      title: issue.title,
      identifier,
      url: orgRoutes.issue(identifier),
      excerpt: message || env.automation.name,
      automationId: env.automation.id,
      automationName: env.automation.name,
    },
    // Recipients who cannot read the issue are dropped by deliverNotifications.
    access: { kind: 'issue', id: issue.id },
  }));
  const { created } = await deliverNotifications(
    env.ctx,
    {
      organizationId: env.org.id,
      eventId: env.notificationKey,
      actorUserId: null,
      notifications: planned,
    },
    { tx: env.tx, hooks: env.hooks },
  );
  return { status: created > 0 ? 'succeeded' : 'noop', details: { recipients: created } };
}

/** Execute one action against the triggering issue (inside the caller's transaction). */
export async function executeAction(
  env: ActionEnv,
  action: AutomationAction,
): Promise<ActionOutcome> {
  const current = await currentIssue(env);
  const { issue } = current;
  switch (action.type) {
    case 'notify_watchers':
      return notify(env, current, await watchersOf(env.tx, env.org.id, issue.id), action.message);
    case 'notify_users':
      return notify(env, current, action.userIds, action.message);
    case 'assign': {
      let assigneeId: string | null;
      if (action.assignee === 'team_lead') {
        assigneeId = await teamLead(env.tx, env.org.id, issue.teamId);
        if (!assigneeId) throw new ActionError('team_has_no_lead', "The issue's team has no lead");
      } else if (action.assignee === 'creator') {
        assigneeId = issue.creatorId;
        if (!assigneeId) throw new ActionError('issue_has_no_creator', 'The issue has no creator');
      } else {
        assigneeId = action.assignee;
      }
      if (assigneeId === issue.assigneeId) return { status: 'noop', details: { assigneeId } };
      return { status: await update(env, { assigneeId }), details: { assigneeId } };
    }
    case 'set_priority':
      if (action.priority === issue.priority)
        return { status: 'noop', details: { priority: action.priority } };
      return {
        status: await update(env, { priority: action.priority }),
        details: { priority: action.priority },
      };
    case 'set_state':
      if (action.stateId === issue.stateId)
        return { status: 'noop', details: { stateId: action.stateId } };
      return {
        status: await update(env, { stateId: action.stateId }),
        details: { stateId: action.stateId },
      };
    case 'add_label':
    case 'remove_label': {
      const has = (await labelIdsOf(env.tx, env.org.id, issue.id)).includes(action.labelId);
      const details = { labelId: action.labelId };
      if (has === (action.type === 'add_label')) return { status: 'noop', details };
      const body =
        action.type === 'add_label'
          ? { addLabelIds: [action.labelId] }
          : { removeLabelIds: [action.labelId] };
      return { status: await update(env, body), details };
    }
    case 'move_to_project':
      if (action.projectId === issue.projectId)
        return { status: 'noop', details: { projectId: action.projectId } };
      return {
        status: await update(env, { projectId: action.projectId }),
        details: { projectId: action.projectId },
      };
    case 'add_comment': {
      const input = commentsContract.createCommentBody.parse({ body: textToDoc(action.body) });
      const comment = await insertComment(
        env.tx,
        env.hooks,
        env.ctx,
        env.org,
        env.actor,
        (db) => loadIssueTarget(db, env.org, issue.id),
        input,
        null,
      );
      return { status: 'succeeded', details: { commentId: comment.id } };
    }
  }
}
