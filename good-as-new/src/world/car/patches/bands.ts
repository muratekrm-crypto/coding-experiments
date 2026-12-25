/**
 * Whatever is wound round something and is broad: tape, a strip of inner tube, tights, foil. Each turn lies on
 * those before it, tight where it was pulled and in folds where it wasn't, and the end is where the hand let go.
 */
import { Vector3 } from 'three';
import type { MaterialId } from '../../../sim/index.ts';
import { chance, clamp, mix, smooth, wander } from '../sums.ts';
import { dirtOf, lookNow, slackOf, wetOf } from './age.ts';
import type { Age } from './age.ts';
import type { Bed } from './bed.ts';
import type { Clay, Look } from './clay.ts';
import { FINE, STEPS } from './handwork.ts';
import type { Handwork } from './handwork.ts';
import { Relief } from './relief.ts';

export interface Band {
  /** Metres from edge to edge, and from one side to the other. */
  readonly wide: number;
  readonly thick: number;
  /** 0 hangs like a stocking, 1 stands off like cardboard. */
  readonly stiff: number;
  /** By how much of its width it gets narrower when somebody really pulls. */
  readonly narrows: number;
  /** Metres of small folds in it, whatever one does. */
  readonly crumples: number;
  /** 0 to 1: how much dirt stays on it. */
  readonly sticky: number;
  /** Metres that hang off its end. */
  readonly tail: number;
  /** What runs along one edge of it, so that one can follow where it went. */
  readonly stripe?: Look;
}

export const BANDS: Readonly<Record<MaterialId, Band>> = {
  tape: { wide: 0.0185, thick: 0.00055, stiff: 0.35, narrows: 0.12, crumples: 0, sticky: 1, tail: 0.012 },
  tube: { wide: 0.029, thick: 0.0018, stiff: 0.5, narrows: 0.3, crumples: 0, sticky: 0.3, tail: 0.016, stripe: ['rubber', 'wire_red'] },
  tights: { wide: 0.026, thick: 0.0011, stiff: 0, narrows: 0.62, crumples: 0.0007, sticky: 0.6, tail: 0.05, stripe: ['knit', 'sour_cherry'] },
  foil: { wide: 0.037, thick: 0.0006, stiff: 0.7, narrows: 0, crumples: 0.0013, sticky: 0, tail: 0.01 },
  rope: { wide: 0.007, thick: 0.005, stiff: 0.3, narrows: 0, crumples: 0, sticky: 0.6, tail: 0.04 },
  card: { wide: 0.056, thick: 0.0024, stiff: 1, narrows: 0, crumples: 0, sticky: 0.2, tail: 0.02 },
};

const TAU = Math.PI * 2;
/** Places across a band at which it is worked out, from edge to edge. */
const ACROSS = [-1, -0.62, 0, 0.62, 1] as const;
/** Faces that one patch may have. More turns get fewer corners each. */
const FACES = 1500;
/** Metres that whatever is wound on lifts off the rubber, so that neither comes through the other. */
const OFF = 0.0004;

/** One place of the middle line of what is wound on. */
export interface Step {
  /** Metres along, and radians round since the beginning. */
  readonly u: number;
  readonly v: number;
  /** 0 to 1: how hard it was pulled there. */
  readonly pull: number;
  /** Turns since the beginning. */
  readonly turn: number;
}

/** The way it was led, softly, at any number of steps. */
export function wayOf({ marks, from, round }: Handwork, turned: number): Step {
  const last = Math.max(0, marks.length / 2 - 1);
  const x = clamp(turned * STEPS, 0, last);
  const i = Math.min(Math.floor(x), Math.max(0, last - 1));
  const t = smooth(0, 1, x - i);
  const of = (step: number, k: number): number => marks[Math.min(last, step) * 2 + k] ?? 0;
  return {
    u: mix(of(i, 0), of(i + 1, 0), t) * FINE, pull: mix(of(i, 1), of(i + 1, 1), t) / 100,
    v: (from / 360) * TAU + round * turned * TAU, turn: turned,
  };
}

export interface Wound {
  /** How thick it lies where, for whatever goes on top. */
  readonly relief: Relief;
}

/** Everything along the way that lies out of the ordinary. */
const [at, out, p, q, d] = [new Vector3(), new Vector3(), new Vector3(), new Vector3(), new Vector3()];

export interface Pinch {
  /** Where along something holds it down, and how hard. */
  readonly u: number;
  readonly pull: number;
}

/** What falls apart instead of coming undone. */
const SOFT: ReadonlySet<MaterialId> = new Set(['card', 'foil', 'tights']);

/** Whether something ends by being torn open from within. */
const bursts = ({ gone }: Age): number => (gone !== null && gone.why === 'pressure' ? gone.t : 0);
const melts = ({ gone }: Age): number => (gone !== null && gone.why === 'heat' ? gone.t : 0);
const slides = ({ gone }: Age): number => (gone !== null && gone.why !== 'pressure' && gone.why !== 'heat' ? gone.t : 0);

export interface Lies {
  readonly bed: Bed;
  readonly age: Age;
  /** Where it hurts, along and round. */
  readonly hurt: { readonly u: number; readonly v: number };
  /** What was put over it. */
  readonly pinched?: readonly Pinch[];
  /** What lies there already. */
  readonly under?: Relief | null;
}

export function wind(clay: Clay, work: Handwork, turns: number, { bed, age, hurt, pinched = [], under = null }: Lies): Wound {
  const band = BANDS[work.stuff] ?? BANDS['tape']!;
  const name = `${work.stuff} ${work.from} ${work.marks.length}`;
  const first = wayOf(work, 0);
  let [low, high] = [first.u, first.u];
  for (let i = 0; i < work.marks.length; i += 2) [low, high] = [Math.min(low, work.marks[i]! * FINE), Math.max(high, work.marks[i]! * FINE)];
  const slack = slackOf(age);
  const [burst, melt, slide] = [bursts(age), melts(age), slides(age)];
  const slid = 0.03 * slide + (band.sticky > 0.8 ? 0.0022 * slack : 0);
  const relief = new Relief(bed, [low - band.wide - slid, high + band.wide + slid], 0.002);
  if (under !== null) relief.each((low + high) / 2, 0, high - low + band.wide, Math.PI, (cell, along, across) => { relief.high[cell] = under.at((low + high) / 2 + along, across); });

  const around = TAU * bed.radius;
  const wanted = clamp(Math.round(around / 0.0062), 10, 24);
  const each = Math.max(8, Math.min(wanted, Math.floor(FACES / (Math.max(0.5, turns) * 12))));
  const count = Math.max(2, Math.ceil(turns * each) + 1);
  const height = new Float64Array(count * ACROSS.length);
  const places: { u: number; v: number; pull: number; tilt: number; wide: number; turn: number }[] = [];
  const ended = work.end === null ? 0.5 : work.end / 100;
  const { down } = bed;

  for (let i = 0; i < count; i++) {
    const turn = Math.min(turns, i / each);
    const { u, v, pull } = wayOf(work, turn);
    const next = wayOf(work, Math.min(turns, turn + 0.5 / each));
    const before = wayOf(work, Math.max(0, turn - 0.5 / each));
    const tilt = clamp(-(next.u - before.u) / Math.max(1e-6, Math.abs(next.v - before.v) * bed.radius), -0.8, 0.8) * work.round;
    // Glue creeps, and what has let go wanders to where the hose falls.
    bed.on(u + 0.01, v, 0, p, out);
    bed.on(u - 0.01, v, 0, q, out);
    const falls = Math.sign(p.sub(q).dot(down)) || 1;
    const creeps = falls * slid * (0.5 + 0.5 * chance(name, Math.floor(turn) + 7)) * (0.25 + (0.75 * turn) / Math.max(1, turns));
    const held = pinched.reduce((most, one) => Math.max(most, one.pull * smooth(0.016, 0.004, Math.abs(one.u - u))), 0);
    const firm = clamp(pull * (1 - 0.55 * slack) + 0.6 * held);
    // At its end most of it isn't there any more, and the rest are rags and strings.
    const eaten = Math.max(melt, SOFT.has(work.stuff) ? slide : 0) * smooth(0.05, 0.5, turn);
    const whole = 1 - eaten * mix(0.25, 1.05, wander(turn * 3.3, chance(name) * 40, 6));
    places.push({ u: u + creeps * (1 - held), v, pull: firm, tilt, wide: band.wide * (1 - band.narrows * firm) * clamp(whole, 0.06, 1), turn });
  }

  for (let i = 0; i < count; i++) {
    const { u, v, pull, tilt, wide, turn } = places[i]!;
    const loose = (1 - pull) ** 1.6;
    const pinch = pinched.reduce((most, one) => Math.max(most, one.pull * smooth(0.011, 0.002, Math.abs(one.u - u))), 0);
    bed.on(u, v, 0, at, out);
    const under_ = Math.max(0, out.dot(down));
    ACROSS.forEach((x, k) => {
      const [uu, vv] = [u + (x * wide) / 2, v + (tilt * x * wide) / (2 * bed.radius)];
      const lies = Math.max(relief.at(uu, vv), relief.at(uu - 0.0012 * Math.sign(x), vv) - 0.0002);
      // Folds run across it, and no two of them are alike.
      const fold = wander(turn * 7.3 + 11 * chance(name), x * 0.9, 3);
      let h = lies + OFF + band.thick / 2 + loose * (0.0004 + 0.0034 * fold * fold) + loose * 0.0014 * x * x * wander(turn * 11, x + 4, 9);
      h += band.crumples * wander(uu * 260, vv * bed.radius * 260, chance(name) * 9) * (1.4 - pull);
      h += under_ * (loose * 0.0035 + slack * slack * 0.006 * (1 - 0.7 * band.stiff));
      // Stiff stuff has only been bent, and would rather be flat again.
      if (band.stiff > 0.9) h += 0.014 * (1 - pull) * smooth(0.55, 1, turn / Math.max(0.3, turns)) + 0.0022 * Math.abs(Math.sin(vv * 2.5 + 1));
      // Rubber balloons where it isn't held, and splits just there.
      const near = smooth(0.021, 0.002, Math.abs(uu - hurt.u)) * smooth(1.25, 0.15, Math.abs(Math.atan2(Math.sin(vv - hurt.v), Math.cos(vv - hurt.v))));
      h += near * (0.0045 * age.by.pressure * age.old * (1 - 0.8 * pinch) + burst * (0.004 + 0.018 * fold));
      // What melts leaves the top and hangs in strings below.
      if (melt > 0) h = mix(h, lies + OFF + band.thick * 0.3, melt * (1 - under_)) + melt * under_ ** 4 * 0.02 * wander(uu * 420, 1, chance(name) * 5) ** 2;
      h -= pinch * Math.min(0.0011, h * 0.4);
      height[i * ACROSS.length + k] = h;
    });
    // The turn before this one is under the next. What was wound a moment ago isn't yet.
    const settled = i - Math.round(each * 0.4);
    if (settled >= 0) lay(relief, places[settled]!, height, settled, band, each);
  }
  for (let i = Math.max(0, count - Math.round(each * 0.4)); i < count; i++) lay(relief, places[i]!, height, i, band, each);

  // Skips what nobody can see any more under all that came after.
  const seen = (i: number): boolean => ACROSS.some((x, k) => {
    const { u, v, tilt, wide } = places[i]!;
    return relief.at(u + (x * wide) / 2.1, v + (tilt * x * wide) / (2 * bed.radius)) < height[i * ACROSS.length + k]! + band.thick * 1.6 + 0.0004;
  });
  const [dirty, wet] = [dirtOf(age, band.sticky), wetOf(age)];
  const rows: number[][] = [];
  let length = 0;
  for (let i = 0; i < count; i++) {
    const { u, v, tilt, wide, turn } = places[i]!;
    const row: number[] = [];
    const inside: Look = lookNow(work.stuff, age, chance(name, Math.floor(turn * 5)));
    const glue: Look = work.stuff === 'tape' && age.old > 0.25 ? ['bakelite', 'oil_old', 170] : inside;
    if (i > 0) length += (bed.radius * TAU) / each;
    const spot = (x: number, h: number, look: Look, open: number, soil: number): number => {
      const [uu, vv] = [u + (x * wide) / 2, v + (tilt * x * wide) / (2 * bed.radius)];
      bed.on(uu, vv, h, at, out);
      return clay.point(at, out, length, (x * wide) / 2, look, { open, dirt: soil, wet });
    };
    const h = (k: number): number => height[i * ACROSS.length + k]!;
    // At both edges it goes down to whatever it lies on, and there the glue comes out and the dirt stays.
    const foot = (x: number, k: number): number => spot(x * 1.03, Math.max(OFF / 2, Math.min(h(k) - band.thick, relief.at(u + (x * wide) / 1.7, v) + OFF / 2)), glue, 0.45, clamp(dirty * 1.5 + 0.12));
    row.push(foot(-1, 0));
    // What a corner is made of is what lies between it and the next one.
    ACROSS.forEach((x, k) => row.push(spot(x, h(k), k === 0 && band.stripe !== undefined && age.old < 0.55 ? band.stripe : Math.abs(x) === 1 ? glue : inside, Math.abs(x) === 1 ? 0.75 : 1, Math.abs(x) === 1 ? dirty : dirty * 0.45)));
    row.push(foot(1, ACROSS.length - 1));
    rows.push(row);
  }
  for (let i = 0; i + 1 < count; i++) {
    if (!seen(i) && !seen(i + 1)) continue;
    // Torn open: a gash along the hose, and ragged on both sides.
    if (burst > 0.15) {
      const { u, v } = places[i]!;
      const off = Math.abs(Math.atan2(Math.sin(v - hurt.v), Math.cos(v - hurt.v)));
      if (Math.abs(u - hurt.u) < 0.016 && off < 0.35 + 0.35 * chance(name, i)) continue;
    }
    const [one, two] = [rows[i]!, rows[i + 1]!];
    for (let k = 0; k + 1 < one.length; k++) clay.quad(one[k]!, one[k + 1]!, two[k + 1]!, two[k]!);
  }
  cap(clay, rows[0]!);
  tail(clay, work, band, places.at(-1)!, height.at(-3)!, ended, { bed, age, hurt });
  return { relief };
}

function lay(relief: Relief, { u, v, wide }: { u: number; v: number; wide: number }, height: Float64Array, i: number, { thick }: Band, each: number): void {
  const [ru, rv] = [wide / 2, Math.max(relief.dv, (TAU / each) * 0.62)];
  const at_ = (k: number): number => height[i * ACROSS.length + k]!;
  relief.each(u, v, ru, rv, (cell, along) => {
    const x = clamp((along / ru + 1) * 2, 0, 3.999);
    const k = Math.floor(x);
    relief.high[cell] = Math.max(relief.high[cell]!, mix(at_(k), at_(k + 1), x - k) + thick / 2);
  });
}

/** Closes the cut where it begins. */
function cap(clay: Clay, row: readonly number[]): void {
  for (let k = 1; k + 2 < row.length; k++) clay.face(row[0]!, row[k]!, row[k + 1]!);
}

/** The end that nobody could press on for good. Tucked in it is a tongue, let go of it is a rag that hangs. */
function tail(clay: Clay, work: Handwork, band: Band, { u, v, tilt, wide }: { u: number; v: number; tilt: number; wide: number }, height: number, ended: number, { bed, age }: Lies): void {
  if (work.end === null) return;
  const name = `${work.stuff} ${work.from}`;
  const slack = slackOf(age);
  const free = clamp(1.15 - ended + 0.5 * slack);
  const long = band.tail * mix(0.5, 2.3, free) * (0.8 + 0.5 * chance(name, 3));
  const pieces = 5;
  const look = lookNow(work.stuff, age, 0.2);
  const dirt = dirtOf(age, band.sticky);
  bed.on(u, v, height, p, out);
  bed.on(u, v + 0.05 * work.round, height, d, q);
  d.sub(p).normalize();
  bed.on(u + 0.004, v, height, q, at);
  const across = q.sub(p).addScaledVector(d, -q.dot(d)).normalize().clone();
  across.addScaledVector(d, tilt * 0.4).normalize();
  const [here, ahead, away] = [p.clone(), d.clone(), out.clone()];
  let last: number[] | null = null;
  for (let i = 0; i <= pieces; i++) {
    const t = i / pieces;
    const half = (wide / 2) * (work.stuff === 'tape' ? 1 : mix(1, 0.72, t)) * (1 - 0.35 * band.narrows * t);
    const up = across.clone().cross(ahead).normalize();
    if (up.dot(away) < 0) up.negate();
    // Torn, not cut.
    const rag = t === 1 ? 0.0016 : 0;
    const row = [-1, -0.3, 0.35, 1].map((x, k) => {
      at.copy(here).addScaledVector(across, x * half).addScaledVector(up, 0.0004 + 0.0008 * free * t * Math.sin(k * 2 + t * 5)).addScaledVector(ahead, rag * (chance(name, k + 20) - 0.5) * 2);
      return clay.point(at, up, t * long, x * half, look, { open: 0.95, dirt: dirt * 0.7 });
    });
    if (last !== null) for (let k = 0; k + 1 < row.length; k++) clay.quad(last[k]!, last[k + 1]!, row[k + 1]!, row[k]!);
    last = row;
    // Pressed on it goes round with the rest. Free, it goes straight on, and down.
    const step = long / pieces;
    here.addScaledVector(ahead, step);
    const { u: uu, v: vv, h } = bed.find(here);
    const low = height + 0.0006 + 0.0004 * i;
    const lifted = low + free * (0.004 + 0.02 * band.stiff) * t * t;
    if (h < lifted || free < 0.3) {
      bed.on(uu, vv, Math.max(lifted, Math.min(h, lifted + free * 0.02)), at, out);
      here.copy(at);
      away.copy(out);
      bed.on(uu, vv + 0.05 * work.round, lifted, q, out);
      ahead.lerp(q.sub(at).normalize(), 0.85 - 0.5 * free).normalize();
    }
    ahead.addScaledVector(bed.down, free * (1 - 0.75 * band.stiff) * 0.55).normalize();
    across.addScaledVector(ahead, -across.dot(ahead)).normalize();
  }
}
