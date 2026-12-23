/** Walter Pruett: a wardrobe with a cap on. Nothing about him moves that does not have to. */
import { rng, type Kit } from '../render/kit.ts';
import { Draw, ear, eye, front, handPlates, nose, on, patch, sleeve, socket, tuft, type HandStyle, type Look, type PersonDef, type PersonPlate, type Place, type Pt } from './kit.ts';

const SKIN = '#cf9c66', EAR = '#c08c57', NAIL = '#e2bd8c', HAIR = '#a3a69f', BROW = '#8d918c', IRIS = '#b4cdc4', CLOTH = '#5d7186', CAP = '#4f6277', BRASS = '#cf9f3f', GREEN = '#a09c63', DEEP = '#6b7f58', NAVY = '#2f3d58', WORN = '#6f7a48', BONE = '#b98f55', HORN = '#3a3036', ODD = '#6d4a2c', PEAK = '#2b2a31', PAPER = '#e9dfc4', BAG = '#dccfae';

/** `lift`: how far the near end of the moustache goes up; `low`: how far the lower lids do. */
interface Face { turn?: number; nod?: number; look: [number, number]; open?: number; brow?: [up: number, inner: number]; lift?: number; low?: number }
const FACES: Record<string, Face> = {
  rest: { look: [.5, .04] }, // a little to one side of you
  speak: { look: [.4, 0], brow: [2, 0] },
  letter: { look: [-.3, .95], open: .5, brow: [0, 8], nod: 15 },
  boots: { look: [.1, 1], open: .34, brow: [-4, 10], nod: 24, turn: 3 },
  window: { look: [1, -.4], open: 1.12, brow: [4, 8], turn: 13, nod: -6 },
  'c02.coat': { look: [.3, .1], open: .86, brow: [3, 5], lift: 3, nod: -3 },
  smile: { look: [.05, 0], open: .84, brow: [7, 2], lift: 34, low: 4, turn: -3 },
};
const face = (v: Look) => FACES[v.mood ?? 'rest'] ?? FACES.rest!;

/** Under the brush there is not much to be seen of it, whatever he says. */
function mouth(d: Draw, f: Face, say?: number) {
  const u = (f.lift ?? 0) * .4, low = (y: number) => d.line([398, y, .6], [446, y + 7, 4.6], [492, y - 1, .6]);
  if (say === 0) { d.black([[376, 526 - u, 1], [430, 522], [506, 522, 1], [494, 546], [448, 554], [398, 548]]); low(572); }
  else if (say === 1) { d.black([[404, 526, 1], [446, 522], [488, 524, 1], [478, 542], [446, 547], [414, 542]]); low(566); }
  else if (say === 2) { d.black([[384, 528 - u, 1], [440, 526], [502, 524, 1], [470, 537], [410, 538]]); low(560); }
  else { d.line([362, 532 - u * 1.6, 1.4], [384, 535 - u, 5.6], [440, 534, 6.6], [494, 532, 5], [512, 527, 1]); low(558); }
}
/** Clipped straight, with a ruler if there had been one. */
function brush(d: Draw, lift: number) {
  const x = 452, y = 492;
  for (const [s, l] of [[1, 84], [-1, 122]] as const) {
    const P = (u: number, v: number, c = 0): Pt => [x + s * u * l, y + v * 40 - (s < 0 ? lift * u * u : 0), c];
    tuft(d, [P(-.05, -.5), P(.4, -.62), P(.86, -.3), P(1.05, .3), P(1.06, .92, 1), P(.5, .98), P(-.05, .92, 1)], [P(0, -.5), P(.05, .9)], [P(.8, -.36), P(1.08, .9)], { ink: HAIR, h: 26, base: 62, n: 11, w: 3.6, ends: 7, seed: 8 + s });
  }
  d.region('moustache', [[326, 476 - lift], [440, 462], [544, 474], [546, 534], [440, 536], [322, 534 - lift]]);
}
/** The hair goes on under the cap, and so does the skull: later on he stands here with the cap in his hands. */
function head(k: Kit, v: Look) {
  const d = new Draw(k, 680), f = face(v), lids = v.lids ?? 1, [rise, inner] = f.brow ?? [0, 0];
  d.pose({ x: 345, y: 400, rx: 225, ry: 250, ...f }, () => {
    const back: Pt[] = [[240, 120], [160, 160], [118, 250], [112, 350], [130, 440], [176, 470], [250, 330], [280, 200]]; d.form(back, { ink: HAIR, cut: 'hair', base: 4, top: 46, bevel: 40, along: [[210, 110], [140, 270], [158, 480]] }).region('hair', back);
    const skin: Pt[] = [[186, 260], [214, 180], [300, 140], [410, 140], [482, 176], [508, 250], [504, 312], [524, 366], [540, 446], [544, 530], [520, 594], [440, 632], [316, 634], [208, 612], [156, 548], [146, 448], [160, 350]];
    const c = d.clay().mass(skin, 104, .4, 10).break([[270, 180], [262, 300], [238, 400], [236, 500], [310, 636]], .95, .05, 28);
    c.ridge([[258, 316, 0], [306, 298, 14], [350, 296, 17], [414, 310, 0]], 40, 20).ridge([[430, 308, 0], [470, 294, 16], [506, 308, 0]], 32, 18);
    socket(c, 344, 340, 27, 19, 13); socket(c, 464, 336, 20, 16, 11); c.ball(288, 434, 82, 74, 14).ball(508, 428, 42, 62, 9).ball(440, 506, 130, 60, 12).ball(442, 604, 110, 44, 13).ball(210, 560, 70, 70, 12).ball(560, 590, 100, 90, 20);
    const n = nose(d, c, { ridge: [[418, 296, 16], [446, 356, 50], [466, 408, 66]], wing: [402, 432, 25], side: 54, ball: 36, tip: 14, base: [456, 456] });
    d.form(skin, { ink: SKIN, cut: 'skin', ang: 128, bevel: 26, prof: 'round', clay: c }).region('face', skin);
    ear(d, { x: 158, y: 386, w: 36, h: 66, ink: EAR });
    n(); d.region('nose', [[416, 292], [460, 340], [508, 412], [488, 458], [388, 460], [374, 430], [410, 390]]);
    // wind, thirty years of it, from the front
    const up = f.lift ?? 0; if (up > 10) d.line([384, 440, .5], [326, 446, 4], [292, 474, 5], [286, 512, .8]).line([312, 372, .5], [336, 378, 3], [366, 372, .5]); else d.line([384, 446, .5], [330, 466, 3], [300, 500, 4.4], [296, 548, .8]).line([310, 372, .5], [270, 378, 2.4], [240, 396, .5]).line([298, 348, 1.6], [262, 344, .5]).line([298, 358, 1.8], [258, 368, .5]).line([410, 270, .5], [418, 288, 3.4], [414, 306, .5]).line([246, 252, .5], [340, 240, 2.4], [450, 248, .5]).line([230, 470, .5], [222, 510, 2.6], [236, 552, .5]);
    mouth(d, f, v.say as number | undefined); d.region('mouth', [[350, 520], [520, 516], [510, 570], [370, 574]]); brush(d, f.lift ?? 0);
    const o = (f.open ?? 1) * lids, low = f.low ?? 0; eye(d, { x: 344, y: 342, w: 29, up: 14, dn: 8 - low, look: f.look, slant: -4, open: o, r: 10.5, white: '#f6eed8', iris: IRIS, lid: 7.6, fold: 8, bag: 2 }); eye(d, { x: 464, y: 338, w: 21, up: 13, dn: 7.4 - low, look: [f.look[0] * .8, f.look[1]], slant: 3, open: o, r: 9.6, white: '#f6eed8', iris: IRIS, lid: 7, fold: 7, bag: 1.6 });
    d.region('eyes', [[308, 344], [344, 318], [464, 314], [492, 336], [464, 358], [344, 362]]);
    for (const [a, z] of [[[[404, 306 - rise - inner], [396, 324 - rise - inner], [340, 318 - rise], [286, 328 - rise], [276, 316 - rise], [326, 292 - rise]], 0], [[[432, 304 - rise - inner], [440, 320 - rise - inner], [474, 312 - rise], [506, 322 - rise], [510, 310 - rise], [478, 286 - rise]], 1]] as [Pt[], number][]) { tuft(d, a, [a[0]!, a[5]!, a[4]!], [a[1]!, a[2]!, a[3]!], { ink: BROW, h: 18, base: 66, n: 5, w: 3, ends: 8, seed: 3 + z }); d.region('brow', a, 3); }
    const top: Pt[] = [[176, 250], [188, 170], [260, 108], [380, 96], [470, 124], [512, 190], [510, 240], [486, 196], [400, 168], [300, 172], [236, 210], [214, 290], [196, 350], [168, 330]]; d.form(top, { ink: HAIR, cut: 'hair', bevel: 24, halo: 2.4, clay: d.clay().mass(top, 40, .5, 40), along: [[200, 340], [230, 180], [380, 124], [510, 190]] }).region('hair', top);
    // The spectacles of the later days belong here, over eyes and brows and still inside `pose`: `spectacles(d, …)` when f.glass is set.
  });
}
/** Set straight. Drawn for itself, so that it can also be held. */
function cap(k: Kit) {
  const d = new Draw(k, 740), all = (o: Pt[]) => d.region('cap', o), round = (x: number) => 86 * Math.sqrt(Math.max(0, 1 - ((x - 366) / 262) ** 2));
  const crown: Pt[] = [[104, 176], [74, 132], [78, 94], [150, 66], [300, 48], [460, 48], [600, 72], [664, 104], [662, 142], [622, 188], [480, 204], [240, 204]], c = d.clay().mass(crown, 58, .42, 26); c.fold([[120, 120, 22], [220, 142, 22], [330, 144, 0]], 24, 1, .2).fold([[640, 124, 20], [560, 150, 22], [470, 156, 0]], 24, -1, .2);
  d.form(crown, { ink: CAP, cut: 'cloth', bevel: 20, ang: 8, clay: c, halo: 3 }); all(crown); d.line([80, 100, .8], [180, 92, 3], [370, 84, 3.4], [560, 92, 3], [660, 108, .8]);
  const band: Pt[] = [[108, 168], [230, 188], [370, 194], [510, 188], [622, 172], [612, 234], [500, 252], [370, 258], [240, 252], [122, 230]]; d.form(band, { ink: '#39465a', cut: 'cloth', base: 40, top: 46, bevel: 4, ang: 87, halo: 2, fn: round }); all(band);
  const cord: Pt[] = [[122, 224, 11], [240, 246, 11], [370, 252, 11], [500, 246, 11], [612, 226, 11]]; d.form(d.brush(cord), { ink: BRASS, cut: 'metal', gloss: .3, base: 128, top: 136, bevel: 5, halo: 2, across: cord });
  const peak: Pt[] = [[250, 244, 1], [370, 254], [500, 250], [606, 230, 1], [648, 262], [618, 292], [520, 306], [400, 306], [304, 286]]; d.form(peak, { ink: PEAK, cut: 'leather', gloss: .7, base: 100, top: 124, bevel: 24, prof: 'dome', halo: 4, ang: 4 }); all(peak); d.line([290, 270, .6], [400, 292, 2.4], [520, 292, 2.4], [622, 276, .6]);
  const b: Pt[] = [[384, 152, 8], [508, 150, 8], [506, 206, 8], [446, 220], [386, 208, 8]]; d.form(b, { ink: BRASS, cut: 'enamel', gloss: .2, base: 140, top: 150, bevel: 8, ang: 6, halo: 3 }).white(b, .5); letters(d); d.region('badge', b);
  for (const x of [128, 606]) d.form(d.ell(x, 224, 11), { ink: BRASS, cut: 'metal', gloss: .7, base: 134, top: 146, bevel: 8, halo: 2 });
}
/** MOTORMAN, and under it 14. */
function letters(d: Draw) {
  const G: Record<string, [number, number][][]> = { M: [[[0, 1], [0, 0], [.5, .6], [1, 0], [1, 1]]], O: [[[.5, 0], [0, .3], [0, .7], [.5, 1], [1, .7], [1, .3], [.5, 0]]], T: [[[0, 0], [1, 0]], [[.5, 0], [.5, 1]]], R: [[[0, 1], [0, 0], [.8, .05], [.85, .4], [0, .52]], [[.4, .52], [1, 1]]], A: [[[0, 1], [.5, 0], [1, 1]], [[.2, .65], [.8, .65]]], N: [[[0, 1], [0, 0], [1, 1], [1, 0]]], 1: [[[.1, .25], [.55, 0], [.55, 1]]], 4: [[[.7, 1], [.7, 0], [0, .68], [1, .68]]] };
  const put = (t: string, x: number, y: number, w: number, h: number, gap: number, pen: number) => { [...t].forEach((q, i) => { for (const l of G[q]!) for (let j = 1; j < l.length; j++) { const a = l[j - 1]!, b = l[j]!, X = x + i * (w + gap), A: Pt = [X + a[0] * w, y + a[1] * h, pen], B: Pt = [X + b[0] * w, y + b[1] * h, pen]; d.line(A, [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2, pen], B); } }); };
  put('MOTORMAN', 394, 161, 9, 12, 4.6, 2); put('14', 430, 181, 13, 23, 6, 4);
}

type Arm = [Pt, Pt, Pt];
function body(k: Kit, v: Look) {
  const d = new Draw(k, 1240, { move: [102, 20] }), coat = v.wear === 'coat', arms = String(v.arms ?? ''), ink = coat ? NAVY : CLOTH, W = coat ? 14 : 0;
  const neck: Pt[] = [[380, 20], [360, 120], [370, 230], [520, 270], [680, 230], [690, 120], [660, 20]]; d.form(neck, { ink: SKIN, cut: 'skin', ang: 60, bevel: 14, clay: d.clay().mass(neck, 60, .5, 6) }).region('face', neck);
  for (const s of [1, -1] as const) {
    const X = (x: number) => (s > 0 ? x : 1036 - x), m = (p: Pt[]) => p.map(q => [X(q[0]), q[1], q[2] ?? 0] as Pt), out = s > 0 ? -1 : 1, over = s < 0 ? 170 : 0;
    // a door, and the shoulders are its upper corners
    const o = m([[410, 74], [300, 74], [150, 82 - W], [30, 98 - W], [-34 - W, 146], [-56 - W, 240], [-60 - W, 400], [-44 - W, 580], [518 + over, 580], [518 + over, 200], [470, 130]]), c = d.clay().mass(o, 104, .36, 24).ridge(m([[196, 240, 0], [186, 360, -20], [174, 480, -22]]), 42, 30);
    c.fold(m([[176, 432, 28], [96, 410, 26], [-20, 424, 0]]), 30, out).fold(m([[186, 340, 22], [106, 308, 20], [10, 316, 0]]), 28, out); if (!coat) c.fold(m([[430, 420, 20], [340, 440, 22], [250, 500, 0]]), 28, out);
    d.form(o, { ink, cut: 'cloth', bevel: 24, ang: s > 0 ? 126 : 54, clay: c, halo: 3 }).region('coat', o); d.line(...m([[200, 200, .5], [190, 340, 7], [176, 490, 6]])).line(...m([[214, 90, .5], [224, 140, 2.6], [204, 204, 3]]));
  }
  if (coat) {
    for (const [x, y, q] of [[398, 344, BONE], [600, 344, HORN], [398, 446, ODD], [600, 446, BONE], [398, 546, BONE], [600, 546, BONE]] as const) button(d, x, y, q, 20);
    for (const s of [1, -1] as const) { const m = (p: Pt[]) => p.map(q => [s > 0 ? q[0] : 1036 - q[0], q[1], q[2] ?? 0] as Pt), l = m([[372, 44], [318, 52], [266, 96], [240, 208, 1], [306, 238, 1], [282, 270, 1], [470, 326, 1], [528, 300], [470, 210], [400, 150]]); d.form(l, { ink, cut: 'cloth', base: 104, top: 130, bevel: 16, ang: s > 0 ? 66 : 114, halo: 4 }).region('coat', l); }
    collar(d, true);
  } else {
    for (const y of [262, 354, 446, 538]) for (const x of [404, 640]) button(d, x + (y - 262) * (x < 500 ? .04 : -.04), y, BRASS, 19); collar(d, false);
    const flap: Pt[] = [[704, 300, 1], [846, 288, 1], [852, 332, 1], [782, 346], [710, 340, 1]]; d.form(flap, { ink, cut: 'cloth', base: 124, top: 138, bevel: 9, ang: 176, halo: 3.4 }).region('coat', flap); button(d, 780, 330, BRASS, 9);
  }
  for (const s of [1, -1] as const) {
    const X = (x: number) => (s > 0 ? x : 1036 - x), up = arms.includes(s > 0 ? 'r' : 'l'), arm: Arm = up ? [[X(60), 280, 190], [X(20), 450, 184], [X(300), 366, 140]] : [[X(60), 270, 190], [X(14), 440, 182], [X(256), 508, 144]];
    sleeve(d, { pts: arm, ink, base: up ? 92 : 60, h: 84, only: 'fore', folds: .8 }); d.region('coat', d.limb(arm.slice(1)));
  }
}
const button = (d: Draw, x: number, y: number, ink: string, r: number) => { const b = d.ell(x, y, r), brass = ink === BRASS; d.form(b, { ink, cut: brass ? 'metal' : 'leather', gloss: brass ? .8 : .6, base: 128, top: 128 + r * .8, bevel: r * .6, halo: 3 }); if (brass) d.line([x - r * .5, y + r * .5, .6], [x + r * .1, y + r * .66, 2], [x + r * .6, y + r * .3, .6]); else for (const q of [-4.6, 4.6]) d.black(d.ell(x + q, y, 2.3)); d.region('buttons', b, 3); };
/** It stands up by itself and is hooked to the top. */
function collar(d: Draw, under: boolean) {
  const a: Pt[] = [[352, 96, 1], [368, 170], [430, 216], [536, 232, 1], [532, 178, 1], [440, 158], [392, 116], [380, 60]], b: Pt[] = [[536, 232, 1], [630, 214], [688, 166], [704, 96, 1], [676, 60], [664, 116], [620, 158], [532, 178, 1]];
  for (const [o, t] of [[a, 24], [b, 156]] as const) d.form(o, { ink: CLOTH, cut: 'cloth', base: under ? 60 : 84, top: under ? 80 : 104, bevel: 12, ang: t, halo: 3.4 }).region('coat', o);
  if (!under) { d.line([360, 112, .6], [386, 162, 2.4], [440, 196, 2.4], [524, 210, .8]).line([546, 210, .8], [624, 194, 2.4], [676, 154, 2.4], [696, 110, .6]); for (const x of [484, 588]) d.form(d.ell(x, 197, 8), { ink: BRASS, cut: 'metal', gloss: .7, base: 120, top: 128, bevel: 6, halo: 2 }); }
}

const HAND: HandStyle = { ink: SKIN, nail: NAIL, w: 1.22, joint: 1.08, taper: .96, old: .6, cuff: '#d9d0b8', sleeve: CLOTH }, COATED: HandStyle = { ...HAND, sleeve: NAVY };
/** Twenty-two years of a brass handle: on the pads, and darker in the lines, where no soap comes. */
function palm(d: Draw) {
  const r = rng(14), rough = (x: number, y: number, a: number, b: number, t: number) => { const o: Pt[] = [], c = Math.cos(t), q = Math.sin(t); for (let i = 0; i < 11; i++) { const w = i / 11 * Math.PI * 2, k = .82 + r() * .32, u = Math.cos(w) * a * k, v = Math.sin(w) * b * k; o.push([x + u * c - v * q, y + u * q + v * c]); } return o; };
  for (const [x, y, a, b, t] of [[122, 112, 38, 34, .3], [180, 142, 82, 20, 0], [236, 112, 34, 36, 0], [184, 104, 36, 24, 0], [112, 196, 14, 27, .1], [169, 208, 16, 30, 0], [226, 202, 15, 27, -.1], [275, 178, 12, 23, -.35], [60, 134, 25, 14, -.6]] as const) d.ink(rough(x, y, a, b, t), GREEN);
  for (let i = 0; i < 46; i++) d.ink(d.ell(82 + r() * 190, 74 + r() * 104, 1.4 + r() * 2.4), GREEN); // and wherever it has rubbed off to
  d.stroke(DEEP, [152, 72, 3], [156, 106, 9], [120, 146, 3]).stroke(DEEP, [128, 134, 3], [190, 128, 9], [268, 111, 3]).stroke(DEEP, [160, 102, 3], [212, 102, 8], [262, 90, 3]); for (const [x, y] of [[110, 172], [168, 184], [222, 180], [268, 160]] as const) d.stroke(DEEP, [x - 15, y, 2], [x, y + 3, 5], [x + 15, y, 2]);
  d.line([150, 70, .6], [153, 104, 4.4], [120, 143, .8]).line([134, 133, .8], [190, 127, 4.4], [264, 112, .8]).line([166, 101, .6], [210, 101, 3.4], [258, 90, .6]);
}
/** The right cuff of his coat: it has held the same handle. */
const cuff = (d: Draw) => { const [x0, x1, m] = d.w === 340 ? [58, 282, 166] : [34, 250, 140], o: Pt[] = [[x0 + 4, 0], [m, 12], [x1 - 4, 0], [x1 - 6, 14, 1], [(x1 + m) / 2, 22], [m, 24], [(x0 + m) / 2, 22], [x0 + 6, 14, 1]]; d.ink(o, WORN); };
/** One sheet, folded in four for a long time. */
function letter(k: Kit) {
  const d = new Draw(k, 440), o: Pt[] = [[40, 22, 1], [386, 12, 1], [424, 150, 1], [14, 164, 1]]; d.form(o, { ink: PAPER, cut: 'paper', base: 6, top: 14, bevel: 5, ang: 4, halo: 3 }).line([214, 17, 1], [218, 88, 2.4], [220, 157, 1]).line([28, 92, 1], [216, 86, 2.4], [404, 80, 1]);
  const r = rng(9); d.within(o, () => { for (let i = 0; i < 8; i++) { const y = 30 + i * 15.5; for (let x = 50 - i * 3; x < (i === 7 ? 200 : 366 + i * 5);) { const l = 12 + r() * 26, w: Pt[] = []; for (let j = 0; j <= l / 5; j++) w.push([x + j * 5, y - x * .028 + (j % 2 ? -2.4 : 1.6) * (.6 + r() * .7), 1.5]); d.line(...w); x += l + 11; } } }); d.region('paper', o);
}
/** Peppermints, a quarter, the corners of the bag twisted. */
function bag(k: Kit) {
  const d = new Draw(k, 220), o: Pt[] = [[70, 46], [44, 30], [18, 34, 1], [28, 52], [50, 62], [26, 116], [26, 194], [104, 206], [190, 196], [196, 118], [166, 60], [190, 46], [200, 26, 1], [168, 26], [138, 46], [104, 54]], c = d.clay().mass(o, 40, .46, 30);
  for (const [x, y, a] of [[78, 160, 24], [124, 168, 26], [100, 130, 24], [150, 140, 25], [54, 176, 20], [164, 176, 22]] as const) c.ball(x, y, a, a * .84, 13, 1.4);
  c.fold([[62, 66, 14], [78, 98, 16], [70, 136, 0]], 22, 1, .4).fold([[152, 64, 14], [138, 96, 14], [146, 128, 0]], 22, -1, .4); d.form(o, { ink: BAG, cut: 'cloth', ang: 70, bevel: 9, clay: c, halo: 3 }).line([50, 62, 1], [104, 70, 4], [166, 60, 1]).line([84, 72, 3], [88, 104, .6]).line([126, 72, 3], [122, 98, .6]).line([64, 40, .6], [52, 48, 2.6], [58, 58, .6]).line([154, 40, .6], [166, 46, 2.6], [160, 56, .6]).region('bag', o);
}

const HEAD: PersonPlate = { w: 340, h: 340, at: [165, 310], draw: head };
/** Head and cap. Without the cap (later days: it lies in his hands, plate `pruett.cap` in front) leave out the last part. */
const top = (x: number, y: number, rot: number, mood: string, hat: [number, number, number] = [6, -188, 0]) => on({ plate: 'pruett.head', x, y, rot, v: { mood } }, ['pruett.cap', ...hat]);
const BODY: Place = { plate: 'pruett.body', x: 0, y: 0, v: {} }, R = (p: string, x: number, y: number, rot: number) => front(`pruett.${p}`, x, y, rot);
const poses = (w: '' | 'coat'): Record<string, Place[]> => {
  const B = (v: Look = {}): Place => ({ ...BODY, v: w ? { wear: w, ...v } : v }), c = w ? 'c.' : '', L = R(`${c}loose.l`, 136, -28, 6);
  return {
    rest: [B(), ...top(0, -184, 0, w ? 'c02.coat' : 'rest'), w ? R('c.loose.r', -136, -28, -6) : R('give.r', -136, -30, 4), L],
    speak: [B(), ...top(0, -185, -1, 'speak'), w ? R('c.loose.r', -136, -28, -6) : R('give.r', -136, -30, 4), L],
    boots: [B(), ...top(4, -164, 3, 'boots', [12, -156, 4]), R(`${c}loose.r`, -132, -28, -6), L],
    window: [B(), ...top(8, -188, 1, 'window', [16, -192, 0]), R(`${c}loose.r`, -136, -28, -6), L],
    smile: [B(), ...top(-4, -184, -4, 'smile', [2, -190, -2]), R(`${c}loose.r`, -136, -28, -6), L],
  };
};
const U = poses(''), C = poses('coat'), LETTER: Place[] = [BODY, ...top(-4, -170, -4, 'letter', [2, -178, -3]), R('letter', -84, 4, -2), R('flat.r', -118, -30, -6), R('loose.l', 136, -28, 6)];

export const pruett: PersonDef = {
  id: 'pruett', looks: 'R', head: 'pruett.head', moods: ['rest', 'speak', 'letter', 'boots', 'window', 'smile', 'c02.coat', 'feels-pocket', 'gives-bag'],
  plates: {
    'pruett.body': { w: 620, h: 300, at: [311, 280], draw: body }, 'pruett.head': HEAD, 'pruett.cap': { w: 370, h: 160, at: [180, 124], draw: cap }, 'pruett.letter': { w: 220, h: 90, at: [110, 10], draw: letter }, 'pruett.bag': { w: 110, h: 108, at: [55, 28], draw: bag },
    'pruett.eyes': patch(HEAD, [136, 140, 266, 222]), 'pruett.mouth': patch(HEAD, [156, 232, 286, 318]),
    ...handPlates('pruett', HAND, { 'give.r': ['give', palm], 'loose.r': 'loose', 'loose.l': 'loose', 'flat.r': 'flat' }), ...handPlates('pruett', COATED, { 'c.loose.r': ['loose', cuff], 'c.loose.l': 'loose', 'c.flat.r': ['flat', cuff], 'c.hold.l': 'hold' }),
  },
  layout: {
    ...U, letter: LETTER, 'c02.coat': C.rest!,
    'feels-pocket': [{ ...BODY, v: { wear: 'coat', arms: 'r' } }, ...top(4, -176, 2, 'letter', [8, -184, 1]), { plate: 'pruett.c.flat.r', x: -88, y: -90, rot: -96 }, R('c.loose.l', 136, -28, 6)],
    'gives-bag': [{ ...BODY, v: { wear: 'coat' } }, ...top(-2, -182, -4, 'smile', [2, -190, 0]), R('c.loose.r', -136, -28, -6), R('bag', 10, -18, -4), R('c.hold.l', 112, -30, 2)],
    'c02.coat+speak': C.speak!, 'c02.coat+boots': C.boots!, 'c02.coat+window': C.window!, 'c02.coat+smile': C.smile!, // the same, once he has it on again
    hand: LETTER, 'hand-on-letter': LETTER,
  },
  patches: { blink: { plate: 'pruett.eyes', frames: [{ lids: .5 }, { lids: 0 }] }, speech: { plate: 'pruett.mouth', frames: [{ say: 0 }, { say: 1 }, { say: 2 }] } },
  regions: ['cap', 'badge', 'hair', 'brow', 'eyes', 'nose', 'moustache', 'mouth', 'ears', 'face', 'coat', 'buttons', 'right-hand', 'left-hand', 'paper', 'bag'],
};
