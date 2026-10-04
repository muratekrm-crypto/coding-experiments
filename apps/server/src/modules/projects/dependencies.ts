import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import type { projectsContract } from '@nexus/shared/contracts';
import { schema, type Executor } from '@nexus/db';
import { inTransaction, type AppContext } from '../../context';
import type { EventActor } from '../../events/outbox';
import type { OrgContext } from '../../http/route';
import { readableProjectCondition, readableTeamIds } from '../../authz/resources';
import { isUniqueViolation } from '../../lib/db-errors';
import { AppError, ConflictError, NotFoundError } from '../../lib/errors';
import {
  emitProjectUpdated,
  loadForRead,
  loadForWrite,
  publishProject,
  recordProjectActivity,
  toProjectRef,
} from './common';
import { cycleIfAdded, GraphTooLargeError, type EdgeLoader } from './graph';

type ProjectDependencies = projectsContract.ProjectDependencies;

const pd = schema.projectDependencies;
const p = schema.projects;

/**
 * Advisory-lock namespace for dependency writes ("PRJD"). Taken per organization so concurrent
 * additions (A→B and B→A) cannot both pass the cycle check against stale snapshots.
 */
const DEPENDENCY_LOCK_NAMESPACE = 0x50524a44;

/** Both directions of a project's dependency edges, restricted to projects the caller can read. */
export async function dependenciesOf(
  db: Executor,
  org: OrgContext,
  readableTeams: readonly string[],
  projectId: string,
): Promise<ProjectDependencies> {
  const select = {
    id: pd.id,
    createdAt: pd.createdAt,
    project: {
      id: p.id,
      name: p.name,
      icon: p.icon,
      color: p.color,
      status: p.status,
      archivedAt: p.archivedAt,
    },
  };
  const visible = and(eq(p.organizationId, org.id), readableProjectCondition(org, readableTeams));
  const [dependsOn, dependents] = await Promise.all([
    db
      .select(select)
      .from(pd)
      .innerJoin(p, eq(p.id, pd.dependsOnProjectId))
      .where(and(eq(pd.organizationId, org.id), eq(pd.projectId, projectId), visible))
      .orderBy(sql`lower(${p.name})`, asc(p.id)),
    db
      .select(select)
      .from(pd)
      .innerJoin(p, eq(p.id, pd.projectId))
      .where(and(eq(pd.organizationId, org.id), eq(pd.dependsOnProjectId, projectId), visible))
      .orderBy(sql`lower(${p.name})`, asc(p.id)),
  ]);
  const toEdge = (r: (typeof dependsOn)[number]) => ({
    id: r.id,
    createdAt: r.createdAt.toISOString(),
    project: toProjectRef(r.project),
  });
  return { dependsOn: dependsOn.map(toEdge), dependents: dependents.map(toEdge) };
}

export async function listDependencies(
  ctx: AppContext,
  org: OrgContext,
  projectId: string,
): Promise<ProjectDependencies> {
  await loadForRead(ctx.db, org, projectId);
  return dependenciesOf(ctx.db, org, await readableTeamIds(ctx.db, org), projectId);
}

function edgeLoader(tx: Executor, org: OrgContext): EdgeLoader {
  return (fromIds) =>
    tx
      .select({ from: pd.projectId, to: pd.dependsOnProjectId })
      .from(pd)
      .where(and(eq(pd.organizationId, org.id), inArray(pd.projectId, [...fromIds])));
}

/** Replace ids of projects the caller cannot read by null (the cycle is still explained). */
async function redactPath(
  tx: Executor,
  org: OrgContext,
  path: readonly string[],
): Promise<Array<string | null>> {
  const readable = await tx
    .select({ id: p.id })
    .from(p)
    .where(
      and(
        eq(p.organizationId, org.id),
        inArray(p.id, [...new Set(path)]),
        readableProjectCondition(org, await readableTeamIds(tx, org)),
      ),
    );
  const ok = new Set(readable.map((r) => r.id));
  return path.map((id) => (ok.has(id) ? id : null));
}

/** "projectId depends on dependsOnProjectId". Rejects self-dependencies and cycles. */
export async function addDependency(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  projectId: string,
  dependsOnProjectId: string,
): Promise<ProjectDependencies> {
  if (projectId === dependsOnProjectId)
    throw new AppError('unprocessable', 'A project cannot depend on itself', {
      reason: 'self_dependency',
    });
  try {
    await inTransaction(ctx, async (tx, hooks) => {
      const { project } = await loadForWrite(tx, org, projectId);
      const target = await loadForRead(tx, org, dependsOnProjectId);
      // Pin the target until commit: a concurrent delete of it then yields 404, not an FK error.
      const [pinned] = await tx
        .select({ id: p.id })
        .from(p)
        .where(and(eq(p.id, dependsOnProjectId), eq(p.organizationId, org.id)))
        .for('key share')
        .limit(1);
      if (!pinned) throw new NotFoundError('Project');
      await tx.execute(
        sql`SELECT pg_advisory_xact_lock(${DEPENDENCY_LOCK_NAMESPACE}::int, hashtext(${org.id}))`,
      );
      let cycle: string[] | null;
      try {
        cycle = await cycleIfAdded(projectId, dependsOnProjectId, edgeLoader(tx, org));
      } catch (err) {
        if (err instanceof GraphTooLargeError)
          throw new AppError('unprocessable', err.message, { reason: 'graph_too_large' });
        throw err;
      }
      if (cycle) {
        throw new AppError('unprocessable', 'This dependency would create a cycle', {
          reason: 'cycle',
          cycle: await redactPath(tx, org, cycle),
        });
      }
      await tx.insert(pd).values({ organizationId: org.id, projectId, dependsOnProjectId });
      await recordProjectActivity(tx, org, actor, projectId, 'dependency_added', {
        dependsOn: { from: null, to: target.project.name },
      });
      await emitProjectUpdated(tx, org, actor, project, ['dependencies']);
      publishProject(ctx, hooks, org, actor, projectId, 'project.dependencies_changed', {
        projectId,
        dependsOnProjectId,
        change: 'added',
      });
      // The other project's dependents list changed too; its readers get no foreign ids.
      publishProject(ctx, hooks, org, actor, dependsOnProjectId, 'project.dependencies_changed', {
        projectId: dependsOnProjectId,
      });
    });
  } catch (err) {
    if (isUniqueViolation(err, 'project_dependencies_pair_key'))
      throw new ConflictError('This dependency already exists', 'already_exists');
    throw err;
  }
  return listDependencies(ctx, org, projectId);
}

export async function removeDependency(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  projectId: string,
  dependsOnProjectId: string,
): Promise<void> {
  await inTransaction(ctx, async (tx, hooks) => {
    const { project } = await loadForWrite(tx, org, projectId);
    // Edges to projects the caller cannot see are not listed, so they cannot be removed either.
    const target = await loadForRead(tx, org, dependsOnProjectId);
    const removed = await tx
      .delete(pd)
      .where(
        and(
          eq(pd.organizationId, org.id),
          eq(pd.projectId, projectId),
          eq(pd.dependsOnProjectId, dependsOnProjectId),
        ),
      )
      .returning({ id: pd.id });
    if (removed.length === 0) throw new NotFoundError('Dependency');
    await recordProjectActivity(tx, org, actor, projectId, 'dependency_removed', {
      dependsOn: { from: target.project.name, to: null },
    });
    await emitProjectUpdated(tx, org, actor, project, ['dependencies']);
    publishProject(ctx, hooks, org, actor, projectId, 'project.dependencies_changed', {
      projectId,
      dependsOnProjectId,
      change: 'removed',
    });
    publishProject(ctx, hooks, org, actor, dependsOnProjectId, 'project.dependencies_changed', {
      projectId: dependsOnProjectId,
    });
  });
}
