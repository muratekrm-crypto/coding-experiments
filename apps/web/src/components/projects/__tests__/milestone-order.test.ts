import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { reorderMilestones } from '@/lib/api/projects';
import {
  afterIdForIndex,
  keyboardMove,
  moveDirectionForKey,
  targetIndex,
} from '../model/milestone-order';
import { milestone } from './fixtures';

const ids = ['a', 'b', 'c', 'd'];

describe('afterIdForIndex', () => {
  it('anchors after the item that will precede the moved one', () => {
    expect(afterIdForIndex(ids, 'c', 0)).toBeNull();
    expect(afterIdForIndex(ids, 'c', 1)).toBe('a');
    expect(afterIdForIndex(ids, 'a', 3)).toBe('d');
    expect(afterIdForIndex(ids, 'a', 1)).toBe('b');
    expect(afterIdForIndex(ids, 'd', 2)).toBe('b');
  });

  it('returns undefined for no-ops and unknown ids', () => {
    expect(afterIdForIndex(ids, 'b', 1)).toBeUndefined();
    expect(afterIdForIndex(ids, 'x', 0)).toBeUndefined();
  });

  it('clamps out-of-range targets', () => {
    expect(afterIdForIndex(ids, 'b', -5)).toBeNull();
    expect(afterIdForIndex(ids, 'b', 99)).toBe('d');
  });

  it('places the item exactly at the target index when applied (property)', () => {
    fc.assert(
      fc.property(
        fc.uniqueArray(fc.string({ minLength: 1, maxLength: 4 }), { minLength: 1, maxLength: 12 }),
        fc.nat(),
        fc.nat(),
        (list, fromSeed, toSeed) => {
          const id = list[fromSeed % list.length]!;
          const to = toSeed % list.length;
          const afterId = afterIdForIndex(list, id, to);
          const milestones = list.map((x, i) => milestone({ id: x, position: i + 1 }));
          if (afterId === undefined) {
            expect(list.indexOf(id)).toBe(to);
            return;
          }
          const next = reorderMilestones(milestones, id, afterId).map((m) => m.id);
          expect(next.indexOf(id)).toBe(to);
          expect([...next].sort()).toEqual([...list].sort());
        },
      ),
    );
  });
});

describe('keyboard moves', () => {
  it('computes target indices and anchors', () => {
    expect(targetIndex(ids, 'b', 'up')).toBe(0);
    expect(targetIndex(ids, 'b', 'down')).toBe(2);
    expect(targetIndex(ids, 'b', 'bottom')).toBe(3);
    expect(targetIndex(ids, 'a', 'up')).toBeNull();
    expect(targetIndex(ids, 'd', 'down')).toBeNull();
    expect(targetIndex(ids, 'a', 'top')).toBeNull();
    expect(keyboardMove(ids, 'b', 'up')).toBeNull();
    expect(keyboardMove(ids, 'b', 'down')).toBe('c');
    expect(keyboardMove(ids, 'c', 'top')).toBeNull();
    expect(keyboardMove(ids, 'a', 'bottom')).toBe('d');
    expect(keyboardMove(ids, 'a', 'up')).toBeUndefined();
  });

  it('maps Alt+arrow keys to directions', () => {
    expect(moveDirectionForKey({ key: 'ArrowUp', altKey: true })).toBe('up');
    expect(moveDirectionForKey({ key: 'ArrowDown', altKey: true })).toBe('down');
    expect(moveDirectionForKey({ key: 'Home', altKey: true })).toBe('top');
    expect(moveDirectionForKey({ key: 'End', altKey: true })).toBe('bottom');
    expect(moveDirectionForKey({ key: 'ArrowUp', altKey: false })).toBeNull();
    expect(moveDirectionForKey({ key: 'ArrowUp', altKey: true, ctrlKey: true })).toBeNull();
    expect(moveDirectionForKey({ key: 'x', altKey: true })).toBeNull();
  });
});

describe('reorderMilestones', () => {
  const list = ['a', 'b', 'c'].map((id, i) => milestone({ id, position: (i + 1) * 10 }));

  it('moves after the anchor and renumbers positions', () => {
    const next = reorderMilestones(list, 'a', 'c');
    expect(next.map((m) => m.id)).toEqual(['b', 'c', 'a']);
    expect(next.map((m) => m.position)).toEqual([1, 2, 3]);
    expect(reorderMilestones(list, 'c', null).map((m) => m.id)).toEqual(['c', 'a', 'b']);
  });

  it('ignores unknown ids and self anchors', () => {
    expect(reorderMilestones(list, 'x', null).map((m) => m.id)).toEqual(['a', 'b', 'c']);
    expect(reorderMilestones(list, 'a', 'x').map((m) => m.id)).toEqual(['a', 'b', 'c']);
    expect(reorderMilestones(list, 'a', 'a').map((m) => m.id)).toEqual(['a', 'b', 'c']);
  });

  it('does not mutate its input', () => {
    reorderMilestones(list, 'a', 'c');
    expect(list.map((m) => m.id)).toEqual(['a', 'b', 'c']);
  });
});
