/**
 * Bakes the light of the bench room, in Node, on two threads and in a few minutes:
 *
 *     node src/bench/room/bake.ts <folder>        # writes room.json, room.bin and two .pgm pictures
 *     python3 assets-src/textures/light.py <folder> public/bench/light
 *
 * This stands in for the baking of real places, which happens in Blender. The formats it writes are
 * the real ones (docs/rendering.md). Bake again whenever a shape of the room, a sample or the car changes.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { sunDirection } from '../../world/render/daylight.ts';
import { COLOUR_NAMES, PALETTE, SLOT_DEFAULTS, SLOTS, linear } from '../../world/render/palette.ts';
import { BULB, DOOR, ROOM, STOVE, TUBE_LAMP } from './furniture.ts';
import { LIGHT_SIDE, parts } from './parts.ts';
import type { Parts } from './parts.ts';
import type { P3, Shape } from '../../world/corner/shape.ts';
import { Tracer, hemisphere, shadeCorners } from './trace.ts';

const THREADS = 2;
const RAYS = Number(process.env.RAYS ?? 96);
const BOUNCES = 4;
const SIDE = LIGHT_SIDE;
const GRID = { low: [-2.85, 0.08, -2.35] as P3, size: [5.7, 3.0, 5.2] as P3, cells: [22, 13, 20] as P3 };

type Four = [number, number, number, number];

/** Which point of the room each pixel lights. Zero normal: nobody's pixel. */
interface Texels { at: Float32Array; n: Float32Array; chart: Int32Array }

function texelsOf(room: Parts): Texels {
  const at = new Float32Array(SIDE * SIDE * 3);
  const n = new Float32Array(SIDE * SIDE * 3);
  const chart = new Int32Array(SIDE * SIDE).fill(-1);
  room.sheets.forEach(({ sheet, x, y, w, h }, s) => {
    const { origin, right, up, width, height } = sheet;
    const out = [right[1] * up[2] - right[2] * up[1], right[2] * up[0] - right[0] * up[2], right[0] * up[1] - right[1] * up[0]];
    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w; i++) {
        const o = (y + j) * SIDE + x + i;
        // A finger's breadth off the wall, or the ray starts behind the tiles.
        const [u, v] = [Math.min(width - 0.02, Math.max(0.02, (i / (w - 1)) * width)), Math.min(height - 0.02, Math.max(0.02, (j / (h - 1)) * height))];
        for (let k = 0; k < 3; k++) {
          at[o * 3 + k] = (origin[k] as number) + (right[k] as number) * u + (up[k] as number) * v + (out[k] as number) * 0.022;
          n[o * 3 + k] = out[k] as number;
        }
        chart[o] = s;
      }
    }
  });
  let id = room.sheets.length;
  for (const { shape, sheet } of room.inside) {
    if (sheet !== undefined) continue;
    id++;
    const px = (i: number) => (shape.uv1[i * 2] as number) * SIDE - 0.5;
    const py = (i: number) => (shape.uv1[i * 2 + 1] as number) * SIDE - 0.5;
    for (let t = 0; t < shape.index.length; t += 3) {
      const [a, b, c] = [shape.index[t] as number, shape.index[t + 1] as number, shape.index[t + 2] as number];
      const [ax, ay, bx, by, cx, cy] = [px(a), py(a), px(b), py(b), px(c), py(c)];
      const area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
      if (Math.abs(area) < 1e-9) continue;
      const slack = 0.7 / Math.max(0.7, Math.sqrt(Math.abs(area)));
      for (let y = Math.ceil(Math.min(ay, by, cy) - 0.5); y <= Math.floor(Math.max(ay, by, cy) + 0.5); y++) {
        for (let x = Math.ceil(Math.min(ax, bx, cx) - 0.5); x <= Math.floor(Math.max(ax, bx, cx) + 0.5); x++) {
          let v = ((x - ax) * (cy - ay) - (cx - ax) * (y - ay)) / area;
          let w = ((bx - ax) * (y - ay) - (x - ax) * (by - ay)) / area;
          const inner = v >= -1e-4 && w >= -1e-4 && v + w <= 1.0001;
          if (!inner && (v < -slack || w < -slack || v + w > 1 + slack)) continue;
          const o = y * SIDE + x;
          if (x < 0 || y < 0 || x >= SIDE || y >= SIDE || (!inner && chart[o] !== -1)) continue;
          v = Math.min(1, Math.max(0, v));
          w = Math.min(1 - v, Math.max(0, w));
          const u = 1 - v - w;
          const get = (list: number[], k: number) => u * (list[a * 3 + k] as number) + v * (list[b * 3 + k] as number) + w * (list[c * 3 + k] as number);
          const [nx, ny, nz] = [get(shape.n, 0), get(shape.n, 1), get(shape.n, 2)];
          const l = Math.hypot(nx, ny, nz) || 1;
          n.set([nx / l, ny / l, nz / l], o * 3);
          at.set([get(shape.p, 0) + (nx / l) * 0.004, get(shape.p, 1) + (ny / l) * 0.004, get(shape.p, 2) + (nz / l) * 0.004], o * 3);
          chart[o] = id;
        }
      }
    }
  }
  return { at, n, chart };
}

const grey = (hex: string) => {
  const [r, g, b] = linear(hex);
  return 0.25 * r + 0.6 * g + 0.15 * b;
};
const ALBEDO = Array.from({ length: 256 }, (_, i) => {
  const name = COLOUR_NAMES[i] ?? SLOT_DEFAULTS[SLOTS[i - 240] ?? 'paint_a'];
  return Math.min(0.75, grey(PALETTE[name]) * 0.95 + 0.01);
});

class Light {
  readonly room = parts();
  readonly tracer: Tracer;
  /** The same without the samples, for the light between them: a point beside a ball isn't dark. */
  readonly bare: Tracer;
  readonly texels: Texels;
  readonly #albedo: Float32Array;
  /** Per corner of every triangle where it lies in the picture, or −1. */
  readonly #uv: Float32Array;
  readonly #suns: P3[];

  constructor() {
    const { room } = this;
    this.texels = texelsOf(room);
    const still = room.inside.map(({ shape }) => shape);
    const shapes: Shape[] = [...still, room.rack];
    this.bare = new Tracer(still);
    this.tracer = new Tracer(shapes);
    const triangles = shapes.reduce((sum, s) => sum + s.index.length / 3, 0);
    this.#albedo = new Float32Array(triangles);
    this.#uv = new Float32Array(triangles * 6);
    let t = 0;
    for (const s of shapes) {
      for (let i = 0; i < s.index.length; i += 3, t++) {
        this.#albedo[t] = ALBEDO[s.mat[(s.index[i] as number) * 4 + 1] as number] as number;
        for (let k = 0; k < 3; k++) {
          const v = s.index[i + k] as number;
          this.#uv[t * 6 + k * 2] = s === room.rack ? -1 : (s.uv1[v * 2] as number);
          this.#uv[t * 6 + k * 2 + 1] = s.uv1[v * 2 + 1] as number;
        }
      }
    }
    // Where the sun stands over the day, seen from the door.
    this.#suns = [[150, 22], [156, 30], [172, 42], [188, 50], [205, 60]].map(([towards, height]) => sunDirection({ towards: towards as number, height: height as number }) as P3);
  }

  /** What comes in through door and window. */
  #outdoors(p: P3, d: P3, out: Four): void {
    if (d[2] > 0) {
      const t = (11.2 - p[2]) / d[2];
      const y = p[1] + d[1] * t;
      if (y < 0) { out[0] += 0.3; out[1] += 0.17; } else if (y < 4.9 - (Math.abs(p[0] + d[0] * t) > 9 ? 2 : 0)) { out[0] += 0.3; out[1] += 0.05; } else out[0] += 1.15 - 0.3 * d[1];
    } else if (d[1] < -0.02) { out[0] += 0.22; out[1] += 0.1; } else if (d[1] < 0.3) out[0] += 0.42; else out[0] += 1;
  }

  /** Lamps and coals seen from a point, without any detour. The sun is drawn live and only its bounce is baked. */
  direct(p: P3, n: P3 | null, out: Four, lean: Float32Array | null, seed: number): void {
    const tracer = n === null ? this.bare : this.tracer;
    const add = (which: 0 | 1 | 2 | 3, d: P3, amount: number) => {
      if (n !== null) out[which] += amount * Math.max(0, n[0] * d[0] + n[1] * d[1] + n[2] * d[2]);
      else {
        out[which] += amount / 4;
        for (let k = 0; k < 3; k++) (lean as Float32Array)[which * 3 + k] = ((lean as Float32Array)[which * 3 + k] as number) + (amount / 4) * (d[k] as number);
      }
    };
    const from = (q: P3): [P3, number] => {
      const v: P3 = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
      const l = Math.hypot(...v);
      return [[v[0] / l, v[1] / l, v[2] / l], l];
    };
    const free = (d: P3, l: number) => !tracer.cast(p[0], p[1], p[2], d[0], d[1], d[2], l, true);
    const steps = 6;
    for (let i = 0; i < steps; i++) {
      const t = (i + ((seed * 0.618 + i * 0.37) % 1)) / steps;
      const { from: a, to: b } = TUBE_LAMP;
      const [d, l] = from([a[0] + (b[0] - a[0]) * t, a[1] - 0.02, a[2] + (b[2] - a[2]) * t]);
      if ((n === null || n[0] * d[0] + n[1] * d[1] + n[2] * d[2] > 0) && free(d, l)) add(2, d, (2.1 / steps) * Math.sqrt(1 - d[2] * d[2]) / (l * l + 0.02));
    }
    const [bulbWay, bulbAway] = from([BULB.at[0], BULB.at[1] - 0.01, BULB.at[2]]);
    if ((n === null || n[0] * bulbWay[0] + n[1] * bulbWay[1] + n[2] * bulbWay[2] > 0) && free(bulbWay, bulbAway)) add(2, bulbWay, 1.15 / (bulbAway * bulbAway + 0.02));
    for (let i = 0; i < 4; i++) {
      const [y, z] = [((i % 2) - 0.5) * STOVE.half[1] * 1.1, ((i >> 1) - 0.5) * STOVE.half[0] * 1.1];
      const [d, l] = from([STOVE.mouth[0], STOVE.mouth[1] + y, STOVE.mouth[2] + z]);
      if (d[0] > 0.02 && free(d, l)) add(3, d, (0.62 / 4) * d[0] / (l * l + 0.02));
    }
  }

  /** Share of the day's sun that a point gets, times the angle it comes in. */
  #sun(p: P3, n: P3): number {
    let sum = 0;
    for (const s of this.#suns) {
      const c = n[0] * s[0] + n[1] * s[1] + n[2] * s[2];
      if (c <= 0 || p[2] > ROOM.z) continue;
      const t = (ROOM.z + 0.14 - p[2]) / s[2];
      const [x, y] = [p[0] + s[0] * t, p[1] + s[1] * t];
      if (x < DOOR.left || x > DOOR.right || y > DOOR.height || y < 0) continue;
      if (!this.tracer.cast(p[0] + n[0] * 0.004, p[1] + n[1] * 0.004, p[2] + n[2] * 0.004, s[0], s[1], s[2], 12, true)) sum += c;
    }
    return sum / this.#suns.length;
  }

  readonly #seen = new Map<number, number>();

  /** What comes along a ray, from the light found so far. Returns false when it started inside something. */
  along(p: P3, d: P3, known: Float32Array, average: Four, out: Four, tracer = this.tracer): boolean {
    if (!tracer.cast(p[0], p[1], p[2], d[0], d[1], d[2], 40)) {
      this.#outdoors(p, d, out);
      return true;
    }
    const { triangle, u, v, distance, behind } = tracer.hit;
    if (behind) return distance > 0.05;
    const albedo = this.#albedo[triangle] as number;
    const o = triangle * 6;
    const uv = this.#uv;
    if ((uv[o] as number) < 0) {
      for (let k = 0; k < 4; k++) out[k] = (out[k] as number) + albedo * (average[k] as number);
      return true;
    }
    const w = 1 - u - v;
    const x = Math.min(SIDE - 1, Math.floor((w * (uv[o] as number) + u * (uv[o + 2] as number) + v * (uv[o + 4] as number)) * SIDE));
    const y = Math.min(SIDE - 1, Math.floor((w * (uv[o + 1] as number) + u * (uv[o + 3] as number) + v * (uv[o + 5] as number)) * SIDE));
    const texel = y * SIDE + x;
    for (let k = 0; k < 4; k++) out[k] = (out[k] as number) + albedo * (known[texel * 4 + k] as number);
    // The patch of sun on the floor lights the room. It is asked for once per pixel.
    let sun = this.#seen.get(texel);
    if (sun === undefined) {
      const c = tracer.corners;
      const t = triangle * 9;
      const e = [0, 1, 2].map((k) => (c[t + 3 + k] as number) - (c[t + k] as number));
      const f = [0, 1, 2].map((k) => (c[t + 6 + k] as number) - (c[t + k] as number));
      const n = [(e[1] as number) * (f[2] as number) - (e[2] as number) * (f[1] as number), (e[2] as number) * (f[0] as number) - (e[0] as number) * (f[2] as number), (e[0] as number) * (f[1] as number) - (e[1] as number) * (f[0] as number)];
      const l = Math.hypot(...n) || 1;
      sun = this.#sun([p[0] + d[0] * distance, p[1] + d[1] * distance, p[2] + d[2] * distance], [(n[0] as number) / l, (n[1] as number) / l, (n[2] as number) / l]);
      this.#seen.set(texel, sun);
    }
    out[1] += albedo * sun;
    return true;
  }
}

/** One pass over the pixels `part`, `part + THREADS`, … */
function gather(light: Light, known: Float32Array, average: Four, fixed: Float32Array | null, result: Float32Array, part: number): void {
  const { at, n, chart } = light.texels;
  const ways = hemisphere(RAYS);
  for (let row = part; row < SIDE; row += THREADS) {
    for (let x = 0; x < SIDE; x++) {
      const o = row * SIDE + x;
      if (chart[o] === -1) continue;
      const p: P3 = [at[o * 3] as number, at[o * 3 + 1] as number, at[o * 3 + 2] as number];
      const [nx, ny, nz] = [n[o * 3] as number, n[o * 3 + 1] as number, n[o * 3 + 2] as number];
      if (fixed === null) {
        const sum: Four = [0, 0, 0, 0];
        light.direct(p, [nx, ny, nz], sum, null, (x * 7 + row * 13) % 89);
        result.set(sum, o * 4);
        continue;
      }
      let [tx, ty, tz] = Math.abs(ny) < 0.9 ? [nz, 0, -nx] : [0, -nz, ny];
      const l = Math.hypot(tx, ty, tz);
      [tx, ty, tz] = [tx / l, ty / l, tz / l];
      const [bx, by, bz] = [ny * tz - nz * ty, nz * tx - nx * tz, nx * ty - ny * tx];
      // Every pixel turns the same star of rays by another angle.
      const turn = ((x * 0.7548776662 + row * 0.5698402909) % 1) * Math.PI * 2;
      const [cs, sn] = [Math.cos(turn), Math.sin(turn)];
      const sum: Four = [0, 0, 0, 0];
      let count = 0;
      for (let i = 0; i < RAYS; i++) {
        const [a0, b0, c] = [ways[i * 3] as number, ways[i * 3 + 1] as number, ways[i * 3 + 2] as number];
        const [a, b] = [a0 * cs - b0 * sn, a0 * sn + b0 * cs];
        if (light.along(p, [tx * a + bx * b + nx * c, ty * a + by * b + ny * c, tz * a + bz * b + nz * c], known, average, sum)) count++;
      }
      for (let k = 0; k < 4; k++) result[o * 4 + k] = (fixed[o * 4 + k] as number) + (sum[k] as number) / Math.max(1, count);
      // Pixels that begin inside something would leak darkness into their neighbours.
      if (count < RAYS * 0.85) result[o * 4] = -1;
    }
  }
}

/** Fills pixels nobody lit from the ones around them, so that filtering at a seam finds light. */
function spread(map: Float32Array, valid: (o: number) => boolean, rounds: number): void {
  const good = Uint8Array.from({ length: SIDE * SIDE }, (_, o) => (valid(o) ? 1 : 0));
  for (let round = 0; round < rounds; round++) {
    const found: [number, Four][] = [];
    for (let y = 0; y < SIDE; y++) {
      for (let x = 0; x < SIDE; x++) {
        const o = y * SIDE + x;
        if (good[o] === 1) continue;
        const sum: Four = [0, 0, 0, 0];
        let count = 0;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]] as const) {
          const [i, j] = [x + dx, y + dy];
          if (i < 0 || j < 0 || i >= SIDE || j >= SIDE || good[j * SIDE + i] === 0) continue;
          for (let k = 0; k < 4; k++) sum[k] = (sum[k] as number) + (map[(j * SIDE + i) * 4 + k] as number);
          count++;
        }
        if (count > 0) found.push([o, sum.map((s) => s / count) as Four]);
      }
    }
    for (const [o, value] of found) {
      map.set(value, o * 4);
      good[o] = 1;
    }
  }
}

/** Takes the grain out without letting light run over the edge of a chart. */
function smooth(map: Float32Array, { chart, n, at }: Texels, rounds: number): void {
  for (let round = 0; round < rounds; round++) {
    const before = map.slice();
    for (let y = 1; y < SIDE - 1; y++) {
      for (let x = 1; x < SIDE - 1; x++) {
        const o = y * SIDE + x;
        if (chart[o] === -1) continue;
        const sum: Four = [0, 0, 0, 0];
        let weight = 0;
        for (let j = -1; j <= 1; j++) {
          for (let i = -1; i <= 1; i++) {
            const q = o + j * SIDE + i;
            if (chart[q] !== chart[o] || (before[q * 4] as number) < 0) continue;
            const facing = (n[q * 3] as number) * (n[o * 3] as number) + (n[q * 3 + 1] as number) * (n[o * 3 + 1] as number) + (n[q * 3 + 2] as number) * (n[o * 3 + 2] as number);
            const far = Math.hypot(...[0, 1, 2].map((k) => (at[q * 3 + k] as number) - (at[o * 3 + k] as number)));
            const w = facing > 0.7 && far < 0.16 ? (i === 0 ? 2 : 1) * (j === 0 ? 2 : 1) : 0;
            for (let k = 0; k < 4; k++) sum[k] = (sum[k] as number) + w * (before[q * 4 + k] as number);
            weight += w;
          }
        }
        if (weight > 0) map.set(sum.map((s) => s / weight), o * 4);
      }
    }
  }
}

const say = (what: string) => process.stderr.write(`${(performance.now() / 1000).toFixed(0).padStart(4)} s  ${what}\n`);

/** Four components side by side as one grey picture, value = (byte / 255)² · reach. */
function picture(file: string, width: number, height: number, read: (x: number, y: number, k: number) => number): void {
  const bytes = new Uint8Array(width * height * 4);
  for (let k = 0; k < 4; k++) {
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) bytes[(y + (k >> 1) * height) * width * 2 + x + (k & 1) * width] = Math.min(255, Math.max(0, Math.round(read(x, y, k))));
    }
  }
  writeFileSync(file, Buffer.concat([Buffer.from(`P5\n${width * 2} ${height * 2}\n255\n`), bytes]));
}

/**
 * What nearly every value stays below. The few brighter ones, right beside a tube, are cut: they are
 * white anyway, and would leave too few of the 255 steps for the dark corners.
 */
function reachOf(values: Iterable<number>): number {
  const sorted = Float32Array.from(values).sort();
  return Math.max(1e-3, sorted[Math.floor(sorted.length * 0.985)] as number);
}

async function main(folder: string): Promise<void> {
  mkdirSync(folder, { recursive: true });
  const light = new Light();
  const { room, texels } = light;
  say(`${light.tracer.corners.length / 9} triangles, ${texels.chart.reduce((sum, c) => sum + (c === -1 ? 0 : 1), 0)} pixels`);

  // How open every corner is, for the masks.
  const solid = new Tracer([...room.inside.filter(({ flush }) => flush !== true).map(({ shape }) => shape), room.rack]);
  // Joints lie deeper than the tiles around them, and start above those to be all alike.
  shadeCorners(room.inside.filter(({ sheet }) => sheet !== undefined).map(({ shape }) => shape), solid, 0.32, 24, 0.014);
  shadeCorners([...room.inside.filter(({ sheet }) => sheet === undefined).map(({ shape }) => shape), room.rack], solid, 0.32, 24);
  shadeCorners([room.outside], new Tracer([room.outside]), 1.1, 24);
  shadeCorners([room.car.body], new Tracer([room.car.body]), 0.3, 24, 0.012);
  writeFileSync(join(folder, 'room.bin'), Uint8Array.from(room.shaded.flatMap((s) => Array.from({ length: s.count }, (_, i) => Math.round((s.mask[i * 4] as number) * 255)))));
  say('corners');
  if (process.env.ONLY === 'corners') return;

  const buffer = () => new Float32Array(new SharedArrayBuffer(SIDE * SIDE * 4 * 4));
  let [known, next] = [buffer(), buffer()];
  const fixed = buffer();
  const workers = Array.from({ length: THREADS }, (_, part) => new Worker(new URL(import.meta.url), { workerData: { part } }));
  const pass = (job: { known: Float32Array; average: Four; fixed: Float32Array | null; result: Float32Array }) =>
    Promise.all(workers.map((worker) => new Promise<void>((done, fail) => {
      worker.once('error', fail);
      worker.once('message', () => {
        worker.off('error', fail);
        done();
      });
      worker.postMessage(job);
    })));
  await pass({ known, average: [0, 0, 0, 0], fixed: null, result: fixed });
  known.set(fixed);
  say('lamps');
  const lit = (map: Float32Array) => (o: number) => texels.chart[o] !== -1 && (map[o * 4] as number) >= 0;
  let average: Four = [0.1, 0.05, 0.1, 0.03];
  for (let bounce = 1; bounce <= BOUNCES; bounce++) {
    await pass({ known, average, fixed, result: next });
    smooth(next, texels, bounce === BOUNCES ? 2 : 1);
    spread(next, lit(next), 3);
    [known, next] = [next, known];
    const sum: Four = [0, 0, 0, 0];
    let count = 0;
    for (let o = 0; o < SIDE * SIDE; o++) {
      if (texels.chart[o] === -1) continue;
      count++;
      for (let k = 0; k < 4; k++) sum[k] = (sum[k] as number) + (known[o * 4 + k] as number);
    }
    average = sum.map((s) => s / count) as Four;
    say(`bounce ${bounce}: ${average.map((a) => a.toFixed(3)).join(' ')}`);
  }
  await Promise.all(workers.map((worker) => worker.terminate()));

  const mapReach = [0, 1, 2, 3].map((k) => reachOf(known.filter((_, i) => i % 4 === k && texels.chart[(i - k) / 4] !== -1)));
  picture(join(folder, 'room.pgm'), SIDE, SIDE, (x, y, k) => Math.sqrt(Math.max(0, known[(y * SIDE + x) * 4 + k] as number) / (mapReach[k] as number)) * 255);

  // The same light in space.
  const [nx, ny, nz] = GRID.cells;
  const cells = nx * ny * nz;
  const level = new Float32Array(cells * 4);
  const lean = new Float32Array(cells * 12);
  const good = new Uint8Array(cells);
  const count = 512;
  for (let c = 0; c < cells; c++) {
    const g = [c % nx, Math.floor(c / nx) % ny, Math.floor(c / nx / ny)];
    const p = g.map((i, k) => (GRID.low[k] as number) + ((GRID.size[k] as number) * i) / ((GRID.cells[k] as number) - 1)) as unknown as P3;
    let [clear, close] = [0, 0];
    const own = new Float32Array(12);
    const sum: Four = [0, 0, 0, 0];
    for (let i = 0; i < count; i++) {
      const y = 1 - (2 * (i + 0.5)) / count;
      const [q, a] = [Math.sqrt(1 - y * y), i * 2.39996323];
      const d: P3 = [Math.cos(a) * q, y, Math.sin(a) * q];
      const got: Four = [0, 0, 0, 0];
      // The triangles come in the same order in both, so the light they carry is found all the same.
      if (light.along(p, d, known, average, got, light.bare)) clear++;
      if (light.bare.hit.triangle >= 0 && light.bare.hit.distance < 0.13) close++;
      for (let k = 0; k < 4; k++) {
        const value = (got[k] as number) / count;
        sum[k] = (sum[k] as number) + value;
        for (let m = 0; m < 3; m++) own[k * 3 + m] = (own[k * 3 + m] as number) + value * (d[m] as number);
      }
    }
    light.direct(p, null, sum, own, c % 89);
    level.set(sum, c * 4);
    lean.set(own, c * 12);
    // Squeezed in under a shelf counts as inside: what stands on the shelf reads this point too.
    good[c] = clear > count * 0.8 && close < count * 0.55 ? 1 : 0;
  }
  // Points inside a wall or a drum take over from their neighbours.
  for (let c = 0; c < cells; c++) {
    if (good[c] === 1) continue;
    const g = [c % nx, Math.floor(c / nx) % ny, Math.floor(c / nx / ny)] as const;
    let best = Infinity;
    for (let q = 0; q < cells; q++) {
      if (good[q] === 0) continue;
      const far = Math.hypot((q % nx) - g[0], (Math.floor(q / nx) % ny) - g[1], Math.floor(q / nx / ny) - g[2]);
      if (far >= best) continue;
      best = far;
      level.set(level.subarray(q * 4, q * 4 + 4), c * 4);
      lean.set(lean.subarray(q * 12, q * 12 + 12), c * 12);
    }
  }
  const reach = [0, 1, 2, 3].map((k) => reachOf(level.filter((_, i) => i % 4 === k)));
  picture(join(folder, 'room-volume.pgm'), nx, ny * nz * 4, (x, y, k) => {
    const part = Math.floor(y / (ny * nz));
    const c = (y % (ny * nz)) * nx + x;
    const a = level[c * 4 + part] as number;
    if (k === 3) return Math.sqrt(a / (reach[part] as number)) * 255;
    return ((lean[c * 12 + part * 3 + k] as number) / Math.max(a, 1e-6)) * 127.5 + 127.5;
  });
  const short = (list: readonly number[]) => list.map((v) => Number(v.toFixed(4)));
  writeFileSync(join(folder, 'room.json'), `${JSON.stringify({
    volume: { file: 'room-volume.webp', low: GRID.low, size: GRID.size, cells: GRID.cells, reach: short(reach) },
    maps: { room: { file: 'room.webp', reach: short(mapReach) } },
  }, null, 2)}\n`);
  say('done');
}

if (isMainThread) {
  const folder = process.argv[2];
  if (folder === undefined) throw new Error('Usage: node src/bench/room/bake.ts <folder>');
  await main(folder);
} else {
  const light = new Light();
  const { part } = workerData as { part: number };
  parentPort?.on('message', (job: { known: Float32Array; average: Four; fixed: Float32Array | null; result: Float32Array }) => {
    gather(light, job.known, job.average, job.fixed, job.result, part);
    parentPort?.postMessage('done');
  });
}
