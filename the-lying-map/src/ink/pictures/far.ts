// The country beyond the sheet: thin pencil, begun and not finished.
import { along, blob, clamp, ease, leafEdge, mix, smooth, type Pt } from '../curve.ts';
import { press, type Line, type Pen } from '../pen.ts';
import type { Picture } from '../picture.ts';

const PENCIL: Line = { ink: 'graphite', medium: 'pencil', tone: 0.8 };

/**
 * A contour as one finds it with a pencil: in several strokes that overlap a little and do not quite meet, the
 * better part of it gone over once more.
 */
function found(pen: Pen, line: readonly Pt[], strength: number, w = 1.5): void {
  const { r } = pen;
  const n = line.length;
  let from = 0;
  while (from < n - 3) {
    let to = from + Math.max(5, Math.round(n * r.between(0.26, 0.5)));
    if (to > n * 0.86) to = n;
    const dy = r.between(-0.35, 0.35);
    pen.stroke(line.slice(from, to).map(([x, y]): Pt => [x, y + dy]), { ...PENCIL, w, tone: strength, press: press.swell });
    if (to === n) break;
    from = to - Math.round(n * r.between(0.03, 0.08)) - 1;
  }
  const a = Math.floor(n * r.between(0.2, 0.34));
  const b = Math.ceil(n * r.between(0.62, 0.86));
  const dx = r.between(-0.7, 0.7);
  pen.stroke(line.slice(a, b).map(([x, y]): Pt => [x + dx, y - r.between(0.4, 0.6)]), { ...PENCIL, w: w * 0.62, tone: strength * 0.75, press: press.swell });
}

interface Hill {
  x: number;
  wide: number;
  high: number;
  /** where the top stands, 0 left to 1 right */
  top: number;
}

/** A hill hides the ones behind it. Its foot was never drawn. */
function hill(pen: Pen, { x, wide, high, top }: Hill, strength: number): void {
  const { r } = pen;
  const l = x - wide / 2;
  const at = (t: number, v: number): Pt => [l + wide * t, -high * v];
  const saddle = r.between(0.36, 0.62);
  const ridge = smooth([
    at(0, r.between(-0.02, 0.04)), at(top * 0.3, r.between(0.2, 0.34)), at(top * 0.55, r.between(0.52, 0.66)), at(top * 0.8, r.between(0.82, 0.94)), at(top, 1),
    at(mix(top, 1, 0.2), r.between(0.78, 0.9)), at(mix(top, 1, 0.42), saddle + 0.03), at(mix(top, 1, 0.6), saddle * r.between(0.84, 1.02)), at(mix(top, 1, 0.82), r.between(0.12, 0.2)), at(1, r.between(-0.02, 0.02)),
  ]);
  pen.rub([...ridge, at(1, -0.06), at(0, -0.06)]);
  // The far flank, laid in with the side of the lead: slanting strokes that all lean one way and give up half way down
  const start = Math.floor(ridge.length * (0.4 + 0.12 * top));
  const n = Math.round((wide * (1 - top) * 1.05) / pen.least(1.9, 2.6));
  let miss = 0;
  for (let i = 0; i < n; i++) {
    const t = i / n;
    // In bunches, with a breath between them
    if (miss > 0) { miss--; continue; }
    if (r.chance(0.09)) miss = r.whole(1, 2);
    const p = ridge[Math.min(ridge.length - 1, start + Math.floor(t * (ridge.length - start) * 0.94))];
    const h = Math.min(-p[1] * 0.92, high * (0.46 - 0.26 * t) * r.between(0.72, 1.2));
    if (h < 1.6) continue;
    pen.touch(p[0] + 0.4, p[1] + 1.1, p[0] - h * 0.12, p[1] + h * 0.5, p[0] - h * 0.42, p[1] + h, { ...PENCIL, w: 1.05, tone: strength * 0.8, press: press.taper });
  }
  // Folds on the near side
  for (let i = 0; i < 2; i++) {
    const p = ridge[Math.floor(ridge.length * r.between(0.18 + i * 0.12, 0.28 + i * 0.12))];
    const h = -p[1] * r.between(0.3, 0.6);
    pen.stroke([[p[0] + 4, p[1] + 2], [p[0] + 3.4, p[1] + h * 0.5], [p[0] - h * 0.2, p[1] + h]], { ...PENCIL, w: 0.9, tone: strength * 0.6, press: press.taper });
  }
  found(pen, ridge, strength);
}

const hills = (list: Hill[], more?: (pen: Pen) => void): Picture => {
  const left = Math.min(...list.map((h) => h.x - h.wide / 2));
  const right = Math.max(...list.map((h) => h.x + h.wide / 2));
  return {
    box: [left - 7, -Math.max(...list.map((h) => h.high)) - 5, right + 6, 6],
    draw(pen) {
      const { r } = pen;
      list.forEach((h, i) => hill(pen, { ...h, x: h.x + r.between(-3, 3), high: h.high * r.between(0.92, 1.04), top: clamp(h.top + r.between(-0.05, 0.05)) }, 0.55 + (0.4 * i) / Math.max(1, list.length - 1)));
      // The line the drawing was built on, still there
      pen.stroke([[left - 4, 3], [mix(left, right, 0.4), 3.6], [mix(left, right, r.between(0.62, 0.82)), 3]], { ...PENCIL, w: 0.8, tone: 0.4, press: press.taper });
      more?.(pen);
    },
  };
};

/** One tree far off: a scribbled edge, a few strokes of shade, a trunk that hardly touches the ground. */
function farTree(pen: Pen, x: number, y: number, wide: number, high: number, strength: number): void {
  const { r } = pen;
  const tall = high > wide * 1.7;
  const cy = y - high * 0.56;
  const crown = blob(r, x, cy, wide / 2, high * 0.44, { points: tall ? 7 : 9, rough: tall ? 0.06 : 0.14 });
  const { edge } = leafEdge(r, crown, pen.least(tall ? 2.4 : 2.8, 3.4), pen.least(1, 1.5));
  pen.rub(edge);
  pen.hatch(crown, { ink: 'graphite', medium: 'pencil', tone: strength * 0.9, angle: 2.05, gap: 1.35, w: 1, dark: (px, py) => clamp(0.24 + ((px - x) / wide) * 1.2 + ((py - cy) / high) * 0.8) });
  pen.stroke(edge, { ...PENCIL, closed: true, curved: false, w: 1.2, tone: strength, press: press.flat, light: 0.55 });
  pen.stroke([[x, y - high * 0.16], [x + 0.2, y + 0.3]], { ...PENCIL, w: 1.5, tone: strength });
}

/** Trees in a row, thinning out to nothing at both ends. */
function wood(pen: Pen, x0: number, x1: number, y: number, high: number): void {
  const { r } = pen;
  const row: { x: number; wide: number; high: number }[] = [];
  for (let x = x0; x < x1;) {
    const t = (x - x0) / (x1 - x0);
    const grown = 0.4 + 0.6 * ease(0, 0.24, t) * ease(1, 0.66, t);
    const tall = r.chance(0.2);
    const h = high * grown * r.between(0.72, 1) * (tall ? 1.25 : 1);
    const wide = h * (tall ? r.between(0.34, 0.42) : r.between(0.8, 1.1));
    row.push({ x: x + wide / 2, wide, high: h });
    // Towards the ends they stand alone.
    x += wide * r.between(0.62, 0.86) + (grown < 0.8 && r.chance(0.6) ? wide * r.between(0.3, 1.1) : 0);
  }
  const strength = (x: number) => 0.4 + 0.5 * ease(x0, mix(x0, x1, 0.22), x) * ease(x1, mix(x0, x1, 0.66), x);
  // Low ones first: the tall stand in front.
  for (const t of row.slice().sort((a, b) => a.high - b.high)) farTree(pen, t.x, y, t.wide, t.high, strength(t.x));
  // Undergrowth: a scribble that runs along their feet
  const scribble: Pt[] = [];
  const n = Math.round((x1 - x0) / 2.6);
  for (let i = 0; i <= n; i++) scribble.push([mix(x0 + 8, x1 - 14, i / n), y + (i & 1 ? -1.6 : 0.5) * r.between(0.5, 1.1)]);
  pen.stroke(scribble, { ...PENCIL, w: 0.95, tone: 0.7, press: press.swell, weight: (_x, _y, t) => (Math.sin(t * 23 + x0) > 0.7 ? 0 : 1) });
}

const treeline: Picture = {
  box: [-83, -24, 87, 5],
  draw(pen) {
    wood(pen, -78, 78, 0, 16);
    pen.stroke([[-80, 1.8], [-20, 2.4], [82, 1.6]], { ...PENCIL, w: 0.9, tone: 0.5, press: press.swell });
  },
};

/**
 * A summer cloud: puffs set along a dome, every one an arc that curls in under the next, as engravers cut them; long
 * level strokes underneath, where it is flat.
 */
const cloud = (wide: number, high: number, puffs: number): Picture => ({
  box: [-wide / 2 - 8, -high - 8, wide / 2 + 9, 9],
  draw(pen) {
    const { r } = pen;
    const crown = r.between(0.42, 0.6);
    const dome = (t: number): Pt => {
      const u = t < crown ? t / crown : (1 - t) / (1 - crown);
      return [mix(-wide / 2, wide / 2, t), -3 - (high - 6) * Math.pow(Math.sin((clamp(u) * Math.PI) / 2), 0.9)];
    };
    // Small at both ends, large and small in turn between
    const stops: number[] = [0];
    for (let i = 0; i < puffs; i++) stops.push(stops[i] + (i === 0 || i === puffs - 1 ? 0.5 : i & 1 ? r.between(0.9, 1.25) : r.between(0.55, 0.8)));
    for (let i = 0; i <= puffs; i++) stops[i] /= stops[puffs];
    const puff = (a: Pt, b: Pt, out: number, strength: number, w: number) => {
      const dx = b[0] - a[0];
      const dy = b[1] - a[1];
      const at = (t: number, o: number): Pt => [a[0] + dx * t + dy * o, a[1] + dy * t - dx * o];
      // Past its end it curls back into the cloud.
      const arc = smooth([at(0.02, -0.06), at(-0.03, out * 0.5), at(0.24, out), at(0.62, out * 1.04), at(0.97, out * 0.6), at(1.04, out * 0.05), at(0.94, -0.2), at(0.78, -0.24)]);
      pen.stroke(arc, { ...PENCIL, w, tone: strength, press: press.swell });
      if (r.chance(0.6)) pen.stroke(arc.slice(Math.floor(arc.length * 0.3), Math.floor(arc.length * 0.86)).map(([x, y]): Pt => [x + 0.8, y - 0.5]), { ...PENCIL, w: w * 0.6, tone: strength * 0.7, press: press.swell });
      // Shade inside the curl, all slanting the same way
      const size = Math.hypot(dx, dy);
      const n = Math.round((size * 0.4) / pen.least(1.5, 2.2));
      const end = at(0.94, out * 0.42);
      for (let i = 0; i < n; i++) {
        const l = size * r.between(0.2, 0.34) * (1 - i / (n + 2));
        const x = end[0] - i * pen.least(1.5, 2.2);
        const y = end[1] + i * 0.5;
        pen.touch(x, y, x - l * 0.2, y + l * 0.5, x - l * 0.55, y + l, { ...PENCIL, w: 0.95, tone: strength * 0.75, press: press.taper });
      }
    };
    for (let i = 0; i < puffs; i++) {
      // The last ones on the right were only begun.
      const strength = i >= puffs - 1 ? 0.5 : 0.8;
      puff(dome(stops[i]), dome(stops[i + 1]), r.between(0.4, 0.58), strength, 1.35);
    }
    // Two or three puffs that swell out of the middle towards us
    for (let i = 0; i < 2 + (wide > 70 ? 1 : 0); i++) {
      const a = along(dome(0.16 + i * 0.27 + r.between(-0.04, 0.04)), [0, 0], r.between(0.4, 0.62));
      const s = wide * r.between(0.14, 0.22);
      puff(a, [a[0] + s, a[1] + r.between(0, 4)], r.between(0.26, 0.38), 0.6, 1.1);
    }
    for (let i = 0; i < 6; i++) {
      const y = i * 1.7 - 2;
      const a = -wide / 2 + r.between(-6, 10) + i * 5;
      const b = wide / 2 - r.between(-6, 20) - i * 4;
      pen.stroke([[a, y], [mix(a, b, 0.5), y + r.between(-0.6, 0.6)], [b, y]], { ...PENCIL, w: 1.1 - i * 0.08, tone: 0.6, press: i & 1 ? press.taper : press.gather });
    }
  },
});

const birds: Picture = {
  box: [-34, -30, 34, 3],
  draw(pen) {
    const { r } = pen;
    const flock: [number, number, number][] = [[24, -20, 5], [15, -15, 4.6], [15.6, -24, 4], [5, -11, 4.2], [6, -20, 3.4], [-6, -8, 3.6], [-15, -4, 3], [-24, -1, 2.6]];
    for (const [x0, y0, s0] of flock) {
      const x = x0 + r.between(-2, 2);
      const y = y0 + r.between(-1.6, 1.6);
      const s = pen.least(s0, 3);
      // Every bird at another moment of its wingbeat
      const beat = r.between(-0.25, 0.9);
      const tilt = r.between(-0.25, 0.2);
      for (const side of [-1, 1]) pen.touch(x, y, x + side * s * 0.45, y - s * (0.2 + beat * 0.7) + side * tilt * s * 0.4, x + side * s * 1.05, y - s * (beat * 0.45 - 0.1) + side * tilt * s, { ...PENCIL, w: 1.5, tone: 0.9, press: press.taper });
    }
  },
};

/** A tower that nobody has found the way to. */
function tower(pen: Pen, x: number, y: number): void {
  pen.rub([[x, y], [x, y - 12], [x + 4.6, y - 12], [x + 4.6, y]]);
  pen.stroke([[x, y], [x + 0.2, y - 11], [x + 2.4, y - 17], [x + 4.4, y - 11], [x + 4.6, y]], { ...PENCIL, curved: false, w: 1.2, tone: 0.9 });
  pen.stroke([[x - 0.6, y - 11], [x + 5.2, y - 11]], { ...PENCIL, w: 1.1 });
  for (let i = 0; i < 4; i++) pen.stroke([[x + 4.4, y - 10 + i * 2.6], [x + 2.6, y - 8 + i * 2.6]], { ...PENCIL, w: 0.9 });
}

export const far = {
  hills1: hills([{ x: -56, wide: 104, high: 27, top: 0.56 }, { x: 54, wide: 104, high: 34, top: 0.4 }, { x: -6, wide: 118, high: 24, top: 0.62 }]),
  hills2: hills([{ x: -30, wide: 112, high: 38, top: 0.58 }, { x: 44, wide: 116, high: 25, top: 0.34 }], (pen) => {
    tower(pen, 26, -21);
  }),
  hills3: hills([{ x: -48, wide: 84, high: 19, top: 0.42 }, { x: 10, wide: 98, high: 27, top: 0.56 }, { x: 60, wide: 76, high: 14, top: 0.36 }], (pen) => wood(pen, -52, 26, 1, 9)),
  treeline,
  cloud1: cloud(84, 34, 8),
  cloud2: cloud(54, 21, 6),
  birds,
} satisfies Record<string, Picture>;
