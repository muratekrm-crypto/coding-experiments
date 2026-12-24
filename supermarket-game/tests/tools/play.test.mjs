/** Orders in plain words, for whoever plays by writing. */
import { describe, expect, it } from 'vitest';
import { codeOf, HELP, readOrders } from '../../tools/lib/play.mjs';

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
