import type { Bones } from '../../src/ink/people/bones.ts';
import type { Pen2D } from '../../src/ink/index.ts';
import { ANGLER, HANNE, POSTIE, VILLAGERS, type Look } from '../../src/ink/people/index.ts';

export const LOOKS: Readonly<Record<string, Look>> = { postie: POSTIE, angler: ANGLER, hanne: HANNE, ...VILLAGERS };
export const HEADINGS = Array.from({ length: 8 }, (_, i) => (i * Math.PI) / 4);

type Box = [left: number, top: number, right: number, bottom: number];
const nothing = (): Box => [Infinity, Infinity, -Infinity, -Infinity];
const grown = (b: Box, x: number, y: number) => {
  b[0] = Math.min(b[0], x);
  b[1] = Math.min(b[1], y);
  b[2] = Math.max(b[2], x);
  b[3] = Math.max(b[3], y);
};

/** A canvas without pixels that knows where ink would land: it follows moves, turns and (as boxes) clips. */
export function ruler() {
  let [a, b, c, d, e, f] = [1, 0, 0, 1, 0, 0];
  let clip: Box = [-Infinity, -Infinity, Infinity, Infinity];
  let path = nothing();
  const kept: { m: number[]; clip: Box }[] = [];
  const state = { ink: nothing(), fills: 0, sum: 0, broken: false, get open() { return kept.length; } };
  const point = (x: number, y: number) => {
    const [px, py] = [a * x + c * y + e, b * x + d * y + f];
    if (!Number.isFinite(px + py)) state.broken = true;
    // Any change of any point changes the sum.
    state.sum = (state.sum * 31 + px * 7.13 + py * 3.71) % 1e9;
    grown(path, px, py);
  };
  const ctx = {
    fillStyle: '', globalAlpha: 1, globalCompositeOperation: 'source-over',
    save: () => void kept.push({ m: [a, b, c, d, e, f], clip }),
    restore: () => {
      const was = kept.pop();
      if (!was) throw new Error('restore without save');
      [a, b, c, d, e, f] = was.m;
      clip = was.clip;
    },
    translate: (x: number, y: number) => void ([e, f] = [a * x + c * y + e, b * x + d * y + f]),
    rotate: (t: number) => void ([a, b, c, d] = [a * Math.cos(t) + c * Math.sin(t), b * Math.cos(t) + d * Math.sin(t), c * Math.cos(t) - a * Math.sin(t), d * Math.cos(t) - b * Math.sin(t)]),
    beginPath: () => void (path = nothing()),
    closePath: () => {},
    moveTo: point,
    lineTo: point,
    rect: (x: number, y: number, w: number, h: number) => {
      point(x, y);
      point(x + w, y + h);
    },
    clip: () => void (clip = [Math.max(clip[0], path[0]), Math.max(clip[1], path[1]), Math.min(clip[2], path[2]), Math.min(clip[3], path[3])]),
    fill: () => {
      state.fills++;
      const box: Box = [Math.max(clip[0], path[0]), Math.max(clip[1], path[1]), Math.min(clip[2], path[2]), Math.min(clip[3], path[3])];
      if (box[0] >= box[2] || box[1] >= box[3]) return;
      grown(state.ink, box[0], box[1]);
      grown(state.ink, box[2], box[3]);
    },
    getImageData: () => ({ data: [] }),
  };
  return { ctx: ctx as unknown as Pen2D, state };
}

/** How far the box of the ink is outside of another box, at its worst side. Negative: it is inside. */
export const beyond = (ink: readonly number[], box: readonly number[]) => Math.max(box[0] - ink[0], box[1] - ink[1], ink[2] - box[2], ink[3] - box[3]);

/** The farthest that any joint has gone from one pose to the other, in units of a grown-up. */
export function moved(a: Bones, b: Bones): number {
  const spots = (s: Bones) => [s.hips.o, s.chest.o, s.head.o, ...s.shoulder, ...s.elbow, ...s.wrist, ...s.knee, ...s.foot.map((f) => f.o), [s.head.o[0] + 6 * s.head.f[0], s.head.o[1] + 6 * s.head.f[1], s.head.o[2] + 6 * s.head.f[2]]];
  const other = spots(b);
  return Math.max(...spots(a).map((p, i) => Math.hypot(p[0] - other[i][0], p[1] - other[i][1], p[2] - other[i][2]))) / a.k;
}
