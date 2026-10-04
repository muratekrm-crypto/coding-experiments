import { and, asc, eq, max } from 'drizzle-orm';
import { QUOTAS, needsRebalance, positionBetween } from '@nexus/shared';
import type { projectsContract } from '@nexus/shared/contracts';
import { schema, type Executor } from '@nexus/db';
import { inTransaction, type AppContext } from '../../context';
import { diffFields } from '../../events/activity';
import type { EventActor } from '../../events/outbox';
import type { OrgContext } from '../../http/route';
import { readableTeamIds } from '../../authz/resources';
import { NotFoundError, ValidationError } from '../../lib/errors';
import { assertQuota } from '../../lib/quota';
import {
  iso,
  loadForRead,
  loadForWrite,
  progressBy,
  progressOr,
  publishProject,
  recordProjectActivity,
} from './common';

type Milestone = projectsContract.Milestone;

type MilestoneRow = typeof schema.milestones.$inferSelect;

const m = schema.milestones;
/** Display order; created_at/id break ties between equal positions deterministically. */
const ORDER = [asc(m.position), asc(m.createdAt), asc(m.id)] as const;

function toDto(row: MilestoneRow, progress: Milestone['progress']): Milestone {
  return {
    id: row.id,
    projectId: row.projectId,
    name: row.name,
    description: row.description,
    targetDate: row.targetDate,
    position: row.position,
    completedAt: iso(row.completedAt),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    progress,
  };
}

const blankToNull = (s: string | null | undefined): string | null =>
  s === undefined || s === null || s.trim() === '' ? null : s;

const inProject = (org: OrgContext, projectId: string) =>
  and(eq(m.projectId, projectId), eq(m.organizationId, org.id));

/** Milestones of a project in display order, with issue progress (readable teams only). */
export async function milestonesOf(
  db: Executor,
  org: OrgContext,
  readableTeams: readonly string[],
  projectId: string,
): Promise<Milestone[]> {
  const rows = await db
    .select()
    .from(m)
    .where(inProject(org, projectId))
    .orderBy(...ORDER);
  const progress = await progressBy(
    db,
    org,
    readableTeams,
    'milestone',
    rows.map((r) => r.id),
  );
  return rows.map((r) => toDto(r, progressOr(progress, r.id)));
}

export async function listMilestones(
  ctx: AppContext,
  org: OrgContext,
  projectId: string,
): Promise<Milestone[]> {
  await loadForRead(ctx.db, org, projectId);
  return milestonesOf(ctx.db, org, await readableTeamIds(ctx.db, org), projectId);
}

export async function getMilestone(
  ctx: AppContext,
  org: OrgContext,
  projectId: string,
  milestoneId: string,
): Promise<Milestone> {
  await loadForRead(ctx.db, org, projectId);
  const [row] = await ctx.db
    .select()
    .from(m)
    .where(and(eq(m.id, milestoneId), inProject(org, projectId)))
    .limit(1);
  if (!row) throw new NotFoundError('Milestone');
  return withProgress(ctx, org, row);
}

async function withProgress(ctx: AppContext, org: OrgContext, row: MilestoneRow) {
  const readable = await readableTeamIds(ctx.db, org);
  const progress = await progressBy(ctx.db, org, readable, 'milestone', [row.id]);
  return toDto(row, progressOr(progress, row.id));
}

async function lockMilestone(
  tx: Executor,
  org: OrgContext,
  projectId: string,
  milestoneId: string,
): Promise<MilestoneRow> {
  const [row] = await tx
    .select()
    .from(m)
    .where(and(eq(m.id, milestoneId), inProject(org, projectId)))
    .for('update')
    .limit(1);
  if (!row) throw new NotFoundError('Milestone');
  return row;
}

export async function createMilestone(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  projectId: string,
  input: { name: string; description?: string | null; targetDate?: string | null },
): Promise<Milestone> {
  const row = await inTransaction(ctx, async (tx, hooks) => {
    await loadForWrite(tx, org, projectId);
    // The project lock serializes creations and reorders, so appending is race-free.
    await assertQuota(
      tx,
      m,
      inProject(org, projectId),
      QUOTAS.milestonesPerProject,
      'milestones per project',
    );
    const [last] = await tx
      .select({ top: max(m.position) })
      .from(m)
      .where(inProject(org, projectId));
    const [created] = await tx
      .insert(m)
      .values({
        organizationId: org.id,
        projectId,
        name: input.name,
        description: blankToNull(input.description),
        targetDate: input.targetDate ?? null,
        position: positionBetween(last?.top ?? null, null),
      })
      .returning();
    await recordProjectActivity(
      tx,
      org,
      actor,
      projectId,
      'milestone_created',
      { name: { from: null, to: created!.name } },
      { type: 'milestone', id: created!.id },
    );
    publishProject(ctx, hooks, org, actor, projectId, 'milestone.created', {
      projectId,
      milestoneId: created!.id,
    });
    return created!;
  });
  return withProgress(ctx, org, row);
}

export async function updateMilestone(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  projectId: string,
  milestoneId: string,
  input: {
    name?: string;
    description?: string | null;
    targetDate?: string | null;
    completed?: boolean;
  },
): Promise<Milestone> {
  const row = await inTransaction(ctx, async (tx, hooks) => {
    await loadForWrite(tx, org, projectId);
    const current = await lockMilestone(tx, org, projectId, milestoneId);
    const patch: Partial<MilestoneRow> = {};
    if (input.name !== undefined) patch.name = input.name;
    if (input.description !== undefined) patch.description = blankToNull(input.description);
    if (input.targetDate !== undefined) patch.targetDate = input.targetDate;
    if (input.completed !== undefined)
      patch.completedAt = input.completed ? (current.completedAt ?? ctx.clock.now()) : null;
    if (Object.keys(patch).length === 0) return current;
    const [updated] = await tx
      .update(m)
      .set(patch)
      .where(and(eq(m.id, milestoneId), inProject(org, projectId)))
      .returning();
    const changes = diffFields(
      { name: current.name, targetDate: current.targetDate, completed: !!current.completedAt },
      { name: updated!.name, targetDate: updated!.targetDate, completed: !!updated!.completedAt },
      ['name', 'targetDate', 'completed'],
    );
    if (Object.keys(changes).length > 0) {
      await recordProjectActivity(tx, org, actor, projectId, 'milestone_updated', changes, {
        type: 'milestone',
        id: milestoneId,
      });
    }
    publishProject(ctx, hooks, org, actor, projectId, 'milestone.updated', {
      projectId,
      milestoneId,
    });
    return updated!;
  });
  return withProgress(ctx, org, row);
}

/** Hard delete; issues keep existing and lose their milestone (FK ON DELETE SET NULL). */
export async function deleteMilestone(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  projectId: string,
  milestoneId: string,
): Promise<void> {
  await inTransaction(ctx, async (tx, hooks) => {
    await loadForWrite(tx, org, projectId);
    const current = await lockMilestone(tx, org, projectId, milestoneId);
    await tx.delete(m).where(and(eq(m.id, milestoneId), inProject(org, projectId)));
    await recordProjectActivity(
      tx,
      org,
      actor,
      projectId,
      'milestone_deleted',
      { name: { from: current.name, to: null } },
      { type: 'milestone', id: milestoneId },
    );
    publishProject(ctx, hooks, org, actor, projectId, 'milestone.deleted', {
      projectId,
      milestoneId,
    });
  });
}

/**
 * Move a milestone directly after `afterId` (null = first). Reorders hold the project lock, so
 * concurrent moves apply one after another against the latest order and positions stay
 * distinct. When the gap between neighbours is exhausted, positions are renumbered 1..n.
 */
export async function moveMilestone(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  projectId: string,
  milestoneId: string,
  afterId: string | null,
): Promise<Milestone[]> {
  if (afterId === milestoneId)
    throw new ValidationError('A milestone cannot be placed after itself', [
      { path: 'body.afterId', message: 'Must differ from the moved milestone' },
    ]);
  await inTransaction(ctx, async (tx, hooks) => {
    await loadForWrite(tx, org, projectId);
    const rows = await tx
      .select({ id: m.id, position: m.position })
      .from(m)
      .where(inProject(org, projectId))
      .orderBy(...ORDER);
    const self = rows.find((r) => r.id === milestoneId);
    if (!self) throw new NotFoundError('Milestone');
    const others = rows.filter((r) => r.id !== milestoneId);
    const index = afterId === null ? -1 : others.findIndex((r) => r.id === afterId);
    if (afterId !== null && index < 0) throw new NotFoundError('Milestone');

    const before = index >= 0 ? others[index]!.position : null;
    const after = others[index + 1]?.position ?? null;
    const candidate = positionBetween(before, after);
    const fits =
      !needsRebalance(before, after) &&
      (before === null || candidate > before) &&
      (after === null || candidate < after);
    if (fits) {
      await tx
        .update(m)
        .set({ position: candidate })
        .where(and(eq(m.id, milestoneId), inProject(org, projectId)));
    } else {
      const order = [...others];
      order.splice(index + 1, 0, self);
      for (const [i, r] of order.entries()) {
        if (r.position === i + 1) continue;
        await tx
          .update(m)
          .set({ position: i + 1 })
          .where(and(eq(m.id, r.id), inProject(org, projectId)));
      }
    }
    publishProject(ctx, hooks, org, actor, projectId, 'milestones.reordered', {
      projectId,
      milestoneId,
      afterId,
    });
  });
  return milestonesOf(ctx.db, org, await readableTeamIds(ctx.db, org), projectId);
}
