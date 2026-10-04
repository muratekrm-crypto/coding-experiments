import { and, asc, count, eq, or, sql } from 'drizzle-orm';
import type { IssueRelationType } from '@nexus/shared';
import type { issuesContract } from '@nexus/shared/contracts';
import { schema, type Executor } from '@nexus/db';
import { inTransaction, type AfterCommit, type AppContext } from '../../context';
import { recordActivity } from '../../events/activity';
import { emit } from '../../events/catalog';
import type { EventActor } from '../../events/outbox';
import { authorize, loadIssue, type IssueRow, issueColumns } from '../../authz/resources';
import type { OrgContext } from '../../http/route';
import { ConflictError, NotFoundError, ValidationError } from '../../lib/errors';
import { loadSnapshot } from './dto';
import { publishIssueEvent } from './internal';
import { normalizeRelation, relationDirection } from './logic';

type AddRelationBody = issuesContract.AddRelationBody;
type IssueRelation = issuesContract.IssueRelation;

/**
 * Issue relations (blocks / relates / duplicates, reverse directions exposed as blocked_by /
 * duplicated_by) and watchers. Relation changes emit `issue.updated` with changedFields
 * ['relations'] on both issues so watchers of either side get dependency_change notifications.
 */

async function announceRelationChange(
  tx: Executor,
  ctx: Pick<AppContext, 'realtime'>,
  hooks: AfterCommit,
  args: {
    org: OrgContext;
    actor: EventActor;
    issues: IssueRow[];
    action: 'relation_added' | 'relation_removed';
    relation: { issueId: string; relatedIssueId: string; type: IssueRelationType };
  },
): Promise<void> {
  for (const issue of args.issues) {
    const view = relationDirection(args.relation, issue.id);
    await recordActivity(tx, {
      organizationId: args.org.id,
      actor: args.actor,
      entityType: 'issue',
      entityId: issue.id,
      action: args.action,
      changes: {
        relations:
          args.action === 'relation_added'
            ? { from: null, to: { type: view.direction, issueId: view.otherId } }
            : { from: { type: view.direction, issueId: view.otherId }, to: null },
      },
      teamId: issue.teamId,
      projectId: issue.projectId,
    });
    const snapshot = await loadSnapshot(tx, args.org.id, issue);
    await emit(tx, 'issue.updated', {
      organizationId: args.org.id,
      aggregateType: 'issue',
      aggregateId: issue.id,
      actor: args.actor,
      payload: { issue: snapshot, previous: snapshot, changedFields: ['relations'] },
    });
    publishIssueEvent(ctx, hooks, {
      type: 'issue.updated',
      orgId: args.org.id,
      actor: args.actor,
      issue: snapshot,
      changedFields: ['relations'],
    });
  }
}

/** Serialize relation edits per unordered issue pair (prevents A→B / B→A races). */
async function lockPair(tx: Executor, a: string, b: string): Promise<void> {
  const key = a < b ? `${a}:${b}` : `${b}:${a}`;
  await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${`issue-rel:${key}`}, 0))`);
}

export async function addRelation(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  ref: string,
  body: AddRelationBody,
): Promise<IssueRelation> {
  return inTransaction(ctx, async (tx, hooks) => {
    const source = await loadIssue(tx, org, ref);
    authorize(org, 'update', source.resource, 'Issue');
    const target = await loadIssue(tx, org, body.relatedIssueId);
    authorize(org, 'read', target.resource, 'Related issue');
    if (source.issue.id === target.issue.id)
      throw new ValidationError('An issue cannot be related to itself', [
        { path: 'body.relatedIssueId', message: 'Must be another issue' },
      ]);
    const rel = normalizeRelation(source.issue.id, target.issue.id, body.type);
    await lockPair(tx, rel.issueId, rel.relatedIssueId);

    const r = schema.issueRelations;
    const existing = await tx
      .select({ issueId: r.issueId, relatedIssueId: r.relatedIssueId, type: r.type })
      .from(r)
      .where(
        and(
          eq(r.organizationId, org.id),
          or(
            and(eq(r.issueId, rel.issueId), eq(r.relatedIssueId, rel.relatedIssueId)),
            and(eq(r.issueId, rel.relatedIssueId), eq(r.relatedIssueId, rel.issueId)),
          ),
        ),
      );
    for (const e of existing) {
      const sameDirection = e.issueId === rel.issueId;
      if (e.type === rel.type && (sameDirection || rel.type === 'relates'))
        throw new ConflictError('These issues are already related this way', 'already_exists');
      if (e.type === rel.type && !sameDirection)
        throw new ConflictError(`The inverse relation already exists; remove it first`, 'conflict');
    }

    const [row] = await tx
      .insert(r)
      .values({
        organizationId: org.id,
        issueId: rel.issueId,
        relatedIssueId: rel.relatedIssueId,
        type: rel.type,
        createdById: org.subject.userId,
      })
      .returning();
    await announceRelationChange(tx, ctx, hooks, {
      org,
      actor,
      issues: [source.issue, target.issue],
      action: 'relation_added',
      relation: rel,
    });
    const state = await tx
      .select({
        id: schema.workflowStates.id,
        name: schema.workflowStates.name,
        type: schema.workflowStates.type,
        color: schema.workflowStates.color,
      })
      .from(schema.workflowStates)
      .where(eq(schema.workflowStates.id, target.issue.stateId))
      .limit(1);
    return {
      id: row!.id,
      type: relationDirection(rel, source.issue.id).direction,
      issue: {
        id: target.issue.id,
        identifier: `${target.team.key}-${target.issue.number}`,
        title: target.issue.title,
        state: state[0]!,
      },
    };
  });
}

export async function removeRelation(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  ref: string,
  relationId: string,
): Promise<void> {
  await inTransaction(ctx, async (tx, hooks) => {
    const source = await loadIssue(tx, org, ref);
    authorize(org, 'update', source.resource, 'Issue');
    const r = schema.issueRelations;
    const [rel] = await tx
      .delete(r)
      .where(
        and(
          eq(r.id, relationId),
          eq(r.organizationId, org.id),
          or(eq(r.issueId, source.issue.id), eq(r.relatedIssueId, source.issue.id)),
        ),
      )
      .returning();
    if (!rel) throw new NotFoundError('Relation');
    const otherId = rel.issueId === source.issue.id ? rel.relatedIssueId : rel.issueId;
    const [other] = await tx
      .select(issueColumns)
      .from(schema.issues)
      .where(and(eq(schema.issues.id, otherId), eq(schema.issues.organizationId, org.id)))
      .limit(1);
    await announceRelationChange(tx, ctx, hooks, {
      org,
      actor,
      issues: other ? [source.issue, other] : [source.issue],
      action: 'relation_removed',
      relation: rel,
    });
  });
}

// --------------------------------------------------------------------------------- watchers

async function watchState(db: Executor, orgId: string, issueId: string, userId: string) {
  const s = schema.issueSubscribers;
  const [row] = await db
    .select({
      n: count(),
      me: sql<boolean>`coalesce(bool_or(${s.userId} = ${userId}), false)`,
    })
    .from(s)
    .where(and(eq(s.organizationId, orgId), eq(s.issueId, issueId)));
  return { isWatching: Boolean(row?.me), watcherCount: Number(row?.n ?? 0) };
}

export async function listWatchers(ctx: AppContext, org: OrgContext, ref: string) {
  const access = await loadIssue(ctx.db, org, ref);
  authorize(org, 'read', access.resource, 'Issue');
  const s = schema.issueSubscribers;
  const u = schema.users;
  return ctx.db
    .select({ id: u.id, name: u.name, avatarUrl: u.avatarUrl })
    .from(s)
    .innerJoin(u, eq(u.id, s.userId))
    .where(and(eq(s.organizationId, org.id), eq(s.issueId, access.issue.id)))
    .orderBy(sql`lower(${u.name})`, asc(u.id))
    .limit(500);
}

/** Subscribe / unsubscribe the caller (anyone who can read the issue may watch it). */
export async function setWatching(
  ctx: AppContext,
  org: OrgContext,
  ref: string,
  watching: boolean,
): Promise<{ isWatching: boolean; watcherCount: number }> {
  const access = await loadIssue(ctx.db, org, ref);
  authorize(org, 'read', access.resource, 'Issue');
  const s = schema.issueSubscribers;
  if (watching) {
    await ctx.db
      .insert(s)
      .values({ issueId: access.issue.id, userId: org.subject.userId, organizationId: org.id })
      .onConflictDoNothing();
  } else {
    await ctx.db
      .delete(s)
      .where(
        and(
          eq(s.organizationId, org.id),
          eq(s.issueId, access.issue.id),
          eq(s.userId, org.subject.userId),
        ),
      );
  }
  return watchState(ctx.db, org.id, access.issue.id, org.subject.userId);
}
