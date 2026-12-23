import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { InkBatch, Place } from '../ink.ts';
import type { FxArt } from './art.ts';
import { Lettering, SLAM } from './lettering.ts';

const WORD = { w: 760, h: 170 };
const GLYPH = 60;
const art = {
  words: new Map([['OH, STOP IT!', { w: 700, h: 120, pic: { box: [-380, -85, 380, 85] } }]]),
  advance: new Map([...'+0123456789,'].map((c) => [c, GLYPH])),
  pic: Object.fromEntries([...[...'+0123456789,'].map((c) => `n${c}`), 'coin0'].map((n) => [n, n])),
} as unknown as FxArt;

/** The box around a word that is laid down there. */
function box(p: Place, w: number, h: number): [number, number, number, number] {
  const [c, s] = [Math.abs(Math.cos(p.rot ?? 0)), Math.abs(Math.sin(p.rot ?? 0))];
  const [dx, dy] = [(w * c * p.sx! + h * s * p.sy!) / 2, (w * s * p.sx! + h * c * p.sy!) / 2];
  return [p.x - dx, p.y - dy, p.x + dx, p.y + dy];
}

test('no word leaves the window, whatever its size and wherever it was meant to be', () => {
  for (const [width, height] of [[1920, 1080], [1440, 1080], [2520, 1080], [1920, 2400], [640, 1080]] as const) {
    const view = { x: 960 - width / 2, y: 540 - height / 2, width, height };
    for (const kind of ['stamp', 'pop'] as const) for (const [x, y] of [[-300, 40], [2600, 2000], [view.x + 20, 540], [960, view.y]] as const) for (const size of [0.5, 1, 1.4]) {
      const words = new Lettering(art);
      words.add(kind, 'OH, STOP IT!', x, y, { size, tilt: -0.1, hold: 0.6 });
      let seen = 0;
      const batch = { pic: (_: unknown, p: Place) => {
        seen++;
        const [x0, y0, x1, y1] = box(p, WORD.w, WORD.h);
        assert.ok(x0 >= view.x && y0 >= view.y && x1 <= view.x + width && y1 <= view.y + height, `${kind} ${size} at ${x}, ${y} in ${width}x${height}: ${[x0, y0, x1, y1].map(Math.round)}`);
      } } as unknown as InkBatch;
      // From when it has landed until it leaves.
      words.update(SLAM + 0.03);
      for (let t = 0; t < 0.54; t += 0.02) {
        words.draw(batch, view);
        words.update(0.02);
      }
      assert.ok(seen > 20);
    }
  }
});
