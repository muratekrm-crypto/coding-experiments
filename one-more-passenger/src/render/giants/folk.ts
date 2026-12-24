/**
 * The people at the windows of a giant: the same faces as everywhere in the game, painted small and once, on the giant's own sheet.
 * Laid by the processor from the drawings of `peopleAtlas`, in slices.
 */
import { Brush, clamp, type Color, type Drawings } from '../crowd/paint.ts';
import type { PicAtlas } from '../ink.ts';
import { INK, mix, PAPER, PINK, rgb, SUNFLOWER, TOMATO, TURQUOISE } from '../palette.ts';
import { makeLook, SKIN, type Look } from '../people/look.ts';
import { peopleAtlas } from '../people/view.ts';

export const FEELS = ['calm', 'worried', 'scream', 'asleep'] as const;
export type Feel = (typeof FEELS)[number];
/** So many different people live in each giant. */
export const FOLK = 14;
export type Theme = 'town' | 'sailors' | 'fans' | 'students' | 'guests' | 'bath' | 'workers' | 'clerks' | 'travellers';

const FACE: Record<Feel, { mouth: string; eyes: string | null; open: number; pupil: number; brow: number; worry: number }> = {
  calm: { mouth: 'm_grin', eyes: null, open: 1, pupil: 0.46, brow: 0, worry: 0 },
  worried: { mouth: 'm_wavy', eyes: null, open: 1.08, pupil: 0.36, brow: -0.04, worry: 0.3 },
  scream: { mouth: 'm_scream', eyes: null, open: 1.22, pupil: 0.24, brow: -0.12, worry: 0.34 },
  asleep: { mouth: 'm_sleep', eyes: 'e_sleep', open: 1, pupil: 0, brow: 0, worry: 0.1 },
};
const MINT = mix(TURQUOISE, PAPER, 0.5);
const HATS: Partial<Record<Theme, readonly (readonly [string, number, number])[]>> = {
  sailors: [['c_beanie', PAPER, TURQUOISE], ['c_sun', SUNFLOWER, TOMATO], ['c_flat', TOMATO, PAPER]],
  fans: [['c_beanie', TOMATO, PAPER], ['c_beanie', PAPER, TOMATO], ['c_cap', SUNFLOWER, TOMATO], ['c_cap', TOMATO, SUNFLOWER]],
  bath: [['c_scarf', PAPER, TOMATO], ['c_scarf', PINK, PAPER], ['c_scarf', SUNFLOWER, PAPER], ['c_scarf', MINT, PAPER]],
  workers: [['c_hard', SUNFLOWER, PAPER], ['c_hard', PAPER, TOMATO], ['c_hard', TOMATO, PAPER], ['c_hard', SUNFLOWER, TOMATO]],
  guests: [['c_fedora', INK, PINK], ['c_scarf', PINK, PAPER], ['c_fedora', TOMATO, PAPER]],
  travellers: [['c_sun', PAPER, TOMATO], ['c_cap', TURQUOISE, PAPER], ['c_bucket', PINK, PAPER]],
};

export function townsfolk(theme: Theme, i: number): Look {
  const kind = theme === 'students' && i % 3 === 0 ? 'student' : theme === 'sailors' && i === 5 ? 'cat' : 'regular';
  const look = makeLook(kind, 300 + i * 17 + theme.length * 91);
  const hats = HATS[theme];
  const every = theme === 'workers' || theme === 'bath' ? 1 : 2;
  if (hats && i % every === 0 && kind !== 'cat') {
    const [cell, a, b] = hats[(i / every) % hats.length | 0]!;
    look.hat = { cell, a, b };
    if (look.hair && !['h_long', 'h_bob', 'h_tufts'].includes(look.hair.cell)) look.hair = null;
  }
  if (theme === 'bath') look.clothes = { cell: 'w_stripes', a: PAPER, b: [TOMATO, TURQUOISE, SUNFLOWER][i % 3]! };
  if (theme === 'clerks') {
    look.clothes = { cell: 'w_suit', a: [mix(TURQUOISE, INK, 0.5), mix(INK, TOMATO, 0.4), TURQUOISE][i % 3]!, b: PAPER };
    look.hat = null;
    if (i % 2) look.glasses = { cell: i % 4 === 1 ? 'g_round' : 'g_square', a: INK, b: PAPER };
  }
  if (theme === 'guests' && i % 2) look.clothes = { cell: 'w_suit', a: mix(INK, PINK, 0.2), b: PAPER };
  // Small faces side by side turn brown: here everybody is printed a little lighter.
  if (look.skin === SKIN.brown || look.skin === SKIN.deep) look.skin = mix(look.skin, SUNFLOWER, 0.22);
  return look;
}

let brush: Brush | null = null;
let loading: { brush: Brush; steps: Generator<void, void> } | null = null;
/** Loads the brush with the drawings of people, once for all giants, a few milliseconds at a time. True = it is loaded. */
export function dipBrush(): boolean {
  if (brush) return true;
  if (!loading) {
    const { atlas, source } = peopleAtlas();
    const d: Drawings = { px: source.resource as Uint8Array, width: source.width, height: source.height, cell: (n) => atlas.get(n) };
    const b = new Brush();
    loading = { brush: b, steps: b.load(d) };
    return false;
  }
  if (!loading.steps.next().done) return false;
  brush = loading.brush;
  loading = null;
  return true;
}
function hold(): Brush {
  while (!dipBrush());
  return brush!;
}

/** What a picture of a person covers: they are round about (0, 0) with radius 1, the hat sticks out. */
export const FOLK_BOX = [-1.42, -1.62, 1.42, 1.28] as const;
export type FolkPic = `f${number}_${Feel}`;

/** Orders all of them. `size` = radius of a person in design units. */
export function orderFolk(at: PicAtlas<string>, theme: Theme, size: number, scale: number): void {
  const looks = Array.from({ length: FOLK }, (_, i) => townsfolk(theme, i));
  looks.forEach((look, i) => {
    for (const feel of FEELS) {
      const box = FOLK_BOX.map((v) => v * size) as [number, number, number, number];
      at.add(`f${i}_${feel}`, box, (p) => {
        const c = portrait(look, feel, size * scale);
        p.g.drawImage(c, box[0], box[1], box[2] - box[0], box[3] - box[1]);
      });
    }
  });
}

/** One person, `r` pixels in radius. */
function portrait(look: Look, feel: Feel, r: number): HTMLCanvasElement {
  const b = hold();
  const [x0, y0, x1, y1] = FOLK_BOX;
  const W = Math.max(4, Math.ceil((x1 - x0) * r));
  const H = Math.max(4, Math.ceil((y1 - y0) * r));
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext('2d')!;
  const img = g.createImageData(W, H);
  const f = FACE[feel];
  const seed = look.seed;
  const turn = (((seed * 7.3) % 1) - 0.5) * 1.3;
  const side = turn < 0 ? -1 : 1;
  const nod = ((seed * 3.7) % 1) * 0.5 - 0.1;
  const lean = (((seed * 11.7) % 1) - 0.5) * 0.24;
  const [cl, sl] = [Math.cos(lean), Math.sin(lean)];
  const eye = Math.min(1.2, look.eyeSize) * 1.22;
  const gap = Math.max(look.eyeGap, 0.24 * eye);
  const skin = rgb(look.skin);
  const paper = rgb(PAPER);
  const dark = rgb(INK);
  const hair = rgb(look.hairColor);
  const strand = rgb(mix(INK, PINK, 0.4));
  const shade = rgb(mix(look.skin, mix(TOMATO, INK, 0.3), 0.32));
  const teeth = ['m_grin', 'm_scream', 'm_sleep'].includes(f.mouth);
  const cat = look.kind === 'cat';
  const blind = look.glasses?.cell === 'g_sun';
  const put = (name: string | undefined, x: number, y: number, sx: number, sy: number, a: Color, c: Color, ink = 1): ((u: number, v: number) => void) => {
    const plate = name ? b.plate(name) : null;
    return plate ? (u, v) => b.lay(plate, (u - x) / sx, (v - y) / sy, a, c, ink) : () => {};
  };
  const body = [put(look.clothes.cell, 0, 0.02, 1, 1, rgb(look.clothes.a), rgb(look.clothes.b))];
  if (look.beard && look.beard.cell !== 's_stubble') body.push(put(look.beard.cell, look.beard.cell === 's_goatee' ? 0.1 * turn : 0, look.beard.cell === 's_goatee' ? 0.7 : 0, 1, 1, hair, strand));
  const top = [
    ...(look.hair ? [put(look.hair.cell, 0, 0, 1, 1, rgb(look.hair.a), rgb(look.hair.b), 0.9)] : []),
    ...(look.hat ? [put(look.hat.cell, 0, 0, side, 1, rgb(look.hat.a), rgb(look.hat.b))] : []),
  ];
  const stache = look.stache && feel !== 'asleep' ? look.stache : null;
  const face = [put(cat ? 'm_yowl' : f.mouth, 0.1 * turn, stache ? 0.56 : 0.48, 1.12 * side, 1.12, teeth ? rgb(mix(TOMATO, PINK, 0.35)) : rgb(mix(look.skin, TOMATO, 0.5)), paper)];
  if (f.eyes && !blind) for (const s of [-1, 1]) face.push(put(f.eyes, s * gap + 0.15 * turn, -0.18, s * eye, eye, paper, paper));
  const over = [
    ...(stache ? [put(stache.cell, 0.12 * turn, 0.29, 0.96, 0.96, rgb(stache.a), strand)] : []),
    put(look.nose, 0.05 * side + 0.13 * turn, 0.05, look.noseSize * side * 0.98, look.noseSize * 0.98, cat ? paper : skin, cat ? rgb(PINK) : rgb(mix(PAPER, look.skin, 0.35))),
    ...(look.glasses ? [put(look.glasses.cell, 0.14 * turn, -0.18, 0.95 * eye, 0.95 * eye, rgb(look.glasses.a), paper)] : []),
    ...[-1, 1].map((s) => {
      const brow = b.plate(look.brow);
      const [bx, by] = [s * (gap + 0.06) + 0.13 * turn, -0.2 - 0.34 * eye + f.brow];
      return (u: number, v: number): void => b.lay(brow, (s * (u - bx)) / 0.95, (v - by + f.worry * s * (u - bx) * -1) / 0.95, hair, strand, 1);
    }),
  ];
  const aa = 1 / r;
  const line = 0.105;
  const px = new Float64Array(6);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const X = x0 + (i + 0.5) / r;
    const Y = y0 + (j + 0.5) / r;
    // A squarish bean, open below: the rest of them is behind the sill.
    const [ex, ey] = [X / 0.98, Y / 1.1];
    const rho = Math.pow(Math.pow(Math.abs(ex), 2.4) + Math.pow(Math.abs(ey), 2.4), 1 / 2.4);
    const cover = clamp(0.5 - (rho - 1) / aa);
    const inner = clamp(0.5 - (rho - 1 + line) / aa);
    const [u, v] = [cl * X + sl * Y, cl * Y - sl * X];
    // Over white and over black: what differs is what one sees through.
    for (let pass = 0; pass < 2; pass++) {
      b.r = b.g = b.b = pass;
      if (cover > 0) {
        b.over(dark, cover);
        if (inner > 0) {
          const [r0, g0, b0] = [b.r, b.g, b.b];
          b.set(skin);
          for (const l of body) l(X * 1.04, Y * 0.96);
          if ((X * 0.5 + Y * 0.866) * 0.72 + (X * X + Y * Y) * 0.4 > 0.92) b.over(shade, 0.5);
          b.r = r0 + (b.r - r0) * inner;
          b.g = g0 + (b.g - g0) * inner;
          b.b = b0 + (b.b - b0) * inner;
        }
      }
      for (const l of top) l(X, Y / 1.04);
      for (const l of face) l(u, v);
      if (!f.eyes && !blind) for (let s = -1; s <= 1; s += 2) {
        const ry = 0.31 * eye * f.open;
        const qx = (u - s * gap - 0.15 * turn) / (0.25 * eye * f.open * (1 - 0.18 * turn * s));
        const qy = (v + 0.2) / ry;
        const q = Math.hypot(qx, qy);
        if (q > 1.6) continue;
        const soft = aa / ry;
        b.over(paper, clamp(0.5 - (q - 1) / soft));
        b.over(dark, clamp(0.5 - (Math.hypot(qx - turn * 0.45, qy - nod * 0.4) - f.pupil) / soft));
        b.over(dark, clamp(0.5 - (Math.abs(q - 1) - 0.17) / soft));
      }
      for (const l of over) l(u, v);
      px[pass * 3] = b.r;
      px[pass * 3 + 1] = b.g;
      px[pass * 3 + 2] = b.b;
    }
    const alpha = clamp(1 - (px[3]! - px[0]!));
    if (alpha <= 0.004) continue;
    const o = (j * W + i) * 4;
    img.data[o] = (255 * px[0]!) / alpha;
    img.data[o + 1] = (255 * px[1]!) / alpha;
    img.data[o + 2] = (255 * px[2]!) / alpha;
    img.data[o + 3] = 255 * alpha;
  }
  g.putImageData(img, 0, 0);
  return canvas;
}
