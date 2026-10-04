import { and, desc, eq, isNull } from 'drizzle-orm';
import {
  encodeCursor,
  extractPlainText,
  LIMITS,
  type ProjectHealth,
  type RichTextDoc,
} from '@nexus/shared';
import type { projectsContract } from '@nexus/shared/contracts';
import { schema, type Executor } from '@nexus/db';
import { inTransaction, type AppContext } from '../../context';
import { emit } from '../../events/catalog';
import type { EventActor } from '../../events/outbox';
import type { OrgContext } from '../../http/route';
import { authorize } from '../../authz/resources';
import { ForbiddenError, NotFoundError } from '../../lib/errors';
import {
  emitProjectUpdated,
  loadForRead,
  loadForWrite,
  olderThan,
  projectMemberIds,
  publishProject,
  recordProjectActivity,
  timestampCursor,
  timestampKey,
  type ProjectRow,
} from './common';

type ProjectUpdate = projectsContract.ProjectUpdate;
type UpdateRow = typeof schema.projectUpdates.$inferSelect;
type Author = { id: string; name: string; avatarUrl: string | null } | null;

const pu = schema.projectUpdates;
const EXCERPT_MAX = 280;

function toDto(row: UpdateRow, author: Author): ProjectUpdate {
  return {
    id: row.id,
    projectId: row.projectId,
    health: row.health,
    body: row.body,
    author,
    edited: row.updatedAt.getTime() > row.createdAt.getTime(),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

const authorSelect = {
  id: schema.users.id,
  name: schema.users.name,
  avatarUrl: schema.users.avatarUrl,
};

async function withAuthor(db: Executor, row: UpdateRow): Promise<ProjectUpdate> {
  if (!row.authorId) return toDto(row, null);
  const [author] = await db
    .select(authorSelect)
    .from(schema.users)
    .where(eq(schema.users.id, row.authorId))
    .limit(1);
  return toDto(row, author ?? null);
}

const bodyText = (doc: RichTextDoc) => extractPlainText(doc, LIMITS.descriptionTextMax);

export async function listUpdates(
  ctx: AppContext,
  org: OrgContext,
  projectId: string,
  query: { cursor?: string; limit: number },
): Promise<{ data: ProjectUpdate[]; pageInfo: { nextCursor: string | null; hasMore: boolean } }> {
  await loadForRead(ctx.db, org, projectId);
  const cursor = timestampCursor(query.cursor);
  const sortKey = timestampKey(pu.createdAt);
  const rows = await ctx.db
    .select({ update: pu, sortKey, author: authorSelect })
    .from(pu)
    .leftJoin(schema.users, eq(schema.users.id, pu.authorId))
    .where(
      and(
        eq(pu.organizationId, org.id),
        eq(pu.projectId, projectId),
        isNull(pu.deletedAt),
        cursor ? olderThan(pu.createdAt, pu.id, cursor) : undefined,
      ),
    )
    .orderBy(desc(pu.createdAt), desc(pu.id))
    .limit(query.limit + 1);
  const hasMore = rows.length > query.limit;
  const page = rows.slice(0, query.limit);
  const last = page.at(-1);
  return {
    data: page.map((r) => toDto(r.update, r.author?.id ? r.author : null)),
    pageInfo: {
      hasMore,
      nextCursor: hasMore && last ? encodeCursor({ k: last.sortKey, id: last.update.id }) : null,
    },
  };
}

/**
 * Keep `projects.health` equal to the health of the newest live update (or null). Callers hold
 * the project lock, so concurrent posts/edits/deletes apply in a single order.
 */
async function syncHealth(
  tx: Executor,
  org: OrgContext,
  project: ProjectRow,
): Promise<ProjectHealth | null> {
  const [latest] = await tx
    .select({ health: pu.health })
    .from(pu)
    .where(and(eq(pu.organizationId, org.id), eq(pu.projectId, project.id), isNull(pu.deletedAt)))
    .orderBy(desc(pu.createdAt), desc(pu.id))
    .limit(1);
  const next = latest?.health ?? null;
  if (next !== project.health) {
    await tx
      .update(schema.projects)
      .set({ health: next })
      .where(and(eq(schema.projects.id, project.id), eq(schema.projects.organizationId, org.id)));
  }
  return next;
}

async function onHealthChange(
  tx: Executor,
  org: OrgContext,
  actor: EventActor,
  project: ProjectRow,
  next: ProjectHealth | null,
): Promise<void> {
  if (next === project.health) return;
  await recordProjectActivity(tx, org, actor, project.id, 'updated', {
    health: { from: project.health, to: next },
  });
  await emitProjectUpdated(tx, org, actor, project, ['health']);
}

export async function postUpdate(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  projectId: string,
  input: { health: ProjectHealth; body: RichTextDoc },
): Promise<ProjectUpdate> {
  const row = await inTransaction(ctx, async (tx, hooks) => {
    const { project } = await loadForWrite(tx, org, projectId);
    const text = bodyText(input.body);
    const [created] = await tx
      .insert(pu)
      .values({
        organizationId: org.id,
        projectId,
        authorId: org.subject.userId,
        health: input.health,
        body: input.body,
        bodyText: text,
      })
      .returning();
    const next = await syncHealth(tx, org, project);
    await recordProjectActivity(
      tx,
      org,
      actor,
      projectId,
      'update_posted',
      next !== project.health ? { health: { from: project.health, to: next } } : {},
    );
    if (next !== project.health) await emitProjectUpdated(tx, org, actor, project, ['health']);
    await emit(tx, 'project.update_posted', {
      organizationId: org.id,
      aggregateType: 'project',
      aggregateId: projectId,
      actor,
      payload: {
        project: {
          id: project.id,
          name: project.name,
          leadId: project.leadId,
          memberIds: await projectMemberIds(tx, projectId),
        },
        update: {
          id: created!.id,
          health: created!.health,
          excerpt: text.slice(0, EXCERPT_MAX),
          authorId: created!.authorId,
        },
      },
    });
    publishProject(ctx, hooks, org, actor, projectId, 'project_update.created', {
      projectId,
      updateId: created!.id,
      health: next,
    });
    return created!;
  });
  return withAuthor(ctx.db, row);
}

async function lockUpdate(
  tx: Executor,
  org: OrgContext,
  projectId: string,
  updateId: string,
): Promise<UpdateRow> {
  const [row] = await tx
    .select()
    .from(pu)
    .where(
      and(
        eq(pu.id, updateId),
        eq(pu.projectId, projectId),
        eq(pu.organizationId, org.id),
        isNull(pu.deletedAt),
      ),
    )
    .for('update')
    .limit(1);
  if (!row) throw new NotFoundError('Project update');
  return row;
}

/** Authors edit their own updates (requires edit rights on the project). */
export async function editUpdate(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  projectId: string,
  updateId: string,
  input: { health?: ProjectHealth; body?: RichTextDoc },
): Promise<ProjectUpdate> {
  const row = await inTransaction(ctx, async (tx, hooks) => {
    const { project } = await loadForWrite(tx, org, projectId);
    const current = await lockUpdate(tx, org, projectId, updateId);
    if (current.authorId !== org.subject.userId)
      throw new ForbiddenError('Only the author can edit a project update', {
        reason: 'not_owner',
      });
    const [updated] = await tx
      .update(pu)
      .set({
        ...(input.health !== undefined ? { health: input.health } : {}),
        ...(input.body !== undefined ? { body: input.body, bodyText: bodyText(input.body) } : {}),
      })
      .where(and(eq(pu.id, updateId), eq(pu.organizationId, org.id)))
      .returning();
    await onHealthChange(tx, org, actor, project, await syncHealth(tx, org, project));
    publishProject(ctx, hooks, org, actor, projectId, 'project_update.updated', {
      projectId,
      updateId,
    });
    return updated!;
  });
  return withAuthor(ctx.db, row);
}

/**
 * Soft delete. Authors may delete their own updates; project administrators (owner/admin,
 * project lead or creator) may delete anyone's.
 */
export async function deleteUpdate(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  projectId: string,
  updateId: string,
): Promise<void> {
  await inTransaction(ctx, async (tx, hooks) => {
    const { access, project } = await loadForWrite(tx, org, projectId);
    const current = await lockUpdate(tx, org, projectId, updateId);
    if (current.authorId !== org.subject.userId)
      authorize(org, 'administer', access.resource, 'Project');
    await tx
      .update(pu)
      .set({ deletedAt: ctx.clock.now() })
      .where(and(eq(pu.id, updateId), eq(pu.organizationId, org.id)));
    await onHealthChange(tx, org, actor, project, await syncHealth(tx, org, project));
    publishProject(ctx, hooks, org, actor, projectId, 'project_update.deleted', {
      projectId,
      updateId,
    });
  });
}
