/** Tom Gadd: hair like a brush, too much wrist, and one corner of a closed mouth that goes up before the sentence does. */
import { rng, type Kit } from '../render/kit.ts';
import { Draw, HANDS, eye, hand, knit, nose, on, patch, sleeve, socket, trace, type HandPose, type HandStyle, type Look, type PersonDef, type PersonPlate, type Place, type Pt } from './kit.ts';

const SKIN = '#9a6a45', EAR = '#8d5f3d', NAIL = '#c79a72', HAIR = '#2d2a35', PLUM = '#614669', WOOL = '#b08f4c', PASTE = '#e9e1cb', LINEN = '#ded5be', HORN = '#3a3036', NAVY = '#2f3d58', GREY = '#7d7f7c', BONE = '#b98f55';

/** `smile`: how far the one corner is up, 0..1.5. */
interface Face { turn?: number; nod?: number; look: [number, number]; open?: number; brow?: [up: number, inner: number, near: number]; smile: number }
const FACES: Record<string, Face> = {
  rest: { look: [.1, 0], brow: [0, 8, 0], smile: .45 },
  grin: { look: [0, -.05], open: 1.06, brow: [6, 8, 6], smile: 1.3, turn: -4, nod: -3 },
  speak: { look: [0, 0], open: 1.08, brow: [6, 6, 0], smile: .6, turn: -3 },
  sorry: { look: [0, -.45], open: 1.05, brow: [8, 20, 0], smile: .9, nod: 7, turn: -2 },
  looks: { look: [.35, .9], open: .5, brow: [2, 6, 0], smile: .3, nod: 12, turn: 5 },
  'c02.coat': { look: [.1, .1], open: .5, brow: [8, 12, 0], smile: .95, nod: -5 },
  'shelf.coat': { look: [0, 0], open: 1, brow: [8, 12, 4], smile: 1, turn: -3 },
  pockets: { look: [.6, .9], open: .5, brow: [-2, -4, 0], smile: .1, nod: 11, turn: 7 },
  found: { look: [-.85, .35], open: .95, brow: [-2, 18, 0], smile: -.35, nod: 9, turn: 9 },
};
const face = (v: Look) => FACES[v.mood ?? 'rest'] ?? FACES.rest!;

/** Always shut while he smiles. The near corner is the one that goes. */
function mouth(d: Draw, f: Face, say?: number) {
  const s = f.smile, x = 344 - s * 13, y = 524 - s * 25, low = (dy = 0) => d.line([384, 545 + dy, .5], [408, 550 + dy, 4.4], [432, 543 + dy, .5]);
  if (say === 0) { const o: Pt[] = [[x + 14, y + 4, 1], [378, 513], [412, 513], [444, 516, 1], [430, 536], [400, 543], [370, 535]]; d.black(o).within(o, () => { d.form([[346, 502], [402, 507], [450, 504], [444, 520], [402, 523], [358, 521]], { ink: '#ded2b6', cut: 'enamel', gloss: .1, base: 30, top: 34, bevel: 6, ang: 0 }); }); d.line([x, y, 1], [x + 14, y + 2, 5], [378, 511, 6.2], [412, 511, 6.2], [444, 515, 5], [453, 514, 1]); low(12); }
  else if (say === 1) { d.black([[366, 520], [382, 510], [406, 509], [426, 517], [420, 534], [398, 539], [374, 535]]); d.line([354, 522, .8], [368, 515, 5], [384, 507, 6], [406, 506, 6], [428, 515, 5], [437, 522, .8]); low(9); }
  else if (say === 2) { d.black([[x + 14, y + 6, 1], [380, 518], [414, 518], [442, 518, 1], [412, 529], [380, 531]]); d.line([x, y, 1], [x + 14, y + 5, 5], [380, 517, 6], [414, 517, 6], [449, 517, 1]); low(3); }
  else { d.line([x - 6, y - 5, 1.4], [x + 10, y + 3 + s, 6.2], [370, 522 - s * 4, 6.8], [394, 521, 6.8], [408, 524, 5.4], [430, 519, 6.4], [448, 518 + Math.max(0, -s) * 10, 1.2]); low(); }
  if (s > .2) d.line([x - 12, y - 20, .6], [x - 18, y - 2, 2.2 + s * 2.2], [x - 10, y + 16, .6]);
}
function head(k: Kit, v: Look) {
  const d = new Draw(k, 640, { flip: true }), f = face(v), lids = v.lids ?? 1, say = v.say as number | undefined, [rise, inner, one] = f.brow ?? [0, 0, 0];
  d.pose({ x: 335, y: 390, rx: 170, ry: 240, ...f }, () => {
    // the brush: short at the sides, on top it stands
    const side: Pt[] = [[300, 120], [226, 136], [194, 180], [180, 250], [182, 330], [206, 372], [236, 330], [256, 262], [310, 210]]; d.form(side, { ink: HAIR, cut: 'hair', base: 4, top: 40, bevel: 34, along: [[240, 100], [196, 240], [214, 400]] }).region('hair', side);
    const skin: Pt[] = [[216, 250], [240, 196], [310, 172], [400, 172], [456, 202], [472, 262], [463, 306], [477, 350], [472, 398], [456, 452], [450, 504], [446, 548], [430, 596], [398, 622], [362, 612], [318, 556], [266, 466], [230, 390], [214, 310]];
    const c = d.clay().mass(skin, 92, .46, 12).break([[268, 190], [262, 310], [254, 400], [312, 510], [380, 620]], .95, .05, 26);
    c.ridge([[262, 304, 0], [310, 286, 11], [372, 300, 0]], 34, 18).ridge([[418, 298, 0], [448, 286, 10], [474, 300, 0]], 26, 16);
    socket(c, 318, 338, 31, 13, 13); socket(c, 446, 334, 22, 11, 10); c.ball(290, 408, 58, 46, 14).ball(462, 404, 30, 44, 8).ball(312, 486, 50, 50, -10).ball(404, 594, 56, 34, 9).ball(462, 560, 80, 104, 30);
    const n = nose(d, c, { ridge: [[394, 300, 12], [420, 366, 46], [450, 436, 62]], wing: [400, 453, 15], side: 40, ball: 20, tip: 8, base: [430, 470], ink: .95 });
    d.form(skin, { ink: SKIN, cut: 'skin', ang: 128, bevel: 22, prof: 'round', clay: c }).region('face', skin);
    const ear: Pt[] = [[222, 340], [186, 306], [156, 330], [160, 396], [186, 440], [218, 424]]; d.form(ear, { ink: EAR, cut: 'skin', ang: 60, base: 30, top: 54, bevel: 14, halo: 2, fn: (x, y) => -17 * Math.max(0, 1 - ((x - 190) / 16) ** 2 - ((y - 372) / 36) ** 2) }).line([208, 344, 1], [184, 328, 4], [174, 356, 3], [192, 384, 5.4], [194, 414, 1]).region('ears', ear);
    n(); d.region('nose', [[392, 300], [430, 350], [478, 436], [450, 476], [386, 476], [378, 450], [404, 392]]);
    if (inner > 14) d.line([382, 262, .5], [386, 284, 3], [380, 300, .5]);
    mouth(d, f, say); d.region('mouth', [[318, 490], [456, 496], [446, 552], [400, 562], [340, 548]]);
    const o = (f.open ?? 1) * lids; eye(d, { x: 318, y: 340, w: 33, up: 17, dn: 9, look: f.look, slant: 3, open: o, lid: 9, bag: 1.6, r: 11.5, fold: 10, white: '#f4ead2' }); eye(d, { x: 446, y: 336, w: 23, up: 16, dn: 8, look: [f.look[0] * .8, f.look[1]], slant: -2, open: o, lid: 8, bag: 1.2, r: 10.5, fold: 9, white: '#f4ead2' });
    d.region('eyes', [[276, 344], [318, 312], [446, 308], [474, 336], [444, 356], [318, 362]]);
    d.black([[262, 312 - rise - one], [306, 282 - rise - one], [366, 296 - rise - inner - one * .5], [370, 304 - rise - inner - one * .5], [310, 298 - rise - one]]).black([[420, 300 - rise - inner], [424, 292 - rise - inner], [454, 280 - rise], [482, 300 - rise], [452, 295 - rise]]).region('brow', [[258, 312 - rise - one], [310, 274 - rise - one], [450, 272 - rise], [486, 300 - rise], [380, 306 - rise]], 2);
    brush(d);
  });
}
/** Stiff and black, all of it upright, as if he pasted with it. */
function brush(d: Draw) {
  const r = rng(26), line = trace([[232, 292], [240, 240], [284, 208], [350, 196], [412, 200], [456, 222], [472, 258]], false, undefined, 3), at = (t: number) => line[Math.min(line.length - 1, Math.round(t * (line.length - 1)))]!;
  const n = 15, tip = (t: number, k: number): Pt => { const q = at(t), long = 84 + 58 * Math.sin(Math.PI * Math.min(1, .18 + t * .72)), lean = -66 + 98 * t; return [q[0] + lean * k, q[1] - long * k, 1]; }, o: Pt[] = [];
  for (let i = 0; i <= 22; i++) { const q = at(i / 22); o.push([q[0], q[1] + (i % 2 ? 4 + r() * 7 : -3), 1]); } // the hairline, not cut with a ruler
  for (let i = n; i-- > 0;) { o.push(tip((i + .95) / n, .74 + r() * .07)); const e = tip((i + .5 + (r() - .5) * .5) / n, .94 + r() * .2); o.push(e); } o.push(tip(0, .7));
  const c = d.clay().mass(o, 46, .5, 40); d.form(o, { ink: HAIR, cut: 'hair', gloss: .3, bevel: 12, halo: 2.6, clay: c, along: [[322, 330], [336, 180], [356, 20]] });
  d.within(o, () => { for (let i = 0; i < 30; i++) { const t = (i + r() * .8) / 30, a = tip(t, -.06), b = tip(t, .42 + r() * .1), e = tip(t, .86 + r() * .16); d.line([a[0], a[1], 1], [b[0], b[1], 4.6], [e[0], e[1], .6]); } });
  d.region('hair', o);
}

type Wear = 'jacket' | 'navy' | 'grey';
type Arm = [Pt, Pt, Pt];
function body(k: Kit, v: Look) {
  const d = new Draw(k, 1120, { move: [42, 20] }), wear = (v.wear ?? 'jacket') as Wear, arms = String(v.arms ?? ''), up = v.up === true;
  const neck: Pt[] = [[446, -20], [444, 80], [420, 200], [520, 260], [616, 200], [588, 80], [580, -20]]; d.form(neck, { ink: SKIN, cut: 'skin', ang: 60, bevel: 14, clay: d.clay().mass(neck, 60, .5, 6) }).black([[440, -30], [446, 54], [500, 92], [548, 88], [566, 50], [560, -30]]).region('neck', neck);
  const shirt: Pt[] = [[430, 150], [400, 560], [640, 560], [610, 150], [520, 230]]; d.form(shirt, { ink: LINEN, cut: 'cloth', base: 20, top: 44, bevel: 60, ang: 98 }).region('jacket', shirt);
  if (wear === 'jacket') jacket(d, up); else if (wear === 'navy') navy(d); else grey(d);
  scarf(d, wear);
  const ink = wear === 'jacket' ? PLUM : wear === 'navy' ? NAVY : GREY, reg = wear === 'jacket' ? 'jacket' : 'coat';
  for (const s of [1, -1] as const) {
    const X = (x: number) => (s > 0 ? x : 1036 - x), way = arms.includes(s > 0 ? 'r' : 'l') ? arms : '';
    const arm: Arm = way.startsWith('neck') ? [[X(262), 270, 124], [X(176), 446, 126], [X(306), 158, 90]] : way.startsWith('chest') ? [[X(250), 260, 116], [X(180), 452, 114], [X(356), 368, 88]] : way.startsWith('pocket') ? [[X(200), 280, 140], [X(92), 408, 138], [X(306), 512, 122]]
      : wear === 'navy' ? [[X(170), 270, 170], [X(110), 440, 168], [X(290), 516, 150]] : wear === 'grey' ? [[X(210), 260, 144], [X(150), 440, 142], [X(306), 508, 118]] : [[X(250), 260, 116], [X(196), 440, 112], [X(330), 484, 88]];
    if (way.startsWith('neck')) { sleeve(d, { pts: arm, ink, base: 50, h: 60, only: 'fore', folds: 1.2 }); d.region(reg, d.limb(arm.slice(1))); } else { sleeve(d, { pts: arm, ink, base: 60, h: 60, only: 'fore', folds: wear === 'navy' ? .8 : 1.2 }); d.region(reg, d.limb(arm.slice(1))); }
    if (way.startsWith('pocket')) { const m = (p: Pt[]) => p.map(q => [X(q[0]), q[1], q[2] ?? 0] as Pt), o = m([[250, 446, 1], [388, 496, 1], [398, 600, 1], [214, 600, 1]]); d.form(o, { ink, cut: 'cloth', base: 126, top: 146, bevel: 22, ang: 92, halo: 4 }).line(...m([[250, 446, 2], [320, 473, 6], [388, 496, 2]])).region(reg, o); }
  }
}
/** Thin cloth, narrow, and one hole out all the way down: so one side of it stands higher than the other. */
function jacket(d: Draw, up: boolean) {
  const h = up ? 26 : 0; // shoulders up to the ears
  for (const s of [1, -1] as const) {
    const X = (x: number) => (s > 0 ? x : 1036 - x), off = s > 0 ? 10 : -34, m = (p: Pt[]) => p.map(q => [X(q[0]), q[1] + (q[0] > 370 ? off : 0), q[2] ?? 0] as Pt), out = s > 0 ? -1 : 1, over = s < 0 ? 44 : 0;
    const o = m([[430, 112], [350, 130 - h], [262, 146 - h], [202, 196 - h * .6], [180, 290], [174, 420], [190, 580], [518 + over, 580], [518 + over, 372], [470, 250]]), c = d.clay().mass(o, 72, .44, 24);
    c.fold(m([[330, 420, 20], [270, 400, 20], [196, 416, 0]]), 24, out).fold(m([[330, 350, 18], [276, 316, 18], [214, 320, 0]]), 22, out); if (s < 0) c.fold(m([[548, 418, 24], [450, 380, 24], [350, 300, 0]]), 26, 1).fold(m([[548, 442, 20], [440, 470, 22], [350, 560, 0]]), 24, -1); else c.fold(m([[506, 420, 26], [440, 350, 24], [396, 260, 0]]), 26, -1).fold(m([[506, 540, 20], [420, 520, 20], [340, 540, 0]]), 24, 1);
    d.form(o, { ink: PLUM, cut: 'cloth', bevel: 16, ang: s > 0 ? 126 : 54, clay: c, halo: 3 }).region('jacket', o); d.line(...m([[338, 250, .5], [334, 340, 6], [326, 440, 4]]));
    const lapel = m([[424, 110], [378, 136 - h * .5], [362, 236, 1], [402, 252, 1], [382, 284, 1], [512 + over, 400, 1], [522 + over * .6, 350], [462, 230]]); d.form(lapel, { ink: PLUM, cut: 'cloth', base: 86, top: 102, bevel: 12, ang: s > 0 ? 70 : 110, halo: 3 }).region('jacket', lapel);
  }
  for (const y of [430, 528]) button(d, 496, y, HORN); d.line([598, 352, 1], [612, 348, 4.6], [630, 346, 1]); // and the hole that has nothing in it
}
/** Somebody else's: six buttons, two of them odd, and room for another in it. */
function navy(d: Draw) {
  for (const s of [1, -1] as const) {
    const X = (x: number) => (s > 0 ? x : 1036 - x), m = (p: Pt[]) => p.map(q => [X(q[0]), q[1], q[2] ?? 0] as Pt), out = s > 0 ? -1 : 1, over = s < 0 ? 110 : 0;
    const o = m([[440, 90], [330, 118], [210, 158], [116, 226], [64, 330], [52, 450], [76, 580], [518 + over, 580], [518 + over, 380], [470, 230]]), c = d.clay().mass(o, 96, .46, 24).ridge(m([[262, 250, 0], [250, 360, -20], [232, 470, -20]]), 40, 28);
    c.fold(m([[250, 420, 26], [170, 396, 24], [84, 410, 0]]), 30, out).fold(m([[252, 330, 22], [186, 286, 22], [106, 300, 0]]), 28, out); d.form(o, { ink: NAVY, cut: 'cloth', bevel: 24, ang: s > 0 ? 126 : 54, clay: c, halo: 3 }).region('coat', o); d.line(...m([[264, 236, .5], [254, 360, 7], [236, 470, 6]]));
  }
  for (const [x, y, ink] of [[430, 408, BONE], [566, 408, HORN], [430, 500, '#6d4a2c'], [566, 500, BONE]] as const) button(d, x, y, ink, 18, 'coat');
  for (const s of [1, -1] as const) { const m = (p: Pt[]) => p.map(q => [s > 0 ? q[0] : 1036 - q[0], q[1], q[2] ?? 0] as Pt), o = m([[438, 40], [386, 10], [322, 60], [292, 190, 1], [352, 236, 1], [322, 270, 1], [500, 392, 1], [540, 340], [470, 200]]); d.form(o, { ink: NAVY, cut: 'cloth', base: 92, top: 122, bevel: 16, ang: s > 0 ? 70 : 110, halo: 4 }).region('coat', o); }
}
/** The one from the shelf: grey, old, and very nearly the right size. */
function grey(d: Draw) {
  for (const s of [1, -1] as const) {
    const X = (x: number) => (s > 0 ? x : 1036 - x), m = (p: Pt[]) => p.map(q => [X(q[0]), q[1], q[2] ?? 0] as Pt), out = s > 0 ? -1 : 1, over = s < 0 ? 46 : 0;
    const o = m([[436, 104], [350, 128], [240, 156], [166, 216], [138, 320], [130, 440], [150, 580], [518 + over, 580], [518 + over, 380], [470, 240]]), c = d.clay().mass(o, 80, .46, 24).ridge(m([[300, 260, 0], [292, 360, -14], [280, 460, -14]]), 34, 24);
    c.fold(m([[292, 420, 24], [220, 398, 22], [146, 412, 0]]), 28, out).fold(m([[296, 340, 20], [236, 304, 20], [170, 316, 0]]), 26, out).fold(m([[500, 470, 18], [440, 500, 18], [360, 580, 0]]), 26, s > 0 ? 1 : -1); d.form(o, { ink: GREY, cut: 'cloth', bevel: 20, ang: s > 0 ? 126 : 54, clay: c, halo: 3 }).region('coat', o); d.line(...m([[302, 246, .5], [294, 360, 6], [282, 460, 5]]));
    const l = m([[432, 90], [386, 100], [350, 226, 1], [396, 248, 1], [372, 282, 1], [506 + over, 398, 1], [520 + over * .6, 340], [462, 220]]); d.form(l, { ink: GREY, cut: 'cloth', base: 88, top: 108, bevel: 13, ang: s > 0 ? 70 : 110, halo: 3 }).region('coat', l);
  }
  for (const y of [434, 526]) button(d, 496, y, HORN, 16, 'coat'); d.black(d.ell(700, 470, 7, 5)).black(d.ell(722, 486, 4, 3.4)); // moths
}
const button = (d: Draw, x: number, y: number, ink: string, r = 13, reg = 'jacket') => { const b = d.ell(x, y, r); d.form(b, { ink, cut: 'leather', gloss: .6, base: 116, top: 128, bevel: 7, halo: 2.4 }); for (const q of [-3.4, 3.4]) d.black(d.ell(x + q, y, 1.7)); d.region(reg, b, 3); };
/** A muffler, wound once and tucked in where a third button would be. */
function scarf(d: Draw, wear: Wear) {
  const wrap = (o: Pt[], g: Pt[], base: number, folds: Pt[][]) => { const c = d.clay().mass(o, 44, .45, base); for (const f of folds) c.fold(f, 22, 1, .24); knit(d, o, g, { ink: WOOL, clay: c, halo: 3.6, row: 13, stitch: 11, deep: 4 }); d.region('neck', o); };
  if (wear === 'jacket') wrap([[486, 200], [560, 196], [586, 300], [556, 404], [516, 412], [488, 320]], [[530, 170], [536, 300], [534, 440]], 90, [[[520, 210, 18], [534, 300, 18], [530, 400, 0]]]);
  wrap([[412, 84], [434, 58], [470, 104], [540, 122], [604, 98], [622, 60], [646, 84], [646, 166], [590, 224], [510, 236], [430, 206], [396, 150]], [[380, 40], [420, 126], [520, 180], [620, 140], [670, 30]], 100, [[[420, 110, 16], [500, 174, 20], [600, 186, 0]], [[640, 100, 14], [590, 160, 16], [510, 180, 0]]]);
}

const STYLE: HandStyle = { ink: SKIN, nail: NAIL, w: .84, joint: 1.12, taper: .84, old: .5 };
/** Flour and water, dried white. */
function paste(d: Draw, o: Pt[], seed: string, across = true) { const r = rng(seed), xs = o.map(p => p[0]), ys = o.map(p => p[1]), x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, h = Math.max(...ys) - y0; d.within(o, () => { for (let i = 0; i < 12; i++) { const big = i < 5, x = x0 + (big ? .1 + .2 * i + r() * .08 : .05 + r() * .9) * w, y = y0 + (big ? .6 + r() * .3 : .25 + r() * .5) * h, a = big ? 14 + r() * 12 : 3 + r() * 4; d.form(d.ell(x, y, a, a * (big ? .34 : .7), (across ? 4 : 84) + r() * 24 - 12), { ink: PASTE, cut: 'paper', base: 70, top: 73, bevel: 3, halo: 2 }); } }); }
/** Wide enough for two of him: only the ends of the fingers come out. */
const over = (ink: string, brass = false) => (d: Draw, x: number) => {
  const s: Pt[] = [[x - 60, -6], [x - 104, 14], [x - 116, 64], [x - 104, 126, 1], [x - 40, 140], [x + 40, 140], [x + 104, 126, 1], [x + 116, 64], [x + 104, 14], [x + 60, -6]], c = d.clay().mass(s, 60, .5, 50).fold([[x + 96, 20, 20], [x + 20, 44, 20], [x - 70, 30, 0]], 26, 1); d.form(s, { ink, cut: 'cloth', bevel: 18, ang: 96, clay: c, halo: 4 });
  const hem: Pt[] = [[x - 102, 100, 1], [x, 116], [x + 102, 100, 1], [x + 104, 126, 1], [x + 40, 140], [x - 40, 140], [x - 104, 126, 1]]; d.form(hem, { ink: brass ? '#6f7a48' : ink, cut: brass ? 'leather' : 'cloth', base: 96, top: 112, bevel: 9, ang: 4, halo: 3 }).line([x - 100, 100, .6], [x, 116, 3], [x + 100, 100, .6]).region('coat', s);
};
/** A hand with too much wrist: narrow, and the sleeve stops well before it. `wrist`: units between them. */
function limb(k: Kit, id: string, pose: HandPose, left: boolean, wrist: number, more?: (d: Draw, x: number) => void) {
  const H = HANDS[pose], aside = pose === 'hold' || pose === 'point', d = new Draw(k, aside ? H.w + wrist : H.w, { flip: left, move: aside ? [wrist, 0] : [0, wrist + 28] }), at = d.at, mid = H.w / 2, x = H.at[0], all: Pt[] = [[-900, -900], [900, -900], [900, 900], [-900, 900]];
  if (aside) {
    hand(d, pose, STYLE); d.region(left ? 'left-hand' : 'right-hand', all); const y = H.at[1], s: Pt[] = [[-wrist, y - 66], [-wrist + 34, y - 72], [-wrist + 56, y - 60, 1], [-wrist + 66, y], [-wrist + 56, y + 62, 1], [-wrist + 34, y + 72], [-wrist, y + 66]], w: Pt[] = [[-wrist, y - 46], [10, y - 44], [60, y - 62], [90, y], [60, y + 64], [10, y + 46], [-wrist, y + 48]];
    d.within([[-wrist, -90, 1], [44, -90, 1], [44, 400, 1], [-wrist, 400, 1]], () => void d.k.hole(d.shape([[-wrist, -90, 1], [44, -90, 1], [44, 400, 1], [-wrist, 400, 1]]))); d.within([[-wrist, -90, 1], [62, -90, 1], [62, 400, 1], [-wrist, 400, 1]], () => d.form(w, { ink: SKIN, cut: 'skin', ang: 30, bevel: 0, clay: d.clay().mass(w, 34, .5, 4) }));
    d.form(s, { ink: PLUM, cut: 'cloth', base: 44, top: 70, bevel: 20, ang: 84, halo: 3 }); paste(d, s, id, false); d.region('cuffs', s); return;
  }
  d.at = (px, py) => at(mid + (px - mid) * .86, py); hand(d, pose, STYLE); d.region(left ? 'left-hand' : 'right-hand', all);
  const top: Pt[] = [[-300, -400, 1], [700, -400, 1], [700, 40, 1], [-300, 40, 1]], w: Pt[] = [[x - 60, -wrist - 40], [x - 54, -wrist * .4], [x - 62, 16], [x - 82, 60], [x - 70, 130], [x + 70, 130], [x + 84, 60], [x + 62, 16], [x + 54, -wrist * .4], [x + 60, -wrist - 40]];
  if (more) { d.k.hole(d.shape(top)); more(d, x); return; }
  d.k.hole(d.shape(top)); d.within([[-300, -400, 1], [700, -400, 1], [700, 58, 1], [-300, 58, 1]], () => d.form(w, { ink: SKIN, cut: 'skin', ang: 116, bevel: 0, clay: d.clay().mass(w, 34, .5, 2).ball(x + 40, 2, 24, 22, 8) }).line([x + 58, 10, .5], [x + 40, 20, 3], [x + 26, 12, .5]).line([x - 56, 26, .5], [x - 30, 34, 2.4], [x - 10, 32, .5]));
  const y = -wrist, s: Pt[] = [[x - 84, y - 60], [x - 92, y - 14], [x - 84, y + 14, 1], [x, y + 26], [x + 84, y + 14, 1], [x + 92, y - 14], [x + 84, y - 60]]; d.form(s, { ink: PLUM, cut: 'cloth', base: 44, top: 70, bevel: 20, ang: 8, halo: 3 }).line([x - 78, y - 2, .5], [x, y + 12, 2.4], [x + 78, y - 2, .5]); paste(d, s, id); d.region('cuffs', s);
}
/** Plates of his hands: name, pose, and what they stick out of if it is not the plum jacket. */
const own = (list: Record<string, HandPose | [HandPose, (d: Draw, x: number) => void]>): Record<string, PersonPlate> => Object.fromEntries(Object.entries(list).map(([n, q]) => {
  const [pose, more] = typeof q === 'string' ? [q, undefined] : q, H = HANDS[pose], left = n.endsWith('.l'), aside = pose === 'hold' || pose === 'point', wrist = more ? 20 : 56, w = aside ? H.w + wrist : H.w, h = aside ? H.h : H.h + wrist, x = aside ? 30 : H.at[0];
  return [`tom.${n}`, { w: w / 2, h: h / 2, at: [(left ? w - x : x) / 2, aside ? H.at[1] / 2 : 10], draw: (k: Kit) => limb(k, n, pose, left, wrist, more) } as PersonPlate];
}));

const HEAD: PersonPlate = { w: 320, h: 330, at: [160, 300], draw: head };
const top = (x: number, y: number, rot: number, mood: string) => on({ plate: 'tom.head', x, y, rot, v: { mood } });
const BODY: Place = { plate: 'tom.body', x: 0, y: 0, v: {} }, front = (plate: string, x: number, y: number, rot = 0): Place => ({ plate, x, y, rot, front: true });

const COAT: Place[] = [{ ...BODY, v: { wear: 'navy' } }, ...top(0, -186, 4, 'c02.coat'), front('tom.tips.r', -108, -34, -16), front('tom.tips.l', 108, -34, 16)];
const POCKETS: Place[] = [{ ...BODY, y: 4, v: { wear: 'grey', arms: 'pocket.rl' } }, ...top(-8, -176, -4, 'pockets')];

export const tom: PersonDef = {
  id: 'tom', looks: 'L', head: 'tom.head', moods: ['rest', 'grin', 'speak', 'sorry', 'looks', 'found', 'c02.coat', 'shelf.coat', 'pockets'],
  plates: {
    'tom.body': { w: 560, h: 300, at: [281, 280], draw: body }, 'tom.head': HEAD,
    'tom.eyes': patch(HEAD, [74, 126, 198, 208]), 'tom.mouth': patch(HEAD, [84, 236, 180, 296]),
    ...own({ 'loose.r': 'loose', 'loose.l': 'loose', 'give.r': 'give', 'give.l': 'give', 'flat.r': 'flat', 'flat.l': 'flat', 'hold.l': 'hold', 'tips.r': ['loose', over(NAVY, true)], 'tips.l': ['loose', over(NAVY)], 'out.r': ['loose', over(GREY)] }),
  },
  layout: {
    rest: [{ ...BODY, v: { up: true } }, ...top(0, -180, 0, 'rest'), front('tom.loose.r', -62, -28, -8), front('tom.loose.l', 62, -28, 8)],
    grin: [{ ...BODY, v: { up: true, arms: 'chest.l' } }, ...top(-4, -186, -6, 'grin'), front('tom.loose.r', -74, -28, -8), { plate: 'tom.hold.l', x: 90, y: -88, rot: 12 }],
    speak: [BODY, ...top(-2, -192, -3, 'speak'), front('tom.loose.r', -74, -28, -8), front('tom.give.l', 92, -28, -4)],
    sorry: [{ ...BODY, v: { up: true } }, ...top(-2, -180, -7, 'sorry'), front('tom.give.r', -96, -26, 8), front('tom.give.l', 96, -26, -8)],
    looks: [{ ...BODY, x: -6, y: 8, rot: -3 }, ...top(-22, -168, -10, 'looks'), front('tom.flat.r', -80, -26, -4), front('tom.loose.l', 78, -28, 8)],
    found: [{ ...BODY, y: 6, v: { arms: 'neck.l' } }, { plate: 'tom.flat.l', x: 104, y: -196, rot: 138 }, ...top(6, -176, 5, 'found'), front('tom.loose.r', -74, -26, -8)],
    'c02.coat': COAT,
    'shelf.coat': [{ ...BODY, v: { wear: 'grey', arms: 'pocket.l' } }, ...top(-2, -190, -4, 'shelf.coat'), front('tom.out.r', -100, -32, -12)],
    pockets: POCKETS, 'goes-through-pockets': POCKETS, coat: COAT, // the same pictures by the names the case files use
  },
  patches: { blink: { plate: 'tom.eyes', frames: [{ lids: .5 }, { lids: 0 }] }, speech: { plate: 'tom.mouth', frames: [{ say: 0 }, { say: 1 }, { say: 2 }] } },
  regions: ['hair', 'brow', 'eyes', 'nose', 'mouth', 'ears', 'face', 'neck', 'jacket', 'cuffs', 'coat', 'right-hand', 'left-hand'],
};
