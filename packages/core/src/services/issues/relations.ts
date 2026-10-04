import { isUniqueViolation, Prisma } from '@nexus/db';
import type { IssueRelationType, Page } from '@nexus/shared';
import type { ActivityDto, IssueDetail } from '@nexus/shared/schemas';
import { assertCan, canDo, teamAttrs, TEAM_ATTR_SELECT } from '../../authz.js';
import type { OrgContext } from '../../context.js';
import type { CoreDeps } from '../../deps.js';
import { AlreadyExistsError, NotFoundError, ValidationError } from '../../errors.js';
import { realtimeEvent, recordEvent, transact } from '../../events.js';
import { asJson, iso } from '../../presenters.js';
import { listEntityActivity, recordActivity } from '../activity.js';
import { identifierOf, resolveIssue, snapshotOf } from './common.js';
import { getIssueDetail } from './queries.js';

/** True if `from` already (transitively) blocks... `to` via BLOCKS edges. */
async function blocksTransitively(
  deps: CoreDeps,
  orgId: string,
  from: string,
  to: string,
): Promise<boolean> {
  const rows = await deps.db.$queryRaw<{ found: boolean }[]>(Prisma.sql`
    WITH RECURSIVE chain(id, depth) AS (
      SELECT related_issue_id, 1 FROM issue_relations WHERE organization_id = ${orgId}::uuid AND type = 'BLOCKS' AND issue_id = ${from}::uuid
      UNION
      SELECT r.related_issue_id, c.depth + 1 FROM issue_relations r JOIN chain c ON r.issue_id = c.id
       WHERE r.organization_id = ${orgId}::uuid AND r.type = 'BLOCKS' AND c.depth < 50
    )
    SELECT EXISTS (SELECT 1 FROM chain WHERE id = ${to}::uuid) AS found`);
  return rows[0]?.found === true;
}

export async function createRelation(
  deps: CoreDeps,
  ctx: OrgContext,
  idOrIdentifier: string,
  input: { type: IssueRelationType; relatedIssueId: string },
): Promise<IssueDetail> {
  const issue = await resolveIssue(deps, ctx, idOrIdentifier);
  assertCan(
    ctx.principal,
    'update',
    { kind: 'issue', team: teamAttrs(issue.team), issue: { creatorId: issue.creatorId } },
    'Issue',
  );
  const related = await resolveIssue(deps, ctx, input.relatedIssueId);
  if (related.id === issue.id)
    throw new ValidationError('An issue cannot relate to itself', [
      { path: ['relatedIssueId'], message: 'Same issue' },
    ]);
  if (
    input.type === 'BLOCKS' &&
    (await blocksTransitively(deps, ctx.orgId, related.id, issue.id))
  ) {
    throw new ValidationError('This would create a blocking cycle', [
      { path: ['relatedIssueId'], message: 'Cycle detected' },
    ]);
  }
  await transact(deps.db, async (tx, uow) => {
    try {
      await tx.issueRelation.create({
        data: {
          organizationId: ctx.orgId,
          type: input.type,
          issueId: issue.id,
          relatedIssueId: related.id,
          createdById: ctx.principal.userId,
        },
      });
    } catch (err) {
      if (isUniqueViolation(err))
        throw new AlreadyExistsError('These issues are already related this way');
      throw err;
    }
    const meta = { type: input.type, related: identifierOf(related) };
    await recordActivity(tx, {
      orgId: ctx.orgId,
      actor: ctx.actor,
      entityType: 'issue',
      entityId: issue.id,
      action: 'issue.relation_added',
      metadata: meta,
    });
    await recordActivity(tx, {
      orgId: ctx.orgId,
      actor: ctx.actor,
      entityType: 'issue',
      entityId: related.id,
      action: 'issue.relation_added',
      metadata: { type: input.type, related: identifierOf(issue), inverse: true },
    });
    await recordEvent(tx, ctx.orgId, ctx.actor, {
      type: 'issue.dependency_changed',
      entityType: 'issue',
      entityId: issue.id,
      payload: {
        issue: snapshotOf(issue),
        relatedIssueId: related.id,
        relationType: input.type,
        change: 'added',
        identifier: identifierOf(issue),
      },
    });
    const event = realtimeEvent(
      'issue.relations_changed',
      ctx.orgId,
      ctx.actor.userId,
      { issueIds: [issue.id, related.id] },
      deps.now(),
    );
    uow.afterCommit(() =>
      Promise.all([
        deps.realtime.publish(`issue:${issue.id}`, event),
        deps.realtime.publish(`issue:${related.id}`, event),
      ]).then(() => undefined),
    );
  });
  return getIssueDetail(deps, ctx, issue.id);
}

export async function deleteRelation(
  deps: CoreDeps,
  ctx: OrgContext,
  relationId: string,
): Promise<void> {
  const relation = await deps.db.issueRelation.findFirst({
    where: { id: relationId, organizationId: ctx.orgId },
    select: {
      id: true,
      type: true,
      issueId: true,
      relatedIssueId: true,
      issue: { select: { creatorId: true, team: { select: TEAM_ATTR_SELECT } } },
    },
  });
  if (
    !relation ||
    !canDo(ctx.principal, 'read', { kind: 'issue', team: teamAttrs(relation.issue.team) })
  )
    throw new NotFoundError('Relation');
  assertCan(
    ctx.principal,
    'update',
    {
      kind: 'issue',
      team: teamAttrs(relation.issue.team),
      issue: { creatorId: relation.issue.creatorId },
    },
    'Issue',
  );
  await transact(deps.db, async (tx, uow) => {
    await tx.issueRelation.delete({ where: { id: relation.id } });
    await recordActivity(tx, {
      orgId: ctx.orgId,
      actor: ctx.actor,
      entityType: 'issue',
      entityId: relation.issueId,
      action: 'issue.relation_removed',
      metadata: { type: relation.type },
    });
    await recordEvent(tx, ctx.orgId, ctx.actor, {
      type: 'issue.dependency_changed',
      entityType: 'issue',
      entityId: relation.issueId,
      payload: {
        relatedIssueId: relation.relatedIssueId,
        relationType: relation.type,
        change: 'removed',
      },
    });
    const event = realtimeEvent(
      'issue.relations_changed',
      ctx.orgId,
      ctx.actor.userId,
      { issueIds: [relation.issueId, relation.relatedIssueId] },
      deps.now(),
    );
    uow.afterCommit(() =>
      Promise.all([
        deps.realtime.publish(`issue:${relation.issueId}`, event),
        deps.realtime.publish(`issue:${relation.relatedIssueId}`, event),
      ]).then(() => undefined),
    );
  });
}

export async function setWatching(
  deps: CoreDeps,
  ctx: OrgContext,
  idOrIdentifier: string,
  watching: boolean,
): Promise<{ watching: boolean }> {
  const issue = await resolveIssue(deps, ctx, idOrIdentifier);
  if (watching) {
    await deps.db.issueSubscriber.createMany({
      data: [{ organizationId: ctx.orgId, issueId: issue.id, userId: ctx.principal.userId }],
      skipDuplicates: true,
    });
  } else {
    await deps.db.issueSubscriber.deleteMany({
      where: { issueId: issue.id, userId: ctx.principal.userId },
    });
  }
  return { watching };
}

export async function issueActivity(
  deps: CoreDeps,
  ctx: OrgContext,
  idOrIdentifier: string,
  q: { limit: number; cursor?: string | undefined },
): Promise<Page<ActivityDto>> {
  const issue = await resolveIssue(deps, ctx, idOrIdentifier);
  return listEntityActivity(deps, ctx.orgId, issue.id, q);
}

// ---------------------------------------------------------------------------
// Templates
// ---------------------------------------------------------------------------

export async function listIssueTemplates(deps: CoreDeps, ctx: OrgContext, teamId?: string) {
  const rows = await deps.db.issueTemplate.findMany({
    where: { organizationId: ctx.orgId, ...(teamId ? { OR: [{ teamId }, { teamId: null }] } : {}) },
    orderBy: { name: 'asc' },
    select: {
      id: true,
      name: true,
      teamId: true,
      template: true,
      createdAt: true,
      team: { select: TEAM_ATTR_SELECT },
    },
  });
  return rows
    .filter(
      (t) => !t.team || canDo(ctx.principal, 'read', { kind: 'team', team: teamAttrs(t.team) }),
    )
    .map((t) => ({
      id: t.id,
      name: t.name,
      teamId: t.teamId,
      template: t.template as Record<string, unknown>,
      createdAt: iso(t.createdAt),
    }));
}

export async function createIssueTemplate(
  deps: CoreDeps,
  ctx: OrgContext,
  input: { name: string; teamId?: string | null | undefined; template: Record<string, unknown> },
) {
  let team = null;
  if (input.teamId) {
    team = await deps.db.team.findFirst({
      where: { id: input.teamId, organizationId: ctx.orgId },
      select: TEAM_ATTR_SELECT,
    });
    if (!team) throw new NotFoundError('Team');
  }
  assertCan(
    ctx.principal,
    'create',
    { kind: 'label', team: team ? teamAttrs(team) : null },
    'Template',
  );
  const row = await deps.db.issueTemplate.create({
    data: {
      organizationId: ctx.orgId,
      teamId: input.teamId ?? null,
      name: input.name,
      template: asJson(input.template),
      createdById: ctx.principal.userId,
    },
    select: { id: true, name: true, teamId: true, template: true, createdAt: true },
  });
  return {
    id: row.id,
    name: row.name,
    teamId: row.teamId,
    template: row.template as Record<string, unknown>,
    createdAt: iso(row.createdAt),
  };
}

export async function updateIssueTemplate(
  deps: CoreDeps,
  ctx: OrgContext,
  id: string,
  input: { name?: string | undefined; template?: Record<string, unknown> | undefined },
) {
  const existing = await deps.db.issueTemplate.findFirst({
    where: { id, organizationId: ctx.orgId },
    select: { team: { select: TEAM_ATTR_SELECT } },
  });
  if (!existing) throw new NotFoundError('Template');
  assertCan(
    ctx.principal,
    'update',
    { kind: 'label', team: existing.team ? teamAttrs(existing.team) : null },
    'Template',
  );
  const row = await deps.db.issueTemplate.update({
    where: { id },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.template !== undefined ? { template: asJson(input.template) } : {}),
    },
    select: { id: true, name: true, teamId: true, template: true, createdAt: true },
  });
  return {
    id: row.id,
    name: row.name,
    teamId: row.teamId,
    template: row.template as Record<string, unknown>,
    createdAt: iso(row.createdAt),
  };
}

export async function deleteIssueTemplate(
  deps: CoreDeps,
  ctx: OrgContext,
  id: string,
): Promise<void> {
  const existing = await deps.db.issueTemplate.findFirst({
    where: { id, organizationId: ctx.orgId },
    select: { team: { select: TEAM_ATTR_SELECT } },
  });
  if (!existing) throw new NotFoundError('Template');
  assertCan(
    ctx.principal,
    'delete',
    { kind: 'label', team: existing.team ? teamAttrs(existing.team) : null },
    'Template',
  );
  await deps.db.issueTemplate.delete({ where: { id } });
}
