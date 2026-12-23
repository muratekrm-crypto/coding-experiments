import { beforeEach, describe, expect, it } from 'vitest';
import type { Screen } from '../../src/ui/screens/stack';
import { createUi, type UiState } from '../../src/ui/ui';

let pauses: string[];
let state: UiState;
const page = (id: string, more: Partial<Screen> = {}): Screen => ({ id, title: id, view: () => null, ...more });

beforeEach(() => {
  pauses = [];
  state = createUi(
    {
      pause: (reason) => void (pauses.includes(reason) || pauses.push(reason)),
      resume: (reason) => void (pauses = pauses.filter((other) => other !== reason)),
    },
    () => Promise.resolve(false),
  );
});

const open = () => state.ui.screens.value.map(({ id }) => id);

describe('pages on top of each other', () => {
  it('stop the game and take the pointer until the last one is gone', () => {
    const { ui } = state;
    ui.show(page('orders'));
    ui.show(page('question', { kind: 'slip' }));
    expect([open(), pauses, ui.pointer.taken.value]).toEqual([['orders', 'question'], ['screen'], true]);
    ui.pointer.escape();
    expect([open(), pauses]).toEqual([['orders'], ['screen']]);
    ui.pointer.escape();
    expect([open(), pauses, ui.pointer.taken.value]).toEqual([[], [], false]);
  });

  it('leave the game running for what is only held in the hand', () => {
    state.ui.show(page('clipboard', { kind: 'hand' }));
    expect([pauses, state.ui.pointer.taken.value]).toEqual([[], false]);
  });

  it('can keep the game running below them', () => {
    state.ui.show(page('till', { pauses: false }));
    expect([pauses, state.ui.pointer.taken.value]).toEqual([[], true]);
  });

  it('go with everything that lies on them, the uppermost first', () => {
    const gone: string[] = [];
    const watched = (id: string) => page(id, { onClose: () => gone.push(id) });
    const close = state.ui.show(watched('a'));
    state.ui.show(watched('b'));
    state.ui.show(watched('c'));
    close();
    close();
    expect([gone, open()]).toEqual([['c', 'b', 'a'], []]);
  });

  it('are there once', () => {
    state.ui.show(page('a'));
    state.ui.show(page('b'));
    state.ui.show(page('a'));
    expect(open()).toEqual(['a']);
  });

  it('may go back a step inside before they close', () => {
    let steps = 1;
    state.ui.show(page('a', { onEscape: () => steps-- > 0 }));
    state.ui.pointer.escape();
    expect(open()).toEqual(['a']);
    state.ui.pointer.escape();
    expect(open()).toEqual([]);
  });

  it('leave Escape to the menu when none is open', () => {
    let opened = 0;
    state.ui.pointer.menu = () => opened++;
    state.ui.pointer.escape();
    expect(opened).toBe(1);
  });
});

describe('small things', () => {
  it('offers the same prompt without a change', () => {
    const { ui, offered } = state;
    const prompt = () => ({ title: 'Garden Peas', offers: [{ key: 'KeyE', verb: 'Take' }] });
    ui.prompt(prompt());
    const first = offered.value;
    ui.prompt(prompt());
    expect(offered.value).toBe(first);
    ui.prompt({ ...prompt(), detail: '7 of 12' });
    expect(offered.value).not.toBe(first);
  });

  it('shows three slips at most, and none twice', () => {
    for (const text of ['a', 'b', 'b', 'c', 'd']) state.ui.slip(text);
    expect(state.slips.value.map(({ text }) => text)).toEqual(['b', 'c', 'd']);
  });
});
