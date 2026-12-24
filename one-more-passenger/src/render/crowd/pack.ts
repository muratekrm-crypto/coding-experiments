/**
 * People shoulder to shoulder: who has a seat of their own in this frame, and a table that says who is near a place. With it a pixel need not
 * know anything about the order of the crowd, only look at those few and take the nearest. So a face is always a face, whatever a bubble or a
 * dent has done to the rows. And beside holes, where the rows have been pushed past each other, those who stand too close move apart a little.
 * Pure: no DOM, no Pixi.
 */
import { HOLE } from './holes.ts';

/** So many people may have a seat at once: more heads than this do not fit on a screen, unless they are dots. */
export const MOST = 16384;
/** Numbers of a seat: x, y, size of the cell, and how freely they stand (for the shader: who it is). */
export const SEAT = 4;
/** The table: this wide, and up to so many rows. Numbers of a field: the first seat of the three fields round it in this row, and how many there are; which holes are near; -. */
export const TABLE = 256;
export const TABLE_ROWS = 256;
/** Nobody is closer to a neighbour than this (cells), as far as it can be helped, and to a wall or a hole. */
const ELBOWS = 0.9;
export const KEEP = 0.42;
/** So often they make room for each other in a frame. */
const ROUNDS = 2;
/** Numbers about the wall next to somebody: where they were told to stand, how far it is from there to roof, floor and ends, the slopes. */
export const NOTE = 8;

export class Pack {
  /** Who sits here, in the order of their numbers, and how many there are. */
  readonly who = new Int32Array(MOST);
  count = 0;
  readonly x = new Float64Array(MOST);
  readonly y = new Float64Array(MOST);
  readonly size = new Float64Array(MOST);
  /** How far they may be moved to get out of each other's way, 0..1, and by whom the wall was looked up (`notes`). */
  readonly stir = new Float64Array(MOST);
  readonly walled = new Uint8Array(MOST);
  readonly notes = new Float64Array(MOST * NOTE);
  /** Seat by seat for the shader, field by field; and the table. */
  readonly sorted = new Float32Array(MOST * SEAT);
  readonly table = new Float32Array(TABLE * TABLE_ROWS * 4);
  /** Corner of the table, size of a field, fields in a row and rows. */
  left = 0;
  top = 0;
  pitch = 1;
  wide = 1;
  high = 1;

  private readonly head = new Int32Array(TABLE * TABLE_ROWS + 1);
  private readonly next = new Int32Array(MOST);
  /** Fields where somebody may have to be moved: in them, or in one that they look into. */
  private readonly hot = new Uint8Array(TABLE * TABLE_ROWS + 1);
  private readonly dx = new Float64Array(MOST);
  private readonly dy = new Float64Array(MOST);

  /** The table lies over this part of the bus. */
  over(x0: number, y0: number, x1: number, y1: number, cell: number): void {
    let g = cell;
    // Two fields more on every side, so that nobody has to ask where it ends.
    while ((Math.ceil((x1 - x0) / g) + 4) * (Math.ceil((y1 - y0) / g) + 4) > TABLE * TABLE_ROWS) g *= 1.1;
    this.pitch = g;
    this.left = x0 - 2 * g;
    this.top = y0 - 2 * g;
    this.wide = Math.ceil((x1 - x0) / g) + 4;
    this.high = Math.ceil((y1 - y0) / g) + 4;
  }
  private field(x: number, y: number): number {
    const i = Math.max(1, Math.min(this.wide - 2, ((x - this.left) / this.pitch) | 0));
    const j = Math.max(1, Math.min(this.high - 2, ((y - this.top) / this.pitch) | 0));
    return j * this.wide + i;
  }

  /** Those who have been pushed about make room for each other, and keep off holes and walls. */
  settle(holes: Float32Array, holeCount: number, cell: number): void {
    const { count, x, y, stir, walled, notes, head, next, hot, dx, dy, wide } = this;
    let busy = false;
    for (let i = 0; i < count && !busy; i++) busy = stir[i]! > 0;
    if (!busy) return;
    head.fill(-1, 0, wide * this.high);
    hot.fill(0, 0, wide * this.high);
    for (let i = 0; i < count; i++) {
      const c = this.field(x[i]!, y[i]!);
      next[i] = head[c]!;
      head[c] = i;
      if (stir[i]! > 0) hot[c] = hot[c - 1] = hot[c - wide - 1] = hot[c - wide] = hot[c - wide + 1] = 1;
    }
    const D = ELBOWS * cell;
    const DD = D * D;
    const fields = wide * (this.high - 1) - 1;
    for (let round = 0; round < ROUNDS; round++) {
      dx.fill(0, 0, count);
      dy.fill(0, 0, count);
      // Every two of them once: those further on in the same field, and all in the four fields that come after it.
      for (let c = wide; c < fields; c++) if (hot[c]) for (let i = head[c]!; i >= 0; i = next[i]!) {
        const a = x[i]!;
        const b = y[i]!;
        const calm = stir[i]! <= 0;
        for (let f = 0; f < 5; f++) for (let k = f === 0 ? next[i]! : head[f === 1 ? c + 1 : c + wide + f - 3]!; k >= 0; k = next[k]!) {
          const ex = a - x[k]!;
          const ey = b - y[k]!;
          const l2 = ex * ex + ey * ey;
          if (l2 >= DD || (calm && stir[k]! <= 0)) continue;
          const l = Math.sqrt(l2) + 1e-9;
          const push = ((D - l) / l) * 0.5;
          dx[i]! += ex * push;
          dy[i]! += ey * push;
          dx[k]! -= ex * push;
          dy[k]! -= ey * push;
        }
      }
      for (let i = 0; i < count; i++) {
        const w = stir[i]!;
        if (w <= 0) continue;
        let a = x[i]! + dx[i]! * w;
        let b = y[i]! + dy[i]! * w;
        for (let h = 0; h < holeCount; h++) {
          const r = holes[h * HOLE + 2]!;
          const ex = a - holes[h * HOLE]!;
          const ey = b - holes[h * HOLE + 1]!;
          const off = r + KEEP * cell * Math.min(1, r / cell);
          const l2 = ex * ex + ey * ey;
          if (l2 >= off * off) continue;
          const l = Math.sqrt(l2) + 1e-9;
          a += (ex / l) * (off - l);
          b += (ey / l) * (off - l);
        }
        if (walled[i]) {
          const o = i * NOTE;
          const e = KEEP * cell * w;
          const [st, sb] = [notes[o + 6]!, notes[o + 7]!];
          const [ct, cb] = [1 / Math.sqrt(1 + st * st), 1 / Math.sqrt(1 + sb * sb)];
          let u = a - notes[o]!;
          let v = b - notes[o + 1]!;
          let lack = e - notes[o + 2]! - (v - u * st) * ct;
          if (lack > 0) (u -= lack * ct * st), (v += lack * ct);
          lack = e - notes[o + 3]! + (v - u * sb) * cb;
          if (lack > 0) (u += lack * cb * sb), (v -= lack * cb);
          u = Math.max(e - notes[o + 4]!, Math.min(notes[o + 5]! - e, u));
          a = notes[o]! + u;
          b = notes[o + 1]! + v;
        }
        x[i] = a;
        y[i] = b;
      }
    }
  }

  /** Fills `sorted` and `table`. */
  list(holes: Float32Array, holeCount: number): void {
    const { count, who, x, y, size, head, sorted, table, wide, high, next, pitch, left, top } = this;
    const fields = wide * high;
    head.fill(0, 0, fields + 1);
    for (let i = 0; i < count; i++) head[(next[i] = this.field(x[i]!, y[i]!))]!++;
    for (let f = 0, sum = 0; f <= fields; f++) {
      const c = head[f]!;
      head[f] = sum;
      sum += c;
    }
    for (let i = 0; i < count; i++) {
      const o = head[next[i]!]!++ * SEAT;
      sorted[o] = x[i]!;
      sorted[o + 1] = y[i]!;
      sorted[o + 2] = size[i]!;
      sorted[o + 3] = who[i]!;
    }
    // Now `head` is where each field ends, and the one before it where it begins.
    for (let f = 0, o = 0; f < fields; f++, o += 4) {
      const from = f >= 2 ? head[f - 2]! : 0;
      table[o] = from;
      table[o + 1] = head[Math.min(fields - 1, f + 1)]! - from;
      table[o + 2] = 0;
    }
    for (let h = 0; h < holeCount; h++) {
      const [hx, hy] = [holes[h * HOLE]!, holes[h * HOLE + 1]!];
      const r = holes[h * HOLE + 2]! + 2.2 * pitch;
      const j0 = Math.max(0, Math.floor((hy - r - top) / pitch));
      const j1 = Math.min(high - 1, Math.floor((hy + r - top) / pitch));
      for (let j = j0; j <= j1; j++) {
        const v = Math.max(0, Math.abs(top + (j + 0.5) * pitch - hy) - pitch / 2);
        const u = Math.sqrt(Math.max(0, r * r - v * v));
        const i1 = Math.min(wide - 1, Math.floor((hx + u - left) / pitch));
        for (let i = Math.max(0, Math.floor((hx - u - left) / pitch)); i <= i1; i++) table[(j * wide + i) * 4 + 2]! += 2 ** h;
      }
    }
  }

  /** Goes to the field of a place. Then `first` and `length` say which part of `sorted` lies round it, for `row` = 0, 1, 2. */
  private at = 0;
  go(x: number, y: number): void {
    this.at = this.field(x, y);
  }
  first(row: number): number {
    return this.table[(this.at + (row - 1) * this.wide) * 4]!;
  }
  length(row: number): number {
    return this.table[(this.at + (row - 1) * this.wide) * 4 + 1]!;
  }

  /** The seat of person k, or -1. */
  find(k: number): number {
    const { who, count } = this;
    if (k < count && who[k] === k) return k;
    let [a, b] = [0, count - 1];
    while (a <= b) {
      const m = (a + b) >> 1;
      if (who[m]! === k) return m;
      if (who[m]! < k) a = m + 1;
      else b = m - 1;
    }
    return -1;
  }
}
