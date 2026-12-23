/** Colours that can be read, and the small helpers behind paper and numbers. */
import { describe, expect, it } from 'vitest';
import type { Ink } from '../../src/data/types';
import { keyName } from '../../src/ui/keys';
import { florins } from '../../src/ui/money';
import { penStroke, tornOutline } from '../../src/ui/paper/edges';
import { sortRows } from '../../src/ui/parts/table';
import { after, pass } from '../../src/ui/timers';
import { inks, SECTIONS, STOCKS, tokensAsCss } from '../../src/ui/tokens';

function brightness(ink: Ink): number {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((at) => {
    const part = Number.parseInt(inks[ink].slice(at, at + 2), 16) / 255;
    return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: Ink, b: Ink): number {
  const [dark = 0, light = 0] = [brightness(a), brightness(b)].toSorted((x, y) => x - y);
  return (light + 0.05) / (dark + 0.05);
}

/** Every pair of type and ground that the style sheets use, beyond the stocks and sections of tokens.ts. */
const PAIRS: [type: Ink, ground: Ink, where: string][] = [
  ['milk', 'ink', 'keys, buttons under the pointer'],
  ['milk', 'clay', 'the key of a button that is off'],
  ['cocoa', 'oat', 'a button that is off'],
  ['cocoa', 'milk', 'numbers that are nothing'],
  ['berry', 'milk', 'reasons, what is wrong, money going out'],
  ['bottle', 'milk', 'money coming in'],
  ['ink', 'butter', 'a number that was changed, hints'],
];

describe('contrast', () => {
  const pairs: [Ink, Ink, string][] = [
    ...PAIRS,
    ...Object.entries(STOCKS).flatMap(([stock, { ink, soft }]): [Ink, Ink, string][] => [[ink, stock as Ink, `type on ${stock}`], [soft, stock as Ink, `soft type on ${stock}`]]),
    ...Object.entries(SECTIONS).flatMap(([name, { flat, deep }]): [Ink, Ink, string][] => [
      ['ink', flat, `${name}: type on its colour`],
      ['milk', deep, `${name}: main button`],
      [deep, 'milk', `${name}: titles on milk`],
      [deep, 'paper', `${name}: titles on paper`],
    ]),
  ];
  it('is 4.5 at least for all type', () => {
    const weak = pairs.map(([type, ground, where]) => ({ type, ground, where, contrast: contrast(type, ground) })).filter((pair) => pair.contrast < 4.5);
    expect(weak).toEqual([]);
  });
});

describe('colours', () => {
  it('all reach the style sheets', () => {
    const css = tokensAsCss();
    expect(css).toContain(`--bulk-blue:${inks.bulk_blue}`);
    expect(css).toContain("[data-section='orders']{--flat:var(--coral);--deep:var(--berry)}");
  });
});

describe('lines that no ruler drew', () => {
  it('are the same every time, and different for another name', () => {
    const torn = (name: string) => tornOutline(name, { top: 'torn', bottom: 'cut' });
    expect(torn('a')).toBe(torn('a'));
    expect(torn('a')).not.toBe(torn('b'));
    expect(penStroke('a', 40, 5, 4)).toBe(penStroke('a', 40, 5, 4));
    expect(penStroke('a', 2, 5, 4)).not.toMatch(/NaN|undefined/);
  });
});

describe('words and numbers', () => {
  it('writes florins', () => {
    expect([0, 5, 120, 123_450, -8_500].map((cents) => florins(cents))).toEqual(['ƒ0.00', 'ƒ0.05', 'ƒ1.20', 'ƒ1,234.50', '−ƒ85.00']);
    expect(florins(120, { sign: true })).toBe('+ƒ1.20');
  });

  it('names keys', () => {
    expect(['KeyE', 'Space', 'ArrowUp', 'Escape', 'Digit3', 'ShiftLeft'].map(keyName)).toEqual(['E', 'Space', 'Up', 'Esc', '3', 'Shift']);
  });

  it('sorts lines, up and down, without touching what it was given', () => {
    const rows = [{ name: 'b', n: 2 }, { name: 'a', n: 10 }, { name: 'c', n: 2 }];
    const value = ({ n }: (typeof rows)[number]) => n;
    expect(sortRows(rows, value, false).map(({ name }) => name)).toEqual(['b', 'c', 'a']);
    expect(sortRows(rows, value, true).map(({ name }) => name)).toEqual(['a', 'b', 'c']);
    expect(rows[0]?.name).toBe('b');
  });
});

describe('the clock of the interface', () => {
  it('rings once, also when one ring stops the next', () => {
    const rung: string[] = [];
    after(1, () => {
      rung.push('first');
      stop();
      after(0.5, () => rung.push('later'));
    });
    const stop = after(1, () => rung.push('never'));
    pass(0.9);
    expect(rung).toEqual([]);
    pass(0.2);
    expect(rung).toEqual(['first']);
    pass(5);
    pass(5);
    expect(rung).toEqual(['first', 'later']);
  });
});
