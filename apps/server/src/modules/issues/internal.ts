import { and, eq, inArray, isNull, sql } from 'drizzle-orm';
import { extractPlainText, LIMITS, type RichTextDoc } from '@nexus/shared';
import type { Action, TeamCtx } from '@nexus/shared/authz';
import { formatRoom } from '@nexus/shared/realtime';
import { schema, type Executor } from '@nexus/db';
import type { AfterCommit, AppContext } from '../../context';
import { recordActivity } from '../../events/activity';
import { emit, type IssueSnapshotPayload } from '../../events/catalog';
import type { EventActor } from '../../events/outbox';
import {
  authorize,
  loadIssue,
  readableTeamIds,
  type IssueAccess,
  type IssueRow,
  type TeamRow,
} from '../../authz/resources';
import type { OrgContext } from '../../http/route';
import { AppError, NotFoundError } from '../../lib/errors';
import type { Viewer } from './dto';
import { snapshotOf } from './dto';
import { initialSortOrder, lifecycleFor } from './logic';
import type { StateRow } from './validation';

export type IssueInsert = typeof schema.issues.$inferInsert;

/** Resource descriptor for creating an issue in a team. */
export const newIssueResource = (team: TeamCtx) =>
  ({ kind: 'issue', team, isCreator: true, isAssignee: false }) as const;

export async function viewerOf(db: Executor, org: OrgContext): Promise<Viewer> {
  return {
    userId: org.subject.userId,
    role: org.role,
    readableTeamIds: new Set(await readableTeamIds(db, org)),
  };
}

/**
 * Load an issue for a write: resolve the reference, check the caller can see it (so outsiders
 * cannot even lock rows), take the row lock, then re-load and authorize against the fresh row
 * (the team may have changed while we waited for the lock).
 *
 * Issue row locks use FOR NO KEY UPDATE (we never change primary keys): it still serializes
 * writers but does not block the FOR KEY SHARE locks taken by foreign-key checks, so creating a
 * sub-issue or re-parenting under an issue that someone is editing neither waits nor deadlocks.
 */
export async function lockIssueForWrite(
  tx: Executor,
  org: OrgContext,
  ref: string,
  action: Action = 'update',
): Promise<IssueAccess> {
  const first = await loadIssue(tx, org, ref);
  authorize(org, 'read', first.resource, 'Issue');
  await tx
    .select({ id: schema.issues.id })
    .from(schema.issues)
    .where(and(eq(schema.issues.id, first.issue.id), eq(schema.issues.organizationId, org.id)))
    .for('no key update');
  const access = await loadIssue(tx, org, first.issue.id);
  authorize(org, action, access.resource, 'Issue');
  return access;
}

/**
 * Atomically allocate the next per-team issue number (row lock on the team until commit). Also the
 * authoritative "team is not archived" check: the UPDATE re-evaluates `archived_at` after waiting
 * for a concurrent archive, so an issue can never be created in a team archived meanwhile.
 */
export async function allocateIssueNumber(
  tx: Executor,
  orgId: string,
  teamId: string,
): Promise<number> {
  const [row] = await tx
    .update(schema.teams)
    .set({
      issueCounter: sql`${schema.teams.issueCounter} + 1`,
      // Numbering is not a team edit: keep updated_at (drizzle would otherwise bump it).
      updatedAt: sql`${schema.teams.updatedAt}`,
    })
    .where(
      and(
        eq(schema.teams.id, teamId),
        eq(schema.teams.organizationId, orgId),
        isNull(schema.teams.archivedAt),
      ),
    )
    .returning({ n: schema.teams.issueCounter });
  if (!row) {
    const [team] = await tx
      .select({ id: schema.teams.id })
      .from(schema.teams)
      .where(and(eq(schema.teams.id, teamId), eq(schema.teams.organizationId, orgId)))
      .limit(1);
    if (team) throw new AppError('unprocessable', 'Team is archived', { reason: 'archived' });
    throw new NotFoundError('Team');
  }
  return row.n;
}

export async function labelIdsOf(db: Executor, orgId: string, issueId: string): Promise<string[]> {
  const rows = await db
    .select({ id: schema.issueLabels.labelId })
    .from(schema.issueLabels)
    .where(
      and(eq(schema.issueLabels.organizationId, orgId), eq(schema.issueLabels.issueId, issueId)),
    );
  return rows.map((r) => r.id).sort();
}

export async function replaceLabels(
  tx: Executor,
  orgId: string,
  issueId: string,
  from: readonly string[],
  to: readonly string[],
): Promise<void> {
  const removed = from.filter((id) => !to.includes(id));
  const added = to.filter((id) => !from.includes(id));
  if (removed.length > 0)
    await tx
      .delete(schema.issueLabels)
      .where(
        and(
          eq(schema.issueLabels.organizationId, orgId),
          eq(schema.issueLabels.issueId, issueId),
          inArray(schema.issueLabels.labelId, removed),
        ),
      );
  if (added.length > 0)
    await tx
      .insert(schema.issueLabels)
      .values(added.map((labelId) => ({ issueId, labelId, organizationId: orgId })))
      .onConflictDoNothing();
}

export async function subscribe(
  tx: Executor,
  orgId: string,
  issueId: string,
  userIds: readonly (string | null | undefined)[],
): Promise<void> {
  const ids = [...new Set(userIds.filter((u): u is string => typeof u === 'string'))];
  if (ids.length === 0) return;
  await tx
    .insert(schema.issueSubscribers)
    .values(ids.map((userId) => ({ issueId, userId, organizationId: orgId })))
    .onConflictDoNothing();
}

export const sameSet = (a: readonly string[], b: readonly string[]): boolean =>
  a.length === b.length && a.every((x) => b.includes(x));

export const descriptionText = (doc: RichTextDoc | null): string =>
  doc ? extractPlainText(doc, LIMITS.descriptionTextMax) : '';

/** Publish an issue event to its team room(s) and the issue room after commit. */
export function publishIssueEvent(
  ctx: Pick<AppContext, 'realtime'>,
  hooks: AfterCommit,
  input: {
    type: 'issue.created' | 'issue.updated' | 'issue.archived' | 'issue.restored' | 'issue.deleted';
    orgId: string;
    actor: EventActor;
    issue: IssueSnapshotPayload;
    changedFields?: string[];
    /**
     * Team rooms the issue just left (a team move). They are told only that it changed (its id):
     * their readers may not be allowed to see the issue in its new team.
     */
    previousTeamIds?: readonly string[];
  },
): void {
  const event = {
    type: input.type,
    orgId: input.orgId,
    actorId: input.actor.id,
  };
  const changed = input.changedFields ? { changedFields: input.changedFields } : {};
  const previous = (input.previousTeamIds ?? []).map((id) => formatRoom('team', id));
  hooks.afterCommit(async () => {
    await ctx.realtime.publish(
      [formatRoom('team', input.issue.teamId), formatRoom('issue', input.issue.id)],
      { ...event, data: { issue: input.issue, ...changed } },
    );
    if (previous.length > 0)
      await ctx.realtime.publish(previous, {
        ...event,
        data: { issue: { id: input.issue.id }, ...changed },
      });
  });
}

export interface NewIssueValues {
  title: string;
  description: RichTextDoc | null;
  priority: number;
  assigneeId: string | null;
  creatorId: string | null;
  projectId: string | null;
  milestoneId: string | null;
  parentId: string | null;
  estimate: number | null;
  dueDate: string | null;
  startDate: string | null;
  customFields: Record<string, unknown>;
  recurrence: IssueRow['recurrence'];
}

/**
 * Insert a fully validated issue: allocate its number, write labels and subscribers, record
 * activity, emit `issue.created` and schedule the realtime publish. Callers validate input.
 */
export async function insertIssue(
  tx: Executor,
  ctx: Pick<AppContext, 'realtime' | 'clock'>,
  hooks: AfterCommit,
  args: {
    orgId: string;
    actor: EventActor;
    team: Pick<TeamRow, 'id' | 'key'>;
    state: Pick<StateRow, 'id' | 'name' | 'type'>;
    values: NewIssueValues;
    labelIds: readonly string[];
    subscriberIds: readonly (string | null)[];
    activityChanges?: Record<string, { from: unknown; to: unknown }>;
  },
): Promise<IssueRow> {
  const now = ctx.clock.now();
  const number = await allocateIssueNumber(tx, args.orgId, args.team.id);
  const v = args.values;
  const [row] = await tx
    .insert(schema.issues)
    .values({
      organizationId: args.orgId,
      teamId: args.team.id,
      number,
      title: v.title,
      description: v.description,
      descriptionText: descriptionText(v.description),
      stateId: args.state.id,
      priority: v.priority,
      assigneeId: v.assigneeId,
      creatorId: v.creatorId,
      projectId: v.projectId,
      milestoneId: v.milestoneId,
      parentId: v.parentId,
      estimate: v.estimate,
      dueDate: v.dueDate,
      startDate: v.startDate,
      sortOrder: initialSortOrder(number),
      recurrence: v.recurrence,
      nextRecurrenceDate: v.recurrence?.nextDate ?? null,
      customFields: v.customFields,
      ...lifecycleFor(
        { startedAt: null, completedAt: null, canceledAt: null },
        args.state.type,
        now,
      ),
      createdAt: now,
      updatedAt: now,
    })
    .returning();
  const issue = row!;
  const labelIds = [...new Set(args.labelIds)].sort();
  if (labelIds.length > 0)
    await tx
      .insert(schema.issueLabels)
      .values(
        labelIds.map((labelId) => ({ issueId: issue.id, labelId, organizationId: args.orgId })),
      );
  await subscribe(tx, args.orgId, issue.id, args.subscriberIds);
  await recordActivity(tx, {
    organizationId: args.orgId,
    actor: args.actor,
    entityType: 'issue',
    entityId: issue.id,
    action: 'created',
    changes: args.activityChanges ?? {},
    teamId: issue.teamId,
    projectId: issue.projectId,
  });
  const snapshot = snapshotOf(issue, args.team, args.state, labelIds);
  await emit(tx, 'issue.created', {
    organizationId: args.orgId,
    aggregateType: 'issue',
    aggregateId: issue.id,
    actor: args.actor,
    payload: { issue: snapshot },
  });
  publishIssueEvent(ctx, hooks, {
    type: 'issue.created',
    orgId: args.orgId,
    actor: args.actor,
    issue: snapshot,
  });
  return issue;
}
