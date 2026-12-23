// Letters cut as outlines: every thick stroke gets a white channel, thin wall towards the light, thick wall away from
// it, and fine level lines for shade. The fashion of title pages from 1750 on.
import { LIGHT, sway } from '../ink/index.ts';
import { lengths, points, wound, type Stroke } from './strokes.ts';

export interface Opening {
  /** walls towards the light and away from it */
  lit: number;
  shade: number;
  /** solid ends of a stroke, where it begins and where it ends */
  head: number;
  end: number;
  /** narrower channels than this are left out */
  least: number;
}

/** The same stroke with its channel, where it is wide enough to have one. Light comes from the upper left. */
export function opened(s: Stroke, { lit, shade, head, end, least }: Opening, up = 1): Stroke {
  const n = points(s);
  const at = lengths(s);
  const long = at[n - 1];
  const first = (s.runs ?? 0) & 1 ? 0 : head;
  const last = (s.runs ?? 0) & 2 ? 0 : end;
  const a: number[] = [];
  const b: number[] = [];
  let from = -1;
  const open: NonNullable<Stroke['open']> = [];
  const close = () => {
    if (from >= 0 && a.length > 4) {
      let most = 0;
      for (let i = 0; i < a.length; i += 2) most = Math.max(most, Math.hypot(a[i] - b[i], a[i + 1] - b[i + 1]));
      if (most >= least) open.push({ from, a: a.slice(), b: b.slice() });
    }
    from = -1;
    a.length = b.length = 0;
  };
  for (let i = 0; i < n; i++) {
    const ax = s.a[i * 2];
    const ay = s.a[i * 2 + 1];
    const wx = s.b[i * 2] - ax;
    const wy = s.b[i * 2 + 1] - ay;
    const p = Math.max(0, i - 1);
    const q = Math.min(n - 1, i + 1);
    const mid = (j: number, k: 0 | 1) => s.a[j * 2 + k] + s.b[j * 2 + k];
    const tx = mid(q, 0) - mid(p, 0);
    const ty = mid(q, 1) - mid(p, 1);
    const wide = Math.abs(wx * ty - wy * tx) / (Math.hypot(tx, ty) || 1);
    const [c0, c1] = s.core?.[i] ?? [0, 1];
    const room = wide * (c1 - c0) - lit - shade;
    if (room <= 0 || at[i] < first || long - at[i] < last || wide <= 0) {
      close();
      continue;
    }
    // Which edge looks towards the light? It gets the thin wall.
    const aLit = wx * LIGHT[0] + wy * up * LIGHT[1] < 0;
    const u0 = c0 + (aLit ? lit : shade) / wide;
    const u1 = c1 - (aLit ? shade : lit) / wide;
    if (from < 0) from = i;
    a.push(ax + wx * u0, ay + wy * u0);
    b.push(ax + wx * u1, ay + wy * u1);
  }
  close();
  return open.length ? { ...s, open } : s;
}

/**
 * Level lines in the channel, on the side away from the light, all on one ruling: `gap` apart, `thick` at most. They
 * thin out towards the light.
 */
export function shaded(s: Stroke, gap: number, thick: number, cover: number, seed: number): Stroke[] {
  return (s.open ?? []).flatMap((o, i) => rows(o, gap, thick, cover, seed + i * 91));
}

function rows({ a, b }: { a: number[]; b: number[] }, gap: number, thick: number, cover: number, seed: number): Stroke[] {
  const ring: [number, number][] = [];
  for (let i = 0; i < a.length; i += 2) ring.push([a[i], a[i + 1]]);
  for (let i = b.length - 2; i >= 0; i -= 2) ring.push([b[i], b[i + 1]]);
  const ys = ring.map((p) => p[1]);
  const out: Stroke[] = [];
  const low = Math.min(...ys);
  const high = Math.max(...ys);
  for (let row = Math.ceil(low / gap); row * gap < high; row++) {
    const y = row * gap;
    const cuts: number[] = [];
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [ax, ay] = ring[i];
      const [bx, by] = ring[j];
      if (ay > y !== by > y) cuts.push(ax + ((bx - ax) * (y - ay)) / (by - ay));
    }
    cuts.sort((p, q) => p - q);
    for (let i = 0; i + 1 < cuts.length; i += 2) {
      const x1 = cuts[i + 1] + thick;
      const x0 = x1 - (cuts[i + 1] - cuts[i] + thick) * Math.min(1, cover * (1 + 0.16 * sway(seed + row * 0.9)));
      const e: number[] = [];
      const f: number[] = [];
      for (let k = 0; k <= 4; k++) {
        const u = k / 4;
        const h = 0.5 * thick * (0.3 + 0.7 * Math.sqrt(u));
        const dy = 0.12 * gap * sway(seed + 300 + row * 3 + u);
        e.push(x0 + (x1 - x0) * u, y + dy - h);
        f.push(x0 + (x1 - x0) * u, y + dy + h);
      }
      out.push(wound({ a: e, b: f, quick: 0.12 }));
    }
  }
  return out;
}
