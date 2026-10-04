import { and, asc, desc, eq, inArray, isNull, ne, sql } from 'drizzle-orm';
import type { issuesContract } from '@nexus/shared/contracts';
import { schema, type Executor } from '@nexus/db';
import { inTransaction, type AppContext } from '../../context';
import { recordActivity } from '../../events/activity';
import { emit } from '../../events/catalog';
import type { EventActor } from '../../events/outbox';
import { authorize, loadIssue, issueColumns } from '../../authz/resources';
import type { OrgContext } from '../../http/route';
import { ConflictError, NotFoundError, ValidationError } from '../../lib/errors';
import { loadSnapshot, snapshotOf, toIssueDto } from './dto';
import { labelIdsOf, publishIssueEvent, viewerOf } from './internal';
import { insertAt, lifecycleFor, positionInGap, rebalancedPositions } from './logic';
import { stateOfTeam } from './validation';

type Issue = issuesContract.Issue;
type MoveIssueBody = issuesContract.MoveIssueBody;

/**
 * Board moves: change column (workflow state) and position in one step.
 *
 * Concurrency: moves into the same column are serialized by a transaction-scoped advisory lock
 * on the column, taken before any row lock (so lock order is always column → rows, by id).
 * Under that lock the neighbours are re-read, and the new position is computed against the
 * *current* successor/predecessor of the anchor, so two users dropping into the same gap get
 * distinct positions instead of a tie. When the gap has collapsed the whole column is
 * renumbered in the same transaction.
 */

type Neighbour = { id: string; sortOrder: number };

async function lockColumn(tx: Executor, stateId: string): Promise<void> {
  await tx.execute(
    sql`SELECT pg_advisory_xact_lock(hashtextextended(${`issue-col:${stateId}`}, 0))`,
  );
}

const columnOf = (orgId: string, teamId: string, stateId: string, excludeId: string) => {
  const i = schema.issues;
  return and(
    eq(i.organizationId, orgId),
    eq(i.teamId, teamId),
    eq(i.stateId, stateId),
    isNull(i.archivedAt),
    ne(i.id, excludeId),
  );
};

async function successor(
  tx: Executor,
  where: ReturnType<typeof columnOf>,
  of: Neighbour,
): Promise<Neighbour | null> {
  const i = schema.issues;
  const [row] = await tx
    .select({ id: i.id, sortOrder: i.sortOrder })
    .from(i)
    .where(and(where, sql`(${i.sortOrder}, ${i.id}) > (${of.sortOrder}::float8, ${of.id}::uuid)`))
    .orderBy(asc(i.sortOrder), asc(i.id))
    .limit(1);
  return row ?? null;
}

async function predecessor(
  tx: Executor,
  where: ReturnType<typeof columnOf>,
  of: Neighbour | null,
): Promise<Neighbour | null> {
  const i = schema.issues;
  const [row] = await tx
    .select({ id: i.id, sortOrder: i.sortOrder })
    .from(i)
    .where(
      of
        ? and(where, sql`(${i.sortOrder}, ${i.id}) < (${of.sortOrder}::float8, ${of.id}::uuid)`)
        : where,
    )
    .orderBy(desc(i.sortOrder), desc(i.id))
    .limit(1);
  return row ?? null;
}

export async function moveIssue(
  ctx: AppContext,
  org: OrgContext,
  actor: EventActor,
  ref: string,
  body: MoveIssueBody,
): Promise<Issue> {
  return inTransaction(ctx, async (tx, hooks) => {
    const first = await loadIssue(tx, org, ref);
    authorize(org, 'read', first.resource, 'Issue');
    const teamId = first.issue.teamId;
    const target = await stateOfTeam(tx, org.id, teamId, body.stateId);
    await lockColumn(tx, target.id);

    // Row locks in id order: the moved issue and the anchors.
    const ids = [
      ...new Set(
        [first.issue.id, body.beforeIssueId, body.afterIssueId].filter(
          (x): x is string => typeof x === 'string',
        ),
      ),
    ];
    const locked = await tx
      .select(issueColumns)
      .from(schema.issues)
      .where(and(eq(schema.issues.organizationId, org.id), inArray(schema.issues.id, ids)))
      .orderBy(asc(schema.issues.id))
      .for('no key update');
    const access = await loadIssue(tx, org, first.issue.id);
    authorize(org, 'update', access.resource, 'Issue');
    const cur = access.issue;
    if (cur.teamId !== teamId)
      throw new ConflictError('The issue was moved to another team; reload and retry');

    const anchor = (id: string | undefined, path: string): Neighbour | null => {
      if (!id) return null;
      const row = locked.find((r) => r.id === id);
      if (!row) throw new NotFoundError('Issue');
      if (
        row.id === cur.id ||
        row.teamId !== teamId ||
        row.stateId !== target.id ||
        row.archivedAt !== null
      )
        throw new ValidationError('The anchor must be another issue in the target column', [
          { path: `body.${path}`, message: 'Not in the target column' },
        ]);
      return { id: row.id, sortOrder: row.sortOrder };
    };
    const before = anchor(body.beforeIssueId, 'beforeIssueId');
    const after = anchor(body.afterIssueId, 'afterIssueId');

    const where = columnOf(org.id, teamId, target.id, cur.id);
    let prev: Neighbour | null;
    let next: Neighbour | null;
    if (before) {
      prev = before;
      next = await successor(tx, where, before);
    } else if (after) {
      next = after;
      prev = await predecessor(tx, where, after);
    } else {
      // No anchor: bottom of the column.
      prev = await predecessor(tx, where, null);
      next = null;
    }

    let sortOrder = positionInGap(prev?.sortOrder ?? null, next?.sortOrder ?? null);
    if (sortOrder === null) {
      // Gap collapsed: renumber the column (locking its rows in id order first).
      const column = await tx
        .select({ id: schema.issues.id, sortOrder: schema.issues.sortOrder })
        .from(schema.issues)
        .where(where)
        .orderBy(asc(schema.issues.id))
        .for('no key update');
      column.sort((a, b) => a.sortOrder - b.sortOrder || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
      const columnIds = column.map((c) => c.id);
      const index = prev ? columnIds.indexOf(prev.id) + 1 : 0;
      const positions = rebalancedPositions(insertAt(columnIds, cur.id, index));
      const others = [...positions].filter(([id]) => id !== cur.id);
      if (others.length > 0) {
        const values = sql.join(
          others.map(([id, pos]) => sql`(${id}::uuid, ${pos}::float8)`),
          sql`, `,
        );
        // Positions are presentation-only: no version/updated_at bump for neighbours.
        await tx.execute(sql`
          UPDATE ${schema.issues} AS i SET sort_order = v.pos
            FROM (VALUES ${values}) AS v(id, pos)
           WHERE i.id = v.id AND i.organization_id = ${org.id}`);
      }
      sortOrder = positions.get(cur.id)!;
    }

    const stateChanged = target.id !== cur.stateId;
    const [prevState] = await tx
      .select({ name: schema.workflowStates.name })
      .from(schema.workflowStates)
      .where(eq(schema.workflowStates.id, cur.stateId))
      .limit(1);
    const previous = await loadSnapshot(tx, org.id, cur);
    const now = ctx.clock.now();
    const [updated] = await tx
      .update(schema.issues)
      .set({
        stateId: target.id,
        sortOrder,
        ...(stateChanged ? lifecycleFor(cur, target.type, now) : {}),
        version: sql`${schema.issues.version} + 1`,
        updatedAt: now,
      })
      .where(and(eq(schema.issues.id, cur.id), eq(schema.issues.organizationId, org.id)))
      .returning();
    const row = updated!;
    const changedFields = stateChanged ? ['stateId', 'sortOrder'] : ['sortOrder'];
    if (stateChanged) {
      await recordActivity(tx, {
        organizationId: org.id,
        actor,
        entityType: 'issue',
        entityId: row.id,
        action: 'updated',
        changes: { state: { from: prevState?.name ?? null, to: target.name } },
        teamId: row.teamId,
        projectId: row.projectId,
      });
    }
    const snapshot = snapshotOf(row, access.team, target, await labelIdsOf(tx, org.id, row.id));
    await emit(tx, 'issue.updated', {
      organizationId: org.id,
      aggregateType: 'issue',
      aggregateId: row.id,
      actor,
      payload: { issue: snapshot, previous, changedFields },
    });
    publishIssueEvent(ctx, hooks, {
      type: 'issue.updated',
      orgId: org.id,
      actor,
      issue: snapshot,
      changedFields,
    });
    return toIssueDto(tx, org.id, row, await viewerOf(tx, org));
  });
}
