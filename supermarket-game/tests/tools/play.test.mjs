/** Orders in plain words, for whoever plays by writing. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { codeOf, HELP, leaves, readOrders } from '../../tools/lib/play.mjs';

describe('orders', () => {
  it('stand one after the other, with ; or on lines of their own', () => {
    expect(readOrders('look 30 -5; walk ahead 1.5\nclick;')).toEqual([['look', '30', '-5'], ['walk', 'ahead', '1.5'], ['click']]);
    expect(readOrders('')).toEqual([]);
  });

  it('may hold others in brackets', () => {
    expect(readOrders('film pour 12 0.1 ( hold left 1.2; wait 0.5 ); sounds')).toEqual([['film', 'pour', '12', '0.1', [['hold', 'left', '1.2'], ['wait', '0.5']]], ['sounds']]);
    expect(readOrders('film a 2 1 (click)')).toEqual([['film', 'a', '2', '1', [['click']]]]);
  });

  it('say what is wrong with a bracket', () => {
    expect(() => readOrders('film a 2 1 ( click')).toThrow('a ( is never closed');
    expect(() => readOrders('click )')).toThrow('a ) without a (');
  });
});

describe('keys', () => {
  it('have the names that are printed on them', () => {
    expect(['e', 'E', '1', '0', 'tab', 'space', 'escape'].map(codeOf)).toEqual(['KeyE', 'KeyE', 'Digit1', 'Digit0', 'Tab', 'Space', 'Escape']);
    expect(() => codeOf('ä')).toThrow('there is no key');
  });

  it('those of the help are there', () => {
    const [, names] = /key <name> \[<seconds>\]\s+(.*) 1 … 0/.exec(HELP);
    for (const name of names.split(' ')) expect(codeOf(name)).toBeTruthy();
  });
});

describe('somebody who was called to the counter', () => {
  afterEach(() => vi.unstubAllGlobals());

  /** The page two seconds after the first tick, as `leaves` finds it. */
  const page = (events) => {
    const done = [];
    vi.stubGlobal('window', { lastOne: 7, __sc: { events: () => events, state: () => ({ tick: 120 }), do: (action) => done.push(action) } });
    leaves(20);
    return { done, lastOne: window.lastOne };
  };

  it('stays as long as they are served, and says goodbye before they go', () => {
    expect(page([{ type: 'till.done', customer: 6, tick: 90 }])).toEqual({ done: [], lastOne: 7 });
    expect(page([{ type: 'till.done', customer: 7, tick: 101 }])).toEqual({ done: [], lastOne: 7 });
  });

  it('is gone after that, or the counter would be blocked for everybody else', () => {
    for (const type of ['till.done', 'till.abandoned'])
      expect(page([{ type, customer: 7, tick: 100 }])).toEqual({ done: [{ type: 'body.remove', id: 7 }], lastOne: undefined });
  });
});
