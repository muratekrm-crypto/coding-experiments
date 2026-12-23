import { RAYS, type BeanPose } from '../squeeze/types.ts';
import { Rng } from '../engine/rng.ts';
import { restRing, type Look } from '../render/people.ts';

/** Made-up poses for looking at the art. The game gets them from src/squeeze. */
export interface FakePose extends BeanPose {
  readonly ray: Float32Array;
}

let nextId = 1;
export function standing(look: Look, x: number, ground: number, rest: number, legs = 1): FakePose {
  const ray = restRing(look, rest);
  const foot = ray[RAYS / 4]!;
  return { id: nextId++, x, y: ground - foot - rest * 0.52 * legs - rest * 0.16, vx: 0, vy: 0, tilt: 0, rest, ray, squeeze: 0, wall: 0 };
}

/** Squash an outline: sx, sy, and flat sides at the given distances (in units of rest) towards left, right, top, bottom. */
export function squash(p: FakePose, sx: number, sy: number, flat: { l?: number; r?: number; t?: number; b?: number } = {}): FakePose {
  for (let i = 0; i < RAYS; i++) {
    const a = (i / RAYS) * Math.PI * 2;
    const c = Math.cos(a);
    const s = Math.sin(a);
    // Radius of the stretched outline in this direction.
    const u = Math.atan2(s / sy, c / sx);
    const j = (((u / (Math.PI * 2)) * RAYS) % RAYS + RAYS) % RAYS;
    const k = Math.floor(j);
    const r = p.ray[k]! * (1 - (j - k)) + p.ray[(k + 1) % RAYS]! * (j - k);
    let d = r * Math.hypot(Math.cos(u) * sx, Math.sin(u) * sy);
    if (flat.r && c > 0.05) d = Math.min(d, (flat.r * p.rest) / c);
    if (flat.l && c < -0.05) d = Math.min(d, (flat.l * p.rest) / -c);
    if (flat.b && s > 0.05) d = Math.min(d, (flat.b * p.rest) / s);
    if (flat.t && s < -0.05) d = Math.min(d, (flat.t * p.rest) / -s);
    out[i] = d;
  }
  p.ray.set(out);
  return p;
}
const out = new Float32Array(RAYS);

/** Fill a closed outline (x, y, …) with people who share their edges, as the engine will. `fixed` ones only take room. */
export function pack(outline: ArrayLike<number>, sizes: number[], seed = 1, rounds = 90, fixed: readonly FakePose[] = []): FakePose[] {
  const rng = new Rng(seed);
  const m = outline.length / 2;
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
  for (let i = 0; i < m; i++) {
    x0 = Math.min(x0, outline[i * 2]!);
    x1 = Math.max(x1, outline[i * 2]!);
    y0 = Math.min(y0, outline[i * 2 + 1]!);
    y1 = Math.max(y1, outline[i * 2 + 1]!);
  }
  const inside = (x: number, y: number): boolean => {
    let c = false;
    for (let i = 0, j = m - 1; i < m; j = i++) {
      const xi = outline[i * 2]!;
      const yi = outline[i * 2 + 1]!;
      const xj = outline[j * 2]!;
      const yj = outline[j * 2 + 1]!;
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
    }
    return c;
  };
  const list: FakePose[] = sizes.map((rest) => {
    let x = 0;
    let y = 0;
    do {
      x = rng.range(x0, x1);
      y = rng.range(y0, y1);
    } while (!inside(x, y));
    return { id: nextId++, x, y, vx: 0, vy: 0, tilt: rng.normal(0, 0.22), rest, ray: new Float32Array(RAYS), squeeze: 0, wall: 0 };
  });
  const all = [...list, ...fixed];
  for (let round = 0; round < rounds; round++) {
    for (const p of list) {
      let sx = 0;
      let sy = 0;
      let area = 0;
      let walls = 0;
      for (let i = 0; i < RAYS; i++) {
        const a = (i / RAYS) * Math.PI * 2;
        const c = Math.cos(a);
        const s = Math.sin(a);
        let d = p.rest * 1.3;
        for (const q of all) {
          if (q === p) continue;
          const dx = q.x - p.x;
          const dy = q.y - p.y;
          const dist2 = dx * dx + dy * dy;
          if (dist2 > 40000) continue;
          const along = c * dx + s * dy;
          if (along <= 0) continue;
          // Power diagram: the line between two people lies nearer to the smaller one.
          d = Math.min(d, (dist2 + p.rest * p.rest - q.rest * q.rest) / 2 / along);
        }
        let wall = false;
        for (let k = 0, j = m - 1; k < m; j = k++) {
          const ax = outline[j * 2]! - p.x;
          const ay = outline[j * 2 + 1]! - p.y;
          const ex = outline[k * 2]! - outline[j * 2]!;
          const ey = outline[k * 2 + 1]! - outline[j * 2 + 1]!;
          const den = c * ey - s * ex;
          if (Math.abs(den) < 1e-6) continue;
          const t = (ax * ey - ay * ex) / den;
          const u = (ax * s - ay * c) / den;
          if (t > 0 && u >= -0.001 && u <= 1.001 && t < d) {
            d = t;
            wall = true;
          }
        }
        d = Math.max(2, d);
        if (wall) walls++;
        p.ray[i] = d;
        area += d * d;
        sx += c * d * d * d;
        sy += s * d * d * d;
      }
      const k = 2 / 3 / area;
      p.wall = walls / RAYS;
      p.squeeze = Math.max(0, Math.min(1, 1 - (area / RAYS / (p.rest * p.rest) - 0.55) / 0.5));
      p.x += sx * k * 0.9;
      p.y += sy * k * 0.9;
    }
  }
  return list;
}

export interface FakeBelly {
  outline: number[];
  corners: [number, number, number, number];
}

/**
 * The wall round the people, as BusPose wants it. x, y = lower front corner (where the cab joins), w × h at rest; the door is
 * at the rear, `door` high. Strain blows it up and lets it sink.
 */
export function belly(x: number, y: number, w: number, h: number, strain: number, door = 210): FakeBelly {
  const out: number[] = [];
  const corners: number[] = [];
  const k = strain * strain * 0.6 + strain * 0.4;
  const r = 46 + 30 * k;
  const up = 104 * k;
  const back = 84 * k;
  const down = 30 * k;
  const line = (x0: number, y0: number, x1: number, y1: number, bx: number, by: number, n: number): void => {
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const b = Math.sin(t * Math.PI);
      out.push(x0 + (x1 - x0) * t + bx * b, y0 + (y1 - y0) * t + by * b);
    }
  };
  const bend = (cx: number, cy: number, a0: number): void => {
    for (let i = 1; i < 8; i++) {
      const a = a0 + (i / 8) * (Math.PI / 2);
      out.push(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    }
  };
  const mark = (): void => void corners.push(out.length / 2 + 4);
  const top = y - h;
  const rear = x - w;
  const lip = y - r - 12;
  line(rear, lip - door, rear, top + r, -back * 0.22, 0, 8);
  mark();
  bend(rear + r, top + r, Math.PI);
  line(rear + r, top, x - r, top, 0, -up, 20);
  mark();
  bend(x - r, top + r, -Math.PI / 2);
  line(x, top + r, x, y - r, 12 * k, 0, 8);
  mark();
  bend(x - r, y - r, 0);
  line(x - r, y, rear + r, y, 0, down, 20);
  mark();
  bend(rear + r, y - r, Math.PI / 2);
  line(rear, y - r, rear, lip, 0, 0, 1);
  return { outline: out, corners: corners as [number, number, number, number] };
}
