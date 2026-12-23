import { away, type PicAtlas, toned } from '../../ink.ts';
import { Rng } from '../../../engine/rng.ts';
import { ell, Hand, lumps, poly, quad, rrect } from '../kit.ts';
import { paintPuffs } from '../noon/animals.ts';
import { CORAL, DEEP, FAR_INK, HILL, HILL2, INK, mix, PAPER, SEA, SKY, SUNFLOWER } from './colors.ts';

/** Where the sea ends, in the units of the layer far away. */
export const HORIZON = 592;
/** The water comes in strips, far to near: upper edge, and how fast it goes by. */
export const STRIPS = [
  { y: HORIZON, depth: 0.08 }, { y: 614, depth: 0.12 }, { y: 646, depth: 0.19 }, { y: 692, depth: 0.29 }, { y: 752, depth: 0.43 }, { y: 826, depth: 0.6 },
] as const;
/** A strip joins itself after this. */
export const TILE = 640;

/** The bay and what is behind it. Origin of everything that floats: the middle of its waterline. */
export function paintBay(at: PicAtlas<string>): void {
  // ------------------------------------------------------------------------------------------------------------- water
  STRIPS.forEach(({ y }, i) => {
    const next = STRIPS[i + 1]?.y ?? 916;
    const h = next - y + 26;
    const color = SEA[i]!;
    const n = [20, 16, 12, 9, 7, 5][i]!;
    const lift = [2.5, 3.5, 5, 7, 9.5, 12][i]!;
    const w = [1.6, 2, 2.6, 3.4, 4.4, 5.6][i]!;
    at.add(`sea${i}`, [-6, -lift - 8, TILE + 6, h], (p) => {
      const o = new Hand(p, FAR_INK, w, 0);
      const rng = new Rng(40 + i);
      // Waves as a sign painter does them: hollow, with a point where they meet.
      const crest: number[] = [];
      const per = TILE / n;
      for (let k = -1; k <= n + 1; k++) for (const [t, d] of [[0, 1], [0, 1], [0.12, 0.62], [0.3, 0.22], [0.5, 0.04], [0.72, 0.26], [0.9, 0.7]] as const) crest.push((k + t) * per, -lift * d * (1 + 0.24 * Math.sin(((k + n) % n) * 2.4)));
      const body = [...crest.slice(0, -12), TILE + 20, h + 30, TILE + 20, h + 30, -20, h + 30, -20, h + 30];
      o.flat(body, color);
      p.tone(body, mix(color, INK, 0.2), (_x, yy) => 0.42 * Math.max(0, 1 - Math.abs(yy - 4 - lift) / (h * 0.42)), { slip: 0 });
      p.line(crest, w * 1.5, { color: mix(color, PAPER, 0.62), uneven: 0.35 });
      // Short strokes, a few of them light.
      const strokes = [16, 13, 12, 10, 8, 7][i]!;
      for (let k = 0; k < strokes; k++) {
        const len = per * rng.range(0.5, 1.15);
        const [x, yy] = [((k + rng.range(0, 0.8)) / strokes) * TILE, lift + 4 + rng.next() * (next - y - lift - 6)];
        const c = rng.chance(0.4) ? mix(color, PAPER, 0.5) : mix(color, INK, 0.16);
        for (const dx of [-TILE, 0, TILE]) p.line([x + dx, yy, x + dx + len * 0.25, yy + lift * 0.42, x + dx + len * 0.5, yy, x + dx + len * 0.75, yy + lift * 0.42, x + dx + len, yy], w, { color: c, ends: [0.2, 0.2], seed: k + 9 });
      }
    });
  });
  at.add('glint', [-40, -6, 40, 6], (p) => void p.line([-34, 0, 0, 1, 34, 0], 7, { color: PAPER, ends: [0.1, 0.1] }));

  // ------------------------------------------------------------------------------------------------------------- hills
  const hill = (name: string, w: number, h: number, seed: number, color: number, crest: (t: number) => number, houses: number): void =>
    at.add(name, [-w / 2, -h - 40, w / 2, 8], (p) => {
      const rng = new Rng(seed);
      const o = new Hand(p, mix(color, INK, 0.2), 2.6, 0);
      const edge = (t: number): number => -h * Math.max(0, crest(t));
      const top: number[] = [];
      for (let k = 0; k <= 26; k++) top.push((k / 26 - 0.5) * w, edge(k / 26) + (k % 26 ? rng.range(-2.5, 2.5) : 0));
      const s = [...top, w / 2, 9, w / 2, 9, -w / 2, 9, -w / 2, 9];
      // Pines along the crest.
      for (let k = 0; k < 16; k++) {
        const t = rng.range(0.1, 0.9);
        const [x, y, r] = [(t - 0.5) * w, edge(t), rng.range(7, 13)];
        if (rng.chance(0.4)) o.flat(poly(x - 5, y + 4, x, y - r * 2.6, x + 5, y + 4), mix(color, INK, 0.08));
        else o.line([x, y + 4, x, y - r], 3, [1, 1], mix(color, INK, 0.08)).flat(ell(x, y - r * 1.2, r * 1.3, r * 0.66), mix(color, INK, 0.08));
      }
      o.flat(s, color);
      p.tone(s, mix(color, SKY, 0.6), (_x, y) => 0.7 * Math.max(0, 1 + y / (h * 0.62)), { slip: 0 });
      // Folds of the land, and what grows in rows on them.
      for (let k = 0; k < Math.round(w / 85); k++) {
        const t = rng.range(0.16, 0.84);
        const [x, y] = [(t - 0.5) * w, edge(t) * rng.range(0.25, 0.8)];
        const len = rng.range(26, 70);
        const slope = Math.sign(0.5 - t) * -0.32;
        for (let j = 0; j < 3; j++) o.line([x + j * 9, y + j * 9, x + len * 0.5 + j * 9, y + len * 0.5 * slope - 4 + j * 9, x + len + j * 9, y + len * slope + j * 9], 2.6, [0.3, 0.2], mix(color, INK, 0.1));
      }
      // A village: paper walls, coral roofs, no bigger than crumbs.
      for (let k = 0; k < houses; k++) {
        const t = 0.5 + (rng.next() + rng.next() - 1) * 0.42;
        const x = (t - 0.5) * w;
        const y = edge(t) * rng.range(0.04, 0.66);
        const [a, b] = [rng.range(12, 20), rng.range(8, 13)];
        o.flat(quad(x - a / 2, y - b, a, b), mix(PAPER, color, 0.16)).flat(poly(x - a / 2 - 2, y - b + 1, x - a / 4, y - b - 6, x + a / 4, y - b - 6, x + a / 2 + 2, y - b + 1), mix(CORAL, color, 0.16)).flat(quad(x - 2, y - b + 3, 3.6, 4.6), mix(color, INK, 0.2));
      }
    });
  hill('hill0', 1240, 176, 3, HILL, (t) => 0.95 * Math.sin(Math.PI * t) ** 1.2 * (0.72 + 0.28 * Math.sin(t * 13 + 1)), 20);
  hill('hill1', 900, 122, 8, HILL2, (t) => Math.sin(Math.PI * Math.pow(t, 0.8)) ** 1.1 * (0.8 + 0.2 * Math.sin(t * 17)), 14);
  hill('hill2', 1420, 236, 21, mix(HILL, SKY, 0.45), (t) => Math.sin(Math.PI * t) ** 1.5 * (0.74 + 0.2 * Math.cos(t * 11) + 0.08 * Math.sin(t * 31)), 9);

  // A slim lighthouse on a rock. It has nobody's address either.
  at.add('light', [-150, -330, 150, 16], (p) => {
    const o = new Hand(p, FAR_INK, 4, 0.5);
    const rock = [-138, 12, -138, 12, -112, -12, -70, -22, -40, -40, 26, -42, 66, -22, 104, -16, 138, 12, 138, 12];
    o.block(rock, mix(HILL2, INK, 0.12), { shade: 0.6 });
    const shaft = poly(-17, -36, -11, -246, 11, -246, 17, -36);
    o.flat(shaft, PAPER).within(shaft, () => { for (let k = 0; k < 3; k++) o.flat(quad(-24, -92 - k * 74, 48, 36), CORAL); });
    p.tone(shaft, toned(PAPER), (x) => 0.55 * Math.max(0, (x + 3) / 16), { slip: 0 });
    o.edge(shaft).block(quad(-19, -254, 38, 9), PAPER, { w: 3.4, shade: 0 });
    o.block(quad(-10, -280, 20, 26), SUNFLOWER, { w: 3.4, shade: 0 }).line([0, -280, 0, -255], 2, [1, 1]);
    o.block(poly(-15, -279, -8, -296, 0, -304, 8, -296, 15, -279), CORAL, { w: 3.4, shade: 0.3 }).line([0, -304, 0, -320], 3.4, [1, 0.5]);
    o.block(quad(30, -62, 40, 26), PAPER, { w: 3.2, shade: 0.4 }).block(poly(25, -61, 38, -78, 62, -78, 75, -61), CORAL, { w: 3.2, shade: 0.3 }).flat(quad(46, -52, 8, 16), FAR_INK);
    o.flat(rrect(-4, -58, 8, 16, 3), FAR_INK).flat(rrect(-3, -150, 6, 11, 2), FAR_INK);
  }, 1.25);

  // ------------------------------------------------------------------------------------------------------------- traffic
  // The ferry: two decks, one funnel, all the time in the world. It sails to the left.
  at.add('ferry', [-206, -172, 206, 20], (p) => {
    const o = new Hand(p, FAR_INK, 4.4, 0.7);
    o.line([-128, -92, -128, -160], 4.4, [1, 0.7]).line([124, -92, 124, -146], 4.4, [1, 0.7]);
    o.block(poly(126, -144, 160, -138, 126, -128), CORAL, { w: 3, shade: 0 });
    // Funnel with a band.
    const f = poly(8, -92, 14, -150, 48, -150, 50, -92);
    o.flat(f, CORAL).within(f, () => void o.flat(quad(0, -136, 60, 14), SUNFLOWER)).edge(f).block(quad(9, -158, 44, 10), DEEP, { w: 3.4, shade: 0 });
    o.block(rrect(-114, -122, 62, 34, 6), PAPER, { shade: 0.3 });
    for (let k = 0; k < 3; k++) o.flat(quad(-106 + k * 17, -114, 12, 13), DEEP);
    o.block(rrect(-150, -94, 290, 32, 5), PAPER, { shade: 0.35 }).block(rrect(-172, -66, 338, 34, 5), PAPER, { shade: 0.35 });
    for (let k = 0; k < 15; k++) o.flat(rrect(-140 + k * 18.4, -84, 11, 13, 3), k % 5 === 3 ? SUNFLOWER : DEEP);
    for (let k = 0; k < 16; k++) o.flat(rrect(-160 + k * 20.2, -56, 12, 14, 4), k % 6 === 1 ? SUNFLOWER : DEEP);
    const hull = [-200, -34, -200, -34, 190, -34, 190, -34, 176, 14, 176, 14, -168, 14, -168, 14, -188, -8];
    o.flat(hull, PAPER).within(hull, () => { o.flat(quad(-210, -16, 420, 9), CORAL).flat(quad(-210, 2, 420, 20), DEEP); });
    p.tone(hull, toned(PAPER), away(hull, 0.5), { slip: 0 });
    o.edge(hull);
    for (const x of [-60, 70]) o.p.line(ell(x, -48, 7), 4, { closed: true, color: CORAL });
  }, 1.3);
  at.add('sail', [-54, -132, 54, 16], (p) => {
    const o = new Hand(p, FAR_INK, 3.6, 0.5);
    o.line([0, -4, 2, -124], 4, [1, 0.7]);
    o.block([4, -118, 4, -118, 26, -70, 40, -22, 40, -22, 6, -20, 6, -20], PAPER, { shade: 0.5 }).block([-3, -104, -3, -104, -22, -62, -36, -22, -36, -22, -4, -20, -4, -20], CORAL, { shade: 0.4 });
    o.block([-46, -14, -46, -14, 48, -14, 48, -14, 32, 8, -32, 8], PAPER, { shade: 0.5 });
  }, 1.3);
  // Two in a small boat, and neither has caught anything.
  at.add('skiff', [-76, -74, 86, 18], (p) => {
    const o = new Hand(p, FAR_INK, 4, 0.6);
    for (const [x, c, hat] of [[-24, CORAL, PAPER], [22, SUNFLOWER, CORAL]] as const) o.block([x - 15, -8, x - 13, -36, x, -48, x + 13, -36, x + 15, -8], c, { w: 3.6, shade: 0.4 }).block([x - 17, -44, x - 9, -58, x + 9, -58, x + 17, -44], hat, { w: 3.4, shade: 0 });
    o.line([28, -24, 54, -52, 80, -62], 3, [1, 0.4]).line([80, -62, 82, 6], 1.4, [1, 1]);
    const hull = [-70, -22, -70, -22, -30, -12, 30, -12, 66, -26, 66, -26, 46, 12, -48, 12];
    o.flat(hull, PAPER).within(hull, () => void o.flat(quad(-80, -4, 160, 7), SUNFLOWER)).edge(hull);
  }, 1.3);
  at.add('buoy', [-34, -78, 34, 14], (p) => {
    const o = new Hand(p, FAR_INK, 4, 0.6);
    o.block(poly(-14, -14, -7, -52, 7, -52, 14, -14), CORAL, { shade: 0.5 }).flat(poly(-11, -26, -9, -38, 9, -38, 11, -26), PAPER).block(ell(0, -60, 9), SUNFLOWER, { w: 3.4, shade: 0 });
    o.block([-28, -8, -22, -17, 22, -17, 28, -8, 20, 8, -20, 8], CORAL, { shade: 0.4 });
  }, 1.4);
  // Gulls far off: wings up, wings down.
  for (const [k, d] of [-1, 0.5].entries()) at.add(`far_gull${k}`, [-36, -26, 36, 22], (p) => {
    const o = new Hand(p, FAR_INK, 3, 0);
    for (const c of [FAR_INK, PAPER]) o.line([-31, d * 13 + 4, -17, d * 11 - 3, 0, 2, 17, d * 11 - 3, 31, d * 13 + 4], c === PAPER ? 5 : 10, [0.35, 0.35], c).flat(ell(0, 2, c === PAPER ? 8 : 10.5, c === PAPER ? 4.4 : 7), c);
  }, 1.2);

  // Clouds that a hand cut out of paper.
  const cloud = (name: string, w: number, h: number, seed: number): void =>
    at.add(name, [-w / 2, -h, w / 2, 14], (p) => {
      const c = mix(SKY, PAPER, 0.84);
      const s = lumps(0, -h * 0.46, w * 0.44, h * 0.42, 9, seed, 0.2).map((v, i) => (i % 2 ? Math.min(v, -4) : v));
      p.fill(s, c, { slip: 0, under: null }).tone(s, SKY, (_x, y) => 0.5 * Math.max(0, 1 + y / (h * 0.5)), { slip: 0 });
    });
  cloud('cloud0', 300, 96, 5);
  cloud('cloud1', 210, 70, 12);
  paintPuffs(at, FAR_INK);
}
