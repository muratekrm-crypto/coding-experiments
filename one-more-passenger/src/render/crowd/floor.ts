/**
 * The floor of the crowd: a coarse net of 48 × 32 meshes stretched over the inside of the bus. Columns run from roof to floor and are
 * numbered from the left; s counts the floor space between a place and the cab, t the height on its column. That way every
 * mesh knows how many people belong into it, whatever the bus looks like.
 *
 * All of this is done in a flat bus whose rear and front are upright. `bend` turns that into the real one: beside a bulging wall the
 * columns bulge with it, and further inside they are straight again. They follow the wall exactly, or a sliver would be
 * left over with 33 rows in it; but only until it turns into a corner. Corners belong to roof and floor: whoever follows the outline
 * into them folds the net, and people vanish in the fold. Pure: no DOM, no Pixi.
 */
export const COLS = 48;
export const ROWS = 32;
export const NC = COLS + 1;
export const NR = ROWS + 1;
export const NODES = NC * NR;

const FINE = 256;
/** The first and last column are hems: they only fill what a round end leaves over beyond the last people, at most so many cells. */
const HEM = 0.34;
/** How far into the bus one notices a bulging wall, and how far a wall may bulge: parts of its length. Their ratio keeps the net from folding. */
const FADE = 0.4;
const BULGE = 0.1;
/** Where the outline leans more than this (dx/dy) the wall ends and the corner begins. In a bus that would fold that is earlier. */
const LEAN = 0.35;
/** Every triangle of the net has at least this part of the room its people should have. */
const LEAST = 0.3;

export class Floor {
  /** By column: place in the flat bus, roof, floor, their slopes (dy/dx), and s. */
  readonly x = new Float64Array(NC);
  readonly top = new Float64Array(NC);
  readonly bot = new Float64Array(NC);
  readonly slopeT = new Float64Array(NC);
  readonly slopeB = new Float64Array(NC);
  readonly s = new Float64Array(NC);
  /** Part of the floor to the left of each column: s, counted from the left whichever side the cab is on. */
  readonly left = new Float64Array(NC);
  /** By node (row * NC + column): where it lies in the real bus when nothing moves. */
  readonly rx = new Float64Array(NODES);
  readonly ry = new Float64Array(NODES);
  /** Ends of the flat bus. */
  lo = 0;
  hi = 1;
  /** Box round the real one. */
  readonly box = { x0: 0, y0: 0, x1: 1, y1: 1 };
  area = 1;
  /** Sides of a box with as much room as the bus: of its length, and as high as it is on the average. */
  wide = 1;
  high = 1;

  private readonly ft = new Float64Array(FINE);
  private readonly fb = new Float64Array(FINE);
  /** The walls: how far off the upright, by height. */
  private readonly wallL = new Float64Array(FINE);
  private readonly wallR = new Float64Array(FINE);
  /** Where they would stand if they were upright. */
  private rear = 0;
  private front = 1;
  private flat = new Float64Array(512);

  /**
   * `outline`: x, y, … of any smooth closed line that every vertical line meets twice (walls may bulge), for `n` people. `door` = the
   * side they come from.
   */
  set(outline: ArrayLike<number>, n: number, door: 'left' | 'right' = 'left'): void {
    // With upright walls (`lean` = 0) nothing can fold: every column stands to the right of the one before. As a dent comes and goes the
    // walls get upright little by little, and lean again: nobody jumps.
    this.lean = Math.min(LEAN, this.lean * 1.05 + 0.004);
    for (let i = 0; ; i++) {
      this.stretch(outline, n, door, this.lean);
      if (this.roomy() || this.lean === 0) return;
      this.lean = i < 12 ? this.lean * 0.88 : 0;
    }
  }
  private lean = LEAN;

  /** Room in each triangle at rest, twice its area: two by two, by the node at the upper left. */
  readonly room = new Float64Array(NODES * 2);

  /** Measures all triangles. Has every one enough room? */
  private roomy(): boolean {
    const { rx, ry, s, room } = this;
    let good = true;
    for (let i = 1; i < COLS - 1; i++) {
      const least = (LEAST * Math.abs(s[i + 1]! - s[i]!) * this.area) / ROWS;
      for (let j = 0, o = i; j < ROWS; j++, o += NC) {
        const d = o + NC;
        const ex = rx[o + 1]! - rx[d]!;
        const ey = ry[o + 1]! - ry[d]!;
        const a = (room[o * 2] = (rx[o]! - rx[d]!) * ey - ex * (ry[o]! - ry[d]!));
        const b = (room[o * 2 + 1] = ex * (ry[d + 1]! - ry[d]!) - (rx[d + 1]! - rx[d]!) * ey);
        if (a < least || b < least) good = false;
      }
    }
    return good;
  }

  private stretch(outline: ArrayLike<number>, n: number, door: 'left' | 'right', lean: number): void {
    const m = outline.length >> 1;
    const { ft, fb, x, top, bot, s, box } = this;
    let [x0, x1, y0, y1, twice] = [Infinity, -Infinity, Infinity, -Infinity, 0];
    for (let i = 0, j = m - 1; i < m; j = i++) {
      const v = outline[i * 2]!;
      const w = outline[i * 2 + 1]!;
      if (v < x0) x0 = v;
      if (v > x1) x1 = v;
      if (w < y0) y0 = w;
      if (w > y1) y1 = w;
      twice += outline[j * 2]! * w - v * outline[j * 2 + 1]!;
    }
    box.x0 = x0, box.x1 = x1, box.y0 = y0, box.y1 = y1;
    const cell = Math.sqrt(Math.abs(twice) / 2 / n);

    this.rear = x0;
    this.front = x1;
    this.wall(this.wallL, outline, m, -1, x0, lean);
    this.wall(this.wallR, outline, m, 1, x1, lean);
    if (this.flat.length < m) this.flat = new Float64Array(m * 2);
    const { flat } = this;
    let [lo, hi] = [Infinity, -Infinity];
    for (let i = 0; i < m; i++) {
      const v = (flat[i] = this.unbend(outline[i * 2]!, outline[i * 2 + 1]!));
      if (v < lo) lo = v;
      if (v > hi) hi = v;
    }

    // Roof and floor of the flat bus.
    const step = Math.max(1e-6, (hi - lo) / FINE);
    ft.fill(Infinity);
    fb.fill(-Infinity);
    for (let i = 0, j = m - 1; i < m; j = i++) {
      let ax = flat[j]!, ay = outline[j * 2 + 1]!, bx = flat[i]!, by = outline[i * 2 + 1]!;
      if (ax > bx) [ax, ay, bx, by] = [bx, by, ax, ay];
      const from = Math.max(0, Math.ceil((ax - lo) / step - 0.5));
      const to = Math.min(FINE - 1, Math.floor((bx - lo) / step - 0.5));
      const k = (by - ay) / (bx - ax || 1);
      for (let c = from; c <= to; c++) {
        const y = ay + (lo + (c + 0.5) * step - ax) * k;
        if (y < ft[c]!) ft[c] = y;
        if (y > fb[c]!) fb[c] = y;
      }
    }
    let c0 = 0;
    let c1 = FINE - 1;
    while (c0 < c1 && !(fb[c0]! > ft[c0]!)) c0++;
    while (c1 > c0 && !(fb[c1]! > ft[c1]!)) c1--;
    // Where the last people stand: a third of a cell from the end if that is round, at the wall if it is straight.
    const tall = Math.max(fb[(c0 + c1) >> 1]! - ft[(c0 + c1) >> 1]!, 1e-6);
    const hem = Math.min(cell * HEM, (hi - lo) * 0.05);
    const from = lo + 0.02 * step + hem * Math.max(0, 1 - (fb[c0]! - ft[c0]!) / tall);
    const to = hi - 0.02 * step - hem * Math.max(0, 1 - (fb[c1]! - ft[c1]!) / tall);

    const at = (f: Float64Array, v: number): number => {
      const u = Math.max(c0, Math.min(c1, (v - lo) / step - 0.5));
      const i = Math.min(c1 - 1, Math.floor(u));
      return i < c0 ? f[c0]! : f[i]! + (f[i + 1]! - f[i]!) * (u - i);
    };
    // More columns at the ends, where the wall may be round.
    for (let i = 1; i < COLS; i++) {
      const u = (i - 1) / (COLS - 2);
      x[i] = from + (to - from) * (u - 0.78 * Math.sin(u * Math.PI * 2) / (Math.PI * 2));
      top[i] = at(ft, x[i]!);
      bot[i] = at(fb, x[i]!);
    }
    let sum = 0;
    s[1] = 0;
    for (let i = 2; i < COLS; i++) s[i] = sum += ((bot[i]! - top[i]! + bot[i - 1]! - top[i - 1]!) / 2) * (x[i]! - x[i - 1]!);
    this.area = sum;
    for (let i = 1; i < COLS; i++) {
      this.left[i] = s[i]! / sum;
      s[i] = door === 'left' ? 1 - this.left[i]! : this.left[i]!;
      const a = Math.max(1, i - 1);
      const b = Math.min(COLS - 1, i + 1);
      this.slopeT[i] = (top[b]! - top[a]!) / (x[b]! - x[a]!);
      this.slopeB[i] = (bot[b]! - bot[a]!) / (x[b]! - x[a]!);
    }
    // The hems know what their neighbours know.
    for (const [h, i, end] of [[0, 1, lo], [COLS, COLS - 1, hi]] as const) {
      for (const f of [top, bot, s, this.left, this.slopeT, this.slopeB]) f[h] = f[i]!;
      x[h] = end;
    }
    this.wide = x[COLS - 1]! - x[1]!;
    this.high = sum / this.wide;
    this.lo = lo;
    this.hi = hi;
    const { rx, ry } = this;
    for (let j = 0, o = 0; j < NR; j++) for (let i = 0; i < NC; i++, o++) {
      ry[o] = top[i]! + ((bot[i]! - top[i]!) * j) / ROWS;
      rx[o] = x[i]! + this.bend(x[i]!, ry[o]!);
    }
  }

  /** One side of the outline from its middle up and down to the corners, and straight on from there. */
  private wall(out: Float64Array, outline: ArrayLike<number>, m: number, side: -1 | 1, end: number, steepest: number): void {
    const { x0, x1, y0, y1 } = this.box;
    const step = (y1 - y0) / (FINE - 1) || 1;
    out.fill(Infinity);
    for (let i = 0, j = m - 1; i < m; j = i++) {
      let ax = outline[j * 2]!, ay = outline[j * 2 + 1]!, bx = outline[i * 2]!, by = outline[i * 2 + 1]!;
      if (ay > by) [ax, ay, bx, by] = [bx, by, ax, ay];
      const k = (bx - ax) / (by - ay || 1);
      for (let c = Math.max(0, Math.ceil((ay - y0) / step)); c <= Math.min(FINE - 1, Math.floor((by - y0) / step)); c++) {
        out[c] = Math.min(out[c]!, (end - ax - (y0 + c * step - ay) * k) * side);
      }
    }
    const most = (x1 - x0) * BULGE;
    const mid = FINE >> 1;
    out[mid] = -side * Math.min(most, out[mid]!);
    for (const go of [-1, 1]) {
      let lean = 0;
      let wall = true;
      for (let c = mid + go; c >= 0 && c < FINE; c += go) {
        const before = out[c - go]!;
        const v = (-side * out[c]! - before) / step;
        if (wall && Math.abs(v) <= steepest && out[c]! <= most) lean = v;
        else {
          // The corner: what lean there was dies away.
          wall = false;
          lean *= 0.94;
        }
        out[c] = before + lean * step;
      }
    }
  }

  private off(wall: Float64Array, y: number): number {
    const { y0, y1 } = this.box;
    const u = Math.max(0, Math.min(FINE - 1.001, ((y - y0) / (y1 - y0 || 1)) * (FINE - 1)));
    const i = Math.floor(u);
    return wall[i]! + (wall[i + 1]! - wall[i]!) * (u - i);
  }

  /** What to add to x in the flat bus to get to the real one, at height y. */
  bend(x: number, y: number): number {
    const { box, wallL, wallR } = this;
    const far = (box.x1 - box.x0) * FADE;
    const l = (x - this.rear) / far;
    const r = (this.front - x) / far;
    if (l >= 1 && r >= 1) return 0;
    let d = 0;
    if (l < 1) d += this.off(wallL, y) * (l <= 0 ? 1 : 1 - l * l * (3 - 2 * l));
    if (r < 1) d += this.off(wallR, y) * (r <= 0 ? 1 : 1 - r * r * (3 - 2 * r));
    return d;
  }

  /** The way back: from x in the real bus to the flat one. */
  unbend(x: number, y: number): number {
    let v = x;
    for (let i = 0; i < 24; i++) {
      const w = x - this.bend(v, y);
      if (Math.abs(w - v) < 1e-7) return w;
      v = w;
    }
    return v;
  }

  /** Column of a place in the flat bus, as a fraction. */
  column(v: number): number {
    const { x } = this;
    if (v <= x[1]!) return 1;
    if (v >= x[COLS - 1]!) return COLS - 1;
    let a = 1;
    let b = COLS - 1;
    while (b - a > 1) {
      const m = (a + b) >> 1;
      if (x[m]! <= v) a = m;
      else b = m;
    }
    return a + (v - x[a]!) / (x[b]! - x[a]!);
  }

  roofAt(c: number): number {
    const i = Math.min(COLS - 1, Math.floor(c));
    return this.top[i]! + (this.top[i + 1]! - this.top[i]!) * (c - i);
  }
  floorAt(c: number): number {
    const i = Math.min(COLS - 1, Math.floor(c));
    return this.bot[i]! + (this.bot[i + 1]! - this.bot[i]!) * (c - i);
  }
}
