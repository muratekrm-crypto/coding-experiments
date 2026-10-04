import { describe, expect, it } from 'vitest';
import {
  applyMove,
  canDrop,
  dropTarget,
  flattenVisible,
  indexLists,
  isNoopMove,
  isSelfOrDescendant,
  keyboardMove,
  listKeyOf,
  positionFor,
  zoneFromOffset,
  type DocNode,
  type ListKey,
} from '../tree-model';

const S = 'space-1';
const S2 = 'space-2';

function node(
  id: string,
  parentId: string | null,
  position: number,
  extra: Partial<DocNode> = {},
): DocNode {
  return {
    id,
    spaceId: S,
    parentId,
    projectId: null,
    kind: 'page',
    title: id.toUpperCase(),
    icon: null,
    cover: null,
    position,
    hasChildren: false,
    revision: 0,
    createdById: null,
    updatedById: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    archivedAt: null,
    ...extra,
  };
}

/**
 * root: a(1) b(2) c(3)
 *   a: a1(1) a2(2)
 *     a1: a1x(1)
 */
function fixture() {
  const a = node('a', null, 1, { hasChildren: true });
  const b = node('b', null, 2);
  const c = node('c', null, 3);
  const a1 = node('a1', 'a', 1, { hasChildren: true });
  const a2 = node('a2', 'a', 2);
  const a1x = node('a1x', 'a1', 1);
  const lists = new Map<ListKey, DocNode[]>([
    [listKeyOf(S, null), [a, b, c]],
    [listKeyOf(S, 'a'), [a1, a2]],
    [listKeyOf(S, 'a1'), [a1x]],
  ]);
  return { lists, a, b, c, a1, a2, a1x, byId: indexLists(lists) };
}

const ids = (list: readonly DocNode[] | undefined) => (list ?? []).map((d) => d.id);

describe('cycle prevention', () => {
  it('detects the page itself and its loaded descendants', () => {
    const { byId } = fixture();
    expect(isSelfOrDescendant('a', 'a', byId)).toBe(true);
    expect(isSelfOrDescendant('a', 'a1', byId)).toBe(true);
    expect(isSelfOrDescendant('a', 'a1x', byId)).toBe(true);
    expect(isSelfOrDescendant('a1', 'a', byId)).toBe(false);
    expect(isSelfOrDescendant('a', 'b', byId)).toBe(false);
    expect(isSelfOrDescendant('a', null, byId)).toBe(false);
    // unknown ancestry: the server decides
    expect(isSelfOrDescendant('a', 'zzz', byId)).toBe(false);
  });

  it('survives corrupt parent loops', () => {
    const loop = new Map([
      ['x', { id: 'x', parentId: 'y' }],
      ['y', { id: 'y', parentId: 'x' }],
    ]);
    expect(isSelfOrDescendant('z', 'x', loop)).toBe(false);
  });

  it('canDrop refuses dropping onto itself or into its subtree', () => {
    const { a, a1, a1x, b, byId } = fixture();
    expect(canDrop(a, a, 'inside', byId)).toBe(false);
    expect(canDrop(a, a1, 'inside', byId)).toBe(false);
    expect(canDrop(a, a1x, 'before', byId)).toBe(false); // new parent a1 is inside a
    expect(canDrop(a, a1, 'after', byId)).toBe(false); // new parent a
    expect(canDrop(a, b, 'inside', byId)).toBe(true);
    expect(canDrop(a, b, 'before', byId)).toBe(true);
    expect(canDrop(a1, a, 'after', byId)).toBe(true); // moving a child out next to its parent
  });
});

describe('drop targets', () => {
  it('maps zones to parent + afterId (ignoring the dragged page among siblings)', () => {
    const { a, b, c, lists } = fixture();
    const roots = lists.get(listKeyOf(S, null))!;
    expect(dropTarget('x', b, 'inside', roots)).toEqual({
      spaceId: S,
      parentId: 'b',
      afterId: undefined,
    });
    expect(dropTarget('x', b, 'after', roots)).toEqual({
      spaceId: S,
      parentId: null,
      afterId: 'b',
    });
    expect(dropTarget('x', b, 'before', roots)).toEqual({
      spaceId: S,
      parentId: null,
      afterId: 'a',
    });
    expect(dropTarget('x', a, 'before', roots)).toEqual({
      spaceId: S,
      parentId: null,
      afterId: null,
    });
    // dragging a below c: "before c" means after b (a is excluded)
    expect(dropTarget('a', c, 'before', roots).afterId).toBe('b');
    // dragging b before c: after a
    expect(dropTarget('b', c, 'before', roots).afterId).toBe('a');
  });

  it('recognizes no-op moves', () => {
    const { a, b, lists } = fixture();
    const roots = lists.get(listKeyOf(S, null))!;
    expect(isNoopMove(b, { spaceId: S, parentId: null, afterId: 'a' }, roots)).toBe(true);
    expect(isNoopMove(a, { spaceId: S, parentId: null, afterId: null }, roots)).toBe(true);
    expect(isNoopMove(b, { spaceId: S, parentId: null, afterId: null }, roots)).toBe(false);
    expect(isNoopMove(roots[2]!, { spaceId: S, parentId: null, afterId: undefined }, roots)).toBe(
      true,
    );
    expect(isNoopMove(b, { spaceId: S2, parentId: null, afterId: 'a' }, roots)).toBe(false);
  });

  it('derives the zone from the pointer offset', () => {
    expect(zoneFromOffset(2, 28)).toBe('before');
    expect(zoneFromOffset(14, 28)).toBe('inside');
    expect(zoneFromOffset(26, 28)).toBe('after');
    expect(zoneFromOffset(5, 0)).toBe('inside');
  });
});

describe('keyboard moves', () => {
  it('reorders, indents and outdents', () => {
    const { a, b, c, a1, a2, lists } = fixture();
    const roots = lists.get(listKeyOf(S, null))!;
    const kids = lists.get(listKeyOf(S, 'a'))!;
    expect(keyboardMove(b, 'up', roots, null)).toEqual({
      spaceId: S,
      parentId: null,
      afterId: null,
    });
    expect(keyboardMove(c, 'up', roots, null)?.afterId).toBe('a');
    expect(keyboardMove(a, 'up', roots, null)).toBeNull();
    expect(keyboardMove(a, 'down', roots, null)?.afterId).toBe('b');
    expect(keyboardMove(c, 'down', roots, null)).toBeNull();
    expect(keyboardMove(b, 'indent', roots, null)).toEqual({
      spaceId: S,
      parentId: 'a',
      afterId: undefined,
    });
    expect(keyboardMove(a, 'indent', roots, null)).toBeNull();
    expect(keyboardMove(a2, 'outdent', kids, a)).toEqual({
      spaceId: S,
      parentId: null,
      afterId: 'a',
    });
    expect(keyboardMove(a1, 'outdent', kids, null)).toBeNull();
    expect(keyboardMove(b, 'outdent', roots, null)).toBeNull();
  });
});

describe('positions', () => {
  it('computes positions between neighbours', () => {
    const { lists } = fixture();
    const roots = lists.get(listKeyOf(S, null))!;
    expect(positionFor(roots, undefined)).toBe(4);
    expect(positionFor(roots, null)).toBe(0);
    expect(positionFor(roots, 'a')).toBe(1.5);
    expect(positionFor(roots, 'c')).toBe(4);
    expect(positionFor([], undefined)).toBe(0);
    expect(positionFor(roots, 'missing')).toBe(4);
  });
});

describe('optimistic move', () => {
  it('reorders within a list', () => {
    const { lists, c } = fixture();
    const next = applyMove(lists, { doc: c, toSpaceId: S, toParentId: null, afterId: null });
    expect(ids(next.get(listKeyOf(S, null)))).toEqual(['c', 'a', 'b']);
    // untouched lists keep identity
    expect(next.get(listKeyOf(S, 'a'))).toBe(lists.get(listKeyOf(S, 'a')));
  });

  it('re-parents and fixes hasChildren of old and new parents', () => {
    const { lists, a1x } = fixture();
    const next = applyMove(lists, { doc: a1x, toSpaceId: S, toParentId: 'b', afterId: undefined });
    expect(next.get(listKeyOf(S, 'a1'))).toEqual([]);
    const a1 = next.get(listKeyOf(S, 'a'))!.find((d) => d.id === 'a1')!;
    expect(a1.hasChildren).toBe(false);
    const b = next.get(listKeyOf(S, null))!.find((d) => d.id === 'b')!;
    expect(b.hasChildren).toBe(true);
    // b's children were not loaded: nothing to insert into
    expect(next.has(listKeyOf(S, 'b'))).toBe(false);
  });

  it('moves into a loaded list at the requested place', () => {
    const { lists, b } = fixture();
    const next = applyMove(lists, { doc: b, toSpaceId: S, toParentId: 'a', afterId: 'a1' });
    expect(ids(next.get(listKeyOf(S, 'a')))).toEqual(['a1', 'b', 'a2']);
    const moved = next.get(listKeyOf(S, 'a'))!.find((d) => d.id === 'b')!;
    expect(moved.parentId).toBe('a');
    expect(moved.position).toBe(1.5);
    expect(ids(next.get(listKeyOf(S, null)))).toEqual(['a', 'c']);
  });

  it('moves across spaces', () => {
    const { lists, c } = fixture();
    lists.set(listKeyOf(S2, null), [node('z', null, 1, { spaceId: S2 })]);
    const next = applyMove(lists, { doc: c, toSpaceId: S2, toParentId: null, afterId: null });
    expect(ids(next.get(listKeyOf(S2, null)))).toEqual(['c', 'z']);
    expect(next.get(listKeyOf(S2, null))![0]!.spaceId).toBe(S2);
    expect(ids(next.get(listKeyOf(S, null)))).toEqual(['a', 'b']);
  });

  it('keeps every page exactly once and lists sorted (randomized)', () => {
    let seed = 42;
    const rand = (n: number) => {
      seed = (seed * 1103515245 + 12345) % 2 ** 31;
      return seed % n;
    };
    for (let round = 0; round < 300; round++) {
      let { lists } = fixture();
      for (let step = 0; step < 6; step++) {
        const all = [...indexLists(lists).values()];
        const doc = all[rand(all.length)]!;
        const byId = indexLists(lists);
        const parents = [null, ...all.map((d) => d.id)].filter(
          (p) => !isSelfOrDescendant(doc.id, p, byId),
        );
        const parent = parents[rand(parents.length)]!;
        const target = lists.get(listKeyOf(S, parent)) ?? [];
        const others = target.filter((d) => d.id !== doc.id);
        const choice = rand(others.length + 2);
        const afterId = choice === 0 ? undefined : choice === 1 ? null : others[choice - 2]!.id;
        lists = applyMove(lists, {
          doc: byId.get(doc.id)!,
          toSpaceId: S,
          toParentId: parent,
          afterId,
        });
        const seen = new Map<string, number>();
        for (const [key, list] of lists) {
          for (const d of list) seen.set(d.id, (seen.get(d.id) ?? 0) + 1);
          const positions = list.map((d) => d.position);
          expect([...positions].sort((x, y) => x - y)).toEqual(positions);
          for (const d of list) expect(listKeyOf(d.spaceId, d.parentId)).toBe(key);
        }
        for (const count of seen.values()) expect(count).toBe(1);
        if (afterId) {
          const list = lists.get(listKeyOf(S, parent))!;
          const i = list.findIndex((d) => d.id === doc.id);
          if (i >= 0) expect(list[i - 1]?.id).toBe(afterId);
        }
      }
    }
  });
});

describe('flattenVisible', () => {
  it('lists expanded subtrees depth-first with levels and set positions', () => {
    const { lists } = fixture();
    const rows = flattenVisible(S, lists, new Set(['a']));
    expect(rows.map((r) => `${r.level}:${r.doc.id}:${r.posInSet}/${r.setSize}`)).toEqual([
      '1:a:1/3',
      '2:a1:1/2',
      '2:a2:2/2',
      '1:b:2/3',
      '1:c:3/3',
    ]);
    expect(flattenVisible(S, lists, new Set(['a', 'a1'])).map((r) => r.doc.id)).toContain('a1x');
    expect(flattenVisible(S, lists, new Set()).map((r) => r.doc.id)).toEqual(['a', 'b', 'c']);
  });
});
