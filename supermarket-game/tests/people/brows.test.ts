/** Brows that have something to say: up, drawn together, and back. */
import { describe, expect, it } from 'vitest';
import { browsFor } from '../../src/audio/voice/brows';
import { Face } from '../../src/render/people/face';
import { mannerOf } from '../../src/render/people/manner';

const FPS = 60;

function watch(seed: number, script: [at: number, how: Face['brows']][], seconds: number) {
  const face = new Face();
  const manner = { ...mannerOf(seed, 'somebody'), blink: 99 };
  face.reset(manner);
  return Array.from({ length: seconds * FPS }, (_, k) => {
    for (const [at, how] of script) if (Math.round(at * FPS) === k) face.brows = how;
    face.update(1 / FPS, manner, 0, 0, null, 'rest', 0);
    return { left: face.browLeft, right: face.browRight, frown: face.frown };
  });
}

describe('brows', () => {
  it('go up within a third of a second, and never both alike', () => {
    for (let seed = 1; seed < 30; seed++) {
      const { left, right, frown } = watch(seed, [[0, 'up']], 1)[20] as { left: number; right: number; frown: number };
      expect(Math.max(left, right)).toBeGreaterThan(0.28);
      expect(Math.min(left, right)).toBeGreaterThan(0.12);
      expect(Math.abs(left - right)).toBeGreaterThan(0.03);
      expect(Math.abs(frown)).toBeLessThan(0.01);
    }
  });

  it('come together and down for a frown', () => {
    const { left, right, frown } = watch(3, [[0, 'frown']], 1).at(-1) as { left: number; right: number; frown: number };
    // The inner ends sink; of somebody who worries they rise.
    expect(frown).toBeLessThan(-0.25);
    expect(Math.max(left, right)).toBeLessThan(-0.02);
  });

  it('begin and end softly, and are back a second later', () => {
    const all = watch(5, [[0.2, 'up'], [1.4, null]], 3).map(({ left, right }) => left + right);
    const steps = all.slice(1).map((now, k) => now - (all[k] as number));
    const jerks = steps.slice(1).map((now, k) => Math.abs(now - (steps[k] as number)));
    expect(Math.max(...steps.map(Math.abs))).toBeLessThan(0.09);
    expect(Math.max(...jerks)).toBeLessThan(0.05);
    expect(Math.abs(all[Math.round(2.5 * FPS)] as number)).toBeLessThan(0.01);
  });
});

describe('what is said', () => {
  it.each([
    ['Morning.', 'glad', 'greets', 'up'], ['Oh. Marzipan.', 'glad', 'surprise', 'up'], ['Got any matches?', 'asks', 'asks', 'up'], ['Is it always this quiet?', 'says', 'goodbye', 'up'],
    ['Nice tea. Silly price.', 'cross', 'dear', 'frown'], ['Forty for jam?', 'asks', 'dear', 'frown'], ['Without tea, then.', 'murmurs', 'not_found', 'frown'], ['Still here.', 'tired', 'waiting', 'frown'],
    ['Thank you.', 'glad', 'thanks', null], ['Goodbye.', 'says', 'goodbye', null],
  ] as const)('%s', (text, feeling, why, brows) => {
    expect(browsFor(text, feeling, why)).toBe(brows);
  });
});
