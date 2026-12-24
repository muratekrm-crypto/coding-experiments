import type { PicAtlas } from '../../ink.ts';
import { Rng } from '../../../engine/rng.ts';
import { ell, Hand, lumps, poly, quad } from '../kit.ts';
import { APRICOT, BRICK, FAR, FAR_LINE, mix, PAPER, PINK, SUNFLOWER, TOMATO, TOWN, TOWN_LINE, WINE } from './colors.ts';
import { DISTRICT_IDS, WINDOWS, type DistrictId } from './light.ts';

/**
 * The city from far away: ten quarters, which stand side by side on a hill, each with as many windows as it has thousands of people. A window
 * is out when its thousand is aboard: what shines is exactly what is still outside. Before them the town, where all windows are out by the same share.
 */
export const QUARTER = 420;
/** The hill is so high: the town before it must not hide the windows. */
export const HILL = 262;
/** One lit window in units of its picture. */
export const SPARK = { w: 8, h: 10 } as const;

type Dot = readonly [x: number, y: number];
interface Quarter {
  /** Where windows may be; as many as needed are taken, evenly. */
  dots: Dot[];
  paint: (o: Hand) => void;
}

const field = (x: number, y: number, cols: number, rows: number, dx = 12, dy = 16): Dot[] => Array.from({ length: cols * rows }, (_, i) => [x + (i % cols) * dx, y + Math.floor(i / cols) * dy]);
/** So many of them, spread over all. */
export const pick = (dots: readonly Dot[], n: number): Dot[] => {
  if (dots.length < n) throw new Error(`Skyline: ${n} windows, but room for ${dots.length}`);
  return Array.from({ length: n }, (_, i) => dots[Math.floor((i * dots.length) / n)]!);
};
const shade = (o: Hand, s: number[], k = 0.5): void => void o.p.tone(s, FAR_LINE, (x, y) => k * Math.max(0, 0.2 + y / 260), { slip: 0, pitch: 9 });
const mass = (o: Hand, s: number[], color = FAR): Hand => {
  o.flat(s, color);
  shade(o, s, 0.4);
  return o.edge(s, 3.6);
};
const slab = (o: Hand, x: number, w: number, h: number, color = FAR): Hand => mass(o, quad(x, -h, w, h + 10), color);
const half = (x: number, y: number, r: number, k = 0.86): number[] => [x - r, y, x - r, y, x - r * 0.9, y - r * k * 0.5, x - r * 0.5, y - r * k * 0.9, x, y - r * k, x + r * 0.5, y - r * k * 0.9, x + r * 0.9, y - r * k * 0.5, x + r, y, x + r, y];
const needle = (o: Hand, x: number, y: number, h: number): Hand => o.line([x, y, x, y - h], 5, [1, 0.3], FAR_LINE);

const QUARTERS: Record<DistrictId, Quarter> = {
  // A bridge from shore to shore, with a ferry under it.
  pier: {
    dots: [...Array.from({ length: 31 }, (_, i): Dot => [-196 + i * 13, -92]), ...field(-60, -36, 12, 2, 12, 13)],
    paint(o) {
      const cable = (x0: number, x1: number, y0: number, y1: number, sag: number): number[] => Array.from({ length: 9 }, (_, i) => [x0 + ((x1 - x0) * i) / 8, y0 + ((y1 - y0) * i) / 8 + sag * Math.sin((i / 8) * Math.PI)]).flat();
      for (const x of [-110, 110]) {
        slab(o, x - 9, 18, 214);
        for (const y of [-190, -140]) o.flat(quad(x - 3, y, 6, 26), PINK);
      }
      for (const c of [cable(-110, 110, -210, -210, 100), cable(-212, -110, -96, -210, 24), cable(110, 212, -210, -96, 24)]) o.line(c, 4, [1, 1], FAR_LINE);
      for (let x = -200; x <= 200; x += 20) {
        const y = Math.abs(x) > 110 ? -96 - (212 - Math.abs(x)) * 1.05 : -210 + 100 * Math.cos((x / 110) * (Math.PI / 2));
        o.line([x, -86, x, Math.min(-90, y)], 1.8, [1, 1], FAR_LINE);
      }
      mass(o, quad(-216, -88, 432, 12));
      mass(o, [-84, -14, -84, -14, -74, 8, 104, 8, 104, 8, 116, -14, 116, -14]);
      slab(o, -66, 156, 40).flat(poly(0, -40, 4, -66, 24, -66, 26, -40), WINE);
    },
  },
  bazaar: {
    dots: [...field(-190, -30, 32, 1, 12), ...field(-166, -56, 28, 1, 12)],
    paint(o) {
      for (const [x, r] of [[-150, 44], [-66, 48], [22, 60], [112, 46], [176, 34]] as const) {
        mass(o, half(x, -64, r, 0.95));
        needle(o, x, -64 - r * 0.95, 22);
        for (const k of [-0.5, 0, 0.5]) o.line([x + r * k, -66, x + r * k * 0.6, -64 - r * 0.8], 2, [1, 0.4], FAR_LINE);
      }
      slab(o, -206, 412, 68);
    },
  },
  // Garlands from roof to roof, and a hall like a cake.
  'wedding-street': {
    dots: [...Array.from({ length: 28 }, (_, i): Dot => [-190 + i * 14, -168 + 46 * Math.abs(Math.sin((i / 27) * Math.PI * 3))]), ...field(-42, -50, 8, 2, 12, 34)],
    paint(o) {
      for (const [w, h, y] of [[170, 62, 0], [124, 46, -62], [80, 40, -108]] as const) {
        const s = quad(-w / 2, y - h, w, h + 8);
        mass(o, s);
        const drip: number[] = [];
        for (let i = 0; i <= 8; i++) drip.push(-w / 2 + (w * i) / 8, y - h + (i % 2 ? 13 : 3));
        o.line(drip, 6, [1, 1], PINK);
      }
      o.flat([0, -150, -20, -172, -18, -190, -6, -190, 0, -180, 6, -190, 18, -190, 20, -172], TOMATO).edge([0, -150, -20, -172, -18, -190, -6, -190, 0, -180, 6, -190, 18, -190, 20, -172], 3.4);
      for (const [x, w, h] of [[-204, 84, 150], [122, 84, 158]] as const) slab(o, x, w, h);
      o.line(Array.from({ length: 28 }, (_, i) => [-190 + i * 14, -176 + 46 * Math.abs(Math.sin((i / 27) * Math.PI * 3))]).flat(), 2.4, [1, 1], FAR_LINE);
    },
  },
  campus: {
    dots: [...field(-186, -72, 14, 3, 12, 22), ...field(34, -72, 13, 3, 12, 22)],
    paint(o) {
      slab(o, -200, 176, 92).block(poly(-206, -92, -112, -128, -18, -92), BRICK, { w: 3.4, shade: 0.3 });
      slab(o, 22, 176, 92).block(poly(16, -92, 110, -128, 204, -92), BRICK, { w: 3.4, shade: 0.3 });
      slab(o, -28, 56, 214).block(poly(-36, -214, 0, -266, 36, -214), WINE, { w: 3.4, shade: 0.3 });
      o.flat(ell(0, -184, 17), PAPER).p.line(ell(0, -184, 17), 3.4, { closed: true, color: FAR_LINE });
      o.line([0, -184, 0, -195], 3, [1, 1]).line([0, -184, 8, -180], 3, [1, 1]);
      needle(o, 0, -266, 26);
    },
  },
  bathhouse: {
    dots: [...field(-178, -28, 30, 1, 12), ...Array.from({ length: 30 }, (_, i): Dot => { const [a, r] = [0.35 + ((i % 10) / 9) * 2.44, 40 + Math.floor(i / 10) * 24]; return [-30 + Math.cos(a) * r * 1.04, -58 - Math.sin(a) * r * 0.9]; }), ...Array.from({ length: 14 }, (_, i): Dot => { const [a, r] = [0.4 + ((i % 7) / 6) * 2.34, 20 + Math.floor(i / 7) * 16]; return [118 + Math.cos(a) * r, -54 - Math.sin(a) * r * 0.9]; })],
    paint(o) {
      mass(o, half(-30, -48, 108, 0.94));
      mass(o, half(118, -48, 56, 0.94));
      mass(o, half(-158, -48, 40, 0.94));
      needle(o, -30, -148, 30);
      slab(o, 172, 22, 176).flat(quad(168, -178, 30, 9), WINE);
      slab(o, -204, 408, 50);
    },
  },
  stadium: {
    dots: Array.from({ length: 150 }, (_, i): Dot => { const r = i % 3; const t = Math.floor(i / 3) / 49; return [-172 + 14 * r + t * (344 - 28 * r), -84 + r * 17 + 26 * Math.sin(t * Math.PI)]; }),
    paint(o) {
      for (const x of [-186, -70, 70, 186]) {
        o.line([x, 0, x, -190], 7, [1, 1], FAR_LINE).flat(quad(x - 22, -220, 44, 34), WINE).edge(quad(x - 22, -220, 44, 34), 3.4);
        for (let k = 0; k < 6; k++) o.flat(ell(x - 13 + (k % 3) * 13, -211 + Math.floor(k / 3) * 15, 4.6), PAPER);
      }
      mass(o, [-206, -98, -206, -98, -120, -86, 0, -78, 120, -86, 206, -98, 206, -98, 184, 8, 184, 8, -184, 8, -184, 8]);
      o.line([-206, -98, -120, -124, 0, -132, 120, -124, 206, -98], 7, [1, 1], FAR_LINE);
    },
  },
  factory: {
    dots: [...field(-190, -60, 31, 2, 12, 20), ...field(-184, -20, 30, 1, 12)],
    paint(o) {
      for (const [x, h] of [[-96, 236], [-20, 206], [58, 250]] as const) {
        const s = poly(x - 16, -60, x - 11, -h, x + 11, -h, x + 16, -60);
        mass(o, s);
        o.within(s, () => { for (let k = 0; k < 2; k++) o.flat(quad(x - 20, -h + 14 + k * 34, 40, 15), PINK); }).edge(s, 3.4);
      }
      for (let i = 0; i < 6; i++) mass(o, poly(-204 + i * 68, -70, -204 + i * 68, -112, -136 + i * 68, -70), BRICK);
      slab(o, -206, 412, 72);
    },
  },
  ministry: {
    dots: [...field(-188, -84, 13, 5, 12, 16), ...field(42, -84, 13, 5, 12, 16)],
    paint(o) {
      slab(o, -202, 404, 104);
      mass(o, poly(-76, -104, 0, -156, 76, -104), BRICK).flat(ell(0, -122, 10), PINK);
      for (let i = 0; i < 4; i++) o.box(-30 + i * 17, -98, 8, 100, PINK, { w: 2.6, shade: 0.3 });
      for (const x of [-150, 150]) o.line([x, -104, x, -170], 4, [1, 1], FAR_LINE).flat([x, -168, x + 18, -172, x + 34, -164, x + 34, -146, x + 16, -152, x, -148], TOMATO);
    },
  },
  airport: {
    dots: [...field(-196, -10, 33, 1, 12), ...field(-190, -56, 21, 4, 12, 11.5), ...field(112, -192, 8, 1, 9)],
    paint(o) {
      mass(o, [-206, 8, -206, 8, -206, -58, -160, -76, -20, -78, 66, -56, 66, 8, 66, 8]);
      const t = poly(130, 8, 134, -168, 158, -168, 162, 8);
      mass(o, t);
      mass(o, poly(108, -168, 96, -204, 196, -204, 184, -168));
      mass(o, poly(116, -204, 124, -218, 168, -218, 176, -204), WINE);
      needle(o, 146, -218, 34);
      // One that has been circling since noon.
      o.flat([-110, -196, -60, -206, -30, -220, -24, -218, -36, -198, -60, -186, -84, -170, -92, -172, -80, -190, -108, -188], WINE);
    },
  },
  'high-rise': {
    dots: [[-198, 270], [-118, 330], [-38, 300], [42, 352], [122, 284]].flatMap(([x, h]) => field(x! + 16, -h! + 22, 4, 12, 13, 20)),
    paint(o) {
      for (const [x, h] of [[-198, 270], [-118, 330], [-38, 300], [42, 352], [122, 284]] as const) {
        slab(o, x, 72, h, x === -118 || x === 42 ? BRICK : FAR);
        needle(o, x + 20, -h, 26);
        o.flat(quad(x + 38, -h - 14, 20, 14), WINE);
      }
    },
  },
};

/** The windows of each quarter, from the middle of its foot; which goes out when is up to `rank`. */
export const SPARKS = Object.fromEntries(DISTRICT_IDS.map((id) => [id, pick(QUARTERS[id].dots, WINDOWS[id])])) as unknown as Readonly<Record<DistrictId, readonly Dot[]>>;

/** The order in which windows go out: number k of n goes when so great a share has left. Every share is met exactly. */
export function ranks(n: number, seed: number): Float32Array {
  const order = Array.from({ length: n }, (_, i) => i);
  const rng = new Rng(seed);
  for (let i = n - 1; i > 0; i--) {
    const j = rng.int(i + 1);
    [order[i], order[j]] = [order[j]!, order[i]!];
  }
  const out = new Float32Array(n);
  order.forEach((k, i) => (out[k] = (i + 0.5) / n));
  return out;
}

// --------------------------------------------------------------------------------------------------------------- the town

export const BLOCKS = [
  { w: 236, h: 330, cols: 5, rows: 6 }, { w: 190, h: 420, cols: 4, rows: 8 }, { w: 270, h: 280, cols: 6, rows: 5 }, { w: 210, h: 372, cols: 4, rows: 7 }, { w: 250, h: 306, cols: 5, rows: 5 },
] as const;
export const BLOCK_PERIOD = 2600;
/** Which block stands where; the foot is on the line of the houses. */
export const TOWNSCAPE = [0, 1, 2, 3, 4, 1, 0, 3, 2, 4, 3, 0].map((kind, i) => ({ kind, x: 108 + i * 216.7, y: 24 + (i % 3) * 14 }));
export const blockLights = (kind: number): Dot[] => {
  const { w, h, cols, rows } = BLOCKS[kind]!;
  return field(-w / 2 + (w - (cols - 1) * 38) / 2, -h + 44, cols, rows, 38, 42);
};
export const BLOCK_LIGHT = { w: 19, h: 24 } as const;

export function paintSkyline(at: PicAtlas<string>): void {
  for (const id of DISTRICT_IDS) at.add(`q_${id}`, [-218, id === 'high-rise' ? -386 : -304, 218, 10], (p) => {
    const o = new Hand(p, FAR_LINE, 3.4, 0);
    QUARTERS[id].paint(o);
    // Panes without a light.
    for (const [x, y] of SPARKS[id]) o.flat(quad(x - SPARK.w / 2, y - SPARK.h / 2, SPARK.w, SPARK.h), mix(FAR_LINE, FAR, 0.35));
  });
  // For the night only: four points, as one draws a star without lifting the pen.
  at.add('star', [-11, -11, 11, 11], (p) => void new Hand(p, FAR_LINE, 2, 0).flat(poly(0, -10, 2.2, -2.2, 10, 0, 2.2, 2.2, 0, 10, -2.2, 2.2, -10, 0, -2.2, -2.2), mix(PAPER, SUNFLOWER, 0.35)), 1.6);
  at.add('spark', [-7, -8, 7, 8], (p) => void new Hand(p, FAR_LINE, 2, 0).flat(quad(-5, -6, 10, 12), SUNFLOWER).flat(quad(-5, -6, 10, 5), mix(SUNFLOWER, PAPER, 0.55)), 1.6);
  at.add('pane', [-14, -16, 14, 16], (p) => {
    const o = new Hand(p, TOWN_LINE, 3, 0);
    o.flat(quad(-10, -12.5, 20, 25), SUNFLOWER).flat(poly(-8, 12, 1, -12, 7, -12, -2, 12), mix(SUNFLOWER, PAPER, 0.6)).line([0, -12, 0, 12], 2.6, [1, 1]).edge(quad(-10, -12.5, 20, 25), 2.6);
  }, 1.6);
  BLOCKS.forEach(({ w, h }, i) => at.add(`block${i}`, [-w / 2 - 14, -h - 96, w / 2 + 14, 60], (p) => {
    const o = new Hand(p, TOWN_LINE, 5, 0.4);
    const c = i % 2 ? mix(TOWN, TOMATO, 0.2) : TOWN;
    const s = quad(-w / 2, -h, w, h + 70);
    // Roofs, each with something to receive or to boil.
    if (i === 0 || i === 4) o.block(poly(-w / 2 - 8, -h, -w / 2 + 34, -h - 52, w / 2 - 34, -h - 52, w / 2 + 8, -h), BRICK, { shade: 0.4 });
    if (i === 1) o.tank(-30, -h, 62, 34, BRICK);
    if (i === 3) o.aerial(20, -h, 74);
    if (i === 2) o.dish(-60, -h, 26, APRICOT).box(30, -h - 40, 34, 42, BRICK, { shade: 0.2 });
    o.flat(s, c).p.tone(s, WINE, (x, y) => 0.5 * Math.max(0, (y + h * 0.6) / (h * 0.6)) + 0.25 * Math.max(0, x / w), { slip: 0, pitch: 9 });
    o.edge(s).line([-w / 2 - 6, -h + 4, w / 2 + 6, -h + 4], 8, [1, 1]);
    for (const [x, y] of blockLights(i)) o.flat(quad(x - BLOCK_LIGHT.w / 2, y - BLOCK_LIGHT.h / 2, BLOCK_LIGHT.w, BLOCK_LIGHT.h), WINE);
  }));
  const cloud = (name: string, w: number, h: number, seed: number): void => at.add(name, [-w / 2, -h, w / 2, 14], (p) => {
    const c = mix(mix(PINK, TOMATO, 0.3), SUNFLOWER, 0.24);
    const s = lumps(0, -h * 0.46, w * 0.47, h * 0.4, 9, seed, 0.2).map((v, i) => (i % 2 ? Math.min(v, -4) : v));
    p.fill(s, c, { slip: 0, under: null }).tone(s, mix(SUNFLOWER, PAPER, 0.2), (_x, y) => 0.6 * Math.max(0, 1 + y / (h * 0.45)), { slip: 0, pitch: 10 });
  });
  cloud('cloud0', 420, 70, 5);
  cloud('cloud1', 270, 52, 12);
}
