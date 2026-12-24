// The tool in the hand while the giant's hand takes the plate (job M7-24; render/putby.ts): out of the picture, back at
// once when the player uses or changes it, back by itself when the hand has gone (D174: nothing is taken away).

import { describe, expect, it } from 'vitest';
import { ENDING_SHOW } from '../../src/content/ending.ts';
import { PUT_BY, PutBy } from '../../src/render/putby.ts';

const DT = 1 / 60;

/** Played from the bell to `to` seconds after it: how far away the tool is at each frame. */
function play(b: PutBy, to: number, calm = false, at: (t: number) => { tool?: number; using?: boolean } = () => ({})): { t: number; away: number }[] {
  const out: { t: number; away: number }[] = [];
  for (let t = 0; t <= to; t += DT) {
    const { tool = 0, using = false } = at(t);
    out.push({ t, away: b.update(t, tool, using, calm) });
  }
  return out;
}

describe("the tool in the hand, out of the way of the giant's", () => {
  it('sinks as the hand comes, is gone from sight before it has the rim, and is back soon after it has left', () => {
    const seen = play(new PutBy(), ENDING_SHOW.gone + 2);
    for (const { t, away } of seen) {
      if (t < ENDING_SHOW.reachIn) expect(away).toBe(0);
      if (t > ENDING_SHOW.reachIn + PUT_BY.sink + DT && t < ENDING_SHOW.gone) expect(away, `${t.toFixed(2)} s`).toBe(1);
      if (t > ENDING_SHOW.gone + PUT_BY.rise + DT) expect(away, `${t.toFixed(2)} s`).toBe(0);
    }
    expect(ENDING_SHOW.reachIn + PUT_BY.sink).toBeLessThan(ENDING_SHOW.grip);
    // a slide, not a jump
    for (let i = 1; i < seen.length; i++) expect(Math.abs(seen[i].away - seen[i - 1].away)).toBeLessThan(0.06);
  });

  it('is there in the very frame the player uses it or takes another, and stays', () => {
    for (const ask of [{ using: true }, { tool: 3 }]) {
      const seen = play(new PutBy(), ENDING_SHOW.gone + 1, false, (t) => (t >= 4 && t < 4.2 ? ask : {}));
      const first = seen.findIndex(({ t }) => t >= 4);
      expect(seen[first - 1].away).toBe(1);
      for (const { away } of seen.slice(first)) expect(away).toBe(0);
    }
  });

  it('does the same without a slide with reduced motion', () => {
    for (const { t, away } of play(new PutBy(), ENDING_SHOW.gone + 1, true)) expect(away, `${t.toFixed(2)} s`).toBe(t >= ENDING_SHOW.reachIn && t < ENDING_SHOW.gone ? 1 : 0);
  });

  it('never leaves the hand before the bell, or in a game that ended long ago', () => {
    const b = new PutBy();
    for (const t of [-1, Infinity]) for (let i = 0; i < 100; i++) expect(b.update(t, 0, false, false)).toBe(0);
  });
});
