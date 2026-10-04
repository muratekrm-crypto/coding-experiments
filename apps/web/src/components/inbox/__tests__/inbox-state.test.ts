import { describe, expect, it } from 'vitest';
import {
  actionTargets,
  inboxReducer,
  initialInboxState,
  selectAllState,
  type InboxAction,
  type InboxState,
} from '../inbox-state';
import { inboxQueryString, parseInboxParams } from '../inbox-url';

const run = (actions: InboxAction[], from: InboxState = initialInboxState) =>
  actions.reduce(inboxReducer, from);
const synced = (ids: string[]) => run([{ type: 'sync', ids }]);

describe('inbox keyboard focus (j/k)', () => {
  it('starts at the first row and clamps at both ends', () => {
    let s = synced(['a', 'b', 'c']);
    s = run([{ type: 'move', delta: 1 }], s);
    expect(s.focusedId).toBe('a');
    s = run(
      [
        { type: 'move', delta: 1 },
        { type: 'move', delta: 1 },
        { type: 'move', delta: 1 },
      ],
      s,
    );
    expect(s.focusedId).toBe('c');
    s = run(
      Array.from({ length: 5 }, () => ({ type: 'move', delta: -1 }) as const),
      s,
    );
    expect(s.focusedId).toBe('a');
  });

  it('k with nothing focused also starts at the top; empty lists are a no-op', () => {
    expect(run([{ type: 'move', delta: -1 }], synced(['a', 'b'])).focusedId).toBe('a');
    const empty = synced([]);
    expect(run([{ type: 'move', delta: 1 }], empty)).toBe(empty);
  });

  it('jumps to first / last', () => {
    const s = synced(['a', 'b', 'c']);
    expect(run([{ type: 'last' }], s).focusedId).toBe('c');
    expect(run([{ type: 'last' }, { type: 'first' }], s).focusedId).toBe('a');
  });

  it('ignores focus on unknown ids', () => {
    const s = synced(['a']);
    expect(run([{ type: 'focus', id: 'zzz' }], s)).toBe(s);
  });
});

describe('inbox list changes (sync)', () => {
  it('moves focus to the row that took the removed row’s place', () => {
    let s = run([
      { type: 'sync', ids: ['a', 'b', 'c'] },
      { type: 'focus', id: 'b' },
    ]);
    s = run([{ type: 'sync', ids: ['a', 'c'] }], s);
    expect(s.focusedId).toBe('c');
  });

  it('falls back to the new last row when the last row is removed', () => {
    let s = run([
      { type: 'sync', ids: ['a', 'b', 'c'] },
      { type: 'focus', id: 'c' },
    ]);
    s = run([{ type: 'sync', ids: ['a', 'b'] }], s);
    expect(s.focusedId).toBe('b');
  });

  it('keeps focus on the same row when new items arrive on top', () => {
    let s = run([
      { type: 'sync', ids: ['a', 'b'] },
      { type: 'focus', id: 'b' },
    ]);
    s = run([{ type: 'sync', ids: ['new', 'a', 'b'] }], s);
    expect(s.focusedId).toBe('b');
  });

  it('drops selections, anchor and the preview of removed rows', () => {
    let s = run([
      { type: 'sync', ids: ['a', 'b', 'c'] },
      { type: 'toggle', id: 'a' },
      { type: 'toggle', id: 'b' },
      { type: 'open', id: 'b' },
    ]);
    s = run([{ type: 'sync', ids: ['a', 'c'] }], s);
    expect(s.selected).toEqual(['a']);
    expect(s.anchorId).toBeNull();
    expect(s.openId).toBeNull();
  });

  it('returns the same state for an identical list', () => {
    const s = synced(['a', 'b']);
    expect(inboxReducer(s, { type: 'sync', ids: ['a', 'b'] })).toBe(s);
  });

  it('empties focus when everything is gone', () => {
    let s = run([
      { type: 'sync', ids: ['a'] },
      { type: 'focus', id: 'a' },
    ]);
    s = run([{ type: 'sync', ids: [] }], s);
    expect(s.focusedId).toBeNull();
  });
});

describe('inbox selection (x, shift-click, select all)', () => {
  it('x toggles the focused row', () => {
    let s = run([
      { type: 'sync', ids: ['a', 'b'] },
      { type: 'move', delta: 1 },
    ]);
    s = run([{ type: 'toggle' }], s);
    expect(s.selected).toEqual(['a']);
    s = run([{ type: 'toggle' }], s);
    expect(s.selected).toEqual([]);
  });

  it('toggle without focus is a no-op', () => {
    const s = synced(['a']);
    expect(run([{ type: 'toggle' }], s)).toBe(s);
  });

  it('selects a range from the anchor (either direction) and keeps earlier picks', () => {
    let s = run([
      { type: 'sync', ids: ['a', 'b', 'c', 'd', 'e'] },
      { type: 'toggle', id: 'e' },
      { type: 'toggle', id: 'b' },
      { type: 'selectRange', id: 'd' },
    ]);
    expect([...s.selected].sort()).toEqual(['b', 'c', 'd', 'e']);
    s = run([{ type: 'clear' }, { type: 'toggle', id: 'c' }, { type: 'selectRange', id: 'a' }], s);
    expect([...s.selected].sort()).toEqual(['a', 'b', 'c']);
  });

  it('range without an anchor selects just that row', () => {
    const s = run([
      { type: 'sync', ids: ['a', 'b'] },
      { type: 'selectRange', id: 'b' },
    ]);
    expect(s.selected).toEqual(['b']);
  });

  it('select all toggles between all and none, with a tri-state checkbox', () => {
    let s = synced(['a', 'b', 'c']);
    expect(selectAllState(s)).toBe(false);
    s = run([{ type: 'toggle', id: 'b' }], s);
    expect(selectAllState(s)).toBe('indeterminate');
    s = run([{ type: 'toggleAll' }], s);
    expect(s.selected).toEqual(['a', 'b', 'c']);
    expect(selectAllState(s)).toBe(true);
    s = run([{ type: 'toggleAll' }], s);
    expect(s.selected).toEqual([]);
  });

  it('e/u act on the selection (list order) or else the focused row', () => {
    let s = run([
      { type: 'sync', ids: ['a', 'b', 'c'] },
      { type: 'focus', id: 'b' },
    ]);
    expect(actionTargets(s)).toEqual(['b']);
    s = run(
      [
        { type: 'toggle', id: 'c' },
        { type: 'toggle', id: 'a' },
      ],
      s,
    );
    expect(actionTargets(s)).toEqual(['a', 'c']);
    expect(actionTargets(synced(['a']))).toEqual([]);
  });

  it('open focuses and opens; close keeps focus', () => {
    let s = run([
      { type: 'sync', ids: ['a', 'b'] },
      { type: 'open', id: 'b' },
    ]);
    expect(s).toMatchObject({ focusedId: 'b', openId: 'b' });
    s = run([{ type: 'close' }], s);
    expect(s).toMatchObject({ focusedId: 'b', openId: null });
  });
});

describe('inbox URL filters', () => {
  it('parses filter, types and grouping with safe defaults', () => {
    expect(
      parseInboxParams(new URLSearchParams('filter=unread&type=mention,assignment&grouped=1')),
    ).toEqual({
      filter: 'unread',
      types: ['assignment', 'mention'],
      grouped: true,
    });
    expect(parseInboxParams(new URLSearchParams('filter=evil&type=nope,mention,mention'))).toEqual({
      filter: 'all',
      types: ['mention'],
      grouped: false,
    });
  });

  it('serializes only non-default values', () => {
    expect(inboxQueryString({ filter: 'all', types: [], grouped: false })).toBe('');
    expect(inboxQueryString({ filter: 'archived', types: ['mention'], grouped: true })).toBe(
      '?filter=archived&type=mention&grouped=1',
    );
  });
});
