/**
 * Places that are taken: pockets of air, and real beans in front of the crowd. Nobody can stand there, so people are counted without them:
 * along the bus only the floor that is free counts, and down a column only the height that is free. So whatever the holes are, how many, one
 * across another or half in the wall: outside of them everybody has as much room as anybody else, and nobody is lost.
 *
 * All of this is about labels: (s, t) of the net, which say who would be seen at a place if there were no holes (`Net`). A hole is a stretch
 * of every column that it crosses. `aside` tells somebody who belongs at (s, t) at which label they stand instead. Pure: no DOM, no Pixi.
 */
export const MAX_HOLES = 24;
/** Numbers of a hole for the shader: x, y, radius, -; -, -, kind, seed. */
export const HOLE = 8;
export const BUBBLE = 1;
export const BEAN = 2;

export interface Bubble {
  x: number;
  y: number;
  r: number;
  /** Any number that stays the same: makes them wobble differently. */
  seed?: number;
}

/** Points of the edge that are looked up in the net, and columns for which the two ends of the stretch are kept, closer at its sides. */
const POINTS = 64;
const SIDES = 49;
/** Columns of the bus in which the free height is measured. */
const COLUMNS = 1024;
/** Nobody has their middle closer to a hole than this, and nobody stands in a gap narrower than that: in cells. */
const KEEP = 0.2;
const SLIT = 0.6;
/** So many cells to the left and to the right of a hole people have to look for their neighbours anew: see `stir`. */
const NEAR = 2;
const FAR = 6;

const COS = Float64Array.from({ length: POINTS }, (_, i) => Math.cos((i / POINTS) * Math.PI * 2));
const SIN = Float64Array.from({ length: POINTS }, (_, i) => Math.sin((i / POINTS) * Math.PI * 2));
/** Where in a hole its columns are, -1 … 1. */
const ACROSS = Float64Array.from({ length: SIDES }, (_, i) => -Math.cos((Math.PI * i) / (SIDES - 1)) * 0.99999);

/** One hole as the labels see it. */
interface Gap {
  mid: number;
  half: number;
  readonly from: Float64Array;
  readonly to: Float64Array;
}

export class Gaps {
  private readonly all: Gap[] = Array.from({ length: MAX_HOLES }, () => ({ mid: 0, half: 0, from: new Float64Array(SIDES), to: new Float64Array(SIDES) }));
  private count = 0;
  /** By column: how much is free up to its left side; and how much people there are pushed about, 0..1. */
  private readonly free = new Float64Array(COLUMNS + 1);
  private readonly stirs = new Float32Array(COLUMNS + 1);
  private slit = 0;
  /** The part of the bus that is free. */
  share = 1;
  /** What is taken of the column that `cross` has looked at last, from the roof down. */
  private readonly from = new Float64Array(MAX_HOLES);
  private readonly to = new Float64Array(MAX_HOLES);

  /**
   * `label` tells who would be seen at a place. `cell` = size of a head; the bus is `cols` × `rows` of them.
   */
  set(holes: Float32Array, count: number, label: (x: number, y: number, o: { s: number; t: number }) => void, cell: number, cols: number, rows: number): void {
    const { free, stirs, all } = this;
    this.count = 0;
    this.share = 1;
    if (count === 0) return;
    this.slit = SLIT / rows;
    const [S, T] = [EDGE_S, EDGE_T];
    const o = { s: 0, t: 0 };
    stirs.fill(0);
    for (let h = 0; h < count; h++) {
      const [x, y, size] = [holes[h * HOLE]!, holes[h * HOLE + 1]!, holes[h * HOLE + 2]!];
      // What is smaller than a head pushes nobody very far.
      const much = Math.min(1, size / cell);
      const r = size + KEEP * cell * much;
      let [lo, hi] = [Infinity, -Infinity];
      for (let i = 0; i < POINTS; i++) {
        label(x + r * COS[i]!, y + r * SIN[i]!, o);
        S[i] = o.s;
        T[i] = o.t;
        lo = Math.min(lo, o.s);
        hi = Math.max(hi, o.s);
      }
      if (!(hi - lo > 1e-9)) continue;
      const g = all[this.count++]!;
      g.mid = (lo + hi) / 2;
      g.half = (hi - lo) / 2;
      g.from.fill(Infinity);
      g.to.fill(-Infinity);
      for (let i = 0, j = POINTS - 1; i < POINTS; j = i++) {
        const [a, b] = S[j]! < S[i]! ? [j, i] : [i, j];
        const [sa, sb] = [S[a]!, S[b]!];
        const k = sb > sa ? (T[b]! - T[a]!) / (sb - sa) : 0;
        for (let q = 0; q < SIDES; q++) {
          const s = g.mid + g.half * ACROSS[q]!;
          if (s < sa || s > sb) continue;
          const t = T[a]! + k * (s - sa);
          if (t < g.from[q]!) g.from[q] = t;
          if (t > g.to[q]!) g.to[q] = t;
        }
      }
      const [near, far] = [NEAR / cols, FAR / cols];
      for (let i = Math.max(0, Math.floor((lo - far) * COLUMNS)); i <= Math.min(COLUMNS, Math.ceil((hi + far) * COLUMNS)); i++) {
        const off = Math.max(lo - i / COLUMNS, i / COLUMNS - hi, 0);
        const k = Math.max(0, Math.min(1, (far - off) / (far - near)));
        stirs[i] = Math.max(stirs[i]!, much * k * k * (3 - 2 * k));
      }
    }
    for (let i = 0; i < COLUMNS; i++) {
      const m = this.cross((i + 0.5) / COLUMNS);
      let left = 1;
      for (let k = 0; k < m; k++) left -= this.to[k]! - this.from[k]!;
      free[i + 1] = free[i]! + Math.max(1e-4, left) / COLUMNS;
    }
    this.share = free[COLUMNS]!;
  }

  /** What is taken of the column at s: fills `from` and `to`, and returns how many stretches there are. */
  private cross(s: number): number {
    const { all, count, from, to, slit } = this;
    let m = 0;
    for (let h = 0; h < count; h++) {
      const g = all[h]!;
      const x = (s - g.mid) / g.half;
      if (x <= -1 || x >= 1) continue;
      const u = (Math.acos(-x) / Math.PI) * (SIDES - 1);
      const i = u >= SIDES - 1 ? SIDES - 2 : u | 0;
      const a = g.from[i]! + (g.from[i + 1]! - g.from[i]!) * (u - i);
      const b = g.to[i]! + (g.to[i + 1]! - g.to[i]!) * (u - i);
      if (!(b > a)) continue;
      let k = m++;
      for (; k > 0 && from[k - 1]! > a; k--) {
        from[k] = from[k - 1]!;
        to[k] = to[k - 1]!;
      }
      from[k] = a;
      to[k] = b;
    }
    // One across the other, or with less than a head between them, or between them and the wall: that is one.
    let q = 0;
    let end = 0;
    for (let k = 0; k < m; k++) {
      const a = from[k]! < end + slit ? end : from[k]!;
      if (q > 0 && a <= to[q - 1]!) end = to[q - 1] = Math.max(to[q - 1]!, to[k]!);
      else {
        from[q] = a;
        end = to[q] = to[k]!;
        q++;
      }
    }
    if (q > 0 && to[q - 1]! > 1 - slit) to[q - 1] = 1;
    return q;
  }

  /** Column to begin with, for people who are asked for one after the other. */
  private last = 0;
  /** At which label somebody stands who belongs at (s, t). */
  aside(s: number, t: number, o: { s: number; t: number }): void {
    o.s = s;
    o.t = t;
    if (this.count === 0) return;
    const { free, from, to } = this;
    const want = s * this.share;
    let i = this.last;
    if (free[i]! > want || free[Math.min(COLUMNS, i + 8)]! < want) {
      let b = COLUMNS;
      i = 0;
      while (b - i > 1) {
        const m = (i + b) >> 1;
        if (free[m]! <= want) i = m;
        else b = m;
      }
    } else while (i < COLUMNS - 1 && free[i + 1]! < want) i++;
    this.last = i;
    o.s = Math.min(1, (i + (want - free[i]!) / (free[i + 1]! - free[i]!)) / COLUMNS);
    const m = this.cross(o.s);
    if (m === 0) return;
    let left = 1;
    for (let k = 0; k < m; k++) left -= to[k]! - from[k]!;
    let at = t * Math.max(0, left);
    for (let k = 0; k < m; k++) if (at >= from[k]!) at += to[k]! - from[k]!;
    o.t = Math.max(0, Math.min(1, at));
  }

  /** Who belongs to a column (the way back for s alone). */
  belongs(s: number): number {
    if (this.count === 0) return s;
    const u = Math.max(0, Math.min(1, s)) * COLUMNS;
    const i = Math.min(COLUMNS - 1, Math.floor(u));
    return (this.free[i]! + (this.free[i + 1]! - this.free[i]!) * (u - i)) / this.share;
  }

  /** How much people at label s have to look for their neighbours anew, 0..1: beside a hole the columns are pushed past each other. */
  stir(s: number): number {
    if (this.count === 0) return 0;
    const u = s * COLUMNS;
    const i = Math.min(COLUMNS - 1, Math.floor(u));
    return this.stirs[i]! + (this.stirs[i + 1]! - this.stirs[i]!) * (u - i);
  }
}
const EDGE_S = new Float64Array(POINTS);
const EDGE_T = new Float64Array(POINTS);
