/** The town goes on behind the row opposite: a slope with gardens, roofs above roofs, and nothing in detail. */
import { street } from '../../data/index';
import type { Ink } from '../../data/types';
import type { Span } from '../../shared/grid';
import { gableRoof } from './harbour';
import { along, floor, STAIRS, WORLD } from './ground';
import { YARD } from './lie';
import { dice, leaves, type LitPane } from './parts';
import type { Paint, Writer } from './writer';

/** Height of the slope behind the row. It starts low behind the yards, and lies flat beside the school. */
export function hillAt(x: number, z: number): number {
  const from = 23 + 3 * Math.sin(x * 0.11);
  const steep = 15.5 * Math.min(1, Math.max(0, (z - from) / 55)) ** 0.85;
  const towardsQuay = Math.min(1, Math.max(0, (x + 62) / 26));
  const atSchool = x > 14 && x < 33 && z < YARD + 14 ? 0.15 : 1;
  return -0.4 + (steep * atSchool + 1.5 * dice(Math.round(x / 9) + Math.round(z / 9) * 5)) * towardsQuay;
}

const WALLS: readonly Ink[] = ['paper', 'oat', 'blush', 'sand', 'milk', 'butter', 'sky', 'mint'];

export function buildHill(w: Writer, lit: LitPane[]): void {
  w.on(WORLD, () => {
    const grass: Paint = { material: 'grass', ink: 'moss', second: 'sand', faded: (x, _y, z) => 0.1 + 0.35 * dice(Math.round(x / 5) * 3 + Math.round(z / 5)), open: 0.9 };
    floor(w, along([-56, 92], 8), along([street.farFronts + 8, 96], 8), hillAt, grass);
    // Rows of houses along paths one does not see.
    for (const [row, z] of [30, 39, 49, 60, 72, 84].entries()) {
      for (let x = -44 + 5 * dice(row * 7); x < 84; ) {
        const seed = x * 1.31 + row * 17;
        const wide = 5 + 4.5 * dice(seed);
        const isGap = dice(seed + 3) < 0.24;
        const inWay = z < 48 && x + wide > 15 && x < 33;
        if (!isGap && !inWay) buildHouse(w, lit, [x, x + wide], z + 4 * dice(seed + 1), seed, row);
        else if (!inWay) tree(w, x + wide / 2, z + 3 * dice(seed + 9), 1.6 + 1.6 * dice(seed + 5));
        x += wide + (dice(seed + 8) < 0.4 ? 0.3 : 1.5 + 2.5 * dice(seed + 2));
      }
    }
  });
}

function buildHouse(w: Writer, lit: LitPane[], x: Span, z: number, seed: number, row: number): void {
  const ground = hillAt((x[0] + x[1]) / 2, z);
  const high = 3.4 + 2.6 * dice(seed + 4);
  const deep = 6;
  const wall: Paint = { material: 'plaster', ink: WALLS[Math.floor(dice(seed + 5) * WALLS.length)], second: 'steel', faded: (_x, y) => 0.12 + 0.3 * Math.max(0, 1 - (y - ground) / 2) };
  const top = ground + high;
  const z0 = z;
  w.shape([[x[1], ground - 2, z0], [x[0], ground - 2, z0], [x[0], top, z0], [x[1], top, z0]], wall);
  w.shape([[x[0], ground - 2, z0], [x[0], ground - 2, z0 + deep], [x[0], top, z0 + deep], [x[0], top, z0]], wall);
  w.shape([[x[1], ground - 2, z0 + deep], [x[1], ground - 2, z0], [x[1], top, z0], [x[1], top, z0 + deep]], wall);
  const cover: Paint = { material: 'roof_tile', ink: dice(seed + 6) < 0.72 ? 'clay' : 'steel', second: 'moss', faded: 0.2 * dice(seed + 7) };
  gableRoof(w, [x[0] - 0.2, x[1] + 0.2], [z0 - 0.3, z0 + deep], top, 1.9 + dice(seed + 9), cover, wall, dice(seed + 10) < 0.62);
  const count = Math.max(1, Math.round((x[1] - x[0]) / 2.1));
  for (let i = 0; i < count; i++) {
    const at = x[0] + ((i + 0.5) / count) * (x[1] - x[0]);
    for (const up of row < 3 && high > 4.6 ? [0.9, 3.3] : [high - 1.9]) {
      if (dice(at * 3 + up + seed) < 0.18) continue;
      const first = w.vertices;
      w.shape([[at + 0.42, ground + up, z0 - 0.02], [at - 0.42, ground + up, z0 - 0.02], [at - 0.42, ground + up + 1.25, z0 - 0.02], [at + 0.42, ground + up + 1.25, z0 - 0.02]], { material: 'pane', ink: 'navy', second: 'steel', faded: 0.25 });
      // Few of them have come home.
      if (dice(at * 7 + up * 3 + seed) < 0.07) lit.push({ first, last: w.vertices, hours: [18.3 + 1.2 * dice(at), 20.6 + 2.6 * dice(at + 1)] });
    }
  }
  if (dice(seed + 11) < 0.7) w.box([x[0] + 0.7, x[0] + 1.3], [top + 0.6, top + 3.1], [z0 + 2.2, z0 + 2.8], { material: 'brick', ink: 'clay', second: 'soot', faded: 0.3 }, { back: true, bottom: false });
}

/** A crown of a few large leaves on a stem. */
export function tree(w: Writer, x: number, z: number, size: number): void {
  const ground = hillAt(x, z);
  w.tube([[x, ground - 0.5, z], [x, ground + size * 1.6, z]], [0.14, 0.08], 5, { material: 'wood_oak', ink: 'walnut' });
  const crown = ground + size * 1.7;
  const around = 6;
  // A ball with a shaken outline, lit from above.
  w.surface(around + 1, 4, (i, j) => {
    const [turn, tilt] = [((i % around) / around) * 2 * Math.PI, ((j / 3) - 0.5) * Math.PI];
    const far = size * (0.82 + 0.3 * dice((i % around) * 3 + j * 7 + x));
    return [x + Math.cos(tilt) * Math.cos(turn) * far, crown + Math.sin(tilt) * far * 0.9, z - Math.cos(tilt) * Math.sin(turn) * far];
  }, { material: 'grass', ink: dice(x) < 0.5 ? 'moss' : 'bottle', second: 'leaf', faded: (px, y, pz) => 0.15 + 0.5 * dice(Math.round(px * 2) + Math.round(y * 2) * 3 + Math.round(pz * 2) * 7), open: (_x, y) => 0.6 + 0.4 * Math.min(1, Math.max(0, (y - crown + size) / (2 * size))) });
}

/** What one sees at the end of the narrow lane with the steps: a wall with a door, ivy, and the sky. */
export function buildAlley(w: Writer): void {
  w.on(WORLD, () => {
    const { x, z, rise, step } = STAIRS;
    const top = Math.floor((z[1] - z[0]) / step) * rise;
    const end = z[1] + 0.5;
    const wall: Paint = { material: 'brick', ink: 'oat', second: 'moss', faded: (px, y) => 0.25 + 0.4 * dice(Math.round(px * 2) + Math.round(y * 1.5)), open: 0.7 };
    w.shape([[x[1] + 0.5, top - 1, end], [x[0] - 0.5, top - 1, end], [x[0] - 0.5, top + 2.3, end], [x[1] + 0.5, top + 2.3, end]], wall);
    w.box([4.0, 4.85], [top - 0.2, top + 1.9], [end - 0.06, end - 0.02], { material: 'wood_paint_milk', ink: 'teal', second: 'cocoa', faded: 0.3 }, { back: true });
    for (let i = 0; i < 16; i++) leaves(w, [x[0] - 0.2 + 0.12 * i, top + 2.25 - 0.9 * dice(i * 3), end - 0.1], 0.28, 5, i % 3 === 0 ? 'leaf' : 'moss');
  });
}
