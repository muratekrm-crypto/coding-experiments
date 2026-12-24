/** What hangs in the wind or grows from the cracks: cables with their lamps, washing, weeds. */
import { town } from '../../data/index';
import type { TownWire } from '../../data/types';
import { WORLD } from './ground';
import { CREST, KERB, levelAt } from './lie';
import { dice, leaves } from './parts';
import type { Paint, Point, Writer } from './writer';
import { nth } from './nth';

const lerp = (from: number, to: number, share: number) => from + (to - from) * share;

export function buildLoose(w: Writer): void {
  w.on(WORLD, () => {
    for (const wire of town.wires) buildWire(w, wire);
    for (const [x, z, size] of town.weeds) buildWeed(w, x, z, size);
    for (const [x, z, reach] of town.litter) buildLitter(w, x, z, reach);
  });
}

const groundOf = (x: number, z: number) => (x < CREST ? levelAt(x) : 0) - (z > 3.5 && z < 9.5 ? KERB : 0);

function buildWire(w: Writer, { from, to, sag, bulbs = 0, missing = [], washing = [] }: TownWire): void {
  const at = (t: number, below = 0): Point => [lerp(from[0], to[0], t), lerp(from[1], to[1], t) - sag * 4 * t * (1 - t) - below, lerp(from[2], to[2], t)];
  const long = Math.hypot(from[0] - to[0], from[2] - to[2]);
  /** It swings most in the middle; what hangs from it swings along. */
  const swing = ([x, , z]: Point): number => {
    const t = Math.min(1, Math.max(0, Math.hypot(x - from[0], z - from[2]) / long));
    return 0.55 * 4 * t * (1 - t);
  };
  const blown = (x: number, y: number, z: number) => swing([x, y, z]);
  const line: Paint = washing.length > 0 ? { material: 'straw', blown } : { material: 'rubber', blown };
  const count = Math.max(4, Math.round(long / 2));
  w.tube(Array.from({ length: count + 1 }, (_, i) => at(i / count)), 0.011, 3, line);
  for (const [t, [x, y, z]] of [[0, from], [1, to]] as const) w.box([x - 0.04, x + 0.04], [y - 0.05, y + 0.05], t === 0 ? [z - 0.05, z + 0.04] : [z - 0.04, z + 0.05], { material: 'steel_dark' }, { back: true });

  for (let i = 0; i < bulbs; i++) {
    const t = (i + 0.5) / bulbs;
    const socket: Paint = { material: 'rubber', blown };
    w.tube([at(t, -0.012), at(t, 0.055)], 0.019, 4, socket);
    // A socket without a lamp is a socket without a lamp.
    if (missing.includes(i)) continue;
    w.tube([at(t, 0.05), at(t, 0.095), at(t, 0.145)], [0.014, 0.038, 0.012], 5, { material: 'lamp_glass', ink: 'butter', isLit: true, blown }, true);
  }

  const along = [(to[0] - from[0]) / long, (to[2] - from[2]) / long] as const;
  for (const { at: t, w: wide, h: high, ink, kind = 'sheet' } of washing) {
    const [x, y, z] = at(t);
    // The lower a point, the further the wind takes it.
    const cloth: Paint = { material: 'canvas', ink, open: 0.95, blown: (px, py, pz) => Math.min(1, swing([px, py, pz]) + 0.55 * ((y - py) / high)) };
    const place = (u: number, v: number, out: number): Point => {
      const fold = 0.02 * Math.sin(u * 9 + t * 20) * v + out;
      return [x + along[0] * u * wide - along[1] * fold, y - v * high + 0.012 * Math.cos(u * 5), z + along[1] * u * wide + along[0] * fold];
    };
    /** Half the width at this height: a shirt hangs by its hem, its arms down. */
    const pieces: [number, number, number, number][] = kind === 'shirt' ? [[-0.32, 0.32, 0, 1], [-0.5, -0.32, 0.6, 1], [0.32, 0.5, 0.6, 1]] : [[-0.5, 0.5, 0, 1]];
    for (const [u0, u1, v0, v1] of pieces) {
      const [columns, rows] = kind === 'shirt' ? [3, 4] : [5, 4];
      for (const side of [1, -1] as const) {
        w.surface(columns, rows, (i, j) => {
          const u = lerp(side === 1 ? u0 : u1, side === 1 ? u1 : u0, i / (columns - 1));
          const v = lerp(v1, v0, j / (rows - 1));
          return place(u, v + (kind === 'shirt' && Math.abs(u) > 0.33 ? 0.35 * (Math.abs(u) - 0.33) : 0), side * 0.003);
        }, cloth, { uv: ([px, py, pz]) => [px * along[0] + pz * along[1], py] });
      }
    }
    for (const u of [-0.42, 0.42]) {
      const [px, py, pz] = place(kind === 'shirt' ? u * 0.65 : u, 0, 0);
      w.box([px - 0.008, px + 0.008], [py - 0.045, py + 0.03], [pz - 0.02, pz + 0.02], { material: 'wood_pine', blown }, { back: true });
    }
  }
}

/** Last autumn's leaves, and now and then a ticket or a page: nobody has swept here. They lie thickest in the middle. */
function buildLitter(w: Writer, x: number, z: number, reach: number): void {
  const count = 9 + Math.round(reach * 12);
  for (let i = 0; i < count; i++) {
    const roll = (k: number) => dice(x * 5.7 + z * 3.3 + i * 11.3 + k);
    const [angle, away] = [roll(1) * 2 * Math.PI, reach * roll(2) ** 1.4];
    // Along the wall further than away from it.
    const [px, pz] = [x + Math.cos(angle) * away * 1.5, z + Math.sin(angle) * away * 0.42];
    const y = groundOf(px, pz) + 0.006 + 0.02 * roll(3) * (1 - away / reach);
    const isPaper = roll(4) > 0.93;
    const [long, wide] = isPaper ? [0.06, 0.04] : [0.034 + 0.018 * roll(5), 0.016 + 0.01 * roll(6)];
    const [ca, sa] = [Math.cos(roll(7) * 7), Math.sin(roll(7) * 7)];
    const curl = isPaper ? 0.004 : 0.016 * roll(8);
    const at = (u: number, v: number, up: number): Point => [px + u * ca - v * sa, y + up, pz + u * sa + v * ca];
    const paint: Paint = isPaper ? { material: 'paper', ink: 'paper' } : { material: 'canvas', ink: nth(['clay', 'mustard', 'cocoa', 'walnut'] as const, Math.floor(roll(9) * 4)), open: 0.85 };
    if (isPaper) w.shape([at(-long, wide, 0), at(long, wide, curl), at(long, -wide, 0), at(-long, -wide, curl)], paint);
    else for (const side of [1, -1]) w.shape(side === 1 ? [at(-long, 0, 0), at(0, wide, curl), at(long, 0, 0.004)] : [at(-long, 0, 0), at(long, 0, 0.004), at(0, -wide, curl)], paint);
  }
}

/** Blades of grass that lean apart, and now and then something with leaves. */
function buildWeed(w: Writer, x: number, z: number, size: number): void {
  const y = groundOf(x, z);
  const some = dice(x * 3.1 + z * 7);
  if (some > 0.6) leaves(w, [x, y + size * 0.35, z], size * 0.55, 5, some > 0.8 ? 'moss' : 'leaf', 0.1);
  const blades = 5 + Math.round(some * 4);
  for (let i = 0; i < blades; i++) {
    const turn = i * 2.4 + x * 5;
    const [ca, sa] = [Math.cos(turn), Math.sin(turn)];
    const high = size * (0.55 + 0.45 * dice(i * 3.3 + x));
    const lean = size * (0.25 + 0.4 * dice(i * 1.7 + z));
    const [bx, bz] = [x + ca * 0.02 + 0.05 * (dice(i + x) - 0.5), z + sa * 0.02];
    const half = 0.0065 + 0.006 * some;
    const tip: Point = [bx + ca * lean, y + high, bz + sa * lean];
    const paint: Paint = { material: 'grass', ink: i % 3 === 0 ? 'mustard' : 'leaf', blown: (_x, py) => 0.16 * Math.max(0, (py - y) / 0.3), open: (_x, py) => 0.55 + 0.45 * Math.min(1, (py - y) / high) };
    const [p, q]: [Point, Point] = [[bx - sa * half, y - 0.01, bz + ca * half], [bx + sa * half, y - 0.01, bz - ca * half]];
    const up: Point = [ca * 0.3, 0.8, sa * 0.3];
    w.shape([p, q, tip], paint, { normals: [up, up, up] });
    w.shape([q, p, tip], paint, { normals: [up, up, up] });
  }
}
