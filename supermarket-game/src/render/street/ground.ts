/** What one walks on: slabs, kerbs, setts, the lanes, and the street as it falls to the quay and climbs to the school. */
import { street, walls } from '../../data/index';
import type { Ink } from '../../data/types';
import { climbAt, CREST, KERB, levelAt, QUAY, YARD } from './lie';
import { dice } from './parts';
import type { Frame, Paint, Range, Writer } from './writer';
import { nth } from './nth';

/** The world itself: a is x, d is z. */
export const WORLD: Frame = { at: [0, 0, 0], a: [1, 0, 0], y: [0, 1, 0], d: [0, 0, 1] };
/** Where the street ends in front of the cinema. */
const EAST = 44;

const { pavement, cobbles, farPavement, farFronts, sideStreet: [corner, opposite], lanes, backLane } = street;
/** The wall with the gate of our loading bay. */
const bay = walls.get('lane');

type Height = (x: number, z: number) => number;

/** A floor that follows the lie of the land. */
export function floor(w: Writer, xs: readonly number[], zs: readonly number[], height: Height, paint: Paint): void {
  // Up is x × −z, so the rows run towards us.
  w.surface(xs.length, zs.length, (i, j) => [nth(xs, i), height(nth(xs, i), nth(zs, zs.length - 1 - j)), nth(zs, zs.length - 1 - j)], paint, { uv: ([x, , z]) => [x, z] });
}

/** From one end to the other in steps of about this length, with some places that must be among them. */
export function along([from, to]: Range, step: number, ...fixed: number[]): number[] {
  const count = Math.max(1, Math.round((to - from) / step));
  const all = Array.from({ length: count + 1 }, (_, i) => from + ((to - from) * i) / count);
  const kept = all.filter((place) => !fixed.some((one) => Math.abs(one - place) < step * 0.3));
  return [...kept, ...fixed.filter((one) => one >= from && one <= to)].toSorted((a, b) => a - b);
}

const smooth = (from: number, to: number, value: number) => {
  const t = Math.min(1, Math.max(0, (value - from) / (to - from)));
  return t * t * (3 - 2 * t);
};

export function buildGround(w: Writer): void {
  w.on(WORLD, () => {
    const slope = along([QUAY, CREST], 2.5);
    const flat = (range: Range) => along(range, 2.2);
    const ends: Range[] = [[CREST, corner], [opposite, EAST]];

    // Slabs: darker along the walls, where nobody walks and moss grows.
    const slabs = (wall: number, ink: Ink = 'oat'): Paint => ({
      material: 'paving', ink, second: (_x, _y, z) => (Math.abs(z - pavement[0]) < 0.5 ? 'moss' : 'cocoa'),
      worn: (x, _y, z) => 0.05 + 0.13 * dice(Math.round(x / 2.2) * 5.3 + z) + (0.35 + 0.35 * dice(Math.round(x / 2.2) * 3.1 + wall)) * (1 - smooth(0, 0.5, Math.abs(z - wall))),
      open: (_x, _y, z) => 0.6 + 0.4 * smooth(0, 0.7, Math.abs(z - wall)),
    });
    const near = [0.5, 0.62, 0.9, 1.4, 2.4, 3.36];
    const far = [9.64, 10.6, 11.1, 11.6, 11.88, farFronts];
    for (const range of ends) {
      floor(w, flat(range), near, levelAt, slabs(pavement[0]));
    }
    floor(w, flat([CREST, EAST]), far, levelAt, slabs(farFronts));
    // The wall beside the cinema stands back a little.
    floor(w, along([38.5, EAST], 2), [farFronts, farFronts + 0.8], levelAt, slabs(farFronts));
    floor(w, slope, near, levelAt, slabs(pavement[0], 'sand'));
    floor(w, slope, far, levelAt, slabs(farFronts, 'sand'));

    // Setts: polished in the tracks of the carts, black in the gutters.
    const setts: Paint = {
      material: 'cobble', ink: 'steel', second: 'soot',
      worn: (x, _y, z) => {
        const gutter = Math.max(1 - smooth(0, 0.5, z - cobbles[0]), 1 - smooth(0, 0.5, cobbles[1] - z));
        const track = Math.max(...[5.0, 6.4, 7.6].map((at) => 1 - smooth(0.1, 0.5, Math.abs(z - at))));
        return 0.1 + 0.42 * gutter - 0.08 * track + 0.12 * dice(Math.round(x / 2.2) + z * 3);
      },
      open: (_x, _y, z) => 0.68 + 0.32 * Math.min(smooth(0, 0.35, z - cobbles[0]), smooth(0, 0.35, cobbles[1] - z)),
    };
    const lane = [cobbles[0], 3.72, 4.1, 5, 5.7, 6.4, 7, 7.6, 8.6, 9.2, cobbles[1]];
    floor(w, flat([CREST, EAST]), lane, (x) => levelAt(x) - KERB, setts);
    floor(w, slope, lane, (x) => levelAt(x) - KERB, setts);

    // The side street: down to the yards behind us, up to the school on the other side.
    const side: Paint = { ...setts, worn: (x, _y, z) => 0.12 + 0.35 * Math.max(1 - smooth(0, 0.6, x - corner), 1 - smooth(0, 0.6, opposite - x)) + 0.1 * dice(x + Math.round(z)), open: (x) => 0.6 + 0.4 * Math.min(smooth(0, 0.8, x - corner), smooth(0, 0.8, opposite - x)) };
    const across = [corner, corner + 0.5, corner + 1.4, 23.75, opposite - 1.4, opposite - 0.5, opposite];
    floor(w, across, along([backLane[0], cobbles[0]], 2.2), () => -KERB, side);
    // Over the far pavement it rises to the slope behind it.
    floor(w, across, along([farFronts, YARD], 1.5), (_x, z) => climbAt(z) - 0.0, side);
    floor(w, along([17.5, 30], 2), along([YARD, YARD + 4], 1.4), () => climbAt(YARD), slabs(YARD + 4, 'sand'));

    // Lanes between the houses and behind our block.
    const flags: Paint = { material: 'paving', ink: 'sand', second: 'moss', worn: (x, _y, z) => 0.15 + 0.35 * dice(Math.round(x * 2) + Math.round(z * 1.4)), open: 0.7 };
    for (const { x, z } of Object.values(lanes)) floor(w, along(x, 0.7), along(z, 1), () => 0, flags);
    floor(w, along([-0.5, corner], 2), along(backLane, 0.6), () => 0, flags);
    // The loading bay stands further back.
    floor(w, along(bay.x, 2), along([backLane[1], bay.z[0]], 0.6), () => 0, flags);
    buildSteps(w);

    // A hand of the darkest earth under everything, so that no joint shows the sea.
    const soil: Paint = { material: 'soil', open: 0.4 };
    floor(w, [CREST - 3, 60], [-34, 48], () => -0.35, soil);
    floor(w, slope, [-34, 48], (x) => levelAt(x) - 0.45, soil);

    buildKerbs(w);
  });
}

/** Stones of a kerb, each a little different. */
function buildKerbs(w: Writer): void {
  const row = (range: Range, z: Range, side: 1 | -1) => {
    // Down on the slope, where nobody comes, the stones are longer.
    const joints = [...along([range[0], Math.max(range[0], CREST)], 2.6), ...along([Math.max(range[0], CREST), range[1]], 1.3)].filter((x, i, all) => x !== all[i - 1]);
    for (const [i, x] of joints.entries()) {
      const next = joints[i + 1];
      if (next === undefined) break;
      const lift = 0.012 + 0.012 * dice(x * 3.1);
      const [y0, y1] = [levelAt(x), levelAt(next)];
      // One grey stone. Where the wheels of carts have rubbed along it, its edge is lighter.
      const pale = 0.12 + 0.1 * dice(x * 7);
      const paint: Paint = {
        material: 'stone', ink: 'steel', second: 'ice',
        faded: (px, y, pz) => (Math.abs(pz - z[side === 1 ? 1 : 0]) > 0.05 ? pale : y > levelAt(px) - 0.05 ? pale + 0.3 : 0.05),
        open: (px, y) => (y < levelAt(px) - 0.05 ? 0.5 : 0.95),
      };
      const [a, b] = [x + 0.005, next - 0.005];
      const [inner, outer] = side === 1 ? z : [z[1], z[0]];
      const soft = side * 0.03;
      const top = [[a, y0 + lift, inner], [b, y1 + lift, inner], [b, y1 + lift, outer - soft], [a, y0 + lift, outer - soft]] as const;
      const edge = [[a, y0 + lift - 0.03, outer], [b, y1 + lift - 0.03, outer]] as const;
      const foot = [[a, y0 - KERB - 0.02, outer], [b, y1 - KERB - 0.02, outer]] as const;
      const faces = [[...top], [top[3], top[2], edge[1], edge[0]], [edge[0], edge[1], foot[1], foot[0]]];
      for (const face of faces) w.shape(side === 1 ? face.toReversed() : face, paint);
    }
  };
  for (const range of [[QUAY, corner], [opposite, EAST]] as Range[]) row(range, [cobbles[0] - 0.16, cobbles[0]], 1);
  row([QUAY, EAST], [farPavement[0], farPavement[0] + 0.16], -1);
  // Where the pavement ends on both sides of the side street.
  const [from, to] = [pavement[0], cobbles[0]];
  w.on({ at: [corner, 0, 0], a: [0, 0, -1], y: [0, 1, 0], d: [1, 0, 0] }, () => row([-to, -from], [-0.16, 0], 1));
  w.on({ at: [opposite, 0, 0], a: [0, 0, 1], y: [0, 1, 0], d: [-1, 0, 0] }, () => row([from, to], [-0.16, 0], 1));
}

/** The narrow lane between The Kettle and the chandler climbs in steps. */
export const STAIRS = { x: [3.6, 5.2], z: [farFronts, farFronts + 8], step: 0.42, rise: 0.17 } as const;

function buildSteps(w: Writer): void {
  const { x, z, step, rise } = STAIRS;
  const paint: Paint = { material: 'stone', ink: 'sand', second: 'moss', worn: (a) => 0.06 + 0.36 * Math.min(1, Math.abs(a - (x[0] + x[1]) / 2) / 0.8), open: 0.62 };
  const count = Math.floor((z[1] - z[0]) / step);
  for (let i = 0; i < count; i++) {
    const [from, to, y] = [z[0] + 0.5 + i * step, z[0] + 0.5 + (i + 1) * step, (i + 1) * rise];
    w.shape([[x[1], y - rise, from], [x[0], y - rise, from], [x[0], y, from], [x[1], y, from]], paint);
    w.shape([[x[0], y, to], [x[1], y, to], [x[1], y, from], [x[0], y, from]], { ...paint, open: 0.8 });
  }
  w.shape([[x[0], 0, z[0] + 0.5], [x[1], 0, z[0] + 0.5], [x[1], 0, z[0]], [x[0], 0, z[0]]], paint);
}
