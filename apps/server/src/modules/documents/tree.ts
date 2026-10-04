import { and, asc, eq, gt, isNull, max, min, ne, or, sql, type SQL } from 'drizzle-orm';
import { needsRebalance, positionBetween } from '@nexus/shared';
import { schema, type Executor } from '@nexus/db';
import { AppError } from '../../lib/errors';

/**
 * Page-tree primitives (recursive CTEs, sibling ordering, structural locks).
 *
 * Structural changes in a space (create, move, archive, restore, duplicate, delete) take a
 * transaction-scoped advisory lock on the space's tree, so cycle checks and sibling positions
 * are computed against a stable tree (two concurrent moves can never create a cycle).
 */

const d = schema.documents;

/** Recursion guard for corrupted data; real trees are far shallower. */
const MAX_TREE_DEPTH = 1_000;

export async function lockSpaceTrees(tx: Executor, spaceIds: readonly string[]): Promise<void> {
  // Sorted to keep lock acquisition order global (no deadlocks between cross-space moves).
  for (const id of [...new Set(spaceIds)].sort()) {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtextextended(${`doc-tree:${id}`}, 0))`);
  }
}

export interface TreeNode {
  id: string;
  parentId: string | null;
  depth: number;
  title: string;
  kind: 'page' | 'database';
}

interface RawNode extends Record<string, unknown> {
  id: string;
  parent_id: string | null;
  depth: number;
  title: string;
  kind: 'page' | 'database';
  icon?: string | null;
}

function toNode(r: RawNode): TreeNode {
  return {
    id: r.id,
    parentId: r.parent_id,
    depth: Number(r.depth),
    title: r.title,
    kind: r.kind,
  };
}

/**
 * The document itself followed by its ancestors up to the root (self first).
 * Used for breadcrumbs and cycle checks.
 */
export async function ancestorChain(
  tx: Executor,
  orgId: string,
  docId: string,
): Promise<Array<TreeNode & { icon: string | null }>> {
  const result = await tx.execute<RawNode>(sql`
    WITH RECURSIVE chain AS (
      SELECT id, parent_id, title, icon, kind, 0 AS depth
        FROM documents WHERE id = ${docId} AND organization_id = ${orgId}
      UNION ALL
      SELECT p.id, p.parent_id, p.title, p.icon, p.kind, chain.depth + 1
        FROM documents p JOIN chain ON p.id = chain.parent_id
       WHERE p.organization_id = ${orgId} AND chain.depth < ${MAX_TREE_DEPTH}
    )
    SELECT id, parent_id, title, icon, kind, depth FROM chain ORDER BY depth`);
  return result.rows.map((r) => ({ ...toNode(r), icon: r.icon ?? null }));
}

export type SubtreeFilter =
  /** Every descendant. */
  | { kind: 'all' }
  /** Only live (non-archived) descendants. */
  | { kind: 'live'; pagesOnly?: boolean }
  /** Descendants archived together with the root (same archived_at). */
  | { kind: 'archivedWithRoot' };

/** The root followed by its descendants (breadth-first by depth), optionally capped. */
export async function subtree(
  tx: Executor,
  orgId: string,
  rootId: string,
  filter: SubtreeFilter,
  limit?: number,
): Promise<TreeNode[]> {
  let childFilter: SQL;
  switch (filter.kind) {
    case 'all':
      childFilter = sql`true`;
      break;
    case 'live':
      childFilter = filter.pagesOnly
        ? sql`c.archived_at IS NULL AND c.kind = 'page'`
        : sql`c.archived_at IS NULL`;
      break;
    case 'archivedWithRoot':
      childFilter = sql`c.archived_at = (SELECT archived_at FROM documents WHERE id = ${rootId})`;
      break;
  }
  const result = await tx.execute<RawNode>(sql`
    WITH RECURSIVE sub AS (
      SELECT id, parent_id, title, kind, 0 AS depth
        FROM documents WHERE id = ${rootId} AND organization_id = ${orgId}
      UNION ALL
      SELECT c.id, c.parent_id, c.title, c.kind, sub.depth + 1
        FROM documents c JOIN sub ON c.parent_id = sub.id
       WHERE c.organization_id = ${orgId} AND ${childFilter} AND sub.depth < ${MAX_TREE_DEPTH}
    )
    SELECT id, parent_id, title, kind, depth FROM sub ORDER BY depth, id
    ${limit !== undefined ? sql`LIMIT ${limit}` : sql``}`);
  return result.rows.map(toNode);
}

function siblingsOf(
  orgId: string,
  spaceId: string,
  parentId: string | null,
  excludeId?: string,
): SQL {
  return and(
    eq(d.organizationId, orgId),
    eq(d.spaceId, spaceId),
    parentId ? eq(d.parentId, parentId) : isNull(d.parentId),
    excludeId ? ne(d.id, excludeId) : undefined,
  )!;
}

/** Renumber siblings 1..n in their current order (when fractional gaps become too small). */
async function rebalanceSiblings(
  tx: Executor,
  orgId: string,
  spaceId: string,
  parentId: string | null,
): Promise<void> {
  const parentCond = parentId ? sql`parent_id = ${parentId}` : sql`parent_id IS NULL`;
  await tx.execute(sql`
    UPDATE documents AS t SET position = r.rn
      FROM (SELECT id, row_number() OVER (ORDER BY position, id) AS rn
              FROM documents
             WHERE organization_id = ${orgId} AND space_id = ${spaceId} AND ${parentCond}) r
     WHERE t.id = r.id`);
}

/**
 * Position for a page placed under `parentId` in `spaceId`:
 *   afterId undefined → after the last sibling; null → before the first; id → right after it.
 * `excludeId` is the page being moved (it is not its own sibling).
 */
export async function placementPosition(
  tx: Executor,
  orgId: string,
  spaceId: string,
  parentId: string | null,
  afterId: string | null | undefined,
  excludeId?: string,
): Promise<number> {
  const siblings = siblingsOf(orgId, spaceId, parentId, excludeId);
  if (afterId === undefined) {
    const [r] = await tx
      .select({ v: max(d.position) })
      .from(d)
      .where(siblings);
    return positionBetween(r?.v ?? null, null);
  }
  if (afterId === null) {
    const [r] = await tx
      .select({ v: min(d.position) })
      .from(d)
      .where(siblings);
    return positionBetween(null, r?.v ?? null);
  }
  for (let attempt = 0; attempt < 2; attempt++) {
    const [after] = await tx
      .select({ position: d.position })
      .from(d)
      .where(and(siblings, eq(d.id, afterId)))
      .limit(1);
    if (!after) {
      throw new AppError('unprocessable', 'afterId must be a sibling at the target location', {
        field: 'afterId',
      });
    }
    const [next] = await tx
      .select({ position: d.position })
      .from(d)
      .where(
        and(
          siblings,
          or(
            gt(d.position, after.position),
            and(eq(d.position, after.position), gt(d.id, afterId)),
          ),
        ),
      )
      .orderBy(asc(d.position), asc(d.id))
      .limit(1);
    if (next && needsRebalance(after.position, next.position) && attempt === 0) {
      await rebalanceSiblings(tx, orgId, spaceId, parentId);
      continue;
    }
    return positionBetween(after.position, next?.position ?? null);
  }
  throw new AppError('conflict', 'Could not compute a position, please retry');
}
