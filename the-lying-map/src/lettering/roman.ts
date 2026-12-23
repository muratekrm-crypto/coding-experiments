// Roman capitals and figures, cut the way a map engraver cut them: swelling stems, hairlines, small bracketed serifs.
//
// Letters are described by a `Cut`, so that one drawing serves a title page, a place name of 14 pixels, a painted board
// and a stone. Units are hundredths of the cap height; y points up; the baseline is 0.
import { along, between, moved, wound, type Stroke } from './strokes.ts';

export interface Cut {
  /** thick straight strokes */
  stem: number;
  /** thickest part of a round stroke: a little more, or it looks less */
  round: number;
  /** thin strokes */
  hair: number;
  /** how far a serif stands out beside its stroke */
  foot: number;
  /** thickness of a serif */
  slab: number;
  /** height and width of the curve between serif and stem */
  rise: number;
  brim: number;
  /** how far the serifs of E, T and L hang from their arms, 1 is usual */
  beak: number;
  /** how far round and pointed letters pass the lines */
  over: number;
}

type Side = 'tl' | 'tr' | 'bl' | 'br';
interface Limb {
  /** corners where the stroke spreads into a serif */
  serif?: readonly Side[];
  /** where another stroke cuts this one off */
  left?: (y: number) => number;
  right?: (y: number) => number;
  /** the serif at the top, when it is still growing: 0 to 1 */
  crown?: number;
}
const BOTH: readonly Side[] = ['tl', 'tr', 'bl', 'br'];
const TOP: readonly Side[] = ['tl', 'tr'];
const FOOT: readonly Side[] = ['bl', 'br'];

/** x of a slanting line at a height */
const line = (x0: number, y0: number, x1: number, y1: number) => (y: number) => x0 + ((x1 - x0) * (y - y0)) / (y1 - y0);

/**
 * A straight stroke from top to foot, sliced level: its ends lie flat on the lines whatever its slant.
 * `w` is measured across the stroke. Serifs come after it, as a hand adds them.
 */
function limb(c: Cut, x0: number, y0: number, x1: number, y1: number, w: number, { serif = [], left, right, crown = 1 }: Limb = {}): Stroke[] {
  const mid = line(x0, y0, x1, y1);
  const level = (w * Math.hypot(x1 - x0, y1 - y0)) / Math.abs(y1 - y0);
  const has = (s: Side) => serif.includes(s);
  const thick = Math.min(1, w / c.stem);
  const brim = c.brim * (0.55 + 0.45 * thick);
  const rise = c.rise * (0.6 + 0.4 * thick);
  const heights: number[] = [];
  const high = y0 - y1;
  // Close together where the curve is tight: next to the serif.
  const near = Array.from({ length: 11 }, (_, i) => rise * (1 - Math.cos((i / 10) * Math.PI * 0.5)));
  for (const d of near) heights.push(y0 - c.slab * 0.9 - d);
  for (let y = y0 - c.slab - rise - 7; y > y1 + c.slab + rise + 3; y -= 7) heights.push(y);
  for (const d of near.reverse()) heights.push(y1 + c.slab * 0.9 + d);
  const ys = high > 2 * (c.slab + rise) ? [y0, ...heights, y1] : Array.from({ length: 12 }, (_, i) => y0 - (high * i) / 11);
  const a: number[] = [];
  const b: number[] = [];
  const core: [number, number][] = [];
  /** Leaves the stem along the stem and reaches the serif along the serif: a quarter of a rounded ring. */
  const spread = (d: number) => {
    const u = 1 - Math.max(0, d) / rise;
    return u <= 0 ? 0 : brim * (1 - Math.pow(1 - Math.pow(u, 1.9), 0.6));
  };
  // In the sharp corner beside a slanting stroke there is little room for it.
  const lean = (x1 - x0) / high;
  const room = (away: number) => (away > 0 ? Math.max(0.12, 1 - 2.1 * away) : 1 + 0.25 * Math.min(1, -away));
  for (const y of ys) {
    // A stem that is cut by hand is a hair thinner in the middle; ruled ones look swollen there.
    const u = (y - y1) / high;
    const waist = w > c.hair * 1.6 && high > 60 ? 0.022 * w * Math.sin(Math.PI * u) : 0;
    const top = crown * spread(y0 - c.slab * 0.9 - y);
    const low = spread(y - y1 - c.slab * 0.9);
    let l = mid(y) - level / 2 + waist - (has('tl') ? top * room(-lean) : 0) - (has('bl') ? low * room(lean) : 0);
    let r = mid(y) + level / 2 - waist + (has('tr') ? top * room(lean) : 0) + (has('br') ? low * room(-lean) : 0);
    if (left) l = Math.min(r, Math.max(l, left(y)));
    if (right) r = Math.max(l, Math.min(r, right(y)));
    const wide = r - l || 1;
    core.push([Math.max(0, (mid(y) - level / 2 + waist - l) / wide), Math.min(1, (mid(y) + level / 2 - waist - l) / wide)]);
    a.push(l, y);
    b.push(r, y);
  }
  const out = [wound({ a, b, core })];
  const bar = (at: number, x: number, up: boolean, l: boolean, r: boolean) => {
    const foot = c.foot * (up ? 1 : crown);
    if ((l || r) && foot > 0) out.push(slab(c, x - level / 2 - (l ? foot : 0), x + level / 2 + (r ? foot : 0), at, up));
  };
  bar(y0, x0, false, has('tl'), has('tr'));
  bar(y1, x1, true, has('bl'), has('br'));
  return out;
}

/** A serif: a short level cut, blunt, a breath thinner at its tips. `up` when it lies on the baseline. */
function slab(c: Cut, x0: number, x1: number, y: number, up: boolean): Stroke {
  const a: number[] = [];
  const b: number[] = [];
  for (let i = 0; i <= 8; i++) {
    const u = i / 8;
    const x = x0 + (x1 - x0) * u;
    const tip = Math.pow(Math.abs(2 * u - 1), 4);
    a.push(x, y);
    b.push(x, y + (up ? 1 : -1) * c.slab * (1 - 0.16 * tip));
  }
  return wound({ a, b });
}

/** A hairline across, from x0 to x1, centred on y */
const bar = (c: Cut, x0: number, x1: number, y: number): Stroke => level(x0, x1, y + c.hair / 2, () => c.hair);

function level(x0: number, x1: number, top: number, thick: (x: number) => number): Stroke {
  const a: number[] = [];
  const b: number[] = [];
  const steps = Math.max(2, Math.ceil(Math.abs(x1 - x0) / 6));
  for (let i = 0; i <= steps; i++) {
    const x = x0 + ((x1 - x0) * i) / steps;
    a.push(x, top);
    b.push(x, top - thick(x));
  }
  return wound({ a, b });
}

/**
 * An arm of E, T, L or Z: a hairline that ends in a hanging (or standing) wedge. `y` is the outer edge, `long` the
 * length of the wedge, negative when it stands up. `lean` pushes its tip outwards.
 */
function arm(c: Cut, x0: number, x1: number, y: number, long: number, lean = 2.5): Stroke {
  const out = Math.sign(x1 - x0);
  const down = long > 0 ? 1 : -1;
  const reach = Math.min(Math.abs(x1 - x0) * 0.62, 21);
  const a: number[] = [];
  const b: number[] = [];
  const put = (x: number) => {
    const t = Math.max(0, 1 - Math.abs(x1 - x) / reach);
    const deep = c.hair + (Math.abs(long) * c.beak - c.hair) * (0.16 * t * t + 0.84 * Math.pow(t, 5.5));
    a.push(x - out * c.hair * 0.1 * t, y);
    b.push(x + out * lean * Math.pow(t, 3), y - down * deep);
  };
  const plain = Math.max(1, Math.ceil((Math.abs(x1 - x0) - reach) / 8));
  for (let i = 0; i < plain; i++) put(x0 + ((x1 - out * reach - x0) * i) / plain);
  for (let i = 0; i <= 14; i++) put(x1 - out * reach * (1 - i / 14));
  return wound({ a, b });
}

/**
 * The upright serif at the end of a C, G or S: straight outside from `top` to `low`; inside, the round stroke runs into
 * it at (jx, jy) and on down into its point, without a corner. `turn` is the way that curve sets out.
 */
function thorn(c: Cut, x: number, top: number, low: number, jx: number, jy: number, turn: number): Stroke[] {
  const back = Math.sign(jx - x);
  const f = c.hair * 0.75;
  const down = low < top ? -90 : 90;
  return [
    between(`${x},${top} ${x},${jy}`, `${x + back * f},${top} ${jx},${jy}`),
    between(`${x},${jy} ${x},${low}`, `${jx},${jy}@${turn} ${x + back * f * 0.5},${low}@${down + back * Math.sign(top - low) * -5}`),
  ];
}

/** A round drop at the end of a stroke */
function ball(x: number, y: number, r: number): Stroke {
  const a: number[] = [];
  const b: number[] = [];
  for (let i = 0; i <= 14; i++) {
    const t = (i / 14) * Math.PI;
    a.push(x - Math.sin(t) * r, y + Math.cos(t) * r);
    b.push(x + Math.sin(t) * r, y + Math.cos(t) * r);
  }
  return wound({ a, b });
}

/** A pointed foot (or, upside down, a pointed top): two strokes that meet, the first running on under the second. */
interface Vee {
  xl: number;
  xr: number;
  /** where the point stands */
  x: number;
  top: number;
  point: number;
  wl: number;
  wr: number;
  /** serifs of the left and the right end */
  left?: readonly Side[];
  right?: readonly Side[];
}
function vee(c: Cut, { xl, xr, x, top, point, wl, wr, left = TOP, right = TOP }: Vee): Stroke[] {
  const down = top > point;
  const slope = (x0: number, w: number) => (w * Math.hypot(x0 - x, top - point)) / Math.abs(top - point);
  const l = slope(xl, wl);
  const r = slope(xr, wr);
  // The point is as wide as a hairline; each stroke's outer edge runs straight to it.
  const tip = c.hair * 0.45;
  const outerL = line(xl - l / 2, top, x - tip, point);
  const outerR = line(xr + r / 2, top, x + tip, point);
  const one = down
    ? limb(c, xl, top, x - tip + l / 2, point, wl, { serif: left, right: outerR })
    : limb(c, x - tip + l / 2, point, xl, top, wl, { serif: left, right: outerR });
  const two = down
    ? limb(c, xr, top, x + tip - r / 2, point, wr, { serif: right, left: outerL })
    : limb(c, x + tip - r / 2, point, xr, top, wr, { serif: right, left: outerL });
  return [...one, ...two];
}

/** Bowl of B, D, P, R: out from the stem along the top, round, and back. */
function bowl(c: Cut, x: number, top: number, low: number, far: number, turnIn: number, fat = c.round, sag = 0): Stroke {
  const mid = (top + low) / 2 + sag;
  const h = c.hair;
  return between(
    `${x},${top}@0 ${turnIn},${top}@0 ${far},${mid}@-90 ${turnIn},${low}@180 ${x},${low}@180`,
    `${x},${top - h}@0 ${turnIn - 2},${top - h}@0 ${far - fat},${mid}@-90 ${turnIn - 2},${low + h}@180 ${x},${low + h}@180`,
  );
}

/** Middle of the stem in letters that begin with one */
const X = (c: Cut) => c.foot + c.stem / 2;
/** Where arms, bars and bowls leave a stem: just inside its edge, for a stem may be open in the middle. */
const EDGE = (c: Cut) => X(c) + c.stem / 2 - 1.3;

const upright = (c: Cut, x: number, serif: readonly Side[] = BOTH, top = 100, low = 0, w = c.stem) => limb(c, x, top, x, low, w, { serif });

/** The first of these strokes begins (1) or ends (2) inside another one. */
const runs = (how: number, [first, ...rest]: Stroke[]): Stroke[] => [{ ...first, runs: how }, ...rest];

type Draw = (c: Cut) => Stroke[];

export const ROMAN: Readonly<Record<string, Draw>> = {
  A: (c) => {
    const x = 45;
    const v = vee(c, { xl: 12, xr: 80, x, top: 0, point: 100 + c.over, wl: c.hair * 1.25, wr: c.stem, left: FOOT, right: FOOT });
    const half = (c.stem * Math.hypot(35, 100)) / 200;
    // From the middle of the thin stroke to just inside the edge of the thick one
    return [...v, bar(c, line(12, 0, x, 100)(33), line(80, 0, x - half, 100 + c.over)(33) - half + 1.2, 33)];
  },
  B: (c) => {
    const x = X(c);
    return [
      ...upright(c, x, ['tl', 'bl']),
      bowl(c, EDGE(c), 100, 52.5, x + 53, x + 27, c.round * 0.94),
      bowl(c, EDGE(c), 52.5 + c.hair, 0, x + 61, x + 31, c.round),
    ];
  },
  C: (c) => {
    const o = c.over;
    return [
      between(
        `77.5,92.4@148 49,${100 + o}@180 4,50@-90 50,${-o}@0 84,21@57`,
        `72.6,91.6@149 49.5,${100 + o - c.hair}@180 ${4 + c.round},50@-90 51,${-o + c.hair * 1.4}@0 82.8,21.8@57`,
      ),
      ...thorn(c, 80.4, 101.5, 65, 72.6, 91.6, -31),
    ];
  },
  D: (c) => {
    const x = X(c);
    return [...upright(c, x, ['tl', 'bl']), bowl(c, EDGE(c), 100, 0, x + 75, x + 30)];
  },
  E: (c) => {
    const x = X(c);
    return [
      ...upright(c, x, ['tl', 'bl']),
      arm(c, EDGE(c), x + 50, 100, 25),
      ...tee(c, EDGE(c), x + 38, 52, 10.5),
      arm(c, EDGE(c), x + 55, 0, -30, 4),
    ];
  },
  Æ: (c) => {
    const x = 68;
    const edge = x + c.stem / 2 - 1.3;
    const thin = line(x - c.stem * 0.36, 100, 10, 0);
    const wall = x - c.stem / 2 + 1.2;
    return [
      ...limb(c, thin(100), 100, 10, 0, c.hair * 1.25, { serif: FOOT, right: () => wall }),
      ...upright(c, x, ['bl']),
      bar(c, thin(35), wall, 35),
      arm(c, edge, x + 50, 100, 25),
      ...tee(c, edge, x + 38, 52, 10.5),
      arm(c, edge, x + 55, 0, -30, 4),
    ];
  },
  Œ: (c) => {
    const x = 66;
    const edge = x + c.stem / 2 - 1.3;
    const h = c.hair;
    return [
      between(`${x},100@180 47,${100 + c.over}@180 4,50@-90 47,${-c.over}@0 ${x},0@0`, `${x},${100 - h}@180 47.5,${100 + c.over - h}@180 ${4 + c.round},50@-90 48,${h - c.over}@0 ${x},${h}@0`),
      ...upright(c, x, []),
      arm(c, edge, x + 48, 100, 25),
      ...tee(c, edge, x + 37, 52, 10.5),
      arm(c, edge, x + 53, 0, -30, 4),
    ];
  },
  F: (c) => {
    const x = X(c);
    return [...upright(c, x, ['tl', 'bl', 'br']), arm(c, EDGE(c), x + 49, 100, 26), ...tee(c, EDGE(c), x + 37, 50, 10.5)];
  },
  G: (c) => {
    const o = c.over;
    const s = c.stem / 2;
    return [
      between(
        `76.5,92.4@148 49,${100 + o}@180 4,50@-90 49,${-o}@0 ${78 + s},6.4@23`,
        `71.6,91.6@149 49.5,${100 + o - c.hair}@180 ${4 + c.round},50@-90 50,${-o + c.hair * 1.4}@0 ${78 + s},13.5@34`,
      ),
      ...thorn(c, 79.4, 101.5, 67, 71.6, 91.6, -31),
      ...runs(2, limb(c, 78, 45, 78, 6.6, c.stem, { serif: TOP })),
    ];
  },
  H: (c) => {
    const x = X(c);
    const x2 = x + 60;
    return [...upright(c, x), ...upright(c, x2), bar(c, EDGE(c), x2 - c.stem / 2 + 1.2, 51)];
  },
  I: (c) => upright(c, X(c)),
  J: (c) => {
    const x = 38;
    const s = c.stem / 2;
    return [
      ...runs(2, limb(c, x, 100, x, 27, c.stem, { serif: TOP })),
      ...runs(1, [between(`${x + s},27@-90 19,${-c.over}@180 4,10@100`, `${x - s},27@-90 18,${-c.over + c.hair}@180 8,10@90`)]),
      ball(9.6, 11.5, 7),
    ];
  },
  K: (c) => {
    const x = X(c);
    const s = c.stem / 2;
    // It starts inside the stem, so that its foot does not show.
    const root = x + s - 1.6;
    const thin = line(x + 58, 100, root, 40.5);
    // The leg begins where its outer edge comes out from under the arm.
    const leg = 0.5 * c.stem * Math.hypot(1, 28 / 62);
    const from = 40.5 + (x + 66 - (28 / 62) * 40.5 + leg - root) / ((x + 58 - root) / 59.5 + 28 / 62);
    return [
      ...upright(c, x),
      ...limb(c, x + 58, 100, root, 40.5, c.hair * 1.2, { serif: TOP }),
      ...limb(c, x + 66 - (28 / 62) * from, from, x + 66, 0, c.stem, { serif: FOOT, left: thin }),
    ];
  },
  L: (c) => {
    const x = X(c);
    return [...upright(c, x, ['tl', 'tr', 'bl']), arm(c, EDGE(c), x + 53, 0, -34, 4.5)];
  },
  M: (c) => {
    const x = c.foot + 3;
    const far = x + 81;
    const v = vee(c, { xl: x + 7, xr: far - 2, x: x + 42, top: 100, point: -c.over, wl: c.stem * 0.97, wr: c.hair * 1.2, left: [], right: [] });
    return [
      ...limb(c, x + 3, 100, x, 0, c.hair * 1.25, { serif: ['tl', 'bl', 'br'] }),
      ...v,
      ...upright(c, far + c.stem / 2 - 3, ['tr', 'bl', 'br']),
    ];
  },
  N: (c) => {
    const x = c.foot + 3;
    const far = x + 66;
    const w = c.hair * 1.25;
    return [
      ...limb(c, x, 100, x, 0, w, { serif: ['bl', 'br'] }),
      ...limb(c, x + c.stem * 0.42, 100, far + c.stem * 0.42, -c.over, c.stem, { serif: ['tl'], right: () => far + w / 2 }),
      ...limb(c, far, 100, far, -c.over, w, { serif: TOP }),
    ];
  },
  O: (c) => [oval(c, 47, 44)],
  P: (c) => {
    const x = X(c);
    return [...upright(c, x, ['tl', 'bl', 'br']), bowl(c, EDGE(c), 100, 45, x + 58, x + 28, c.round, 1)];
  },
  Q: (c) => [
    oval(c, 47, 44),
    ...along(`38,1@-20/${c.hair} 60,-9@-24/${c.stem * 0.62} 82,-17@-14/${c.stem * 0.66} 108,-14@28/${c.hair * 0.6}`),
  ],
  R: (c) => {
    const x = X(c);
    return [
      ...upright(c, x, ['tl', 'bl', 'br']),
      bowl(c, EDGE(c), 100, 48, x + 56, x + 27, c.round, 1),
      between(
        `${x + 37},${50 + c.hair * 0.5} ${x + 62.5},8.5@-60 ${x + 79},1.4@16`,
        `${x + 22},${48 + c.hair * 0.5} ${x + 45.5},7@-60 ${x + 79},0.4@16`,
      ),
    ];
  },
  S: (c) => {
    const o = c.over;
    const h = c.hair;
    return [
      ...along(
        `51,90@139/${h} 33,${100 + o - h / 2}@180/${h * 1.1} 11.5,76@-90/${c.round * 0.8} 32.5,51@-32/${c.round * 1.08} 55,25@-90/${c.round * 0.84} 31,${-o + h / 2}@180/${h * 1.1} 9,10.6@139/${h}`,
      ),
      ...thorn(c, 55, 101.5, 67, 48, 91, -41),
      ...thorn(c, 5.4, -1.5, 34, 12, 9.6, 139),
    ];
  },
  T: (c) => {
    const x = 39;
    return [...upright(c, x, FOOT), arm(c, x - c.stem / 2 + 1.3, 1.5, 100, 27, 3), arm(c, x + c.stem / 2 - 1.3, 76.5, 100, 27, 3)];
  },
  U: (c) => {
    const x = X(c);
    const s = c.stem / 2;
    const w = c.hair * 1.25;
    const far = x + 62;
    const o = c.over;
    return [
      ...runs(2, limb(c, x, 100, x, 32, c.stem, { serif: TOP })),
      ...runs(1, [between(
        `${x - s},32@-90 ${x + 31},${-o}@0 ${far + w / 2},33@90`,
        `${x + s},32@-90 ${x + 34},${-o + c.hair * 1.5}@0 ${far - w / 2},33@90`,
      )]),
      ...limb(c, far, 100, far, 33, w, { serif: TOP }),
    ];
  },
  V: (c) => vee(c, { xl: 17, xr: 81, x: 49.5, top: 100, point: -c.over, wl: c.stem, wr: c.hair * 1.25 }),
  W: (c) => {
    const one = { top: 100, point: -c.over, wl: c.stem, wr: c.hair * 1.25 };
    return [
      ...vee(c, { ...one, xl: 17, xr: 72, x: 44, right: [] }),
      ...vee(c, { ...one, xl: 66, xr: 123, x: 94, left: ['tl'] }),
    ];
  },
  X: (c) => [
    ...limb(c, 17, 100, 74, 0, c.stem, { serif: BOTH }),
    ...limb(c, 72, 100, 13, 0, c.hair * 1.25, { serif: BOTH }),
  ],
  Y: (c) => {
    const { arms, stem } = splitY(c, 0);
    return [...runs(2, arms), ...runs(1, stem)];
  },
  Z: (c) => {
    const w = c.stem * 0.98;
    return [
      arm(c, 72.6, 6, 100, 27, 2.5),
      ...limb(c, 72.6 - w * 0.56, 100, 13.5, 0, w),
      arm(c, 5, 75, 0, -31, 4),
    ];
  },
};

/** Figures: as tall as the capitals, a little narrower and a little lighter. */
export const FIGURES: Readonly<Record<string, Draw>> = {
  0: (c) => [oval(c, 34, 32, c.round * 0.95)],
  1: (c) => {
    const x = 22;
    const s = c.stem / 2;
    return [between(`${x - s - 15},83 ${x},101`, `${x - s - 13.6},80.6 ${x},91`), ...upright(c, x, FOOT)];
  },
  2: (c) => {
    const h = c.hair;
    return [
      ball(13.4, 76, 6.4),
      ...along(`8.4,78@86/${h} 32,${100 + c.over - h / 2}@0/${h * 1.1} 54,74@-90/${c.round * 0.95} 34,35@-131/${c.stem * 0.5} 6,2@-134/${h * 1.2}`),
      between('4,0 34,0 59,0 66,25', `7,3@52 24,10.5@-3 52,${c.hair + 6}@8 64.4,25@84`),
    ];
  },
  3: (c) => {
    const h = c.hair;
    return [
      ball(13, 81, 6.2),
      ...along(`8.2,83@80/${h} 31,${100 + c.over - h / 2}@0/${h * 1.1} 50,77@-90/${c.round * 0.8} 26,53@180/${h}`),
      ...along(`24,53@0/${h} 55,27@-90/${c.round} 28,${-c.over + h / 2}@180/${h * 1.1} 5.6,18@97/${h}`),
      ball(11, 19.6, 6.4),
    ];
  },
  4: (c) => {
    const x = 50;
    const s = c.stem / 2;
    return [
      ...limb(c, x - 0.6, 100, 5, 28, c.hair * 1.2),
      level(3.4, 71, 28 + c.hair * 0.6, () => c.hair * 1.25),
      ...limb(c, x, 100, x, 0, c.stem, { serif: FOOT, left: (y) => (y > 80 ? x - s + (y - 80) * 0.18 : -1e9) }),
    ];
  },
  5: (c) => {
    const h = c.hair;
    return [
      ...along(`14.5,96/${h * 1.1} 11.5,51/${h * 1.1}`),
      ...along(`11.6,51.5@38/${h} 31,61@0/${h * 1.4} 57,31@-90/${c.round} 27,${-c.over + h / 2}@180/${h * 1.1} 5.6,17@98/${h}`),
      ball(11, 18.6, 6.4),
      between('14,99 30,98 45,99 57,107', '14,87 30,86.5 46,88.5 57.6,106.4'),
    ];
  },
  6: (c) => {
    const h = c.hair;
    return [
      ...along(`53,99@190/${h * 0.9} 5.5,38@-90/${c.round} 33,${-c.over + h / 2}@0/${h * 1.1} 59,31@90/${c.round * 0.92} 34,61@180/${h * 1.2} 12,40@-108/${h * 0.8}`),
    ];
  },
  7: (c) => {
    const h = c.hair;
    return [
      between('4.4,75 10,100 34,100 64,100', `6,75@80 14,91@28 30,90@-4 64,${100 - h}@30`),
      ...along(`62.6,99@-124/${h * 1.2} 34,43@-108/${c.stem * 0.72} 28,-1@-90/${c.round * 1.02}`),
    ];
  },
  8: (c) => {
    const h = c.hair;
    return [
      ...along(`52,80@95/${h * 1.6} 33,${100 + c.over - h / 2}@180/${h * 1.1} 12.5,77@-90/${c.round * 0.72} 33,52.5@-31/${c.round * 0.98} 57,24.5@-90/${c.round * 0.8} 32,${-c.over + h / 2}@180/${h * 1.1} 5.4,24@90/${h * 1.8} 30,51@36/${h * 1.3} 52,80@95/${h * 1.6}`),
    ];
  },
  9: (c) => FIGURES[6](c).map((s) => moved(s, (x, y) => [65 - x, 100 - y])),
};

/** Middle bar of E and F with its small double wedge */
function tee(c: Cut, x0: number, x1: number, y: number, half: number): Stroke[] {
  const h = c.hair / 2;
  const reach = 9;
  const a: number[] = [];
  const b: number[] = [];
  for (let i = 0; i <= 5; i++) {
    const x = x0 + ((x1 - reach - x0) * i) / 5;
    a.push(x, y + h);
    b.push(x, y - h);
  }
  for (let i = 1; i <= 9; i++) {
    const t = i / 9;
    const d = h + (half * c.beak - h) * (0.12 * t * t + 0.88 * Math.pow(t, 4.5));
    a.push(x1 - reach * (1 - t), y + d);
    b.push(x1 - reach * (1 - t), y - d);
  }
  return [wound({ a, b })];
}

/** O: the thin places lie a little before the top and a little after the foot, as a turned nib left them */
function oval(c: Cut, x: number, rx: number, fat = c.round): Stroke {
  const o = c.over;
  const h = c.hair;
  const tilt = 2.6;
  return between(
    `${x},${100 + o}@180 ${x - rx},50@-90 ${x},${-o}@0 ${x + rx},50@90 ${x},${100 + o}@180`,
    `${x - tilt},${100 + o - h * 1.15}@180 ${x - rx + fat},50.8@-90 ${x + tilt},${-o + h * 1.15}@0 ${x + rx - fat},49.2@90 ${x - tilt},${100 + o - h * 1.15}@180`,
  );
}

/**
 * Y is a V standing on a stem. `gone` tells how far the stem has been taken away: at 0 the two are one honest Y; at 1
 * the V has let itself down to the line and the stem has grown to a whole I. `apart` is how far left of the V the stem
 * stands by then; it slides out along the underside of the V's left arm. Both are drawn round x = 47, each its own.
 */
export function splitY(c: Cut, gone: number, apart = 0): { arms: Stroke[]; stem: Stroke[]; top: number } {
  const x = 47;
  const s = c.stem / 2;
  const w = c.hair * 1.25;
  const fork = 41 * (1 - gone) - c.over * gone;
  const xl = 13.5 + 3.5 * gone;
  const xr = 78.5 + 1.5 * gone;
  // Where the stem carries the arms, their edges run into its edges; as it goes, they close to a point of their own.
  const foot = x + 1.5 * gone;
  const half = s * (1 - gone) + c.hair * 0.45 * gone;
  const slope = (at: number, t: number) => (t * Math.hypot(at - foot, 100 - fork)) / (100 - fork);
  const l = slope(xl, c.stem);
  const r = slope(xr, w);
  const under = line(xl - l / 2, 100, foot - half, fork);
  const arms = [
    ...limb(c, xl, 100, foot - half + l / 2, fork, c.stem, { serif: TOP, right: line(xr + r / 2, 100, foot + half, fork) }),
    ...limb(c, xr, 100, foot + half - r / 2, fork, w, { serif: TOP, left: under }),
  ];
  // Taken aside, the stem stands under the arm like a strut under a rafter: as tall as there is room, and cut slanting.
  const touch = fork + ((100 - fork) * (foot - half - (x - apart - s))) / (foot - half - (xl - l / 2));
  const top = Math.min(100, Math.max(fork, touch));
  const crown = Math.min(1, Math.max(0, (apart - 50) / 28));
  const stem = limb(c, x, top, x, 0, c.stem, {
    serif: crown > 0 ? BOTH : FOOT, crown, right: (y) => (y > fork + 0.01 ? under(y) + apart : 1e9),
  });
  return { arms, stem, top };
}
