// Trees that come and go, and trunks in the water.
import { blank, clamp, ease, filter, lines, mix, ring, Tape, type Wave } from '../engine/dsp.ts';
import { panOf, type Spot } from '../engine/place.ts';
import { Random } from '../engine/random.ts';
import type { Tree } from './events.ts';
import { creak, knock, rustle, thump } from './grains.ts';
import { put } from './hand.ts';
import type { Makers } from './make.ts';
import { lap } from './water.ts';

const KINDS = 8;

/** Each tree is made once and used at slightly different speeds: a big tree is a slow one. */
function stand(seed: number, make: (r: Random) => Wave): (r: Random) => Wave {
  const kept: Wave[] = [];
  return (r) => {
    const k = r.whole(0, KINDS - 1);
    return (kept[k] ??= make(new Random(seed + k)));
  };
}

/** Earth is pushed aside, the trunk groans as it goes up, and the crown shakes itself open. */
const rising = stand(700, (r) => {
  const out = blank(1.05);
  put(out, thump(r, r.between(84, 112), 0.035, 0.4, 0.8), 0, 0.42);
  put(out, creak(r, r.between(0.26, 0.36), r.between(34, 46), r.between(85, 120), r.between(0.9, 1.25)), 0.015, 0.62);
  const open = r.between(0.2, 0.28);
  put(out, rustle(r, 0.85, 1700, lines([0, 900], [open, 2000], [0.85, 1300]), (t) => ease(0.03, open, t) ** 2 * Math.exp(-Math.max(0, t - open) / 0.15) * (1 - ease(0.65, 0.85, t))), 0.03, 0.8);
  // It rocks once and stands.
  put(out, rustle(r, 0.3, 1100, 1250, (t) => ease(0, 0.1, t) * (1 - ease(0.1, 0.3, t))), r.between(0.5, 0.62), 0.3);
  return filter(out, 'low', 6500);
});

/** The crown folds up, the trunk slides down, and the earth shuts over it. */
const sinking = stand(800, (r) => {
  const out = blank(0.95);
  put(out, rustle(r, 0.5, 1500, lines([0, 1900], [0.4, 750]), (t) => ease(0, 0.05, t) * (1 - ease(0.12, 0.48, t))), 0, 0.9);
  put(out, creak(r, r.between(0.3, 0.4), r.between(95, 120), r.between(30, 40), r.between(1.1, 1.4)), 0.04, 0.5);
  const shut = r.between(0.36, 0.44);
  put(out, thump(r, r.between(72, 94), 0.045, 0.3, 1), shut, 0.5);
  put(out, rustle(r, 0.3, 500, 560, (t) => Math.exp(-t / 0.07) * (1 - ease(0.2, 0.3, t))), shut + 0.02, 0.7);
  return filter(out, 'low', 6500);
});

function row(r: Random, from: Spot, to: Spot | undefined, duration: number): Tree[] {
  const n = 9;
  return Array.from({ length: n }, (_, i) => ({
    at: i === 0 ? 0 : (duration * (i + r.swing() * 0.35)) / (n - 1),
    x: mix(from.x, to?.x ?? from.x + 0.12, i / (n - 1)) + r.swing() * 0.04,
    depth: from.depth,
    size: r.between(0.7, 1.2),
  }));
}

function plant(r: Random, middle: number, trees: readonly Tree[], one: (r: Random) => Wave): Tape {
  const last = trees.reduce((t, tree) => Math.max(t, tree.at), 0);
  const tape = new Tape(last + 1.3);
  // Many trees are not many times as loud, but the wood is told by the single ones, so the nearer stand out.
  for (const { at, x, depth, size = 1 } of trees) {
    tape.add(one(r), Math.max(0, at), (size * r.between(0.65, 1)) / (1 + 1.2 * clamp(depth)), panOf(x) - panOf(middle), clamp(1.12 - 0.22 * size, 0.7, 1.35) * r.near(1, 0.05));
  }
  return tape;
}

/** A trunk in water: hollow, wet, soon over. */
function log(r: Random, hertz: number): Wave {
  const out = knock(r, hertz, 0.055, 0.3);
  const hollow = ring([{ hertz: hertz * 0.52, decay: 0.05, gain: 0.7 }, { hertz: hertz * 1.9, decay: 0.022, gain: 0.3 }], 0.35);
  for (let i = 0; i < hollow.length && i < out.length; i++) out[i] += hollow[i];
  return filter(out, 'low', 1900);
}

const plainRow = ({ x, to, duration, trees }: { x: number; to?: Spot; duration?: number; trees?: readonly Tree[] }): string | undefined =>
  trees?.length ? undefined : `${((to?.x ?? x) - x).toFixed(1)} ${duration?.toFixed(1)}`;

export const wood: Makers<'woodGrows' | 'woodSinks' | 'logsKnock'> = {
  woodGrows: {
    takes: 2,
    same: plainRow,
    make: (r, { x, depth, to, duration = 1.2, trees }) => plant(r, x, trees?.length ? trees : row(r, { x, depth }, to, duration), rising),
  },
  woodSinks: {
    takes: 2,
    same: plainRow,
    make: (r, { x, depth, to, duration = 1, trees }) => plant(r, x, trees?.length ? trees : row(r, { x, depth }, to, duration), sinking),
  },
  logsKnock: {
    same: ({ duration = 1.1 }) => duration.toFixed(1),
    takes: 3,
    make(r, { duration = 1.1 }) {
      const tape = new Tape(duration + 0.55);
      const trunks = [r.near(168, 0.06), r.near(204, 0.06), r.near(247, 0.06)];
      tape.add(lap(r, 0.5), 0, 0.55);
      for (let t = 0; t < duration;) {
        const level = r.between(0.45, 1) * (1 - 0.5 * (t / duration));
        const side = r.swing() * 0.16;
        const f = r.pick(trunks);
        tape.add(log(r, f), t, level, side);
        // Floating things seldom meet only once.
        if (r.chance(0.6)) tape.add(log(r, f * 1.015), t + r.between(0.07, 0.12), level * 0.42, side);
        t += r.between(0.17, 0.36);
      }
      return tape;
    },
  },
};
