// Curves through a few knots, the way a hand would take them.
//
// Letters are written down as short lists of knots. What makes them look written and not constructed is the curve
// between the knots: this is John Hobby's method (from METAFONT), which chooses the direction at every knot so that the
// bend changes as little as it can.

export interface Knot {
  x: number;
  y: number;
  /** direction of travel in radians, when the letter insists on one; at a corner, the direction of arrival */
  dir?: number;
  /** width of the line here, when the letter insists on one */
  w?: number;
  /** the pen stops and turns: no curve runs through this knot */
  sharp?: boolean;
  /** the pen hardly touches here, whichever way it goes */
  light?: boolean;
}

const RAD = Math.PI / 180;
const parsed = new Map<string, Knot[][]>();

/**
 * Reads knots from text: `x,y` then, as needed, `@direction` in degrees (0 right, 90 up), `/width`, `!` for a corner and
 * `~` for a light touch.
 * A bar lifts the pen. y points up, as in every drawing of letters.
 */
export function knotsOf(text: string): Knot[][] {
  let lines = parsed.get(text);
  if (!lines) {
    lines = text.split('|').map((line) => line.trim().split(/\s+/).map(knot));
    parsed.set(text, lines);
  }
  return lines;
}

// Numbers worked out on the way may come as 1.7e-15.
const KNOT = /^(-?[\d.]+(?:e-?\d+)?),(-?[\d.]+(?:e-?\d+)?)(?:@(-?[\d.]+(?:e-?\d+)?))?(?:\/([\d.]+))?(!)?(~)?$/;

function knot(text: string): Knot {
  const m = KNOT.exec(text);
  if (!m) throw new Error(`not a knot: "${text}"`);
  const k: Knot = { x: +m[1], y: +m[2] };
  if (m[3] !== undefined) k.dir = +m[3] * RAD;
  if (m[4] !== undefined) k.w = +m[4];
  if (m[5]) k.sharp = true;
  if (m[6]) k.light = true;
  return k;
}

/** A curve worked out: points close enough to be joined by straight lines. */
export interface Track {
  x: number[];
  y: number[];
  /** width where knots asked for one, eased from knot to knot; NaN where none did */
  w: number[];
  /** indices where the pen turned on the spot, first and last point included */
  turns: number[];
  /** index of each knot */
  at: number[];
}

/** `fine` is how many units one step may be long. */
export function track(knots: readonly Knot[], fine = 3): Track {
  const at = [0];
  const out: Track = { x: [knots[0].x], y: [knots[0].y], w: [], turns: [0], at };
  let from = 0;
  for (let i = 1; i < knots.length; i++) {
    if (i < knots.length - 1 && !knots[i].sharp) continue;
    piece(knots, from, i, fine, out, at);
    out.turns.push(out.x.length - 1);
    from = i;
  }
  widths(knots, at, out);
  return out;
}

/** One stretch without corners. It is cut again wherever a direction is given: that knot is settled already. */
function piece(knots: readonly Knot[], from: number, to: number, fine: number, out: Track, at: number[]): void {
  let start = from;
  for (let i = from + 1; i <= to; i++) {
    if (i < to && knots[i].dir === undefined) continue;
    bow(knots, start, i, fine, out, at);
    start = i;
  }
}

/** `a` brought into -180 to 180 degrees */
const turn = (a: number) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));

function bow(knots: readonly Knot[], from: number, to: number, fine: number, out: Track, at: number[]): void {
  const n = to - from;
  const d: number[] = [];
  const angle: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = knots[from + i];
    const b = knots[from + i + 1];
    d.push(Math.max(1e-6, Math.hypot(b.x - a.x, b.y - a.y)));
    angle.push(Math.atan2(b.y - a.y, b.x - a.x));
  }
  const psi = [0];
  for (let i = 1; i < n; i++) psi.push(turn(angle[i] - angle[i - 1]));
  psi.push(0);

  // Leaving angles, measured from the straight way to the next knot: a system with three entries in each row.
  const theta = new Array<number>(n + 1).fill(0);
  const c = new Array<number>(n + 1).fill(0);
  const v = new Array<number>(n + 1).fill(0);
  const first = knots[from].sharp ? undefined : knots[from].dir;
  const last = knots[to].dir;
  if (first === undefined) {
    c[0] = 1;
    v[0] = n > 1 ? -psi[1] : 0;
  } else v[0] = turn(first - angle[0]);
  for (let i = 1; i < n; i++) {
    const before = 1 / d[i - 1];
    const after = 1 / d[i];
    const rest = 2 * (before + after) - before * c[i - 1];
    c[i] = after / rest;
    v[i] = (-2 * before * psi[i] - after * psi[i + 1] - before * v[i - 1]) / rest;
  }
  if (last === undefined) theta[n] = n === 1 && first === undefined ? 0 : -v[n - 1] / (1 - c[n - 1] || 1);
  else theta[n] = turn(last - angle[n - 1]);
  for (let i = n - 1; i >= 0; i--) theta[i] = v[i] - c[i] * theta[i + 1];
  const phi = theta.map((t, i) => -psi[i] - t);

  for (let i = 0; i < n; i++) {
    const a = knots[from + i];
    const b = knots[from + i + 1];
    const t = theta[i];
    const f = phi[i + 1];
    const r = (d[i] * speed(t, f)) / 1;
    const s = (d[i] * speed(f, t)) / 1;
    const x1 = a.x + Math.cos(angle[i] + t) * r;
    const y1 = a.y + Math.sin(angle[i] + t) * r;
    const x2 = b.x - Math.cos(angle[i] - f) * s;
    const y2 = b.y - Math.sin(angle[i] - f) * s;
    const steps = Math.max(1, Math.ceil((d[i] * (1 + 0.35 * (Math.abs(t) + Math.abs(f)))) / fine));
    for (let j = 1; j <= steps; j++) {
      const u = j / steps;
      const q = 1 - u;
      const e = q * q * q;
      const g = 3 * q * q * u;
      const h = 3 * q * u * u;
      const k = u * u * u;
      out.x.push(e * a.x + g * x1 + h * x2 + k * b.x);
      out.y.push(e * a.y + g * y1 + h * y2 + k * b.y);
    }
    at.push(out.x.length - 1);
  }
}

/** How far out the handles of a piece stand, as a share of its length. The numbers are Hobby's. */
function speed(theta: number, phi: number): number {
  const st = Math.sin(theta);
  const sp = Math.sin(phi);
  const ct = Math.cos(theta);
  const cp = Math.cos(phi);
  const r = (2 + Math.SQRT2 * (st - sp / 16) * (sp - st / 16) * (ct - cp)) / (3 * (1 + 0.5 * (Math.sqrt(5) - 1) * ct + 0.5 * (3 - Math.sqrt(5)) * cp));
  return Math.min(4 / 3, Math.max(0.08, r));
}

/** Widths swell from knot to knot without a kink. */
function widths(knots: readonly Knot[], at: readonly number[], out: Track): void {
  const n = out.x.length;
  out.w = new Array<number>(n).fill(NaN);
  const set = knots.flatMap(({ w }, i) => (w === undefined ? [] : [{ i: at[i], w }]));
  if (!set.length) return;
  const s = [0];
  for (let i = 1; i < n; i++) s.push(s[i - 1] + Math.hypot(out.x[i] - out.x[i - 1], out.y[i] - out.y[i - 1]));
  // Slopes that never overshoot (Fritsch and Carlson): a hairline between two hairlines stays one.
  const m = set.map((k, j) => {
    const a = set[j - 1];
    const b = set[j + 1];
    if (!a || !b) return 0;
    const l = (k.w - a.w) / (s[k.i] - s[a.i] || 1);
    const r = (b.w - k.w) / (s[b.i] - s[k.i] || 1);
    return l * r <= 0 ? 0 : (2 * l * r) / (l + r);
  });
  let j = 0;
  for (let i = 0; i < n; i++) {
    while (j < set.length - 2 && i > set[j + 1].i) j++;
    const a = set[j];
    const b = set[Math.min(j + 1, set.length - 1)];
    const long = s[b.i] - s[a.i];
    const t = long > 0 ? Math.min(1, Math.max(0, (s[i] - s[a.i]) / long)) : 0;
    const t2 = t * t;
    const t3 = t2 * t;
    out.w[i] = (2 * t3 - 3 * t2 + 1) * a.w + (t3 - 2 * t2 + t) * long * m[j] + (3 * t2 - 2 * t3) * b.w + (t3 - t2) * long * m[Math.min(j + 1, set.length - 1)];
  }
}
