/** Sidney Sims: a shopful of teeth. */
import type { Kit } from '../render/kit.ts';
import { Draw, eye, front, handPlates, nose, on, patch, sleeve, socket, type HandStyle, type Look, type PersonDef, type PersonPlate, type Place, type Pt } from './kit.ts';

const SKIN = '#e6b98f', EAR = '#d8a57b', NAIL = '#f0d2b0', HAIR = '#b98a4c', JACKET = '#2b6467', LINEN = '#e9dfc6', STRIPE = '#5a7286', STRAW = '#d9b566', BAND = '#26474c', GARTER = '#c08f3a', TIE = '#2a2a33', TOOTH = '#f4ead2';

interface Face { turn?: number; nod?: number; look: [number, number]; /** Near and far eye. */ open?: [number, number]; /** Brows: how far up; how far the inner end is up. */ brow?: [number, number]; mouth: 'bar' | 'shut' | 'sorry' }
const FACES: Record<string, Face> = {
  rest: { look: [.2, 0], mouth: 'bar' },
  speak: { look: [.05, 0], open: [1.1, 1.1], brow: [8, 0], mouth: 'bar' },
  salesman: { look: [0, 0], open: [1.1, .05], brow: [12, -4], mouth: 'bar', turn: -4 },
  glance: { look: [-.95, .1], open: [1.1, 1.1], brow: [2, 6], mouth: 'bar', turn: -9 },
  shut: { look: [-.1, .05], open: [1.35, 1.35], brow: [2, 10], mouth: 'shut', turn: -6 },
  sheepish: { look: [-.2, -.7], open: [1.2, 1.2], brow: [6, 16], mouth: 'sorry', nod: 9, turn: 4 },
};

function teeth(d: Draw, line: Pt[], cuts: number[], down: number, up = false) {
  const n = line.length, low = line.map((p, i) => [p[0], p[1] + down * (i === 0 || i === n - 1 ? .72 : 1)] as Pt), all = up ? [...low, ...[...line].reverse()] : [...line, ...low.reverse()];
  d.form(all, { ink: TOOTH, cut: 'enamel', gloss: .5, base: 66, top: 84, bevel: 24, ang: 0 }).white(all, .45); for (const x of cuts) d.line([x, line[1]![1] - 14, 1.5], [x + 1, line[1]![1] + down + 6, 3]);
}
function mouth(d: Draw, f: Face, say?: number) {
  const CUT = [286, 320, 356, 394, 430, 462, 484];
  if (say === 0) { // wide open, both rows
    const m: Pt[] = [[254, 460, 1], [330, 474], [420, 475], [494, 455, 1], [488, 506], [446, 548], [376, 556], [300, 536]]; d.black(m).within(m, () => { teeth(d, [[240, 454], [330, 471], [420, 472], [506, 448]], CUT, 30); d.form([[286, 520], [372, 534], [452, 526], [480, 560], [280, 580]], { ink: '#9a6a55', cut: 'skin', base: 20, top: 40, bevel: 20 }); });
    d.line([244, 446, 2], [254, 458, 9], [330, 473, 5], [420, 474, 5], [494, 453, 8], [502, 444, 2]).line([330, 574, 1], [390, 582, 4], [446, 574, 1]);
  } else if (say === 1) { // round
    const m: Pt[] = [[300, 470], [360, 460], [430, 460], [468, 474], [462, 516], [410, 540], [340, 534], [302, 506]]; d.black(m).within(m, () => teeth(d, [[290, 456], [360, 456], [430, 456], [480, 460]], [322, 356, 394, 430, 456], 28));
    d.line([292, 478, 1], [306, 464, 5], [364, 455, 6], [430, 455, 6], [466, 466, 5], [474, 480, 1]).line([330, 560, 1], [390, 568, 4], [440, 558, 1]);
  } else if (say === 2) { // teeth together, smaller
    const m: Pt[] = [[272, 470, 1], [340, 480], [420, 481], [480, 466, 1], [474, 494], [430, 512], [360, 514], [298, 502]]; d.black(m).within(m, () => teeth(d, [[262, 466], [340, 477], [420, 478], [490, 460]], CUT, 26));
    d.line([262, 460, 2], [272, 468, 8], [340, 479, 5], [420, 480, 5], [480, 464, 7], [488, 456, 2]).line([322, 548, 1], [390, 556, 4], [450, 546, 1]);
  } else if (f.mouth === 'bar') {
    const m: Pt[] = [[246, 462, 1], [330, 480], [420, 482], [500, 458, 1], [496, 492], [462, 526], [376, 536], [290, 522]]; d.black(m).within(m, () => teeth(d, [[238, 456], [330, 477], [420, 479], [508, 451]], CUT, 38));
    d.line([236, 448, 2], [246, 460, 9], [330, 479, 5], [420, 481, 5], [500, 456, 8], [508, 446, 2]).line([322, 556, 1], [390, 566, 4], [450, 556, 1]);
  } else if (f.mouth === 'shut') {
    d.line([302, 484, 1], [314, 490, 6], [350, 490, 6], [388, 484, 5], [414, 488, 5], [444, 487, 6], [462, 478, 4], [468, 472, 1]).line([344, 516, .6], [392, 524, 4.5], [434, 514, .6]);
  } else d.line([296, 500, 2], [320, 496, 5], [370, 492, 6], [410, 490, 5], [446, 480, 7], [468, 462, 3], [472, 452, .6]).line([344, 520, .6], [388, 524, 4.5], [424, 516, .6]).line([478, 440, .5], [486, 458, 3], [482, 474, .5]);
}

function head(k: Kit, v: Look) {
  const d = new Draw(k, 640), f = FACES[v.mood ?? 'rest']!, lids = v.lids ?? 1, bar = f.mouth === 'bar'; // the clay belongs to the mood, not to the word, or a patch would show its edge
  d.pose({ x: 330, y: 390, rx: 210, ry: 250, ...f }, () => {
    d.form([[210, 170], [130, 200], [100, 280], [106, 370], [136, 440], [186, 470], [240, 300]], { ink: HAIR, cut: 'hair', base: 4, top: 50, bevel: 50, along: [[88, 160], [112, 300], [166, 460]] }).region('hair', [[210, 170], [130, 200], [100, 280], [106, 370], [136, 440], [186, 470], [240, 300]]);
    const face: Pt[] = [[206, 215], [250, 165], [330, 140], [420, 160], [454, 215], [464, 270], [456, 306], [482, 364], [504, 450], [512, 520], [492, 584], [400, 614], [280, 610], [186, 582], [150, 510], [152, 410], [176, 300]];
    const c = d.clay().mass(face, 96, .42, 10).break([[270, 200], [270, 300], [236, 390], [230, 490], [310, 610]], 1.05, .05, 24);
    c.ridge([[240, 306, 0], [290, 284, 12], [330, 276, 15], [396, 290, 0]], 38, 20).ridge([[408, 290, 0], [446, 278, 14], [476, 292, 0]], 30, 16);
    socket(c, 330, 326, 30, 17, 13); socket(c, 436, 322, 22, 14, 11);
    if (bar) c.ball(284, 416, 96, 84, 13).ball(474, 408, 48, 62, 8); else c.ball(284, 430, 90, 80, 11).ball(474, 420, 44, 64, 8).ball(384, 478, 100, 44, 5);
    c.ball(380, 590, 130, 50, 13);
    const n = nose(d, c, { ridge: [[396, 290, 14], [414, 334, 44], [436, 392, 62]], wing: [376, 414, 23], side: 50, ball: 32, tip: 14, base: [430, 434] });
    d.form(face, { ink: SKIN, cut: 'skin', ang: 128, bevel: 24, prof: 'round', clay: c }).region('face', face).region('jaw', [[160, 500], [280, 540], [500, 540], [492, 584], [400, 614], [280, 610], [186, 582]]);
    const ear: Pt[] = [[182, 322], [146, 300], [116, 326], [118, 384], [144, 426], [174, 416]];
    d.form(ear, { ink: EAR, cut: 'skin', ang: 60, base: 30, top: 54, bevel: 14, halo: 2, fn: (x, y) => -18 * Math.max(0, 1 - ((x - 152) / 16) ** 2 - ((y - 360) / 34) ** 2) }).region('ears', ear);
    d.line([164, 330, 1], [142, 322, 3.5], [134, 346, 2.5], [150, 372, 5], [152, 398, 1]);
    n(); d.region('nose', [[396, 290], [430, 330], [476, 400], [450, 440], [360, 440], [346, 410], [384, 370]]);
    if (bar) d.line([344, 424, .5], [270, 436, 3], [232, 462, 5], [228, 490, .8]); else d.line([350, 430, .5], [310, 454, 3], [290, 490, .8]);
    mouth(d, f, v.say); d.region('mouth', [[240, 450], [330, 470], [420, 472], [504, 446], [494, 510], [440, 545], [320, 545], [262, 510]]);
    // eyes: small, and quick
    const [a, b] = f.open ?? [1, 1], [rise, inner] = f.brow ?? [0, 0];
    eye(d, { x: 330, y: 328, w: 30, up: 14, dn: 7, look: f.look, slant: 2, open: a * lids }); eye(d, { x: 436, y: 324, w: 21, up: 13, dn: 7, look: [f.look[0] * .8, f.look[1]], r: 9, open: b * lids });
    d.region('eyes', [[290, 330], [330, 306], [440, 304], [466, 324], [440, 342], [330, 346]]);
    d.black([[266, 298 - rise], [316, 262 - rise], [382, 280 - rise - inner], [320, 276 - rise]]).black([[408, 280 - rise - inner], [444, 260 - rise], [474, 280 - rise], [444, 272 - rise]]).region('brow', [[262, 300 - rise], [320, 254 - rise], [450, 252 - rise], [480, 284 - rise], [380, 292 - rise]], 3);
    if (bar) for (const [x, y] of [[316, 304], [326, 330], [336, 352]] as const) d.line([288, x + 8, 2], [264, y, .5]);
    const side: Pt[] = [[250, 130], [196, 190], [172, 280], [166, 336], [192, 322], [206, 270], [236, 230], [262, 190]]; d.form(side, { ink: HAIR, cut: 'hair', base: 30, top: 60, bevel: 20, along: [[240, 140], [196, 230], [180, 330]] }).region('hair', side);
  });
}
function hat(k: Kit) {
  const d = new Draw(k, 640), dome = (x: number) => 90 * Math.sqrt(Math.max(0, 1 - ((x - 318) / 206) ** 2));
  const crown: Pt[] = [[128, 180], [118, 82, 1], [200, 62], [320, 56], [440, 66], [514, 88, 1], [500, 190]], pencil: Pt[] = [[160, 26, 13], [214, 170, 13]], band: Pt[] = [[121, 112], [220, 134], [318, 140], [420, 136], [511, 116], [502, 190], [320, 194], [128, 186]];
  d.form(crown, { ink: STRAW, cut: 'hair', base: 40, top: 40, bevel: 2, across: [[320, 40], [314, 200]], fn: (x, y) => dome(x) + Math.sin(y * .5) * 1.2 }).region('hat', crown);
  d.form(d.limb(pencil), { ink: '#d09a32', cut: 'wood', base: 116, top: 124, bevel: 6, halo: 2 }).line([156, 14, 2], [161, 29, 10]);
  d.form(band, { ink: BAND, cut: 'cloth', base: 46, top: 46, bevel: 2, ang: 84, halo: 1.6, fn: dome }).region('band', band).region('pencil', d.limb(pencil), 4);
  d.form(d.ell(316, 192, 276, 34, 2), { ink: STRAW, cut: 'hair', base: 60, top: 70, bevel: 8, halo: 3, fn: (x, y) => 26 * ((y - 192) / 40) + Math.sin(Math.hypot((x - 316) / 276, (y - 192) / 40) * 40) * 1.2, across: [[316, 150], [320, 240]] }).region('hat', d.ell(316, 192, 276, 34, 2));
}
function body(k: Kit, v: Look) {
  const d = new Draw(k, 1120, { move: [42, 20] });
  const neck: Pt[] = [[396, 0], [388, 90], [370, 160], [520, 220], [660, 160], [644, 90], [636, 0]];
  d.form(neck, { ink: SKIN, cut: 'skin', ang: 128, bevel: 16, clay: d.clay().mass(neck, 70, .5, 6) }).black([[392, -20], [396, 84], [470, 112], [560, 104], [640, 60], [640, -20]]);
  const shirt: Pt[] = [[380, 110], [330, 580], [720, 580], [650, 110], [520, 190]]; d.form(shirt, { ink: LINEN, cut: 'cloth', base: 20, top: 40, bevel: 60, ang: 100 }).region('shirt', shirt);
  d.form([[500, 176], [548, 176], [560, 300], [490, 300]], { ink: TIE, cut: 'cloth', base: 44, top: 60, bevel: 20, ang: 80, halo: 2 }).form([[498, 164], [550, 164], [544, 202], [504, 202]], { ink: TIE, cut: 'cloth', base: 60, top: 76, bevel: 14, ang: 10, halo: 2 }).region('tie', [[494, 160], [554, 160], [562, 300], [488, 300]]);
  const c1: Pt[] = [[372, 118], [388, 60], [410, 110], [508, 176], [486, 222, 1], [400, 190]], c2: Pt[] = [[540, 176], [626, 116], [644, 64], [664, 118], [640, 190], [566, 222, 1]];
  d.form(c1, { ink: LINEN, cut: 'cloth', base: 50, top: 66, bevel: 10, ang: 40, halo: 2 }).form(c2, { ink: LINEN, cut: 'cloth', base: 50, top: 66, bevel: 10, ang: 140, halo: 2 }).region('collar', c1).region('collar', c2);
  const bib: Pt[] = [[404, 286, 1], [520, 296], [646, 282, 1], [724, 580, 1], [316, 580, 1]];
  d.form(bib, { ink: LINEN, cut: 'cloth', base: 40, top: 90, bevel: 90, ang: 92, halo: 2 }).within(bib, () => { for (let i = -5; i <= 5; i++) d.stroke(STRIPE, [522 + i * 24, 270, 11], [522 + i * 31, 400, 13], [522 + i * 37, 585, 14]); }).region('apron', bib);
  for (const s of [1, -1] as const) {
    const X = (x: number) => (s > 0 ? x : 1036 - x), m = (p: Pt[]) => p.map(q => [X(q[0]), q[1], q[2] ?? 0] as Pt);
    // half a jacket with its arm in one piece: what parts them is one dark crease
    const o = m([[388, 80], [260, 108], [138, 122], [66, 186], [34, 300], [16, 410], [40, 490], [120, 580], [372, 580], [396, 420], [394, 280], [376, 170]]), c = d.clay().mass(o, 74, .42, 24);
    c.ball(X(112), 330, 120, 220, 34, 1.4, s * 12).ball(X(300), 260, 130, 190, 26).ridge(m([[226, 250, 0], [216, 330, -18], [196, 420, -20]]), 36, 24);
    c.fold(m([[204, 372, 26], [140, 356, 22], [70, 372, 0]]), 26, s > 0 ? -1 : 1).fold(m([[212, 330, 20], [160, 300, 20], [96, 300, 0]]), 24, s > 0 ? -1 : 1).fold(m([[230, 250, 18], [180, 220, 14], [130, 226, 0]]), 24, s > 0 ? -1 : 1).fold(m([[388, 440, 18], [330, 480, 20], [270, 560, 0]]), 26, s > 0 ? 1 : -1);
    d.form(o, { ink: JACKET, cut: 'cloth', bevel: 18, ang: s > 0 ? 128 : 52, clay: c, halo: 3 }).region('jacket', o);
    d.line(...m([[236, 214, .5], [226, 290, 5], [212, 380, 9], [204, 430, 4]])).line(...m([[232, 132, .4], [244, 170, 2], [238, 214, 2.6]]));
    const lapel = m([[386, 74], [334, 98], [316, 176, 1], [350, 196, 1], [326, 226, 1], [396, 410, 1], [404, 300], [388, 170]]); d.form(lapel, { ink: JACKET, cut: 'cloth', base: 86, top: 102, bevel: 12, ang: s > 0 ? 70 : 110, halo: 3 });
    const garter = m([[40, 298], [104, 330], [204, 320], [198, 346], [100, 358], [32, 326]]); d.form(garter, { ink: GARTER, cut: 'metal', gloss: .4, base: 100, top: 110, bevel: 9, halo: 2, across: m([[20, 306], [104, 344], [210, 334]]) });
    const raised = s < 0 && v.arm === 'up', arm = m(raised ? [[150, 226, 150], [96, 452, 150], [106, 268, 118]] : [[150, 226, 150], [86, 424, 148], [272, 508, 118]]) as [Pt, Pt, Pt];
    sleeve(d, { pts: arm, ink: JACKET, base: 24, h: 76, only: 'fore' }); d.region('jacket', d.limb(arm.slice(1))).region('garters', garter, 4);
  }
}

const STYLE: HandStyle = { ink: SKIN, nail: NAIL, w: 1.08, cuff: LINEN, sleeve: JACKET };
const HEAD: PersonPlate = { w: 320, h: 340, at: [150, 300], draw: head };

/** The hat sits on the head and goes with it. */
const top = (x: number, y: number, rot: number, mood: string, hat: [number, number, number] = [0, -202, 4]) => on({ plate: 'sidney.head', x, y, rot, v: { mood } }, ['sidney.hat', ...hat]);
const BODY: Place = { plate: 'sidney.body', x: 0, y: 0, v: {} };

export const sidney: PersonDef = {
  id: 'sidney', looks: 'R', head: 'sidney.head', moods: ['rest', 'speak', 'salesman', 'glance', 'shut', 'sheepish'],
  plates: {
    'sidney.body': { w: 560, h: 300, at: [281, 280], draw: body }, 'sidney.head': HEAD, 'sidney.hat': { w: 320, h: 130, at: [160, 100], draw: hat },
    'sidney.eyes': patch(HEAD, [124, 116, 248, 200]), 'sidney.mouth': patch(HEAD, [104, 212, 264, 312]),
    ...handPlates('sidney', STYLE, { fold: 'fold', 'flat.r': 'flat', 'flat.l': 'flat', 'up.l': 'up' }),
  },
  layout: {
    rest: [BODY, ...top(0, -196, 0, 'rest'), front('sidney.flat.r', -122, -30, -8), front('sidney.flat.l', 122, -30, 8)],
    speak: [BODY, ...top(4, -192, 3, 'speak'), front('sidney.flat.r', -122, -30, -8), front('sidney.flat.l', 126, -32, 4)],
    salesman: [{ ...BODY, x: 6, y: 4, rot: 2, v: { arm: 'up' } }, ...top(12, -184, 8, 'salesman', [4, -202, 10]), front('sidney.flat.r', -116, -28, -6), { plate: 'sidney.up.l', x: 206, y: -126, rot: 5 }],
    glance: [BODY, ...top(-6, -194, -4, 'glance'), front('sidney.flat.r', -122, -30, -8), front('sidney.flat.l', 122, -30, 8)],
    shut: [BODY, ...top(-2, -194, -2, 'shut', [0, -204, 0]), front('sidney.fold', 0, -22)],
    sheepish: [{ ...BODY, y: -10 }, ...top(4, -178, -6, 'sheepish', [-14, -200, -12]), front('sidney.fold', 0, -22)],
  },
  patches: { blink: { plate: 'sidney.eyes', frames: [{ lids: .5 }, { lids: 0 }] }, speech: { plate: 'sidney.mouth', frames: [{ say: 0 }, { say: 1 }, { say: 2 }] } },
  regions: ['hat', 'band', 'pencil', 'hair', 'brow', 'eyes', 'nose', 'mouth', 'ears', 'face', 'jaw', 'collar', 'tie', 'shirt', 'jacket', 'garters', 'apron', 'right-hand', 'left-hand'],
};
