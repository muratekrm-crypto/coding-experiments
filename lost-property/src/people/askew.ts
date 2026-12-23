/** Winifred Askew: a hat like a lid, and spectacles. The portrait all others are measured by. */
import type { Kit } from '../render/kit.ts';
import { Draw, bun, eye, front, handPlates, locks, nose, on, patch, sleeve, socket, spectacles, type HandStyle, type Look, type PersonDef, type PersonPlate, type Place, type Pt } from './kit.ts';

const SKIN = '#e3b795', EAR = '#d9a684', NAIL = '#efd0b2', HAIR = '#8d8a86', STEEL = '#b9b4a6', COAT = '#5a3b4c', FUR = '#8f6e4c', FELT = '#3f3a48', THREAD = '#3f7ca6', BUTTON = '#c2a05a', LINEN = '#e6dcc6';
/** From the plate of the anchor to this one. */
const A = (...p: Pt[]): Pt[] => p.map(q => [(q[0] - 200) * .92, (q[1] - 170) * .92, q[2] ?? 0]);

interface Face { turn?: number; nod?: number; look: [number, number]; open?: number; brow?: [up: number, inner: number]; mouth?: 'thin' | 'dry'; /** How far down the nose the spectacles sit; left out: she has taken them off. */ glasses?: number; cracked?: boolean }
const FACES: Record<string, Face> = {
  rest: { look: [.15, 0], glasses: 0 },
  speak: { look: [0, 0], open: 1.12, brow: [6, 0], glasses: 0, turn: -3 },
  over: { look: [-.1, -.3], open: 1.3, brow: [10, -2], glasses: 50, nod: 8, turn: -5 },
  bare: { look: [-.1, .1], open: .52, brow: [-7, -5], mouth: 'dry', turn: -4 },
  gives: { look: [-.1, .3], open: .8, brow: [4, 10], mouth: 'dry', nod: 4, turn: -6 },
  cracked: { look: [-.1, 0], open: 1.05, brow: [2, 8], mouth: 'dry', glasses: 0, cracked: true, turn: -4 },
  indoors: { look: [.35, 0], glasses: 0 },
};

function mouth(d: Draw, f: Face, say?: number) {
  if (say === 0) { const m = A([558, 668], [592, 660], [634, 658], [652, 668], [640, 690], [604, 698], [570, 688]); d.black(m).within(m, () => { d.form(A([550, 652], [600, 650], [660, 652], [652, 672], [600, 676], [560, 674]), { ink: '#e9dfc8', cut: 'enamel', gloss: .2, base: 40, top: 46, bevel: 6, ang: 0 }); }); d.line(...A([548, 672, 1.4], [562, 664, 6], [594, 657, 6], [634, 656, 6], [656, 668, 2])).line(...A([574, 712, .5], [606, 720, 4], [640, 710, .5])); }
  else if (say === 1) { const m = A([580, 668], [604, 660], [628, 660], [642, 670], [632, 688], [606, 692], [586, 682]); d.black(m).line(...A([570, 672, .8], [584, 664, 5], [606, 657, 6], [630, 658, 5], [648, 670, 1])).line(...A([580, 706, .5], [608, 713, 4], [636, 704, .5])); }
  else if (say === 2) { const m = A([562, 672, 1], [596, 669], [636, 666], [654, 670, 1], [632, 682], [594, 684]); d.black(m).line(...A([548, 676, 1.4], [562, 670, 5], [598, 667, 5], [636, 665, 5], [658, 671, 1.6])).line(...A([576, 700, .5], [606, 707, 4], [640, 697, .5])); }
  else if (f.mouth === 'dry') d.line(...A([548, 662, 1], [558, 668, 5], [590, 670, 6], [614, 671, 5], [638, 666, 5], [656, 654, 3], [660, 644, .6])).line(...A([580, 692, .5], [608, 700, 4], [638, 690, .5])).line(...A([538, 650, .5], [534, 664, 3], [542, 680, .5]));
  else d.line(...A([546, 678, 1], [556, 669, 6], [586, 665, 6.5], [612, 669, 5.5], [636, 664, 6], [652, 667, 4], [660, 674, .8])).line(...A([580, 692, .5], [608, 700, 4], [638, 690, .5]));
}
function head(k: Kit, v: Look) {
  const d = new Draw(k, 640), f = FACES[v.mood ?? 'rest']!, lids = v.lids ?? 1, [rise, inner] = f.brow ?? [0, 0];
  d.pose({ x: 320, y: 320, rx: 180, ry: 230, ...f }, () => {
    const back = A([300, 470], [286, 360], [340, 250], [440, 202], [540, 194], [640, 220], [704, 300], [712, 400], [690, 430], [560, 330], [440, 390], [384, 600], [340, 600], [310, 540]);
    d.form(back, { ink: HAIR, cut: 'hair', bevel: 40, clay: d.clay().mass(back, 80, .5, 7), along: A([690, 300], [560, 230], [404, 300], [354, 460], [340, 610]), fn: (x, y, t) => Math.sin((x * .55 + y * .9) * .13) * 2 * t }).region('hair', back);
    locks(d, A([640, 240], [480, 206], [340, 300], [316, 440], [344, 584]), A([664, 300], [540, 250], [410, 340], [386, 440], [392, 480]), 8, 3.4);
    bun(d, 108, 146, 80, 72, { ink: HAIR });
    const face = A([402, 420], [404, 350], [450, 296], [530, 274], [620, 288], [682, 336], [692, 400], [686, 442], [700, 486], [698, 530], [686, 580], [664, 664], [618, 728], [560, 752], [500, 734], [450, 680], [416, 600], [402, 500]);
    const c = d.clay().mass(face, 112, .46, 14).break(A([486, 300], [480, 420], [452, 520], [486, 640], [552, 750]), .95, .06, 26);
    c.ridge(A([440, 446, 0], [500, 414, 14], [574, 430, 0]), 34, 20).ridge(A([636, 432, 0], [664, 414, 12], [694, 426, 0]), 26, 16);
    socket(c, 294, 304, 28, 26, 13); socket(c, 426, 300, 21, 22, 11);
    c.ball(246, 372, 62, 46, 26).ball(440, 372, 34, 40, 14).ball(290, 470, 60, 70, -16).ball(356, 516, 74, 52, 15);
    const n = nose(d, c, { ridge: [[360, 262, 14], [378, 320, 46], [402, 380, 60]], wing: [364, 400, 17], side: 42, ball: 22, tip: 8, base: [404, 414], ink: .8 });
    d.form(face, { ink: SKIN, cut: 'skin', ang: 133, bevel: 24, prof: 'round', clay: c }).region('face', face);
    const ear = A([400, 470], [366, 446], [350, 486], [358, 536], [384, 584], [410, 574]); d.form(ear, { ink: EAR, cut: 'skin', base: 30, top: 54, bevel: 14, ang: 113, halo: 2 }).line(...A([392, 478, 1], [370, 474, 4], [368, 506, 3], [384, 530, 5], [384, 556, 1])).region('ears', ear);
    n(); d.region('nose', [[356, 262], [386, 300], [422, 384], [408, 420], [350, 420], [344, 392]]);
    // eyes under lids that have seen enough
    const o = (f.open ?? 1) * lids;
    eye(d, { x: 294, y: 306, w: 30, up: 13, dn: 9, look: f.look, slant: -5, lid: 8, bag: 2, r: 10.5, open: o }); eye(d, { x: 426, y: 302, w: 21, up: 12, dn: 8, look: [f.look[0] * .8, f.look[1]], slant: 3, lid: 7, bag: 1.6, r: 9.5, open: o });
    d.line([264, 326, .5], [292, 336, 3], [322, 328, .5]).line([410, 320, .5], [428, 328, 2.4], [444, 320, .5]).region('eyes', [[258, 308], [294, 286], [428, 284], [450, 302], [428, 322], [294, 326]]);
    d.black(A([458, 452 - rise], [496, 418 - rise], [540, 412 - rise], [576, 438 - rise - inner], [534, 431 - rise], [496, 437 - rise])).black(A([636, 438 - rise - inner], [664, 416 - rise], [697, 434 - rise], [664, 431 - rise])).region('brow', A([454, 454 - rise], [530, 402 - rise], [664, 404 - rise], [698, 436 - rise], [530, 444 - rise]), 3);
    d.line(...A([440, 346, .5], [520, 324, 3], [600, 324, 3], [664, 348, .5])).line(...A([448, 376, .5], [520, 354, 3], [610, 354, 3], [670, 376, .5])); if (rise > 3) d.line(...A([460, 398, .5], [530, 380, 2.6], [600, 384, .5]));
    if (inner > 5 || rise < 0) d.line([352, 248, .5], [348, 268, 3], [352, 284, .5]);
    mouth(d, f, v.say as number | undefined); d.region('mouth', A([542, 660], [600, 650], [660, 656], [644, 698], [580, 698]));
    d.line(...A([572, 602, .5], [546, 636, 4.5], [534, 676, 3.4], [538, 700, .5])).line(...A([524, 702, .5], [520, 720, 2.6], [528, 736, .5]));
    d.line(...A([404, 480, .5], [410, 580, 4], [440, 668, 5], [496, 736, 6], [560, 754, 6], [622, 728, 4], [664, 668, .5]));
    if (f.glasses == null) { // two marks where they have sat for twenty-five years
      d.line([346, 300, 1], [352, 312, 5], [348, 324, 1]).line([390, 298, 1], [396, 308, 5], [394, 320, 1]).line([262, 318, .5], [236, 306, 2.4], [206, 296, .5]);
    } else {
      const y = f.glasses, x = y * .34; d.off(26, () => {
        spectacles(d, { rims: [[296 + x, 306 + y, 57, 43], [428 + x * .7, 304 + y, 40, 42]], arm: [[242 + x, 292 + y], [160, 276]], ink: STEEL });
        if (f.cracked) d.cut([252, 280, 1], [282, 300, 3.4], [306, 298, 2.6], [346, 322, 1]).cut([282, 300, 3], [276, 322, 2.4], [286, 344, .8]).cut([306, 298, 2.6], [322, 276, 1]).line([254, 283, .5], [284, 303, 2], [308, 301, 1.8], [346, 325, .5]);
        d.region('spectacles', d.ell(296 + x, 306 + y, 63, 49)).region('spectacles', d.ell(428 + x * .7, 304 + y, 46, 48)).region('spectacles', d.limb([[242 + x, 292 + y, 14], [160, 276, 14]]));
        d.region('eyes', d.ell(296 + x, 306 + (y ? -6 : 0), 34, 16)).region('eyes', d.ell(428, 302, 24, 14));
      });
    }
  });
}
/** A lid with a knob. */
function hat(k: Kit) {
  const d = new Draw(k, 560), up = (x: number) => 90 * Math.sqrt(Math.max(0, 1 - ((x - 280) / 196) ** 2));
  const knob = d.ell(280, 46, 24, 17); d.form(knob, { ink: FELT, cut: 'cloth', base: 30, top: 60, bevel: 17, ang: 20 }).region('hat', knob);
  const crown: Pt[] = [[88, 150], [84, 84, 1], [150, 64], [280, 56], [410, 64], [476, 84, 1], [472, 152]], band: Pt[] = [[86, 106], [180, 124], [280, 128], [380, 124], [474, 106], [472, 156], [280, 168], [88, 156]];
  d.form(crown, { ink: FELT, cut: 'cloth', base: 20, top: 34, bevel: 10, across: [[280, 0], [280, 200]], fn: up }).region('hat', crown).form(band, { ink: COAT, cut: 'cloth', base: 40, top: 44, bevel: 4, ang: 88, halo: 2, fn: up }).region('band', band);
  const brim = d.ell(280, 160, 234, 26); d.form(brim, { ink: FELT, cut: 'cloth', base: 60, top: 80, bevel: 12, halo: 3, fn: (_x, y) => (y - 160) * .5, across: [[280, 130], [280, 200]] }).region('hat', brim);
}
function body(k: Kit) {
  const d = new Draw(k, 1000, { move: [-18, 20] });
  const neck: Pt[] = [[436, 0], [434, 90], [420, 190], [520, 250], [610, 190], [600, 90], [598, 0]]; d.form(neck, { ink: SKIN, cut: 'skin', ang: 142, bevel: 16, clay: d.clay().mass(neck, 66, .5, 6) }).black([[430, -20], [436, 40], [490, 76], [560, 74], [604, 40], [604, -20]]).line([470, 90, .5], [486, 130, 4], [508, 168, 1]).region('neck', neck);
  const lining: Pt[] = [[430, 210], [520, 246], [610, 210], [600, 420], [440, 420]]; d.form(lining, { ink: LINEN, cut: 'cloth', base: 40, top: 56, bevel: 20, ang: 20, halo: 2.4 }).region('blouse', lining);
  const wave = (x: number, y: number, t: number) => Math.sin(x * .21 + Math.sin(y * .13) * 2.2) * Math.sin(y * .17) * 3.4 * t;
  for (const s of [-1, 1] as const) { // the side on the left of the picture is buttoned over the other
    const X = (x: number) => (s > 0 ? x : 1036 - x), m = (p: Pt[]) => p.map(q => [X(q[0]), q[1], q[2] ?? 0] as Pt), out = s > 0 ? -1 : 1, over = s > 0 ? 30 : 0;
    const o = m([[430, 118], [356, 146], [270, 196], [212, 270], [172, 370], [152, 460], [180, 580], [520 + over, 580], [520 + over, 330], [470, 200]]), c = d.clay().mass(o, 92, .46, 24); c.ridge(m([[318, 300, 0], [308, 370, -14], [300, 450, -16]]), 34, 24);
    c.fold(m([[302, 420, 24], [250, 402, 20], [190, 416, 0]]), 24, out).fold(m([[306, 360, 18], [264, 336, 16], [206, 346, 0]]), 22, out).fold(m([[500, 430, 16], [420, 470, 18], [350, 560, 0]]), 26, s > 0 ? 1 : -1);
    d.form(o, { ink: COAT, cut: 'cloth', bevel: 20, ang: s > 0 ? 138 : 42, clay: c, halo: 3 }).region('coat', o); d.line(...m([[320, 306, .5], [312, 380, 7], [304, 460, 5]])).line(...m([[318, 186, .4], [330, 230, 2.4], [324, 290, 2]]));
  }
  for (const y of [400, 478, 556]) { const b = d.ell(526, y, 14, 14); d.form(b, { ink: BUTTON, cut: 'metal', gloss: .6, base: 120, top: 134, bevel: 9, halo: 2.4 }).region('buttons', b, 4); }
  const f2: Pt[] = [[602, 92], [640, 120], [664, 190], [642, 280], [566, 350], [508, 366], [520, 300], [566, 230], [588, 160]], f1: Pt[] = [[436, 92], [396, 118], [370, 190], [390, 284], [466, 360], [540, 384], [548, 330], [486, 246], [456, 170]];
  d.form(f2, { ink: FUR, cut: 'fur', base: 90, top: 134, bevel: 44, ang: 72, halo: 3, fn: wave }).form(f1, { ink: FUR, cut: 'fur', base: 96, top: 142, bevel: 46, ang: 104, halo: 3, fn: wave }).region('fur-collar', f2).region('fur-collar', f1);
  for (const s of [1, -1] as const) { const X = (x: number) => (s > 0 ? x : 1036 - x), arm: [Pt, Pt, Pt] = [[X(262), 280, 122], [X(212), 440, 118], [X(312), 512, 98]]; sleeve(d, { pts: arm, ink: COAT, base: 60, h: 64, only: 'fore', folds: .8 }); d.region('coat', d.limb(arm.slice(1))); }
}
/** The spectacles by themselves, held out to the clerk. The left arm is wound with thread. */
function glasses(k: Kit) {
  const d = new Draw(k, 300);
  for (const p of [[[34, 62, 8], [78, 20, 7]], [[266, 62, 8], [226, 16, 7]]] as Pt[][]) d.form(d.limb(p), { ink: STEEL, cut: 'metal', base: 20, top: 26, bevel: 3, halo: 2.4 });
  d.form(d.limb([[262, 58, 16], [240, 32, 16]]), { ink: THREAD, cut: 'cloth', base: 28, top: 36, bevel: 6, halo: 2 }); for (let i = 0; i < 5; i++) d.line([264 - i * 5, 46 - i * 5.8, 2], [250 - i * 5, 58 - i * 5.8, 2]);
  for (const x of [88, 212]) d.form(d.ell(x, 72, 54, 42), { ink: '#dfe0d6', cut: 'glass', base: 30, top: 36, bevel: 20 });
  spectacles(d, { rims: [[88, 72, 56, 44], [212, 72, 56, 44]], ink: '#d3cdbd', base: 40, w: 8 }); d.region('spectacles', [[20, 6], [280, 6], [280, 124], [20, 124]]);
}

const STYLE: HandStyle = { ink: SKIN, nail: NAIL, w: .88, joint: 1.08, taper: .86, old: .8, cuff: LINEN, sleeve: COAT };
const HEAD: PersonPlate = { w: 320, h: 330, at: [164, 278], draw: head };
const top = (x: number, y: number, rot: number, mood: string, lid = true): Place[] => on({ plate: 'askew.head', x, y, rot, v: { mood } }, ...(lid ? [['askew.hat', 0, -218, 0] as [string, number, number, number]] : []));
const BODY: Place = { plate: 'askew.body', x: 0, y: 0 };

export const askew: PersonDef = {
  id: 'askew', looks: 'R', head: 'askew.head', moods: ['rest', 'speak', 'over', 'bare', 'gives', 'cracked', 'indoors'],
  plates: {
    'askew.body': { w: 500, h: 300, at: [250, 280], draw: body }, 'askew.head': HEAD, 'askew.hat': { w: 280, h: 100, at: [140, 82], draw: hat }, 'askew.spectacles': { w: 150, h: 66, at: [75, 35], draw: glasses },
    'askew.eyes': patch(HEAD, [112, 124, 236, 188]), 'askew.mouth': patch(HEAD, [136, 212, 228, 284]),
    ...handPlates('askew', STYLE, { fold: 'fold', 'loose.r': 'loose', 'flat.l': 'flat', 'hold.r': 'hold', 'loose.l': 'loose' }),
  },
  layout: {
    rest: [BODY, ...top(0, -200, 0, 'rest'), front('askew.fold', 0, -18)],
    speak: [BODY, ...top(2, -200, 2, 'speak'), front('askew.loose.r', -100, -26, -4), front('askew.loose.l', 100, -26, 4)],
    over: [BODY, ...top(4, -192, 5, 'over'), front('askew.fold', 0, -18)],
    bare: [BODY, ...top(0, -200, -2, 'bare'), front('askew.loose.r', -100, -26, -4), front('askew.loose.l', 100, -26, 4)],
    gives: [BODY, ...top(0, -194, -3, 'gives'), { plate: 'askew.spectacles', x: 42, y: -62, rot: 7 }, front('askew.hold.r', -106, -22, -12), front('askew.loose.l', 118, -24, 6)],
    cracked: [BODY, ...top(0, -200, 0, 'cracked'), front('askew.fold', 0, -18)],
    indoors: [BODY, ...top(0, -200, 0, 'indoors', false), front('askew.fold', 0, -18)],
  },
  patches: { blink: { plate: 'askew.eyes', frames: [{ lids: .5 }, { lids: 0 }] }, speech: { plate: 'askew.mouth', frames: [{ say: 0 }, { say: 1 }, { say: 2 }] } },
  regions: ['hat', 'band', 'bun', 'hair', 'brow', 'eyes', 'spectacles', 'nose', 'mouth', 'ears', 'face', 'neck', 'blouse', 'fur-collar', 'coat', 'buttons', 'right-hand', 'left-hand'],
};
