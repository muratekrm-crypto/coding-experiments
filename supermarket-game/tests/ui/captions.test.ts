/** Which sounds get a line, for how long, and from which side they come. */
import { describe, expect, it } from 'vitest';
import type { Caption } from '../../src/audio/captions';
import { createLines, sideOf } from '../../src/ui/captions/lines';

const sound = (text: string, weight: 0 | 1 | 2 = 1, more: Partial<Caption> = {}): Caption => ({ text, weight, pan: 0, distance: 0, seconds: 1, ...more });

describe('sounds in words', () => {
  it('are never more than three, and what matters least goes first', () => {
    const lines = createLines();
    for (const [text, weight] of [['A bus', 0], ['The bell', 1], ['A coin', 1], ['A knock', 2], ['Another coin', 1]] as const) lines.tell(sound(text, weight));
    expect(lines.now.map(({ text }) => text)).toEqual(['A coin', 'A knock', 'Another coin']);
    expect(lines.tell(sound('A gull', 0))).toBe(false);
  });

  it('stay the longer the more they matter', () => {
    const stays = ([0, 1, 2] as const).map((weight) => {
      const lines = createLines();
      lines.tell(sound('A sound', weight));
      let seconds = 0;
      while (lines.now.length > 0) lines.pass((seconds += 0.1, 0.1));
      return seconds;
    });
    expect(stays[0]).toBeLessThan(stays[1]!);
    expect(stays[1]! * 1.4).toBeLessThan(stays[2]!);
  });

  it('are not said again and again, unless one must know', () => {
    const lines = createLines();
    const often = (text: string, weight: 0 | 1 | 2) => {
      let count = 0;
      for (let i = 0; i < 60; i++) {
        if (lines.tell(sound(text, weight))) count++;
        lines.pass(10);
      }
      return count;
    };
    expect([often('A bus', 0), often('The bell', 1), often('A knock', 2)]).toEqual([4, 15, 60]);
  });

  it('leave a silence between two noises of the street', () => {
    const lines = createLines();
    expect(lines.tell(sound('A bus', 0))).toBe(true);
    lines.pass(5);
    expect(lines.tell(sound('A bicycle', 0))).toBe(false);
    lines.pass(10);
    expect(lines.tell(sound('A bicycle', 0))).toBe(true);
  });

  it('come from ahead, from the right, from behind, and from another side when one turns round', () => {
    const at = { x: 0, y: 1, z: -5 };
    const from = (heading: number) => sideOf(sound('The bell', 1, { at, distance: 5 }), { x: 0, z: 0, heading });
    expect(from(Math.PI)).toBeCloseTo(0);
    expect(Math.abs(from(0) ?? 0)).toBeCloseTo(Math.PI);
    // Whoever looks along +x has −z at the left.
    expect(from(Math.PI / 2)).toBeCloseTo(-Math.PI / 2);
    expect(from(-Math.PI / 2)).toBeCloseTo(Math.PI / 2);
    expect(sideOf(sound('My own', 1, { at: { x: 0.3, y: 1, z: 0 } }), { x: 0, z: 0, heading: 0 })).toBeNull();
  });
});
