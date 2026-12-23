/**
 * Who belongs together. Those who come one after the other often do: a football team, a wedding, a ferry full of commuters. In
 * the bus they stay one soft bundle, squeezed by the bundles around it just as each of them is squeezed by neighbours. So a crowd
 * seen from afar looks like what it is made of: rounded bodies with dark lines between them, light from above, and now and then a
 * face, held up in caps as in a stadium. Every bundle is as large as the crowd was when it came: eight people, or eight thousand.
 *
 * The map of the bundles is a table; its rows are heights in the bus, its columns the logarithm of a person's number.
 * Pure: no DOM, no Pixi.
 */
import { dice, heightBits } from './order.ts';

/** Four doublings of the crowd across, then it begins again: sixteen times as large, so nobody will notice. */
export const TEAMS_W = 1024;
export const TEAMS_H = 256;
/** Colours of caps a team may choose from. */
export const COLORS = 5;
/** Two more kinds of heads: dark hair, and everybody else, as they are. */
export const DARK = COLORS;
export const LOOSE = COLORS + 1;
const TEAMS = 128;
/** They are wider than high when they come, and get narrower as more come behind them. */
const WIDE = 1.5;
/** Distances to the edge are kept in steps of 1/6 of a row. */
const EDGE = 6;

/** What person k has to do with their team. Shares are out of 256. */
export interface Team {
  /** Colours: of most, and of some. */
  a: number;
  b: number;
  /** Share of those who wear any of it; of `b` among them; of dark heads (seams, shade, pupils) and of white caps (gloss, eyes) before that. */
  sure: number;
  second: number;
  dark: number;
  gloss: number;
}

let made: Uint8Array | null = null;
/** RGBA per place: number of the team (its colour is that modulo COLORS), way to the edge, and where in the team (128 = middle, 80 = a radius). */
export function teams(): Uint8Array {
  if (made) return made;
  const [W, H] = [TEAMS_W, TEAMS_H];
  const x: number[] = [], y: number[] = [], w: number[] = [];
  for (let i = 0; i < TEAMS; i++) {
    const d = dice(i * 7 + 11);
    x.push((((i * 0.7548776662466927) % 1) * W));
    y.push(((i * 0.5698402909980532) % 1) * H);
    // Some are a wedding, some only a family.
    w.push(((d & 255) / 255) ** 2 * 330);
  }
  const apart = (a: number): number => (a - W * Math.round(a / W)) / WIDE;
  // Room for everybody: move each to the middle of what is nearest to them, a few times.
  const step = 4;
  const [sx, sy, sn] = [new Float64Array(TEAMS), new Float64Array(TEAMS), new Float64Array(TEAMS)];
  for (let round = 0; round < 7; round++) {
    sx.fill(0), sy.fill(0), sn.fill(0);
    for (let v = step / 2; v < H; v += step) for (let u = step / 2; u < W; u += step) {
      let best = Infinity;
      let me = 0;
      for (let i = 0; i < TEAMS; i++) {
        const dy = v - y[i]!;
        if (dy > 60 || dy < -60) continue;
        const dx = apart(u - x[i]!);
        const f = dx * dx + dy * dy - w[i]!;
        if (f < best) [best, me] = [f, i];
      }
      sx[me]! += apart(u - x[me]!);
      sy[me]! += v - y[me]!;
      sn[me]!++;
    }
    for (let i = 0; i < TEAMS; i++) if (sn[i]! > 0) {
      x[i] = (x[i]! + (sx[i]! / sn[i]!) * WIDE + W) % W;
      y[i]! += sy[i]! / sn[i]!;
    }
  }
  // Neighbours wear different colours.
  const number = new Int32Array(TEAMS).fill(-1);
  const used = new Int32Array(COLORS);
  const order = x.map((_, i) => i).sort((a, b) => x[a]! - x[b]!);
  for (const i of order) {
    const cost = [0, 0, 0, 0, 0];
    for (let j = 0; j < TEAMS; j++) {
      if (j === i || number[j]! < 0) continue;
      const d = Math.hypot(apart(x[i]! - x[j]!), y[i]! - y[j]!);
      if (d < 64) cost[number[j]! % COLORS]! += d < 48 ? 100 : 10;
    }
    let c = 0;
    for (let q = 0; q < COLORS; q++) if (cost[q]! + used[q]! * 0.6 < cost[c]! + used[c]! * 0.6) c = q;
    number[i] = used[c]!++ * COLORS + c;
  }
  const out = new Uint8Array(W * H * 4);
  const near: number[] = [];
  const clamp = (v: number): number => (v < 0 ? 0 : v > 255 ? 255 : Math.round(v));
  for (let v = 0; v < H; v += 8) for (let u = 0; u < W; u += 8) {
    // Who may be met in these 8 × 8 places.
    near.length = 0;
    for (let i = 0; i < TEAMS; i++) if (Math.abs(y[i]! - v - 4) < 66 && Math.abs(apart(x[i]! - u - 4)) < 66) near.push(i);
    for (let b = v; b < v + 8; b++) for (let a = u; a < u + 8; a++) {
      let best = Infinity;
      let me = 0;
      // The lines between them are not ruled.
      const qx = a + 0.5 + 1.6 * Math.sin(b * 0.17 + 1) + 0.9 * Math.sin(b * 0.41);
      const qy = b + 0.5 + 1.6 * Math.sin((a * Math.PI * 2 * 27) / W) + 0.9 * Math.sin((a * Math.PI * 2 * 61) / W);
      for (const i of near) {
        const dx = apart(qx - x[i]!);
        const dy = qy - y[i]!;
        const f = dx * dx + dy * dy - w[i]!;
        if (f < best) [best, me] = [f, i];
      }
      const mx = apart(qx - x[me]!);
      const my = qy - y[me]!;
      // Roof and floor press like anybody else.
      let edge = Math.min(40, b + 2, H - b + 1);
      for (const i of near) {
        if (i === me) continue;
        const dx = apart(qx - x[i]!);
        const dy = qy - y[i]!;
        const d = (dx * dx + dy * dy - w[i]! - best) / (2 * Math.hypot(dx - mx, dy - my));
        const h = Math.max(9 - Math.abs(edge - d), 0) / 9;
        edge = Math.min(edge, d) - h * h * 9 * 0.25;
      }
      const r = Math.sqrt((W * H) / WIDE / TEAMS / Math.PI + w[me]! * 0.45);
      const o = (b * W + a) * 4;
      out[o] = number[me]!;
      out[o + 1] = clamp(edge * EDGE);
      out[o + 2] = clamp(128 + (mx / r) * 80);
      out[o + 3] = clamp(128 + (my / r) * 80);
    }
  }
  return (made = out);
}

/** A number that grows by 256 each time the crowd doubles. Exact on both sides. */
export function ageOf(k: number): number {
  const v = k + 64;
  const e = 31 - Math.clz32(v);
  return e * 256 + (e >= 8 ? (v >>> (e - 8)) & 255 : (v << (8 - e)) & 255);
}

const cut = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);

/** The team of person k. `d` = their dice (see `rowOf`). Whole numbers only, as in the shader (`teamOf`). */
export function teamOf(k: number, d: number, t: Team): Team {
  const map = teams();
  const age = ageOf(k);
  // Nobody stands exactly in line at the edge either.
  const u = (age + ((d >>> 8) & 1)) & (TEAMS_W - 1);
  const v = Math.min((heightBits(k) >>> 24) + ((d >>> 10) & 1), TEAMS_H - 1);
  const o = (v * TEAMS_W + u) * 4;
  const id = map[o]!;
  const edge = map[o + 1]!;
  const x = map[o + 2]! - 128;
  const y = map[o + 3]! - 128;
  const g = dice(id + 977);
  // Eight people are only friends; from a few thousand on one sees the shape of a team.
  const level = cut((age >> 8) - 8, 0, 6);
  const style = (g >>> 8) & 7;
  t.a = id % COLORS;
  t.b = (t.a + 1 + ((g >>> 4) & 3)) % COLORS;
  t.sure = 186 + level * 10;
  t.second = style === 7 ? (((y + 128) >> 4) & 1) * 256 : style === 4 ? (((x + y + 256) >> 4) & 1) * 256 : style === 5 ? ((edge >> 5) & 1) * 256 : style === 6 ? 110 : 12;
  const shade = cut(((x * 2 + y * 3) >> 1) - 66, 0, 120);
  const seam = edge < 9 ? 244 : edge < 14 ? 90 : 0;
  t.dark = (((seam > shade ? seam : shade) * level * level) / 36) | 0;
  t.gloss = (x + 36) * (x + 36) + (y + 40) * (y + 40) * 2 < 200 && level > 3 ? 190 : 0;
  if (style < 3 && level > 4) {
    // Caps up: a face, with a cap of its own.
    const ex = (x < 0 ? -x : x) - 29;
    const yy = (y + 4) * (y + 4);
    const e = ex * ex + yy;
    const px = x - (x < 0 ? -29 : 29) - ((g >>> 12) & 15) + 7;
    const m = x * x + (y - 16) * (y - 16);
    const brim = y + 34 - ((x * x) / 160 | 0);
    if (t.a === 4) t.a = t.b === 3 ? 1 : 3;
    t.second = brim < 0 ? 256 : 0;
    t.gloss = e < 480 ? 250 : 0;
    if (px * px + yy < 130 || (e >= 480 && e < 700) || (m > 900 && m < 1500 && y > 30) || (brim >= 0 && brim < 5 && e >= 480)) t.dark = 250;
    else if (e < 480) t.dark = 0;
  }
  return t;
}
