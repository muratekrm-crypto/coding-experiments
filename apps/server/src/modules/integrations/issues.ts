import { and, asc, eq, inArray, isNull, sql } from 'drizzle-orm';
import {
  formatIssueIdentifier,
  parseIssueIdentifier,
  type IssuePriority,
  type RichTextDoc,
} from '@nexus/shared';
import { formatRoom } from '@nexus/shared/realtime';
import { schema, type Executor } from '@nexus/db';
import type { AfterCommit, AppContext } from '../../context';
import { recordActivity } from '../../events/activity';
import { emit, type IssueSnapshotPayload } from '../../events/catalog';
import type { EventActor } from '../../events/outbox';
import { NotFoundError } from '../../lib/errors';
import { issueColumns, resolveIssueIdentifier } from '../../authz/resources';

/**
 * Issue writes performed by integrations (GitHub merge → complete, email → create). They follow
 * the issues module's invariants: per-team numbering via an atomic counter, the team's default
 * state for new issues, version bump on update, `issue.*` outbox events with snapshots,
 * activity history and realtime fan-out to the team/issue rooms.
 */

const i = schema.issues;
const t = schema.teams;
const ws = schema.workflowStates;

export async function issueSnapshot(
  db: Executor,
  orgId: string,
  issueId: string,
): Promise<IssueSnapshotPayload> {
  const [row] = await db
    .select({ issue: issueColumns, teamKey: t.key, stateType: ws.type, stateName: ws.name })
    .from(i)
    .innerJoin(t, eq(t.id, i.teamId))
    .innerJoin(ws, eq(ws.id, i.stateId))
    .where(and(eq(i.id, issueId), eq(i.organizationId, orgId)))
    .limit(1);
  if (!row) throw new NotFoundError('Issue');
  const labels = await db
    .select({ labelId: schema.issueLabels.labelId })
    .from(schema.issueLabels)
    .where(
      and(eq(schema.issueLabels.issueId, issueId), eq(schema.issueLabels.organizationId, orgId)),
    );
  const issue = row.issue;
  return {
    id: issue.id,
    identifier: formatIssueIdentifier(row.teamKey, issue.number),
    title: issue.title,
    teamId: issue.teamId,
    stateId: issue.stateId,
    stateType: row.stateType,
    stateName: row.stateName,
    priority: issue.priority as IssuePriority,
    assigneeId: issue.assigneeId,
    creatorId: issue.creatorId,
    projectId: issue.projectId,
    labelIds: labels.map((l) => l.labelId),
    estimate: issue.estimate,
    dueDate: issue.dueDate,
    parentId: issue.parentId,
  };
}

function publishIssue(
  ctx: AppContext,
  hooks: AfterCommit,
  orgId: string,
  type: 'issue.created' | 'issue.updated',
  snapshot: IssueSnapshotPayload,
): void {
  hooks.afterCommit(() =>
    ctx.realtime.publish([formatRoom('team', snapshot.teamId), formatRoom('issue', snapshot.id)], {
      type,
      orgId,
      actorId: null,
      data: { issue: snapshot },
    }),
  );
}

export interface LinkedIssue {
  id: string;
  identifier: string;
  teamId: string;
  projectId: string | null;
}

/**
 * Resolve identifiers ("ENG-42", or a former identifier of a renamed team / moved issue) to
 * non-archived issues of this organization only (team keys are unique per organization, so another
 * tenant's "ENG-42" can never match).
 */
export async function findIssuesByIdentifiers(
  db: Executor,
  orgId: string,
  identifiers: readonly string[],
  teamFilter: readonly string[] = [],
): Promise<LinkedIssue[]> {
  const parsed = identifiers
    .map((id) => parseIssueIdentifier(id))
    .filter((p): p is { teamKey: string; number: number } => p !== null)
    .slice(0, 100);
  if (parsed.length === 0) return [];
  const ids = new Set<string>();
  for (const p of parsed) {
    const id = await resolveIssueIdentifier(db, orgId, formatIssueIdentifier(p.teamKey, p.number));
    if (id) ids.add(id);
  }
  if (ids.size === 0) return [];
  const rows = await db
    .select({
      id: i.id,
      number: i.number,
      teamKey: t.key,
      teamId: i.teamId,
      projectId: i.projectId,
    })
    .from(i)
    .innerJoin(t, eq(t.id, i.teamId))
    .where(
      and(
        eq(i.organizationId, orgId),
        eq(t.organizationId, orgId),
        isNull(i.archivedAt),
        teamFilter.length > 0 ? inArray(i.teamId, [...teamFilter]) : undefined,
        inArray(i.id, [...ids]),
      ),
    );
  return rows.map((r) => ({
    id: r.id,
    identifier: formatIssueIdentifier(r.teamKey, r.number),
    teamId: r.teamId,
    projectId: r.projectId,
  }));
}

/**
 * Move an issue to its team's first completed state (by position). No-op (returns null) when
 * the issue is already completed/canceled or the team has no completed state.
 */
export async function completeIssue(
  ctx: AppContext,
  tx: Executor,
  hooks: AfterCommit,
  input: { orgId: string; issueId: string; actor: EventActor },
): Promise<IssueSnapshotPayload | null> {
  const [locked] = await tx
    .select({ id: i.id, teamId: i.teamId, stateType: ws.type })
    .from(i)
    .innerJoin(ws, eq(ws.id, i.stateId))
    .where(and(eq(i.id, input.issueId), eq(i.organizationId, input.orgId)))
    .limit(1)
    .for('update', { of: i });
  if (!locked || locked.stateType === 'completed' || locked.stateType === 'canceled') return null;
  const [target] = await tx
    .select({ id: ws.id })
    .from(ws)
    .where(
      and(
        eq(ws.teamId, locked.teamId),
        eq(ws.organizationId, input.orgId),
        eq(ws.type, 'completed'),
      ),
    )
    .orderBy(asc(ws.position), asc(ws.createdAt))
    .limit(1);
  if (!target) return null;
  const previous = await issueSnapshot(tx, input.orgId, locked.id);
  await tx
    .update(i)
    .set({
      stateId: target.id,
      completedAt: ctx.clock.now(),
      canceledAt: null,
      version: sql`${i.version} + 1`,
    })
    .where(and(eq(i.id, locked.id), eq(i.organizationId, input.orgId)));
  const current = await issueSnapshot(tx, input.orgId, locked.id);
  await emit(tx, 'issue.updated', {
    organizationId: input.orgId,
    aggregateType: 'issue',
    aggregateId: locked.id,
    actor: input.actor,
    payload: { issue: current, previous, changedFields: ['stateId'] },
  });
  await recordActivity(tx, {
    organizationId: input.orgId,
    actor: input.actor,
    entityType: 'issue',
    entityId: locked.id,
    action: 'updated',
    changes: { stateId: { from: previous.stateId, to: current.stateId } },
    teamId: current.teamId,
    projectId: current.projectId,
  });
  publishIssue(ctx, hooks, input.orgId, 'issue.updated', current);
  return current;
}

/** Create an issue in the team's default state (numbered atomically per team). */
export async function createIssue(
  ctx: AppContext,
  tx: Executor,
  hooks: AfterCommit,
  input: {
    orgId: string;
    teamId: string;
    title: string;
    description: RichTextDoc | null;
    descriptionText: string;
    creatorId: string;
    actor: EventActor;
  },
): Promise<IssueSnapshotPayload> {
  const [team] = await tx
    .update(t)
    .set({ issueCounter: sql`${t.issueCounter} + 1` })
    .where(and(eq(t.id, input.teamId), eq(t.organizationId, input.orgId), isNull(t.archivedAt)))
    .returning({ number: t.issueCounter });
  if (!team) throw new NotFoundError('Team');
  const [state] = await tx
    .select({ id: ws.id })
    .from(ws)
    .where(and(eq(ws.teamId, input.teamId), eq(ws.organizationId, input.orgId)))
    .orderBy(sql`${ws.isDefault} DESC`, asc(ws.position), asc(ws.createdAt))
    .limit(1);
  if (!state) throw new NotFoundError('Workflow state');
  const [issue] = await tx
    .insert(i)
    .values({
      organizationId: input.orgId,
      teamId: input.teamId,
      number: team.number,
      title: input.title,
      description: input.description,
      descriptionText: input.descriptionText,
      stateId: state.id,
      creatorId: input.creatorId,
    })
    .returning({ id: i.id });
  // The creator watches the issue (comment / status notifications), as for UI-created issues.
  await tx
    .insert(schema.issueSubscribers)
    .values({ issueId: issue!.id, userId: input.creatorId, organizationId: input.orgId })
    .onConflictDoNothing();
  const snapshot = await issueSnapshot(tx, input.orgId, issue!.id);
  await emit(tx, 'issue.created', {
    organizationId: input.orgId,
    aggregateType: 'issue',
    aggregateId: issue!.id,
    actor: input.actor,
    payload: { issue: snapshot },
  });
  await recordActivity(tx, {
    organizationId: input.orgId,
    actor: input.actor,
    entityType: 'issue',
    entityId: issue!.id,
    action: 'created',
    teamId: input.teamId,
  });
  publishIssue(ctx, hooks, input.orgId, 'issue.created', snapshot);
  return snapshot;
}
