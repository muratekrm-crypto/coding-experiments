/**
 * What is cut from coloured paper for each kind of noise. A shape is a few blades: ribbons that run
 * from the place where the sound leaves the metal (0) outwards (1), so that they can bend like
 * paper. Each blade is laid on a slightly bigger one in another colour. That edge is what
 * one sees on dark metal as well as on a white door.
 */
import { GLOWS, STAYS_CLEAN, colourIndex, craftIndex } from '../render/vertex.ts';
import type { ColourName } from '../render/vertex.ts';
import type { NoiseKind } from '../../sim/index.ts';
import { luck } from '../looks/motion/twos.ts';

export type ShapeKind = NoiseKind | 'puff';

/** Middle of the blade and half its width there, in shares of the length of the shape. `slant`: how much further out its right side is torn. */
type Rib = readonly [x: number, y: number, half: number, slant?: number];
type Blade = readonly Rib[];

/** Flag of a vertex: the inside of white paper, that nobody has touched yet. `sheets.ts` knows what light does to it. */
export const FRESH = 8;

export interface Cut {
  /** x, y in the plane, and which layer: 1 front, −1 the edge, −3 the front again, on the other side. */
  places: Float32Array;
  /** craft, colour, shine, flags. */
  mats: Uint8Array;
  index: Uint16Array;
  count: number;
  /** Of the lips of the cut it comes out of: its front, but white ones lie in the light and would shine. */
  colour: number;
}

const D = Math.PI / 180;
/** Turns a blade round the place where it begins. */
const fan = (blade: Blade, degrees: number, long = 1, wide = 1): Blade => blade.map(([x, y, half]) => {
  const [s, c] = [Math.sin(degrees * D), Math.cos(degrees * D)];
  return [x * c + y * long * s, y * long * c - x * s, half * wide] as const;
});

/** A splinter: broken off narrow at its foot, torn wider at the outer end. Neither side knows of the other. */
const splinter = (salt: number, wide: number): Blade => [0.14, 0.42, 0.64, 0.82, 1, 0.8].map((share, i) => {
  const [left, right] = [2, 3].map((side) => wide * share * (0.68 + 0.64 * luck(i, salt + side))) as [number, number];
  const y = [0, 0.2, 0.42, 0.65, 0.86, 1][i] as number;
  return [(right - left) / 2, y, (left + right) / 2, i === 5 ? 0.2 * (luck(salt, 7) - 0.5) : 0] as const;
});
const SPIKE: Blade = [[0, 0.06, 0.075], [0, 0.45, 0.05], [0, 1, 0.003]];

/** Something round, lobed by a scissor that didn't turn evenly. */
function blot(lobes: number, deep: number, salt: number, rows = 8, size = 0.36, at = 0.5): Blade {
  return Array.from({ length: rows + 1 }, (_, i) => {
    const a = (i / rows) * Math.PI;
    const r = size * (1 + deep * Math.sin(a * lobes + salt) + deep * 0.5 * (luck(i, salt) - 0.5));
    return [0.05 * Math.sin(i * 1.7 + salt), at - Math.cos(a) * r, Math.max(0.004, Math.sin(a) * r)] as const;
  });
}

const zigzag: Blade = Array.from({ length: 7 }, (_, i) => [(i % 2 === 0 ? -0.13 : 0.13) * (0.55 + 0.1 * i), 0.04 + i * 0.16, i === 0 ? 0.01 : i === 6 ? 0.012 : 0.078] as const);
const wavy = (waves: number, high: number, half: number, rows: number): Blade =>
  Array.from({ length: rows + 1 }, (_, i) => [high * Math.sin((i / rows) * waves * 2 * Math.PI), i / rows, half * (i === 0 || i === rows ? 0.35 : 1)] as const);
/** Torn along both sides. */
const scrap: Blade = Array.from({ length: 10 }, (_, i) => [0.03 * (luck(i, 3) - 0.5), i / 9, 0.085 + 0.05 * (luck(i, 5) - 0.5)] as const);
const flake = (salt: number, x: number, y: number, size: number): Blade =>
  [[x, y - size, size * 0.3], [x + size * 0.2, y - size * 0.2, size * (0.8 + 0.4 * luck(1, salt))], [x - size * 0.2, y + size, size * (0.25 + 0.5 * luck(2, salt))]];
/** Spikes all round, no two as long. */
const burst = (many: number, salt: number): Blade[] =>
  Array.from({ length: many }, (_, i) => fan(SPIKE, (i / many) * 360 + 17 * luck(i, salt), 0.36 + 0.2 * luck(i, salt + 1), 0.95)
    .map(([x, y, half]) => [x, y + 0.5, half] as const));

interface Pattern {
  blades: readonly Blade[];
  front: ColourName;
  /** The bigger sheet between its two faces, that is seen as an edge round them. */
  edge: ColourName;
  /** How far that stands out. */
  rim: number;
}

const PATTERNS: Readonly<Record<ShapeKind, Pattern>> = {
  tick: { blades: [splinter(1, 0.22)], front: 'white', edge: 'ink', rim: 0.018 },
  knock: { blades: [blot(5, 0.1, 1.3, 9, 0.4)], front: 'charcoal', edge: 'paper', rim: 0.035 },
  squeal: { blades: [zigzag], front: 'yellow', edge: 'charcoal', rim: 0.013 },
  growl: { blades: [flake(1, 0, 0.5, 0.42)], front: 'brown', edge: 'card', rim: 0.07 },
  hiss: { blades: [wavy(0.5, 0.07, 0.075, 14)], front: 'white', edge: 'ink', rim: 0.011 },
  hum: { blades: [wavy(1, 0.05, 0.058, 14)], front: 'grey_warm', edge: 'paper', rim: 0.014 },
  whine: { blades: [wavy(3.5, 0.05, 0.016, 22)], front: 'blue_pale', edge: 'charcoal', rim: 0.009 },
  clunk: { blades: burst(11, 4), front: 'charcoal', edge: 'yellow', rim: 0.03 },
  rattle: { blades: [flake(3, -0.26, 0.3, 0.17), flake(5, 0.2, 0.55, 0.2), flake(8, -0.1, 0.84, 0.15)], front: 'grey_cool', edge: 'white', rim: 0.03 },
  scrape: { blades: [scrap], front: 'grey_warm', edge: 'white', rim: 0.018 },
  pop: { blades: burst(13, 9), front: 'red', edge: 'paper_yellow', rim: 0.03 },
  puff: { blades: [blot(3, 0.13, 0.6, 8, 0.44)], front: 'white', edge: 'grey_warm', rim: 0.03 },
  // The same scissors went round, but there is nothing in it.
  miss: { blades: [], front: 'white', edge: 'charcoal', rim: 0.032 },
};

/** The outline of a puff that isn't there: two half rings. */
function hollow(rim: number): Blade[] {
  const outer = blot(3, 0.13, 0.6, 8, 0.44);
  const half = 0.05 + rim;
  return [-1, 1].map((side) => outer.map(([x, y, r]) => [x + side * (r - (r < 0.05 ? 0 : 0.05)), y, half] as const));
}

function cutOut({ blades, front, edge, rim }: Pattern, empty: boolean): Cut {
  const [places, mats, index]: [number[], number[], number[]] = [[], [], []];
  const layer = (list: readonly Blade[], out: number, colour: ColourName, side: 1 | -1 | -3) => {
    for (const blade of list) {
      const base = places.length / 3;
      const last = blade.length - 1;
      blade.forEach(([x, y, half, slant = 0], i) => {
        // Square to the way the blade runs, so that a zigzag stays as wide at its corners.
        const [a, b] = [blade[Math.max(0, i - 1)] as Rib, blade[Math.min(last, i + 1)] as Rib];
        const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
        const l = Math.hypot(dx, dy) || 1;
        const end = i === 0 ? -out : i === last ? out : 0;
        const w = half + out;
        for (const s of [-1, 1]) {
          // The sheet in the middle lies a little askew: its edge is the shadow side of thick paper, not a line round a drawing.
          const askew = empty ? 0 : out * 0.6;
          places.push(x + (s * w * dy) / l + (end * dx) / l + askew, y - (s * w * dx) / l + (end * dy) / l - askew + s * slant, side);
          mats.push(craftIndex('paper'), colourIndex(colour), 128, (colour === 'white' && side !== -1 ? FRESH : GLOWS) | STAYS_CLEAN);
        }
        if (i === 0) return;
        const at = base + i * 2;
        // Each layer looks its own way, or the light would fall on it from inside.
        index.push(...(side === 1 ? [at - 2, at - 1, at + 1, at - 2, at + 1, at] : [at - 2, at + 1, at - 1, at - 2, at, at + 1]));
      });
    }
  };
  layer(empty ? hollow(rim) : blades, empty ? 0 : rim, edge, -1);
  layer(empty ? hollow(0) : blades, 0, front, 1);
  // Its colour says what was heard, so it has to have it when it has turned over, too.
  if (rim > 0) layer(empty ? hollow(0) : blades, 0, front, -3);
  return { places: Float32Array.from(places), mats: Uint8Array.from(mats), index: Uint16Array.from(index), count: places.length / 3, colour: colourIndex(front === 'white' ? 'grey_warm' : front) };
}

export const CUTS = Object.fromEntries(Object.entries(PATTERNS).map(([kind, pattern]) => [kind, cutOut(pattern, kind === 'miss')])) as Readonly<Record<ShapeKind, Cut>>;

/** What breaks off when something ticks: two to two and a half times as long as wide. */
export const SPLINTERS: readonly Cut[] = [0.2, 0.22, 0.195, 0.21, 0.23, 0.205].map((wide, i) => cutOut({ ...PATTERNS.tick, blades: [splinter(i * 11 + 1, wide)] }, false));

/** What every healthy engine says: small, grey, without an edge. */
export const PLAIN: Cut = cutOut({ blades: [flake(2, 0, 0.5, 0.4)], front: 'grey_warm', edge: 'grey_cool', rim: 0 }, false);
