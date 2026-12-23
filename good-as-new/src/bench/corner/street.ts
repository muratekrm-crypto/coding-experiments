/** The other side of the yard, seen through the door: a row of workshops that are still half asleep. */
import type { BufferGeometry } from 'three';
import type { ColourName } from '../../world/render/vertex.ts';
import { all, ball, block, dice, patch, tube, turned, wobble } from '../room/shape.ts';
import type { Shape } from '../room/shape.ts';

/** Where the fronts across stand, and the ground up to the yard of the pack. */
export const ACROSS = 19.8;
const YARD_END = 8.95;
const GROUND = -0.06;
const WIDE = 4.6;

const FRONTS: readonly { wall: ColourName; shutter: ColourName; sign: ColourName; open: number; tall: number }[] = [
  { wall: 'plaster_old', shutter: 'zinc', sign: 'tomato', open: 0, tall: 4.7 },
  { wall: 'plaster_blue', shutter: 'plaster_green', sign: 'cream', open: 0, tall: 5.0 },
  { wall: 'mustard', shutter: 'sanayi_blue', sign: 'navy', open: 0.45, tall: 4.6 },
  { wall: 'cream', shutter: 'zinc', sign: 'green_dark', open: 1, tall: 5.2 },
  { wall: 'plaster_green', shutter: 'rust_light', sign: 'mustard', open: 0, tall: 4.8 },
  { wall: 'pink', shutter: 'sanayi_blue', sign: 'cream', open: 0.2, tall: 5.0 },
];

function front({ wall, shutter, sign, open, tall }: (typeof FRONTS)[number], seed: number): Shape {
  const r = dice(seed + 5);
  const [w, h] = [3.2, 3.0];
  const side = (WIDE - w) / 2;
  const house = all(
    ...[-1, 1].map((o) => block(side, h, 0.4, { round: 0.02, cells: 0.8 }).at(o * (w + side) * 0.5, h / 2, 0.2)),
    block(WIDE, tall - h, 0.4, { round: 0.02, cells: 0.9 }).at(0, (tall + h) / 2, 0.2),
  ).of('plaster', wall).wear((p, _n, m) => {
    m[2] = 0.5 * Math.max(0, 1 - p[1]) + 0.2 * Math.max(0, wobble(p[0] * 0.8 + seed, p[1] * 0.4, 1)[0]);
  });
  // What is behind an open shutter is dark, with one lamp far in.
  house.add(block(w, h, 0.05, { round: 0, bow: 0 }).at(0, h / 2, 1.2).of('plaster', 'charcoal'));
  const low = h * open;
  if (open < 1) {
    const slats = Math.ceil((h - low) / 0.1) * 2;
    house.add(patch(slats, 2, (v, u) => [(0.5 - u) * w, low + v * (h - low), 0.1 - 0.018 * Math.abs(Math.sin(v * (h - low) * 31))] as const).of('sheet', shutter)
      .wear((p, _n, m) => { m[2] = 0.4 * Math.max(0, 1 - p[1]); }));
  }
  house.add(
    block(w + 0.2, 0.34, 0.3, { round: 0.02 }).at(0, h + 0.1, 0).of('sheet', 'grey_warm'),
    block(3.4, 0.62, 0.08, { round: 0.02 }).at((r() - 0.5) * 0.3, h + 0.72, -0.06, 0, 0, (r() - 0.5) * 2).of('enamel', sign),
    block(WIDE + 0.1, 0.12, 0.9, { round: 0.03, cells: 0.9 }).at(0, tall + 0.05, 0.3, 0, 0, (r() - 0.5) * 0.8).of('sheet', 'tin_roof'),
    tube([[WIDE / 2 - 0.1, 0, -0.07], [WIDE / 2 - 0.1, tall, -0.07]], 0.05, { segments: 8 }).of('sheet', 'zinc'),
  );
  return house;
}

export function street(): BufferGeometry {
  const r = dice(31);
  const long = FRONTS.length * WIDE;
  const start = -long / 2 - 0.6;
  const out = patch(12, 26, (v, u) => {
    const [x, z] = [start - 5 + (1 - u) * (long + 10), YARD_END + v * (ACROSS + 0.4 - YARD_END)];
    return [x, GROUND + 0.02 * wobble(x * 0.4, z * 0.4, 2)[0], z] as const;
  }).of('asphalt', 'asphalt').wear((p, _n, m) => { m[2] = 0.35 * Math.max(0, wobble(p[0] * 0.5, 1, p[2] * 0.5)[0]); });
  FRONTS.forEach((house, i) => out.add(front(house, i).at(start + (i + 0.5) * WIDE, GROUND, ACROSS)));
  // Things that stand about: drums, tyres, a pole with its wires, and the plane tree everybody parks under.
  const drum = (x: number, z: number, colour: ColourName) => turned([[0.27, 0], [0.285, 0.28], [0.27, 0.3], [0.285, 0.58], [0.27, 0.6], [0.28, 0.87], [0.25, 0.85], [0, 0.85]], { segments: 14, round: 0.01 }).at(x, GROUND, z).of('sheet', colour);
  out.add(drum(-3.6, 19.2, 'sanayi_blue'), drum(-4.3, 19.35, 'rust'), drum(2.1, 19.25, 'tomato'),
    tube([[-1.2, GROUND, 18.6], [-1.17, 3.6, 18.6], [-1.1, 7.2, 18.6]], (t) => 0.13 - t * 0.04, { segments: 10 }).of('wood', 'walnut'),
    block(1.5, 0.1, 0.1, { round: 0.01 }).at(-1.1, 6.6, 18.55, 0, 6).of('wood', 'walnut'),
    ...[-0.6, 0, 0.6].map((o) => tube([[start, 6.9 - o * 0.1, 18.4], [-6, 6.3, 18.5], [-1.1 + o, 6.7, 18.55], [5, 6.25, 18.5], [start + long, 6.9, 18.4]], 0.014, { segments: 4, steps: 5 }).of('rubber', 'black')),
    tube([[4.7, GROUND, 17.6], [4.62, 1.6, 17.6], [4.8, 3.0, 17.55], [4.7, 4.2, 17.6]], (t) => 0.22 - t * 0.1, { segments: 10 }).of('wood', 'grey_warm'),
    ...Array.from({ length: 16 }, (_, i) => {
      const [turn, size] = [i * 2.4, 0.7 + r() * 0.5];
      return ball(size, 12).bend(([p, q, s]) => {
        const w = wobble(p * 5 + i, q * 5, s * 5);
        return [p * (1 + w[0] * 0.18), q * (0.8 + w[1] * 0.15), s * (1 + w[2] * 0.18)];
      }).at(4.7 + Math.sin(turn) * 1.5 * (0.3 + r()), 4.5 + r() * 1.9, 17.6 + Math.cos(turn) * 1.1 * (0.3 + r())).of('sponge', i % 3 === 0 ? 'olive' : 'green');
    }));
  return out.geometry();
}
