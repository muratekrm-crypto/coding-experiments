/** Silas Sims: a scarf up to the nose, and above it two furious eyebrows. The face under it is his son's, thirty years on. */
import type { Kit } from '../render/kit.ts';
import { Draw, eye, fringe, front, handPlates, knit, nose, on, patch, sleeve, socket, trace, tuft, type HandStyle, type Look, type PersonDef, type PersonPlate, type Place, type Pt } from './kit.ts';

const SKIN = '#dcae86', EAR = '#cd9c74', NAIL = '#ead0ae', HAIR = '#b3ada0', BROW = '#d3ccbb', MOSS = '#777d48', SAND = '#cdb27c', COAT = '#544a44', CAP = '#7a674c', HORN = '#2f2b30', TOOTH = '#efe3c4', GOLD = '#d2a13c', GUM = '#5a4334', BRIAR = '#7b4d2a', AMBER = '#c7933f', NICK = '#b98660', TAR = '#8a5f34';

/** `scarf`: how far up it is wound, units; null: it is down. `brow`: [up, degrees out of their fury]; `gap`: how far the set is open. */
interface Face { turn?: number; nod?: number; look: [number, number]; open?: number; brow?: [up: number, tilt: number]; scarf: number | null; mouth?: 'sunk' | 'bar'; gap?: number; behind?: boolean }
const FACES: Record<string, Face> = {
  rest: { look: [.15, .1], scarf: 0 },
  speak: { look: [0, -.1], open: 1.25, brow: [8, -5], scarf: -4, turn: -4, nod: -4 },
  scarf: { look: [-.9, 0], open: 1.05, brow: [0, 2], scarf: 74, nod: 6, turn: 5 },
  'c01.teeth': { look: [-.85, .1], open: 1.5, brow: [22, 16], scarf: 0, turn: 7, nod: -5 },
  down: { look: [.3, .8], open: .86, brow: [2, 36], scarf: null, mouth: 'sunk', nod: 8 },
  back: { look: [0, 0], scarf: 0, behind: true },
  clack: { look: [0, 0], scarf: 0, behind: true },
  teeth: { look: [0, 0], open: 1.25, brow: [24, 22], scarf: null, mouth: 'bar', nod: -4 },
  'opens-door': { look: [.8, -.2], open: 1.4, brow: [34, 14], scarf: null, mouth: 'bar', gap: 52, nod: -9, turn: 8 },
};
const face = (v: Look) => FACES[v.mood ?? 'rest'] ?? FACES.rest!;

type Dent = [x: number, y: number, a: number, b: number, h: number];
/** One turn of the scarf: a band round something thick, not a sausage. The guide runs along the middle and beyond both ends; bars of the second wool cross it. */
function turn(d: Draw, o: Pt[], guide: Pt[], f: { base: number; h?: number; bars?: number[]; folds?: Pt[][]; dents?: Dent[]; row?: number }) {
  const s = d.shape(o), c = d.clay().mass(s, f.h ?? 50, .42, f.base), l = trace(guide, false, undefined, 6), n = l.length - 2; for (const q of f.folds ?? []) c.fold(q, 26, 1, .26); for (const q of f.dents ?? []) c.ball(...q);
  knit(d, s, guide, { ink: MOSS, clay: c, halo: 4, deep: 4.6, stitch: 14 });
  d.within(s, () => { for (const t of f.bars ?? []) {
    const i = Math.max(1, Math.min(n, Math.round(t * n))), p = l[i]!, q = l[i + 1]!, m = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, a = (q[0] - p[0]) / m, b = (q[1] - p[1]) / m, w = 130; // its rim is made of stitches
    d.ink(d.shape([...[-1, -.75, -.5, -.25, 0, .25, .5, .75, 1].map((u, j) => [p[0] - b * w * u - a * (12 + (j % 2) * 4), p[1] + a * w * u - b * (12 + (j % 2) * 4)] as Pt), ...[1, .75, .5, .25, 0, -.25, -.5, -.75, -1].map((u, j) => [p[0] - b * w * u + a * (12 + (j % 2) * 4), p[1] + a * w * u + b * (12 + (j % 2) * 4)] as Pt)]), SAND);
  } }); return d.region('scarf', s);
}
/** An end of it that hangs, with threads. */
function tail(d: Draw, p: Pt[], bars: number[], base: number) {
  const l = p[p.length - 1]!, q = p[p.length - 2]!, m = Math.hypot(l[0] - q[0], l[1] - q[1]), a = (l[0] - q[0]) / m, b = (l[1] - q[1]) / m, w = l[2]! / 2, edge = (u: number, v: number): Pt => [l[0] + a * v - b * w * u, l[1] + b * v + a * w * u, 1];
  fringe(d, [edge(-.94, -4), edge(0, -2), edge(.94, -4)], 44, MOSS, 10, 5); const L = p.map((r, i) => { const n = p[Math.min(p.length - 1, i + 1)]!, o = p[Math.max(0, i - 1)]!, k = Math.hypot(n[0] - o[0], n[1] - o[1]), x = (n[0] - o[0]) / k, y = (n[1] - o[1]) / k; return [[r[0] - y * r[2]! / 2, r[1] + x * r[2]! / 2], [r[0] + y * r[2]! / 2, r[1] - x * r[2]! / 2]] as const; });
  turn(d, [...L.map((r, i) => [r[0][0], r[0][1], i === p.length - 1 ? 1 : 0] as Pt), ...L.map((r, i) => [r[1][0], r[1][1], i === p.length - 1 ? 1 : 0] as Pt).reverse()], [...p, [l[0] + a * 30, l[1] + b * 30]], { base, h: 26, bars });
}

function mouth(d: Draw, f: Face, say?: number) {
  if (f.mouth === 'bar') {
    // the jaw of the set drops in one piece
    const gap = say == null ? f.gap ?? 0 : [44, 24, 9][say]!, up: Pt[] = [[230, 446, 1], [330, 466], [420, 468], [510, 442, 1], [506, 478], [420, 504], [330, 502], [238, 482]], lo: Pt[] = [[238, 484 + gap], [330, 504 + gap], [420, 506 + gap], [506, 480 + gap], [488, 522 + gap * .8], [440, 546 + gap * .8], [340, 546 + gap * .8], [262, 528 + gap * .8]];
    const hole: Pt[] = [[226, 442, 1], [330, 464], [420, 466], [514, 438, 1], [510, 486], [492, 526 + gap * .8], [440, 552 + gap * .8], [340, 552 + gap * .8], [256, 532 + gap * .8], [232, 484]];
    d.black(hole).within(hole, () => {
      for (const [o, y] of [[up, 0], [lo, gap]] as const) d.form(o, { ink: TOOTH, cut: 'enamel', gloss: .5, base: 66, top: 84, bevel: 20, ang: 0 }).white(o, .3).region('mouth', o).line([238, 483 + y, 2], [330, 503 + y, 3], [420, 505 + y, 3], [506, 479 + y, 2]);
      d.ink([[268, 448], [300, 454], [301, 498], [269, 490]], GOLD); // the upper left one
      for (const [x, l] of [[268, 0], [300, 0], [336, 1], [376, 0], [416, 1], [450, 0], [478, 0]] as const) d.line([x, 440, 1.6], [x + 1, 500, 3.2]).line([x + 4 + l, 492 + gap, 3], [x + 6, 552 + gap, 1.6]);
      if (gap < 12) d.black(d.ell(466, 490 + gap * .5, 12, 12 + gap * .5));
    });
    return d.line([216, 428, 2], [226, 441, 10], [330, 464, 5], [420, 466, 5], [514, 437, 9], [522, 424, 2]).line([310, 576 + gap * .3, 1], [390, 584 + gap * .3, 4], [454, 574 + gap * .3, 1]);
  }
  // lips that have lost what they lay on: one line, and everything runs into it
  if (say === 0) d.black([[330, 482, 1], [366, 470], [410, 470], [446, 480, 1], [430, 506], [396, 514], [352, 506]]).line([318, 480, 1], [332, 479, 6], [366, 468, 5], [410, 468, 5], [446, 478, 5], [456, 476, 1]);
  else if (say === 1) d.black(d.ell(394, 488, 26, 18)).line([356, 486, .8], [374, 470, 5], [396, 466, 6], [418, 470, 5], [432, 484, .8]);
  else if (say === 2) d.black([[336, 482, 1], [376, 476], [416, 476], [446, 480, 1], [416, 492], [372, 494]]).line([322, 480, 1], [336, 480, 6], [376, 474, 5], [416, 474, 5], [450, 478, 1]);
  else d.line([330, 494, 1], [342, 490, 5], [368, 484, 9], [396, 487, 10], [424, 482, 8], [446, 484, 5], [456, 488, 1]);
  for (const [x, y, u, w] of [[338, 460, 350, 480], [364, 454, 370, 476], [392, 458, 394, 478], [424, 454, 418, 474], [444, 464, 434, 478], [342, 516, 354, 496], [372, 520, 376, 498], [402, 520, 402, 500], [430, 514, 422, 496]] as const) d.line([x, y, .5], [u, w, 3.6]);
  return d.line([350, 534, .6], [404, 542, 5.4], [452, 530, .6]).line([270, 470, .5], [286, 496, 3], [288, 530, .5]);
}

function head(k: Kit, v: Look) {
  const d = new Draw(k, 680, { flip: true, move: [20, 0] }), f = face(v), lids = v.lids ?? 1, say = v.say as number | undefined, sunk = f.mouth === 'sunk', bar = f.mouth === 'bar'; if (f.behind) return behind(d);
  d.pose({ x: 330, y: 390, rx: 210, ry: 250, ...f }, () => {
    const hair: Pt[] = [[214, 190], [140, 210], [108, 290], [112, 372], [140, 440], [186, 462], [240, 300]]; d.form(hair, { ink: HAIR, cut: 'hair', base: 4, top: 50, bevel: 50, along: [[96, 160], [118, 300], [170, 460]] }).region('hair', hair);
    const skin: Pt[] = [[206, 215], [250, 165], [330, 140], [420, 160], [454, 215], [464, 270], [456, 306], [480, 364], ...(sunk ? [[490, 430], [468, 476], [480, 510], [512, 536], [500, 578], [430, 604], [290, 602], [190, 574]] : [[498, 446], [510, 500], [506, 546], [470, 596], [390, 620], [280, 616], [186, 590]]) as Pt[], [146, 510], [150, 410], [176, 300]];
    const c = d.clay().mass(skin, 96, .42, 10).break([[270, 200], [270, 300], [236, 390], [230, 490], [310, 610]], 1.05, .05, 24);
    c.ridge([[230, 300, 0], [290, 282, 18], [336, 284, 20], [398, 300, 0]], 38, 22).ridge([[408, 298, 0], [446, 280, 18], [480, 286, 0]], 30, 18);
    socket(c, 330, 334, 30, 24, 13); socket(c, 438, 330, 22, 20, 11);
    c.ball(sunk ? 512 : 500, sunk ? 566 : 584, 112, 100, sunk ? 46 : 40); // or the lines close to a knot in the corner of the jaw
    c.ball(286, bar ? 418 : 432, 96, 80, bar ? 13 : 9).ball(474, bar ? 410 : 420, 46, 62, 8); if (sunk) c.ball(290, 486, 76, 60, -11).ball(390, 484, 90, 30, -10).ball(410, 556, 110, 44, 10); else c.ball(350, 596, 130, 52, 9);
    const n = nose(d, c, { ridge: [[396, 296, 14], [418, 342, 48], [442, 400, 66]], wing: [378, 422, 25], side: 52, ball: 35, tip: 16, base: [434, 444] });
    d.form(skin, { ink: SKIN, cut: 'skin', ang: 128, bevel: 24, prof: 'round', clay: c }).region('face', skin);
    const ear: Pt[] = [[184, 318], [146, 286], [108, 314], [108, 384], [134, 440], [158, 452], [176, 424]];
    d.form(ear, { ink: EAR, cut: 'skin', ang: 60, base: 30, top: 54, bevel: 15, halo: 2, fn: (x, y) => -18 * Math.max(0, 1 - ((x - 146) / 17) ** 2 - ((y - 358) / 40) ** 2) }).region('ears', ear);
    d.line([164, 326, 1], [140, 310, 3.6], [126, 340, 2.6], [146, 372, 5], [148, 408, 1]).line([152, 424, .5], [146, 438, 2.4], [152, 446, .5]);
    n(); d.cut([468, 372, .4], [483, 398, 2.6], [478, 424, 2], [468, 438, .4]).region('nose', [[396, 290], [434, 336], [486, 404], [456, 450], [360, 450], [346, 420], [384, 376]]);
    // what the cold and forty years at a block have left
    d.line([354, 268, .5], [350, 296, 4], [360, 314, .8]).line([384, 270, .5], [390, 292, 3.4], [386, 308, .6]);
    d.line([290, 366, .5], [326, 372, 3.4], [364, 360, .5]).line([298, 384, .5], [328, 389, 2.4], [352, 380, .5]).line([418, 358, .5], [442, 364, 2.6], [462, 352, .5]);
    if (bar) d.line([346, 430, .5], [270, 432, 3.6], [220, 456, 5.5], [214, 500, .8]).line([204, 470, .5], [196, 510, 3], [210, 548, .5]); else d.line([352, 440, .5], [314, 460, 4.6], [296, 500, 4], [304, 534, .6]).line([468, 436, .5], [484, 462, 3], [482, 490, .5]);
    if (f.scarf == null) { mouth(d, f, say); d.region('mouth', bar ? [[222, 436], [330, 460], [420, 462], [518, 432], [500, 530], [440, 556], [330, 556], [250, 530]] : [[310, 466], [460, 462], [456, 510], [390, 520], [320, 510]]); }
    const o = (f.open ?? .92) * lids; eye(d, { x: 330, y: 338, w: 29, up: 13, dn: 7, look: f.look, slant: 5, open: o, lid: 8, bag: 2.4, r: 10.5, fold: 0 }); eye(d, { x: 438, y: 333, w: 21, up: 12, dn: 7, look: [f.look[0] * .8, f.look[1]], slant: -4, r: 9.5, open: o, lid: 7.5, bag: 2, fold: 0 });
    d.region('eyes', [[290, 338], [330, 316], [440, 312], [466, 332], [440, 352], [330, 358]]);
    d.off(24, () => brows(d, f.brow ?? [0, 0])); d.region('eyes', [[296, 340], [330, 326], [440, 322], [462, 334], [440, 352], [330, 358]]);
    if (f.scarf != null) {
      // the turn that everything is about: the nose hangs over it, and where the mouth is it goes in
      const y = f.scarf, push = say == null ? 0 : [18, 8, -10][say]!, high = y > 40, Y = (p: Pt[], k = 1): Pt[] => p.map(q => [q[0], q[1] - y * k, q[2] ?? 0]);
      turn(d, [[104, 560], [330, 600], [562, 552], [584, 600], [566, 646], [470, 678], [340, 688], [200, 676], [96, 636], [78, 592]], [[20, 590], [110, 604], [230, 632], [350, 640], [480, 626], [570, 594], [660, 560]], { base: 20, bars: [.34, .8] });
      turn(d, [...Y([[108, 446], [160, 436], [240, 448], [336, 458], [420, 470], [496, 448], [548, 430], [576, 470]]), ...Y([[580, 530], [554, 590], [470, 616], [340, 628], [204, 612], [114, 580], [84, 530], [86, 478]], high ? .3 : 1)], Y([[10, 480], [100, 500], [220, 528], [340, 540], [460, 530], [560, 500], [650, 460]], .8), { base: 60, h: 62, bars: [.24, .53, .82],
        folds: [Y([[150, 520, 24], [250, 540, 26], [370, 566, 0]]), Y([[140, 480, 20], [240, 492, 20], [330, 498, 0]]), Y([[166, 556, 16], [250, 588, 18], [350, 600, 0]]), Y([[556, 470, 18], [500, 510, 18], [452, 524, 0]])],
        dents: high ? [[450, 452 - y * .5, 60, 56, 36]] : [[408, 530 - y, 78, 48, -30 + push], [408, 478 - y, 74, 30, 8], [414, 586 - y, 90, 34, 12]] });
      if (!high) { d.line([338, 524 - y - push * .3, .6], [372, 536 - y - push * .2, 5], [412, 539 - y, 7.5], [450, 530 - y - push * .3, 4], [470, 518 - y - push * .4, .5]); if (say != null) d.line([364, 556 - y + push * .6, .5], [408, 564 - y + push * .6, 4], [446, 552 - y + push * .6, .5]); }
      d.region('mouth', d.ell(408, 530 - y, 80, 44));
    }
  });
}
/** Two of them, and they stand further out than the peak of the cap. Furious is how they lie when nothing is the matter. */
function brows(d: Draw, [up, tilt]: [number, number]) {
  const lay = (cx: number, cy: number, deg: number) => { const c = Math.cos(deg * Math.PI / 180), n = Math.sin(deg * Math.PI / 180); return (p: Pt[]): Pt[] => p.map(q => [cx + (q[0] - cx) * c - (q[1] - cy) * n, cy + (q[0] - cx) * n + (q[1] - cy) * c - up, q[2] ?? 0]); }, N = lay(310, 290, -tilt), F = lay(470, 286, tilt);
  const near = N([[404, 318], [388, 334], [334, 314], [282, 306], [226, 322], [196, 284], [214, 240], [286, 242], [354, 266], [402, 294]]), far = F([[414, 318], [430, 332], [466, 312], [506, 304], [546, 272], [536, 226], [482, 236], [436, 268], [412, 296]]);
  d.line(...N([[240, 324, 1], [320, 324, 9], [380, 340, 8], [398, 332, 1]])).line(...F([[416, 332, 1], [434, 338, 8], [474, 320, 8], [510, 310, 1]]));
  tuft(d, near, N([[402, 300], [320, 254], [214, 236]]), N([[390, 330], [312, 310], [204, 318]]), { ink: BROW, h: 32, base: 84, n: 12, w: 3.8, ends: 34, seed: 11 });
  tuft(d, far, F([[414, 300], [468, 244], [544, 222]]), F([[428, 330], [484, 304], [552, 276]]), { ink: BROW, h: 30, base: 84, n: 9, w: 3.6, ends: 30, seed: 4 });
  d.region('brow', near, 14).region('brow', far, 30);
}
/** From behind: neck, ears, and what the barber has left. */
function behind(d: Draw) {
  const skull: Pt[] = [[204, 220], [250, 160], [340, 140], [430, 160], [474, 220], [488, 330], [470, 430], [440, 520], [240, 520], [208, 430], [190, 330]];
  for (const s of [-1, 1]) { const X = (x: number) => 339 + s * x, e: Pt[] = [[X(138), 312], [X(178), 288], [X(214), 312], [X(210), 380], [X(184), 432], [X(150), 430]]; d.form(e, { ink: EAR, cut: 'skin', ang: 60, base: 20, top: 44, bevel: 16, halo: 2 }).line([X(150), 326, 1], [X(176), 314, 4], [X(190), 344, 3], [X(170), 400, 4], [X(154), 416, 1]).region('ears', e); }
  const c = d.clay().mass(skull, 100, .5, 10); d.form(skull, { ink: SKIN, cut: 'skin', ang: 128, bevel: 24, clay: c }).region('face', skull);
  const hair: Pt[] = [[196, 230], [250, 160], [340, 140], [430, 160], [482, 230], [486, 330], [470, 396], [430, 384], [390, 402], [340, 394], [290, 404], [250, 386], [208, 398], [192, 330]];
  d.form(hair, { ink: HAIR, cut: 'hair', bevel: 20, halo: 2, clay: d.clay().mass(hair, 96, .5, 14), along: [[338, 100], [342, 410]] }).region('hair', hair);
  for (const x of [226, 262, 300, 340, 378, 414, 450]) d.line([x, 300, .5], [x + (x - 340) * .04, 350, 3], [x + (x - 340) * .02, 392, .8]);
  turn(d, [[104, 540], [340, 590], [580, 540], [602, 590], [580, 640], [470, 672], [340, 682], [210, 672], [98, 640], [76, 590]], [[10, 580], [110, 600], [220, 624], [340, 634], [460, 624], [570, 600], [670, 580]], { base: 20, bars: [.4, .86] });
  turn(d, [[96, 440], [150, 424], [240, 432], [340, 440], [440, 432], [530, 424], [584, 440], [604, 500], [590, 570], [480, 604], [340, 616], [200, 604], [88, 570], [74, 500]], [[0, 470], [100, 496], [220, 516], [340, 524], [460, 516], [580, 496], [680, 470]], { base: 50, h: 62, bars: [.22, .52, .84], folds: [[[110, 470, 20], [220, 512, 24], [350, 530, 0]], [[570, 530, 20], [470, 562, 22], [350, 570, 0]]] });
}

function cap(k: Kit, v: Look) {
  const d = new Draw(k, 680, { flip: true }), back = v.side === 'back';
  const crown: Pt[] = back ? [[110, 226], [84, 166], [110, 104], [200, 62], [340, 48], [480, 62], [570, 104], [596, 166], [570, 226], [460, 250], [340, 256], [220, 250]] : [[116, 238], [84, 180], [104, 112], [190, 62], [330, 44], [470, 62], [572, 122], [596, 182], [560, 222], [440, 238], [300, 254], [190, 256]];
  const c = d.clay().mass(crown, 92, .5, 18).ridge([[120, 200, 0], [240, 226, 12], [400, 214, 12], [560, 176, 0]], 34, 30); if (!back) c.fold([[590, 168, 22], [500, 180, 20], [400, 196, 0]], 30, -1).fold([[104, 196, 20], [180, 160, 18], [260, 150, 0]], 30, 1); else c.fold([[100, 190, 20], [200, 176, 18], [300, 184, 0]], 30, 1).fold([[584, 176, 20], [490, 164, 18], [400, 176, 0]], 30, -1);
  d.form(crown, { ink: CAP, cut: 'cloth', bevel: 18, clay: c, across: [[330, -60], [318, 120], [330, 320]] }).region('cap', crown);
  const top: Pt = [back ? 340 : 316, 52]; for (const p of back ? [[210, 140, 150, 236], [340, 150, 340, 254], [470, 140, 530, 236]] : [[208, 118, 150, 236], [330, 140, 316, 250], [452, 112, 506, 226]]) d.line([top[0], top[1], 1], [p[0]!, p[1]!, 3], [p[2]!, p[3]!, 1]);
  d.form(d.ell(top[0], top[1] - 2, 17, 10), { ink: CAP, cut: 'cloth', base: 110, top: 122, bevel: 9, halo: 2.4 });
  if (back) return void d.region('cap', d.ell(top[0], top[1], 18, 12)); const tongue: Pt[] = [[286, 236], [400, 226], [520, 204], [586, 196], [628, 226], [606, 258], [500, 278], [380, 284], [300, 270]];
  d.form(tongue, { ink: CAP, cut: 'cloth', base: 100, top: 124, bevel: 24, prof: 'dome', halo: 5, ang: 172 }).line([304, 262, .6], [390, 272, 2.4], [500, 265, 2.4], [602, 244, .6]).region('cap', tongue).region('cap', d.ell(top[0], top[1], 18, 12));
}

/** Bowl up, the stem in the pocket. */
function pipe(d: Draw) {
  const stem: Pt[] = [[722, 470, 25], [712, 412, 26], [696, 362, 34]], bowl: Pt[] = [[636, 356], [662, 378], [700, 376], [720, 346], [708, 284, 1], [628, 290, 1], [626, 326]];
  d.form(d.limb(stem), { ink: AMBER, cut: 'enamel', gloss: .35, base: 100, top: 120, bevel: 13, prof: 'round', halo: 4, across: stem });
  d.form(d.limb([[708, 396, 36], [704, 384, 37]]), { ink: '#d8cba4', cut: 'metal', base: 114, top: 126, bevel: 12, halo: 2 });
  d.form(bowl, { ink: BRIAR, cut: 'wood', gloss: .5, base: 104, top: 150, bevel: 36, prof: 'round', halo: 4.4, ang: 82 }).form(d.ell(668, 287, 42, 14, -4), { ink: '#94602f', cut: 'wood', base: 146, top: 150, bevel: 4, ang: 0, halo: 1.4 }).black(d.ell(668, 288, 32, 9, -4));
}
function body(k: Kit, v: Look) {
  const d = new Draw(k, 1120, { move: [42, 20] }), back = v.side === 'back', loose = v.scarf === 'down', arms = String(v.arms ?? '');
  const neck: Pt[] = [[396, -10], [388, 90], [372, 200], [520, 240], [664, 200], [648, 90], [640, -10]]; d.form(neck, { ink: SKIN, cut: 'skin', ang: 60, bevel: 16, clay: d.clay().mass(neck, 70, .5, 6) }).black([[392, -20], [396, 74], [470, 112], [560, 114], [644, 78], [644, -20]]).region('face', neck);
  if (back) d.black([[430, 60], [610, 60], [600, 560], [440, 560]]); else d.form([[420, 200], [620, 200], [600, 400], [440, 400]], { ink: '#e4dac2', cut: 'cloth', base: 30, top: 50, bevel: 60, ang: 96 });
  for (const s of [1, -1] as const) { // his left side lies over his right one, as on any man's coat
    const X = (x: number) => (s > 0 ? x : 1036 - x), m = (p: Pt[]) => p.map(q => [X(q[0]), q[1], q[2] ?? 0] as Pt), out = s > 0 ? -1 : 1, over = back ? 0 : s < 0 ? 54 : -10;
    const o = m([[404, 50], [286, 74], [168, 122], [82, 208], [42, 330], [34, 460], [70, 580], [518 + over, 580], [518 + over, 330], [470, 170]]), c = d.clay().mass(o, 92, .46, 24); c.ridge(m([[238, 260, 0], [228, 350, -16], [214, 450, -18]]), 38, 26);
    c.fold(m([[218, 420, 26], [150, 398, 24], [70, 414, 0]]), 28, out).fold(m([[224, 352, 20], [166, 322, 20], [90, 330, 0]]), 26, out); if (back) c.fold(m([[300, 130, 18], [360, 260, 20], [470, 420, 0]]), 34, out);
    else c.fold(m([[500, 440, 18], [420, 490, 20], [330, 580, 0]]), 28, s > 0 ? 1 : -1);
    d.form(o, { ink: COAT, cut: 'cloth', bevel: 24, ang: s > 0 ? 128 : 52, clay: c, halo: 3 }).region('coat', o); d.line(...m([[242, 270, .5], [232, 360, 7], [216, 460, 6]]));
  }
  if (back) { d.line([519, 210, 1], [521, 380, 5], [519, 580, 4]); const half: Pt[] = [[392, 470], [520, 482], [646, 470], [648, 508], [520, 522], [392, 508]]; d.form(half, { ink: COAT, cut: 'cloth', base: 96, top: 108, bevel: 10, ang: 4, halo: 3 }); for (const x of [414, 626]) button(d, x, 490); }
  else {
    for (const y of [404, 504]) button(d, 500, y);
    // breast pocket, and in it what he has not been able to hold since Thursday
    for (const s of [1, -1] as const) { const m = (p: Pt[]) => p.map(q => [s > 0 ? q[0] : 1036 - q[0], q[1], q[2] ?? 0] as Pt), lapel = m([[392, 40], [340, 78], [322, 188, 1], [372, 226, 1], [354, 262, 1], [472, 386, 1], [518, 330], [452, 190]]); d.form(lapel, { ink: COAT, cut: 'cloth', base: 92, top: 112, bevel: 14, ang: s > 0 ? 70 : 110, halo: 3 }).region('coat', lapel); }
    pipe(d); const slot: Pt[] = [[640, 440, 1], [776, 424, 1], [780, 462, 1], [644, 480, 1]]; d.form(slot, { ink: COAT, cut: 'cloth', base: 122, top: 134, bevel: 8, ang: 176, halo: 3.6 }).line([640, 440, 2], [706, 433, 5], [776, 424, 2]).region('pocket', [[614, 268], [724, 262], [742, 416], [784, 414], [788, 470], [638, 488], [630, 420]]);
  }
  // lower turns, and the two ends
  if (back) { tail(d, [[440, 150, 96], [414, 280, 98], [400, 392, 94]], [.4, .78], 96); tail(d, [[590, 150, 96], [628, 290, 100], [642, 440, 94]], [.34, .7], 104); }
  else {
    tail(d, loose ? [[430, 170, 94], [404, 310, 100], [386, 446, 96]] : [[446, 170, 96], [410, 320, 100], [392, 462, 96]], loose ? [.34, .74] : [.46, .8], 100);
    if (loose) turn(d, [[330, 40], [420, 128], [530, 150], [640, 126], [718, 40], [754, 90], [738, 158], [650, 232], [530, 262], [410, 240], [310, 168], [294, 92]], [[270, 20], [330, 112], [420, 180], [530, 206], [640, 180], [716, 106], [776, 20]], { base: 104, h: 56, bars: [.3, .56, .8], folds: [[[330, 90, 20], [430, 186, 26], [560, 216, 0]], [[728, 90, 18], [650, 184, 20], [560, 206, 0]]] });
  }
  for (const s of [1, -1] as const) {
    const X = (x: number) => (s > 0 ? x : 1036 - x), up = arms === 'cross' ? s < 0 : arms.includes(s > 0 ? 'r' : 'l'), arm: [Pt, Pt, Pt] = up ? [[X(150), 300, 152], [X(88), 470, 150], [X(278), 252, 116]] : [[X(160), 260, 152], [X(92), 440, 148], [X(272), 508, 114]];
    if (!back && !(arms === 'cross' && s < 0)) { sleeve(d, { pts: arm, ink: COAT, base: up ? 110 : 60, h: 72, only: 'fore', folds: 1.2 }); d.region('coat', d.limb(arm.slice(1))); }
  }
}
const button = (d: Draw, x: number, y: number) => { const b = d.ell(x, y, 17); d.form(b, { ink: HORN, cut: 'leather', gloss: .7, base: 120, top: 132, bevel: 8, halo: 2.4 }).cut([x - 6, y - 8, .6], [x + 2, y - 10, 2.4], [x + 9, y - 6, .6]); for (const q of [-4, 4]) d.white(d.ell(x + q, y + 1, 1.7)); d.region('buttons', b, 4); };

/** The forearm that comes up in front of the scarf. */
function forearm(k: Kit) { const d = new Draw(k, 440), arm: [Pt, Pt, Pt] = [[330, 60, 150], [346, 236, 152], [70, 92, 112]]; sleeve(d, { pts: arm, ink: COAT, base: 60, h: 72, only: 'fore', folds: 1.2 }); d.region('coat', d.limb(arm.slice(1)), 16); }
/** The set by itself, as far as his fingers let it be seen. */
function set(k: Kit) {
  const d = new Draw(k, 300), up: Pt[] = [[14, 70], [48, 26], [150, 10], [252, 26], [286, 70], [262, 90], [150, 96], [38, 90]], lo: Pt[] = [[22, 112], [150, 104], [278, 112], [250, 150], [150, 164], [50, 150]];
  for (const o of [lo, up]) d.form(o, { ink: GUM, cut: 'enamel', gloss: .4, base: 20, top: 44, bevel: 24, ang: 6, halo: 3 });
  for (const [o, y0, y1, xs] of [[[[24, 78], [80, 60], [150, 54], [220, 60], [276, 78], [272, 104], [150, 108], [28, 104]], 50, 104, [58, 88, 118, 150, 182, 212, 242]], [[[34, 108], [150, 111], [266, 108], [254, 130], [150, 140], [46, 130]], 112, 142, [70, 98, 124, 150, 176, 202, 230]]] as [Pt[], number, number, number[]][]) {
    d.form(o, { ink: TOOTH, cut: 'enamel', gloss: .5, base: 50, top: 66, bevel: 14, ang: 0, halo: 2 }).white(o, .3).within(o, () => { if (y0 < 60) d.ink([[212, y0], [242, y0], [243, y1 + 8], [211, y1 + 8]], GOLD); for (const x of xs) d.line([x, y0, 3], [x, y1, 2.4]); });
  }
  d.black(d.ell(44, 106, 11, 11)).region('mouth', [[10, 10], [290, 10], [290, 164], [10, 164]]);
}

const STYLE: HandStyle = { ink: SKIN, nail: NAIL, w: 1.14, joint: 1.1, taper: .94, old: .7, cuff: '#e4dac2', sleeve: COAT };
/** Two nicks from the shop, and a thumb that has pressed tobacco for forty years. */
const worn = (tip: Pt, nicks: [number, number, number, number][]) => (d: Draw) => { d.ink(d.ell(tip[0], tip[1], 15, 15), TAR); d.line([tip[0] - 9, tip[1] - 12, .6], [tip[0] + 2, tip[1] - 8, 2.4], [tip[0] + 12, tip[1] - 14, .6]); for (const [x, y, a, b] of nicks) d.stroke(NICK, [x, y, 5], [a, b, 5]).line([x, y, .6], [(x + a) / 2, (y + b) / 2, 2.6], [a, b, .6]); };
const HEAD: PersonPlate = { w: 340, h: 360, at: [175, 300], draw: head };
const top = (x: number, y: number, rot: number, mood: string, hat: [number, number, number] = [-2, -196, 2]) => on({ plate: 'silas.head', x, y, rot, v: { mood } }, ['silas.cap', ...hat, mood === 'back' || mood === 'clack' ? { side: 'back' } : {}]);
const BODY: Place = { plate: 'silas.body', x: 0, y: 0, v: {} }, RIGHT = front('silas.loose.r', -116, -26, -6);

const LAYOUT: Record<string, Place[]> = {
  rest: [{ ...BODY, v: { arms: 'l' } }, ...top(0, -176, 0, 'rest'), { plate: 'silas.loose.l', x: 118, y: -150, rot: 146 }, RIGHT],
  speak: [{ ...BODY, v: { arms: 'l' } }, ...top(-6, -180, -4, 'speak'), { plate: 'silas.loose.l', x: 118, y: -146, rot: 140 }, front('silas.flat.r', -120, -30, -6)],
  scarf: [{ ...BODY, y: -8, v: { arms: 'lr' } }, ...top(4, -168, 2, 'scarf'), { plate: 'silas.loose.l', x: 124, y: -166, rot: 146 }, { plate: 'silas.loose.r', x: -120, y: -164, rot: -146 }],
  'c01.teeth': [{ ...BODY, y: -4, v: { arms: 'cross' } }, ...top(10, -184, 5, 'c01.teeth'), { plate: 'silas.set', x: -40, y: -208, rot: 2 }, { plate: 'silas.arm', x: 76, y: -196 }, { plate: 'silas.flat.l', x: 74, y: -196, rot: 100 }, RIGHT],
  down: [{ ...BODY, y: 4, v: { scarf: 'down' } }, ...top(-2, -172, -4, 'down', [-2, -200, -2]), front('silas.loose.r', -108, -26, -6), front('silas.loose.l', 108, -26, 6)],
  back: [{ ...BODY, v: { side: 'back' } }, ...top(0, -180, 0, 'back')],
  clack: [{ ...BODY, y: -4, v: { side: 'back' } }, ...top(4, -186, 7, 'clack', [-4, -214, -8])],
  teeth: [{ ...BODY, y: -4, v: { scarf: 'down' } }, ...top(0, -188, 0, 'teeth', [8, -204, 11]), front('silas.flat.r', -122, -30, -8), front('silas.flat.l', 122, -30, 8)],
  'opens-door': [{ ...BODY, y: -4, v: { scarf: 'down', arms: 'r' } }, ...top(-6, -186, -7, 'opens-door', [12, -202, 14]), { plate: 'silas.up.r', x: -192, y: -128, rot: 14 }, front('silas.flat.l', 122, -30, 8)],
};
export const silas: PersonDef = {
  id: 'silas', looks: 'L', head: 'silas.head', moods: ['rest', 'speak', 'scarf', 'c01.teeth', 'down', 'back', 'clack', 'teeth', 'opens-door'],
  plates: {
    'silas.body': { w: 560, h: 300, at: [281, 280], draw: body }, 'silas.head': HEAD, 'silas.cap': { w: 340, h: 150, at: [175, 122], draw: cap }, 'silas.arm': { w: 220, h: 170, at: [35, 46], draw: forearm }, 'silas.set': { w: 150, h: 86, at: [75, 50], draw: set },
    'silas.eyes': patch(HEAD, [84, 130, 214, 204]), 'silas.mouth': patch(HEAD, [64, 208, 232, 316]),
    ...handPlates('silas', STYLE, { 'loose.r': ['loose', worn([216, 160], [[96, 74, 122, 88]])], 'loose.l': 'loose', 'flat.r': ['flat', worn([310, 142], [[120, 98, 146, 112], [196, 118, 216, 106]])], 'flat.l': 'flat', 'up.r': 'up' }),
  },
  layout: { ...LAYOUT, 'scarf-higher': LAYOUT.scarf!, 'hand-over-teeth': LAYOUT['c01.teeth']!, 'back-turned': LAYOUT.back! }, // the same pictures by the names the case files use
  patches: { blink: { plate: 'silas.eyes', frames: [{ lids: .5 }, { lids: 0 }] }, speech: { plate: 'silas.mouth', frames: [{ say: 0 }, { say: 1 }, { say: 2 }] } },
  regions: ['cap', 'hair', 'brow', 'eyes', 'nose', 'mouth', 'ears', 'face', 'scarf', 'coat', 'buttons', 'pocket', 'right-hand', 'left-hand'],
};
