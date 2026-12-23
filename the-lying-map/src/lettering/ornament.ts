// What stands round a title: a penman's flourish and a compass rose. Drawn like letters, so that they write themselves.
import { random, sway } from '../ink/index.ts';
import { Setting } from './setting.ts';
import { along, between, moved, type Stroke } from './strokes.ts';

export interface OrnamentOptions {
  /** cap height of the title it belongs to, in pixels */
  size: number;
  /** from tip to tip, in cap heights */
  wide?: number;
  rose?: boolean;
  seed?: number;
  frame?: number;
}

/** The right half of the flourish under the title: two strands that part, cross, and roll themselves up. */
const UNDER = [
  '46,3@14/1 104,15@-6/4.6 178,-9@-14/1.1 252,-17@8/4.4 318,4@52/1.2 322,25@140/2.8 300,30@208/1.2 293,17@-60/2.4 305,10@30/0.9',
  '50,-3@-14/0.9 110,-15@2/3 180,6@16/1 246,15@-4/3.2 298,1@-30/1 352,-9@-2/2.6 402,5@24/0.7',
];
/** and the pair of quills on both sides of THE */
const BESIDE = [
  '0,0@6/0.8 46,4@-8/3.6 96,-6@-4/1.4 132,2@70/1.2 118,14@186/2.8 104,5@-70/1.2 114,-1@20/0.8',
  '14,-7@4/0.6 52,-6@-6/1.8 84,-13@-6/0.6',
];

const flip = (s: Stroke): Stroke => {
  const { a, b, ...rest } = moved(s, (x, y) => [-x, y]);
  // turned over, an outline runs the other way round
  return { ...rest, a: b, b: a };
};
/** The left hand does what the right hand did. `off` parts the two from the middle. */
const both = (lines: readonly string[], off = 0) => lines.flatMap((l) => {
  const right = along(l, 2.5).map((s) => moved({ ...s, nose: 3 }, (x, y) => [x + off, y]));
  return [...right.map(flip), ...right];
});

/** Eight points, each split down its middle: one side in the light, one in the shade. North has a lily. */
function rose(r: number): Stroke[] {
  const out: Stroke[] = [];
  const at = (deg: number, d: number) => `${(Math.sin((deg * Math.PI) / 180) * d).toFixed(2)},${(Math.cos((deg * Math.PI) / 180) * d).toFixed(2)}`;
  const thin = r * 0.022;
  const point = (deg: number, long: number, waist: number, half: number) => {
    // in the shade: the side turned right and down
    const dark = Math.cos(((deg + 90 - 135) * Math.PI) / 180) > 0 ? 1 : -1;
    out.push(between(`0,0 ${at(deg, long)}`, `${at(deg + dark * half, waist)} ${at(deg, long)}`));
    out.push(...along(`0,0/${thin} ${at(deg - dark * half, waist)}/${thin} | ${at(deg - dark * half, waist)}/${thin} ${at(deg, long)}/${thin} | ${at(deg, long)}/${thin} 0,0/${thin}`));
  };
  for (const d of [45, 135, 225, 315]) point(d, r * 0.66, r * 0.2, 45);
  for (const d of [0, 90, 180, 270]) point(d, r, r * 0.2, 45);
  // Rings run behind the points: they are only drawn between them.
  for (const [ring, w] of [[0.5, 1], [0.545, 2]] as const) {
    for (let q = 0; q < 8; q++) {
      const long = q % 2 ? r * 0.66 : r;
      const next = q % 2 ? r : r * 0.66;
      const clear = (l: number) => (Math.atan((r * 0.142 * (1 - (ring * r) / l)) / (ring * r)) * 180) / Math.PI * 1.25 + 0.8;
      const a = q * 45 + clear(long);
      const b = q * 45 + 45 - clear(next);
      if (b - a < 3) continue;
      out.push(...along([0, 0.33, 0.67, 1].map((u) => `${at(a + (b - a) * u, ring * r)}/${thin * w}`).join(' ')));
    }
  }
  // the lily
  const y = r * 1.08;
  const k = r * 0.012;
  const lily = [
    `0,${y}/${k} 0,${y + 9 * k}/${k * 6} 0,${y + 22 * k}/${k * 0.8}`,
    `${1 * k},${y + 2 * k}@80/${k} ${7 * k},${y + 12 * k}@50/${k * 3} ${13 * k},${y + 7 * k}@-90/${k * 1.4}`,
    `${-1 * k},${y + 2 * k}@100/${k} ${-7 * k},${y + 12 * k}@130/${k * 3} ${-13 * k},${y + 7 * k}@-90/${k * 1.4}`,
    `${-6 * k},${y + 1 * k}/${k * 1.6} ${6 * k},${y + 1 * k}/${k * 1.6}`,
  ];
  out.push(...along(lily.join(' | ')));
  return out;
}

const settle = (list: readonly Stroke[], k: number, seed: number, frame: number) => {
  const p = random(seed)() * 900 + frame * 31;
  const far = 0.25 * Math.pow(k * 3.6, 0.45);
  const strokes = list.map((s) => moved(s, (x, y): [number, number] => [
    x * k + far * sway(p + (x + y) * 0.02), -y * k + far * sway(p + 300 + (x - y) * 0.02),
  ]));
  return new Setting(strokes, strokes.map(() => 0), [], 1);
};

/** The flourish that goes under a title, a compass rose in its middle. Zero is the middle of the rose. */
export function flourish({ size, wide = 8, rose: want = true, seed = 3, frame = 0 }: OrnamentOptions): Setting {
  const k = size / 100;
  const stretch = (wide * 100) / 804;
  const lines = both(UNDER).map((s) => moved(s, (x, y) => [x * stretch, y * Math.sqrt(stretch)]));
  return settle(want ? [...rose(44), ...lines] : lines, k, seed, frame);
}

/** The two quills beside a small word. Zero is the middle of the word; `room` is its width in pixels. */
export function quills(size: number, room: number, seed = 4, frame = 0): Setting {
  const k = size / 100;
  return settle(both(BESIDE, room / 2 / k + 26), k, seed, frame);
}
