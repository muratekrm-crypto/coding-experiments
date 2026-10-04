import { positionBetween } from '@nexus/shared';
import type { documentsContract as dc } from '@nexus/shared/contracts';

/**
 * Pure page-tree logic shared by the space tree, the sidebar and the move dialog:
 * drop-target resolution, client-side cycle prevention, keyboard moves and the optimistic
 * cache update applied before the move API answers.
 *
 * Lists are the cached "children of parent P in space S" arrays, keyed by `listKeyOf`.
 * The server stays authoritative (it re-checks cycles and recomputes positions); this module
 * only has to agree with it on what the user sees until the refetch lands.
 */

export type DocNode = dc.DocumentSummary;
export type ListKey = string;
export type DropZone = 'before' | 'after' | 'inside';

export const listKeyOf = (spaceId: string, parentId: string | null): ListKey =>
  `${spaceId}/${parentId ?? 'root'}`;

/** Where a page goes: `afterId` undefined = append, null = first, id = right after it. */
export interface MoveTarget {
  spaceId: string;
  parentId: string | null;
  afterId: string | null | undefined;
}

export interface MoveInput {
  doc: DocNode;
  toSpaceId: string;
  toParentId: string | null;
  afterId: string | null | undefined;
}

/** id → node over every loaded list. */
export function indexLists(lists: ReadonlyMap<ListKey, readonly DocNode[]>): Map<string, DocNode> {
  const byId = new Map<string, DocNode>();
  for (const list of lists.values()) for (const d of list) byId.set(d.id, d);
  return byId;
}

/**
 * Is `candidateId` the page `docId` itself or one of its descendants, as far as the loaded
 * lists know? (Unknown ancestry counts as "no"; the server rejects the rest with 422.)
 */
export function isSelfOrDescendant(
  docId: string,
  candidateId: string | null,
  byId: ReadonlyMap<string, Pick<DocNode, 'id' | 'parentId'>>,
): boolean {
  let cur = candidateId;
  for (let guard = 0; cur && guard < 10_000; guard++) {
    if (cur === docId) return true;
    cur = byId.get(cur)?.parentId ?? null;
  }
  return false;
}

/** The move a drop on `target` (in `zone`) means, given target's ordered siblings. */
export function dropTarget(
  dragId: string,
  target: DocNode,
  zone: DropZone,
  siblings: readonly DocNode[],
): MoveTarget {
  if (zone === 'inside')
    return { spaceId: target.spaceId, parentId: target.id, afterId: undefined };
  if (zone === 'after')
    return { spaceId: target.spaceId, parentId: target.parentId, afterId: target.id };
  const others = siblings.filter((s) => s.id !== dragId);
  const idx = others.findIndex((s) => s.id === target.id);
  return {
    spaceId: target.spaceId,
    parentId: target.parentId,
    afterId: idx > 0 ? others[idx - 1]!.id : null,
  };
}

/** Whether dropping `drag` on `target` in `zone` is allowed (no self/descendant parents). */
export function canDrop(
  drag: Pick<DocNode, 'id'>,
  target: DocNode,
  zone: DropZone,
  byId: ReadonlyMap<string, Pick<DocNode, 'id' | 'parentId'>>,
): boolean {
  if (target.id === drag.id) return false;
  const newParent = zone === 'inside' ? target.id : target.parentId;
  return !isSelfOrDescendant(drag.id, newParent, byId);
}

/** Is the target position the same place the page already is? */
export function isNoopMove(
  doc: DocNode,
  target: MoveTarget,
  siblings: readonly DocNode[],
): boolean {
  if (target.spaceId !== doc.spaceId || target.parentId !== doc.parentId) return false;
  if (target.afterId === undefined) return siblings.at(-1)?.id === doc.id;
  const idx = siblings.findIndex((s) => s.id === doc.id);
  if (idx < 0) return false;
  if (target.afterId === null) return idx === 0;
  return idx > 0 && siblings[idx - 1]!.id === target.afterId;
}

export type KeyboardMove = 'up' | 'down' | 'indent' | 'outdent';

/**
 * Keyboard reordering (Alt+Shift+Arrow): up/down swaps with the neighbour, indent makes the
 * page the last child of its previous sibling, outdent places it right after its parent.
 * Returns null when the move is impossible.
 */
export function keyboardMove(
  doc: DocNode,
  kind: KeyboardMove,
  siblings: readonly DocNode[],
  parent: DocNode | null,
): MoveTarget | null {
  const idx = siblings.findIndex((s) => s.id === doc.id);
  if (idx < 0) return null;
  const base = { spaceId: doc.spaceId, parentId: doc.parentId };
  switch (kind) {
    case 'up':
      if (idx === 0) return null;
      return { ...base, afterId: idx >= 2 ? siblings[idx - 2]!.id : null };
    case 'down':
      if (idx === siblings.length - 1) return null;
      return { ...base, afterId: siblings[idx + 1]!.id };
    case 'indent':
      if (idx === 0) return null;
      return { spaceId: doc.spaceId, parentId: siblings[idx - 1]!.id, afterId: undefined };
    case 'outdent':
      if (!doc.parentId || !parent) return null;
      return { spaceId: doc.spaceId, parentId: parent.parentId, afterId: parent.id };
  }
}

/** Position for a page inserted into `list` (sorted, without the page itself). */
export function positionFor(list: readonly DocNode[], afterId: string | null | undefined): number {
  if (afterId === undefined) return positionBetween(list.at(-1)?.position ?? null, null);
  if (afterId === null) return positionBetween(null, list[0]?.position ?? null);
  const idx = list.findIndex((d) => d.id === afterId);
  if (idx < 0) return positionBetween(list.at(-1)?.position ?? null, null);
  return positionBetween(list[idx]!.position, list[idx + 1]?.position ?? null);
}

/**
 * Optimistic cache update for a move: removes the page from its current list, inserts it into
 * the target list (when that list is loaded) at the computed position, and fixes the
 * `hasChildren` flags of the old and new parents. Lists that do not change keep identity.
 */
export function applyMove(
  lists: ReadonlyMap<ListKey, readonly DocNode[]>,
  move: MoveInput,
): Map<ListKey, DocNode[]> {
  const out = new Map<ListKey, DocNode[]>();
  for (const [k, v] of lists) out.set(k, v as DocNode[]);
  const fromKey = listKeyOf(move.doc.spaceId, move.doc.parentId);
  const toKey = listKeyOf(move.toSpaceId, move.toParentId);

  const from = out.get(fromKey);
  const current = from?.find((d) => d.id === move.doc.id) ?? move.doc;
  if (from)
    out.set(
      fromKey,
      from.filter((d) => d.id !== move.doc.id),
    );

  const target = out.get(toKey);
  if (target) {
    const without = target.filter((d) => d.id !== move.doc.id);
    const moved: DocNode = {
      ...current,
      spaceId: move.toSpaceId,
      parentId: move.toParentId,
      position: positionFor(without, move.afterId),
    };
    out.set(
      toKey,
      [...without, moved].sort((a, b) => a.position - b.position || a.id.localeCompare(b.id)),
    );
  }

  const setHasChildren = (parentId: string | null, value: boolean) => {
    if (!parentId) return;
    for (const [k, list] of out) {
      const i = list.findIndex((d) => d.id === parentId);
      if (i >= 0 && list[i]!.hasChildren !== value) {
        const copy = [...list];
        copy[i] = { ...list[i]!, hasChildren: value };
        out.set(k, copy);
      }
    }
  };
  if (move.toParentId) setHasChildren(move.toParentId, true);
  if (move.doc.parentId && fromKey !== toKey) {
    const remaining = out.get(fromKey);
    if (remaining && remaining.length === 0) setHasChildren(move.doc.parentId, false);
  }
  return out;
}

/** One visible row of a flattened tree (render order). */
export interface FlatRow {
  doc: DocNode;
  level: number;
  posInSet: number;
  setSize: number;
}

/** Visible rows given the loaded lists and the expanded set (depth-first, in order). */
export function flattenVisible(
  spaceId: string,
  lists: ReadonlyMap<ListKey, readonly DocNode[]>,
  expanded: ReadonlySet<string>,
): FlatRow[] {
  const rows: FlatRow[] = [];
  const walk = (parentId: string | null, level: number, guard: Set<string>) => {
    const list = lists.get(listKeyOf(spaceId, parentId)) ?? [];
    list.forEach((doc, i) => {
      rows.push({ doc, level, posInSet: i + 1, setSize: list.length });
      if (expanded.has(doc.id) && !guard.has(doc.id)) {
        guard.add(doc.id);
        walk(doc.id, level + 1, guard);
      }
    });
  };
  walk(null, 1, new Set());
  return rows;
}

/** Drop zone from the pointer's vertical offset within a row (top/bottom quarter = between). */
export function zoneFromOffset(offsetY: number, height: number): DropZone {
  if (height <= 0) return 'inside';
  const r = offsetY / height;
  if (r < 0.25) return 'before';
  if (r > 0.75) return 'after';
  return 'inside';
}
