import type { PicAtlas } from '../../ink.ts';
import { ell, Hand, lumps, poly, quad } from '../kit.ts';
import { BUTTER, DEEP, INK, MINT, mix, PAPER, PINK, ROW_INK, SUNFLOWER, TOMATO, TURQUOISE } from './colors.ts';

/** The cat's coat: a dark one with a bib, so that it cannot be taken for the one that rides the bus. */
export const COAT = mix(INK, PINK, 0.2);
const BIRD = mix(TURQUOISE, mix(INK, PAPER, 0.4), 0.55);

type Box = readonly [number, number, number, number];
const adder = (at: PicAtlas<string>) => (name: string, box: Box, draw: (o: Hand) => void, scale = 1.5): void => at.add(name, box, (p) => draw(new Hand(p, INK, 5, 0.6)), scale);

/** Animals, washing and steam. Joints are where `life.ts` expects them. Everybody looks to the right. */
export function paintAnimals(at: PicAtlas<string>): void {
  paintCat(at);
  paintPigeons(at);
  paintWash(at);
  paintPuffs(at, ROW_INK);
}

/** The cat is the same in every act: nobody knows how it gets there first. */
export function paintCat(at: PicAtlas<string>): void {
  const add = adder(at);
  const shine = mix(COAT, PINK, 0.4);

  // Sitting. Origin: between the paws on the ground. The head sits at (8, -84).
  add('cat_sit', [-50, -96, 46, 8], (o) => {
    o.block([-14, -86, -34, -58, -42, -26, -36, -4, -20, 2, 26, 2, 30, -4, 24, -40, 24, -70, 14, -86], COAT, { shade: 0.5 });
    o.flat([4, -80, 20, -76, 23, -56, 16, -36, 6, -44, 0, -62], PAPER, 0.5);
    o.line([-30, -34, -18, -38, -8, -28, -6, -12], 3, [0.3, 0.4], shine);
    o.block([8, -8, 6, 0, 10, 3, 30, 3, 32, -4, 24, -10], PAPER, { w: 4, shade: 0 }).line([16, -4, 16, 2], 2.4).line([23, -5, 23, 2], 2.4);
    o.block([-22, -6, -20, 2, 0, 3, 2, -4, -8, -10], PAPER, { w: 4, shade: 0 });
  });
  // The same without the near paw, which washes.
  add('cat_wash', [-50, -96, 46, 8], (o) => {
    o.block([-14, -86, -34, -58, -42, -26, -36, -4, -20, 2, 22, 2, 24, -20, 22, -44, 24, -70, 14, -86], COAT, { shade: 0.5 });
    o.flat([4, -80, 20, -76, 21, -56, 14, -36, 6, -44, 0, -62], PAPER, 0.5);
    o.block([4, -8, 4, 2, 24, 3, 26, -4, 18, -10], PAPER, { w: 4, shade: 0 }).block([-22, -6, -20, 2, 0, 3, 2, -4, -8, -10], PAPER, { w: 4, shade: 0 });
  });
  // Stretching: rear up, chest down. Head at (44, -22).
  add('cat_stretch', [-66, -84, 82, 8], (o) => {
    o.block([-46, -74, -24, -70, -6, -48, 20, -30, 44, -26, 72, -6, 74, 2, 40, 2, 10, -6, -14, -22, -24, -26, -22, -4, -16, 2, -36, 2, -42, -18, -54, -40, -58, -62], COAT, { shade: 0.5 });
    o.block([58, -8, 56, 2, 76, 3, 78, -4, 70, -9], PAPER, { w: 4, shade: 0 }).block([-38, -4, -38, 3, -14, 3, -16, -4], PAPER, { w: 4, shade: 0 });
    o.line([-40, -60, -24, -54, -14, -42], 3, [0.3, 0.4], shine);
  });
  // Trunk of the running cat, middle of the body at the origin.
  add('cat_run', [-56, -30, 56, 30], (o) => {
    o.block([-50, -6, -34, -20, 0, -16, 34, -22, 50, -10, 48, 8, 30, 14, 0, 12, -30, 18, -48, 10], COAT, { shade: 0.5 });
    o.flat([36, 2, 46, -4, 46, 8, 34, 12, 20, 11], PAPER, 0.4);
  });
  // Head, seen from the front; origin where it joins the neck. Eyes are drawn live at (±13, -2).
  add('cat_head', [-48, -48, 48, 32], (o) => {
    o.block([-32, -4, -32, -4, -34, -40, -34, -40, -12, -26, 12, -26, 34, -40, 34, -40, 32, -4, 32, -4, 27, 14, 12, 23, -12, 23, -27, 14], COAT, { shade: 0.45 });
    o.flat(poly(-28, -22, -29, -32, -18, -25), PINK).flat(poly(28, -22, 29, -32, 18, -25), PINK);
    o.flat([0, -14, 5, 2, 17, 8, 14, 18, 0, 21, -14, 18, -17, 8, -5, 2], PAPER);
    o.flat([-5, 5, 5, 5, 0, 11], PINK).p.line([-5, 5, 5, 5, 0, 11], 2.4, { closed: true });
    o.line([0, 11, 0, 14, -7, 17], 2.6, [1, 0.5]).line([0, 14, 7, 17], 2.6, [1, 0.5]);
    for (const s of [-1, 1]) for (const k of [0, 1]) o.line([s * 18, 9 + k * 5, s * 32, 7 + k * 7, s * 44, 8 + k * 11], 2, [1, 0.3], k ? PAPER : INK);
  });
  add('cat_shut', [-22, -8, 22, 8], (o) => { for (const s of [-1, 1]) o.line([s * 13 - 8, -2, s * 13, 3, s * 13 + 8, -2], 3.4, [0.5, 0.5], PAPER); });
  add('cat_tongue', [-8, -4, 8, 12], (o) => void o.block([-5, 0, 5, 0, 4, 8, -4, 8], PINK, { w: 2.6, shade: 0 }));
}

function paintPigeons(at: PicAtlas<string>): void {
  const add = adder(at);
  // A pigeon, 50 long, feet at the origin; and its body in the air.
  const bird = (o: Hand, head: readonly [number, number], dy: number): void => {
    o.block([-38, -17 + dy, -22, -24 + dy, -8, -33 + dy, 8, -34 + dy, 19, -24 + dy, 16, -11 + dy, 2, -5 + dy, -14, -8 + dy, -38, -10 + dy], BIRD, { w: 4.4, shade: 0.5 });
    const [hx, hy] = head;
    // Neck and head in one: a shimmering collar is all the neck there is.
    o.block([2, -30 + dy, hx - 9, hy - 2, hx - 5, hy - 9, hx + 3, hy - 9, hx + 9, hy - 2, hx + 6, hy + 7, 19, -20 + dy, 10, -16 + dy], mix(BIRD, PINK, 0.5), { w: 4.4, shade: 0 });
    o.block(poly(hx + 7, hy - 4, hx + 17, hy + 2, hx + 7, hy + 4), SUNFLOWER, { w: 2.6, shade: 0 });
    o.flat(ell(hx + 1, hy - 2, 4.2), PAPER).flat(ell(hx + 2, hy - 2, 2.1), INK);
    o.line([-26, -15 + dy, -8, -11 + dy, 5, -18 + dy], 3, [0.4, 0.4]).line([-20, -20 + dy, -6, -17 + dy], 2.6, [0.4, 0.4]);
  };
  const feet = (o: Hand): void => {
    for (const x of [-4, 6]) o.line([x, -9, x - 1, 0, x + 7, 2], 6, [1, 0.8]).line([x, -9, x - 1, 0, x + 7, 2], 2.6, [1, 0.8], TOMATO);
  };
  add('bird', [-40, -56, 42, 6], (o) => { feet(o); bird(o, [15, -41], 0); });
  add('bird_peck', [-40, -56, 48, 8], (o) => { feet(o); bird(o, [27, -12], -1); });
  add('bird_fly', [-46, -30, 48, 26], (o) => {
    o.block([-22, -2, -42, -10, -42, 8, -22, 8], BIRD, { w: 4.4, shade: 0 });
    o.block([-26, 2, -10, -9, 14, -9, 24, -14, 34, -9, 30, 2, 12, 11, -12, 12], BIRD, { w: 4.4, shade: 0.5 });
    o.flat(ell(24, -4, 7, 6), mix(BIRD, PINK, 0.55)).flat(ell(27, -8, 3.6), PAPER).flat(ell(28, -8, 1.8), INK).block(poly(32, -10, 44, -5, 32, -3), SUNFLOWER, { w: 2.6, shade: 0 });
  });
  // One wing, joined at the origin, stretched up.
  add('bird_wing', [-30, -52, 24, 8], (o) => {
    o.block([10, 2, 14, -18, 4, -46, -4, -48, -10, -38, -16, -36, -18, -24, -24, -20, -20, -8, -10, 4], mix(BIRD, PAPER, 0.35), { w: 4.2, shade: 0.35 }).line([-6, -34, 0, -10], 2.6, [0.4, 0.6]).line([-14, -22, -4, -4], 2.6, [0.4, 0.6]);
  });
  add('feather', [-12, -18, 12, 18], (o) => void o.block([0, -14, 7, -4, 3, 10, 0, 15, -6, 4, -6, -6], mix(BIRD, PAPER, 0.5), { w: 2.8, shade: 0 }).line([0, -10, 0, 14], 1.8));
}

/** Washing, hung from y = 0. In the lighter ink of the houses. */
function paintWash(at: PicAtlas<string>): void {
  const wash = (name: string, box: Box, draw: (o: Hand) => void): void => at.add(name, box, (p) => draw(new Hand(p, ROW_INK, 4, 0.6)), 1.2);
  const pegs = (o: Hand, ...xs: number[]): void => xs.forEach((x) => void o.box(x - 2.5, -5, 5, 12, SUNFLOWER, { w: 2, shade: 0, slip: 0 }));
  wash('w_shirt', [-36, -8, 36, 66], (o) => {
    o.block([-14, 1, -32, 12, -32, 12, -27, 29, -27, 29, -17, 24, -17, 24, -18, 58, -18, 58, 18, 58, 18, 58, 17, 24, 17, 24, 27, 29, 27, 29, 32, 12, 32, 12, 14, 1, 0, 7], PAPER, { shade: 0.35 }).line([0, 8, 0, 56], 2).line([-7, 34, -7, 42], 2).flat(ell(0, 22, 1.8), ROW_INK).flat(ell(0, 38, 1.8), ROW_INK);
    pegs(o, -14, 14);
  });
  wash('w_long', [-28, -8, 28, 92], (o) => {
    o.block(poly(-20, 0, 20, 0, 22, 84, 5, 85, 0, 34, -5, 85, -22, 84), mix(PINK, PAPER, 0.35), { shade: 0.35 }).line([-19, 9, 19, 9], 2.4, [1, 1]);
    for (let i = 0; i < 3; i++) for (const s of [-1, 1]) o.flat(ell(s * 12, 26 + i * 18, 3.4), TOMATO);
    pegs(o, -16, 16);
  });
  wash('w_cloth', [-46, -8, 46, 70], (o) => {
    const s = quad(-40, 0, 80, 60);
    o.block(s, MINT, { shade: 0.3 }).within(s, () => { for (let i = 0; i < 4; i++) o.flat(quad(-40, 6 + i * 15, 80, 5.5), TURQUOISE); }).edge(s);
    pegs(o, -36, 0, 36);
  });
  wash('w_socks', [-28, -8, 28, 44], (o) => {
    for (const [x, c] of [[-14, TOMATO], [12, DEEP]] as const) o.block([x - 7, 0, x - 7, 0, x + 6, 0, x + 6, 0, x + 6, 20, x + 16, 28, x + 13, 36, x - 1, 33, x - 7, 22], c, { shade: 0.2, w: 3.4 }).line([x - 6, 7, x + 5, 7], 2.6, [1, 1], PAPER);
    pegs(o, -14, 12);
  });
  wash('w_pants', [-34, -8, 34, 52], (o) => {
    o.block([-26, 0, -26, 0, 26, 0, 26, 0, 27, 22, 27, 22, 8, 40, 8, 40, 0, 31, -8, 40, -8, 40, -27, 22, -27, 22], BUTTER, { shade: 0.3 });
    for (let i = 0; i < 6; i++) o.flat(ell(-16 + (i % 3) * 16, 10 + Math.floor(i / 3) * 11, 3), TOMATO);
    pegs(o, -20, 20);
  });
}

/** Steam and smoke, in the ink of the layer it rises in. */
export function paintPuffs(at: PicAtlas<string>, ink: number): void {
  for (const [i, seed] of [4, 9].entries()) {
    at.add(`puff${i}`, [-34, -30, 34, 30], (p) => {
      const o = new Hand(p, ink, 4, 0.4);
      const s = lumps(0, 0, 26, 21, 7, seed, 0.16);
      o.block(s, PAPER, { shade: 0.35 }).line([-12, -4, -4, -11, 4, -5], 2.4, [0.4, 0.3]);
    }, 1.1);
  }
}
