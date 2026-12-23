/** Tilda Quay: a man's coat with a child in it, and on top of it a bird that has not decided to fly off yet. She stands outside, the sill takes the place of the counter. */
import { rng, type Kit } from '../render/kit.ts';
import { Draw, eye, front, half, handPlates, knit, locks, nose, on, patch, sleeve, socket, type HandStyle, type Look, type PersonDef, type PersonPlate, type Place, type Pt } from './kit.ts';

const SKIN = '#c9a377', EAR = '#b89064', NAIL = '#b59a6c', MUD = '#8d7650', HAIR = '#34323e', COAT = '#a8915f', LINING = '#c9bd9c', TICKING = '#6d7a84', JERSEY = '#59636b', ROPE = '#c9ad73', LACE = '#231f28', CHINA = '#f4eee0', WICKER = '#8f7040', RAG = '#a9b0a6', BISCUIT = '#dcb068';

interface Face { turn?: number; nod?: number; look: [number, number]; open?: number; brow?: [up: number, inner: number]; mouth?: 'level' | 'price' | 'kept' | 'pleased' }
const FACES: Record<string, Face> = {
  rest: { look: [-.1, 0] },
  speak: { look: [0, -.05], open: 1.08, brow: [5, 0], turn: -3, nod: -3 },
  sells: { look: [-.1, -.15], open: 1.12, brow: [9, -3], mouth: 'price', turn: -5, nod: -5 },
  reads: { look: [.25, .95], open: .72, brow: [3, 4], mouth: 'level', nod: 10, turn: 3 },
  biscuit: { look: [.2, .9], open: .7, brow: [7, 6], mouth: 'pleased', nod: 8, turn: 4 },
  nobiscuit: { look: [-.75, .85], open: .74, brow: [2, 7], mouth: 'kept', turn: 9, nod: 2 },
  pays: { look: [.3, .9], open: .78, brow: [6, -2], mouth: 'price', turn: -3, nod: 5 },
  'walks-up-and-down': { look: [.3, 1], open: .68, brow: [10, -3], mouth: 'pleased', turn: 5, nod: 11 },
  still: { look: [-.05, 0], open: 1.2, brow: [6, 1], mouth: 'kept', turn: -2 },
};

function mouth(d: Draw, f: Face, say?: number) {
  const low = () => d.line([374, 415, .5], [396, 420, 3], [416, 413, .5]);
  if (say === 0) { const m: Pt[] = [[366, 397, 1], [384, 391], [406, 391], [424, 393, 1], [416, 407], [396, 414], [378, 409]]; d.black(m).within(m, () => { d.form([[374, 383], [396, 384], [418, 384], [414, 397], [396, 399], [380, 398]], { ink: '#ece2ca', cut: 'enamel', gloss: .2, base: 40, top: 46, bevel: 6, ang: 0 }); }); d.line([356, 399, .8], [368, 395, 4.6], [384, 389, 5], [406, 389, 5], [423, 391, 4.6], [433, 396, .8]).line([380, 431, .5], [398, 435, 3], [414, 429, .5]); }
  else if (say === 1) { const m: Pt[] = [[372, 397], [390, 390], [410, 390], [422, 397], [416, 411], [396, 416], [378, 410]]; d.black(m).line([362, 400, .8], [376, 393, 4], [392, 387, 4.8], [410, 387, 4.4], [428, 396, .8]).line([380, 429, .5], [398, 433, 3], [414, 427, .5]); }
  else if (say === 2) { const m: Pt[] = [[362, 399, 1], [388, 396], [414, 395], [432, 396, 1], [414, 405], [388, 408]]; d.black(m).line([352, 401, .8], [362, 398, 4.4], [388, 394, 5], [414, 393, 4.8], [437, 396, 1]).line([380, 423, .5], [398, 427, 3], [414, 421, .5]); }
  else if (f.mouth === 'price') { d.line([358, 396, .8], [370, 399, 4.6], [394, 396, 5.4], [416, 391, 5], [432, 382, 3.4], [436, 375, .6]).line([440, 367, .5], [446, 379, 2.6], [442, 391, .5]); low(); }
  else if (f.mouth === 'kept') { d.line([360, 403, .8], [372, 399, 5], [394, 400, 6], [416, 398, 5], [430, 400, .8]).line([380, 413, .5], [398, 416, 2.8], [414, 411, .5]); }
  else if (f.mouth === 'pleased') { d.line([354, 391, .6], [362, 398, 4], [386, 400, 5.4], [410, 398, 5], [430, 389, 3], [434, 383, .6]); low(); }
  else { d.line([356, 401, .8], [368, 398, 4.6], [392, 398, 5.6], [414, 395, 5], [432, 396, .8]); low(); }
}

function head(k: Kit, v: Look) {
  const d = new Draw(k, 640, { flip: true }), f = FACES[v.mood ?? 'rest']!, lids = v.lids ?? 1, [rise, inner] = f.brow ?? [0, 0];
  d.pose({ x: 330, y: 300, rx: 160, ry: 175, ...f }, () => {
    const back: Pt[] = [[330, 116], [236, 134], [176, 196], [152, 286], [160, 366], [200, 422], [252, 430], [280, 300], [340, 200]]; d.form(back, { ink: HAIR, cut: 'hair', gloss: .5, bevel: 34, clay: d.clay().mass(back, 60, .5, 8), along: [[360, 130], [210, 200], [180, 330], [230, 440]] }).region('hair', back);
    const face: Pt[] = [[186, 296], [194, 222], [238, 164], [318, 140], [398, 148], [446, 190], [463, 246], [457, 282], [470, 316], [463, 358], [438, 400], [400, 440], [364, 455], [324, 445], [272, 412], [222, 364], [198, 332]];
    const c = d.clay().mass(face, 80, .5, 14).break([[272, 200], [270, 296], [250, 344], [286, 400], [358, 454]], 1, .05, 28);
    c.ridge([[276, 284, 0], [330, 268, 5], [386, 278, 0]], 30, 18).ridge([[414, 276, 0], [440, 266, 5], [466, 278, 0]], 22, 14);
    socket(c, 330, 312, 31, 15, 7); socket(c, 432, 309, 21, 13, 6); c.ball(300, 372, 74, 52, 12).ball(388, 432, 48, 28, 10);
    const black = nose(d, c, { ridge: [[402, 296, 4], [416, 318, 16], [442, 344, 31]], wing: [396, 354, 9], side: 32, ball: 13, tip: 6, base: [424, 361], ink: .66 });
    d.form(face, { ink: SKIN, cut: 'skin', ang: 129, bevel: 24, clay: c }).region('face', face);
    // the point of the nose is out in front, past the cheek behind it
    const beak: Pt[] = [[414, 312], [438, 323], [464, 336], [476, 346], [471, 354, 1], [448, 361], [422, 362], [408, 344]]; d.form(beak, { ink: SKIN, cut: 'skin', ang: 129, base: 74, top: 80, bevel: 6, halo: 0 });
    black(); d.region('nose', [[402, 294], [436, 314], [480, 346], [464, 362], [388, 366], [384, 350]]);
    for (const [x, y, a, b, t] of [[262, 376, 13, 8, 30], [282, 392, 7, 5, 0], [248, 356, 5, 4, 0], [296, 372, 4, 3, 0], [276, 408, 4, 3, 0]] as const) d.ink(d.ell(x, y, a, b, t), MUD); // a splash of the river
    const ear: Pt[] = [[210, 308], [186, 288], [166, 302], [170, 338], [190, 368], [210, 360]]; d.form(ear, { ink: EAR, cut: 'skin', ang: 60, base: 34, top: 58, bevel: 12, halo: 2.4, fn: (x, y) => -8 * Math.max(0, 1 - ((x - 190) / 13) ** 2 - ((y - 326) / 26) ** 2) }).line([203, 310, 1], [185, 304, 3.2], [180, 324, 2.6], [192, 342, 4], [194, 356, 1]).region('ears', ear);
    const o = (f.open ?? 1) * lids; // black, round, and on everything at once
    eye(d, { x: 330, y: 312, w: 33, up: 21, dn: 9, look: f.look, slant: -4, lid: 6.4, fold: 8, bag: 0, r: 14.4, open: o }); eye(d, { x: 432, y: 309, w: 22, up: 20, dn: 8, look: [f.look[0] * .8, f.look[1]], slant: 4, lid: 5.8, fold: 7, bag: 0, r: 12.8, open: o });
    d.region('eyes', [[292, 314], [328, 284], [436, 282], [460, 308], [434, 328], [328, 332]]);
    d.line([276, 280 - rise, 1.4], [312, 267 - rise, 6.4], [352, 267 - rise - inner * .4, 7], [386, 278 - rise - inner, 3]).line([414, 276 - rise - inner, 3], [440, 264 - rise, 6.4], [468, 276 - rise, 1.2]).region('brow', [[272, 284 - rise], [320, 256 - rise], [440, 252 - rise], [470, 278 - rise], [390, 288 - rise]], 3);
    if (inner > 5) d.line([400, 266, .5], [398, 277, 2.2], [402, 286, .5]);
    mouth(d, f, v.say); d.region('mouth', [[350, 398], [394, 384], [440, 386], [426, 418], [396, 426], [368, 418]]);
    d.line([204, 344, .5], [242, 390, 4], [294, 432, 5], [354, 456, 5.5], [404, 440, 3.6], [434, 404, .5]);
    // parted once this morning, by the river
    for (const p of [[[372, 150, 20], [342, 192, 15], [336, 226, 9], [348, 256, 1]], [[318, 168, 18], [282, 206, 12], [262, 244, 7], [260, 276, 1]], [[404, 156, 15], [428, 190, 11], [434, 218, 6], [428, 240, 1]]] as Pt[][]) { d.line(...p.map(q => [q[0], q[1], q[2]! + 3] as Pt)).form(d.limb(p), { ink: HAIR, cut: 'hair', gloss: .6, base: 60, top: 70, bevel: 6, along: p }).region('hair', d.limb(p)); }
    const near: Pt[] = [[392, 122], [312, 118], [232, 148], [178, 214], [162, 300], [174, 324], [206, 300], [226, 250], [268, 208], [330, 186], [396, 172]], off: Pt[] = [[388, 122], [444, 138], [480, 192], [486, 262], [472, 300, 1], [458, 246], [434, 200], [392, 170]];
    d.form(off, { ink: HAIR, cut: 'hair', gloss: .55, base: 40, top: 62, bevel: 12, halo: 2.4, along: [[386, 146], [450, 180], [476, 280]] }).region('hair', off);
    d.form(near, { ink: HAIR, cut: 'hair', gloss: .55, bevel: 14, halo: 2.4, clay: d.clay().mass(near, 40, .5, 44), along: [[396, 146], [290, 160], [210, 230], [184, 320]] }).region('hair', near); d.within(near, () => { locks(d, [[384, 126], [240, 152], [172, 290]], [[388, 166], [270, 200], [200, 300]], 7, 3.6); });
  });
}
/** Hangs from the back of her head, and always straight down. The pivot is its beginning. */
function plait(k: Kit) {
  const d = new Draw(k, 140, { flip: true, move: [70, 14] }), n = 9;
  const tail: Pt[] = [[2, 262, 20], [6, 300, 26], [-2, 334, 12], [-4, 352, 1]]; d.form(d.limb(tail), { ink: HAIR, cut: 'hair', gloss: .5, base: 10, top: 26, bevel: 9, along: tail, halo: 3 }).region('hair', d.limb(tail)).line([0, 290, .5], [3, 314, 3], [-2, 340, .5]);
  for (let i = 0; i < n; i++) { const s = i % 2 ? 1 : -1, y = i * 28, w = 27 - i * 1.1, o: Pt[] = [[s * w * 1.02, y - 6], [s * w * .9, y + 22], [s * w * .1, y + 46], [-s * w * .5, y + 50], [-s * w * .34, y + 22], [s * w * .3, y - 12]]; d.form(o, { ink: HAIR, cut: 'hair', gloss: .55, base: 24, top: 50, bevel: 13, halo: 3, along: [[s * w * .8, y - 8], [s * w * .5, y + 22], [-s * w * .4, y + 46]] }).region('hair', o); }
  const knot: Pt[] = [[-15, 254, 6], [0, 262, 7], [16, 256, 6]]; for (const y of [0, 8]) { const p = knot.map(q => [q[0], q[1] + y, q[2]] as Pt); d.line(...p.map(q => [q[0], q[1], q[2]! + 5] as Pt)).form(d.limb(p), { ink: '#8c6a40', cut: 'leather', base: 56, top: 60, bevel: 3 }); }
}

const X = (s: number, x: number) => (s > 0 ? x : 1036 - x);
function body(k: Kit, v: Look) {
  const d = new Draw(k, 1120, { move: [42, 20] }), arms = v.arms as string | undefined;
  // the collar of the coat at the back, higher than she needs it
  const up: Pt[] = [[390, 150], [450, 122], [590, 122], [648, 150], [660, 260], [380, 260]]; d.form(up, { ink: COAT, cut: 'cloth', base: 4, top: 30, bevel: 26, ang: 10 }).region('coat', up); d.black([[416, 162], [520, 142], [624, 162], [620, 260], [420, 260]]);
  const neck: Pt[] = [[468, 140], [468, 246], [444, 300], [518, 356], [594, 300], [572, 246], [572, 140]]; d.form(neck, { ink: SKIN, cut: 'skin', ang: 54, bevel: 14, clay: d.clay().mass(neck, 52, .5, 10) }).black([[462, 130], [468, 212], [510, 240], [556, 232], [576, 200], [580, 130]]).region('neck', neck);
  const jersey: Pt[] = [[430, 278], [470, 310], [518, 324], [566, 310], [610, 278], [660, 580], [380, 580]]; knit(d, jersey, [[518, 260], [518, 600]], { ink: JERSEY, base: 20, top: 48, bevel: 40, row: 17, stitch: 12 }); d.region('jersey', jersey);
  const rib: Pt[] = [[436, 276, 22], [472, 312, 24], [518, 326, 25], [566, 312, 24], [604, 276, 22]]; d.form(d.limb(rib), { ink: JERSEY, cut: 'cloth', base: 40, top: 56, bevel: 9, halo: 2.4, across: rib, fn: (x) => Math.sin(x * .55) * 1.6 }).region('jersey', d.limb(rib));
  for (const s of [-1, 1] as const) {
    const m = half(s), out = s > 0 ? -1 : 1, over = s > 0 ? 20 : 0;
    // the shoulders of somebody else: they go on after hers have stopped
    const o = m([[440, 250], [396, 236], [310, 256], [222, 284], [176, 308], [162, 340, 1], [186, 372], [160, 430], [130, 500], [110, 580], [520 + over, 580], [520 + over, 476], [478, 420], [452, 320]]), c = d.clay().mass(o, 84, .44, 24);
    c.fold(m([[206, 320, 26], [256, 330, 24], [330, 312, 0]]), 30, out as 1 | -1).fold(m([[240, 284, 22], [264, 350, 22], [330, 426, 0]]), 32, out as 1 | -1).fold(m([[490, 494, 26], [436, 446, 22], [412, 376, 0]]), 28, -out as 1 | -1).fold(m([[470, 500, 24], [390, 462, 20], [330, 400, 0]]), 26, -out as 1 | -1);
    d.form(o, { ink: COAT, cut: 'cloth', bevel: 16, ang: s > 0 ? 122 : 58, clay: c, halo: 3 }).region('coat', o); d.line(...m([[222, 288, .5], [232, 340, 5], [220, 394, 7], [222, 446, 1]]));
  }
  // a pocket on her left with its corner gone
  const p: Pt[] = [[650, 356, 1], [740, 350, 1], [752, 440, 1], [736, 452], [662, 452, 1]]; d.form(p, { ink: COAT, cut: 'cloth', base: 112, top: 122, bevel: 6, ang: 82, halo: 3 }).region('pocket', p); d.black([[650, 354], [700, 346], [742, 350], [734, 360], [690, 360], [656, 366]]); d.line([656, 372, .5], [700, 366, 2.4], [738, 362, .5]); for (let i = 0; i < 5; i++) d.line([663, 376 + i * 15, 2.4], [664, 383 + i * 15, 2.4]); d.form([[728, 356], [760, 366], [748, 386, 1], [734, 376]], { ink: COAT, cut: 'cloth', base: 124, top: 130, bevel: 5, halo: 2.4, ang: 20 });
  for (const s of [-1, 1] as const) { const m = half(s), f = m([[414, 142], [384, 168], [360, 236], [362, 304], [404, 380, 1], [430, 358, 1], [486, 466], [500, 452], [464, 350], [440, 280], [430, 210]]), c = d.clay().mass(f, 30, .5, 92); d.form(f, { ink: COAT, cut: 'cloth', bevel: 12, clay: c, ang: s > 0 ? 64 : 116, halo: 3.4 }).region('coat', f); }
  // rope, twice round and still too long
  for (const y of [492, 508]) { const r: Pt[] = [[206, y - 14, 17], [360, y, 18], [518, y + 4, 18], [680, y, 18], [830, y - 14, 17]]; d.form(d.limb(r), { ink: ROPE, cut: 'cloth', base: 120, top: 132, bevel: 8, halo: 3, across: r, fn: (x) => Math.sin(x * .32) * 3 }).region('rope', d.limb(r)); for (let x = 216; x < 830; x += 17) { const q = y - 14 * Math.abs((x - 518) / 312) ** 2 + 3; d.line([x - 4, q - 7, .6], [x + 2, q, 2.6], [x + 6, q + 7, .6]); } }
  // round her neck, and never for sale
  d.line([462, 272, 4], [482, 326, 4.4], [514, 372, 4]).line([574, 272, 4], [556, 326, 4.4], [524, 372, 4]); china(d, 519, 378);
  for (const s of [-1, 1] as const) { const raised = arms === 'mouth' && s > 0, a: [Pt, Pt, Pt] = arms === 'hang' ? [[X(s, 196), 330, 130], [X(s, 172), 470, 138], [X(s, 196), 680, 124]] : raised ? [[X(s, 196), 330, 130], [X(s, 176), 470, 136], [X(s, 352), 408, 104]] : [[X(s, 196), 330, 130], [X(s, 184), 440, 136], [X(s, 356), 520, 108]]; sleeve(d, { pts: a, ink: COAT, base: 100, h: 60, only: 'fore', folds: 1.5 }); d.region('coat', d.limb(a.slice(1))); }
}
/** As long as the last joint of a thumb. The lace goes round its wrist. */
function china(d: Draw, x: number, y: number) {
  const P = (u: number, v: number, w?: number): Pt => [x + u, y + v, w ?? 0], one = (...p: Pt[]) => { const o = d.limb(p); d.form(o, { ink: CHINA, cut: 'enamel', gloss: .3, base: 130, top: 134, bevel: 3, halo: 2.6 }).white(o, .25); };
  one(P(9, 8, 8), P(17, 15, 7), P(20, 25, 4)); one(P(-9, 14, 7), P(-10, 28, 6.4), P(-9, 36, 4)); one(P(9, 14, 7), P(10, 28, 6.4), P(8, 37, 4)); one(P(-3, 14, 7.4), P(-3.4, 32, 7), P(-3, 42, 4.4)); one(P(3, 14, 7.4), P(3.6, 32, 7), P(3, 43, 4.4));
  const palm: Pt[] = [P(-8, -13), P(8, -13), P(8, -4), P(13, 6), P(13, 18), P(0, 21), P(-13, 18), P(-13, 6), P(-8, -4)]; d.form(palm, { ink: CHINA, cut: 'enamel', gloss: .3, base: 132, top: 140, bevel: 6 }).white(palm, .25); d.line(P(-10, -8, 4), P(0, -6, 4.6), P(10, -8, 4)); d.region('hand', d.ell(x + 2, y + 14, 22, 34));
}

/** A flat basket on her arm, and a wet cloth over whatever it was this morning. */
function basket(k: Kit) {
  const d = new Draw(k, 400, { move: [200, 130] }), weave = (x: number, y: number) => Math.sin(x * .3) * Math.sin(y * .42 + (Math.floor(x * .3 / Math.PI) % 2 ? Math.PI : 0)) * 3.4;
  const o: Pt[] = [[-176, -30], [-120, -48], [0, -56], [120, -48], [176, -30], [160, 20], [120, 60], [-120, 60], [-160, 20]]; d.form(o, { ink: WICKER, cut: 'hair', gloss: 0, bevel: 18, base: 10, top: 46, ang: 4, fn: weave }).region('basket', o);
  for (let x = -150; x <= 150; x += 30) d.line([x, -34, .6], [x * .94, 10, 3], [x * .88, 56, 1]);
  const rag: Pt[] = [[-150, -44], [-110, -74], [-60, -92], [-10, -82], [40, -100], [96, -80], [144, -50], [150, -26], [128, 6, 1], [98, -14], [60, -16], [36, 26, 1], [4, -8], [-50, -14], [-84, 10, 1], [-116, -18]], c = d.clay().mass(rag, 34, .5, 50); c.fold([[-60, -86, 16], [-54, -50, 16], [-82, -4, 0]], 20, 1).fold([[40, -94, 16], [30, -50, 18], [34, 10, 0]], 20, -1).fold([[96, -76, 12], [104, -46, 14], [126, -8, 0]], 18, 1);
  d.form(rag, { ink: RAG, cut: 'cloth', bevel: 12, clay: c, ang: 160, halo: 3 }).region('basket', rag);
  for (const [x, y] of [[35, 34], [-85, 18]] as const) d.form([[x, y - 8, 1], [x + 5, y + 3], [x, y + 9], [x - 5, y + 3]], { ink: '#c7d0cc', cut: 'glass', base: 40, top: 46, bevel: 4, halo: 2 });
}
/** What there is today, in a rag, and the river still in it. */
function wet(k: Kit) {
  const d = new Draw(k, 220, { move: [110, 80] }), o: Pt[] = [[-84, 4], [-70, -34], [-24, -52], [30, -46], [76, -24], [88, 10], [60, 38], [6, 48], [-52, 38]], c = d.clay().mass(o, 44, .5, 60); c.fold([[-6, -16, 18], [-40, -12, 18], [-80, 8, 0]], 22, 1).fold([[2, -14, 18], [36, -6, 20], [80, 12, 0]], 22, -1).fold([[-4, -8, 18], [-10, 18, 16], [-22, 44, 0]], 20, 1);
  d.form(o, { ink: '#6f7b6c', cut: 'cloth', bevel: 12, clay: c, ang: 20, halo: 3.4 }).region('wet', o); const tie: Pt[] = [[-22, -18], [-34, -44], [-8, -60], [12, -44], [30, -50], [20, -18], [0, -8]]; d.form(tie, { ink: '#6f7b6c', cut: 'cloth', base: 104, top: 122, bevel: 9, halo: 3, ang: 70 }).region('wet', tie);
  for (const [x, y] of [[-46, 48], [22, 60], [62, 48]] as const) d.form([[x, y - 10, 1], [x + 6, y + 3], [x, y + 10], [x - 6, y + 3]], { ink: '#c7d0cc', cut: 'glass', base: 40, top: 46, bevel: 4, halo: 2 });
}
/** The end of a sleeve with the hand gone back up into it. */
function nobody(k: Kit) {
  const d = new Draw(k, 240, { move: [120, 34] }), o: Pt[] = [[-62, -30], [-74, 10], [-66, 60], [-78, 104, 1], [-30, 122], [30, 120], [74, 98, 1], [60, 50], [68, 4], [56, -30]], c = d.clay().mass(o, 42, .5, 40); c.fold([[-66, 20, 22], [-20, 34, 22], [40, 26, 0]], 24, 1).fold([[62, 40, 20], [20, 60, 20], [-34, 58, 0]], 24, -1).fold([[-60, 82, 14], [-24, 92, 12], [10, 88, 0]], 18, 1);
  d.form(o, { ink: COAT, cut: 'cloth', bevel: 12, clay: c, ang: 8, halo: 3.4 }).region('coat', o); d.black([[-70, 104], [-28, 114], [30, 112], [66, 100], [32, 126], [-30, 128]]); d.line([-58, 92, .5], [-24, 102, 2.6], [30, 100, 2.6], [58, 88, .5]);
  for (const x of [-46, -26]) { const b = d.ell(x, 74, 7, 7); d.form(b, { ink: '#4c3b28', cut: 'enamel', base: 90, top: 98, bevel: 5, halo: 2.4 }); }
}
/** A whole one. */
function biscuit(k: Kit) {
  const d = new Draw(k, 130, { move: [65, 65] }), o: Pt[] = []; for (let i = 0; i < 36; i++) { const a = i / 36 * Math.PI * 2, r = i % 2 ? 54 : 59; o.push([Math.cos(a) * r, Math.sin(a) * r]); }
  d.form(o, { ink: BISCUIT, cut: 'stone', base: 60, top: 72, bevel: 10, halo: 3, fn: (x, y) => 3 * Math.cos(Math.hypot(x, y) / 40 * Math.PI) }).region('biscuit', o); for (const [x, y] of [[0, 0], [-20, -10], [18, -14], [-14, 18], [18, 16], [0, -28], [0, 32]] as const) d.black(d.ell(x, y, 3));
}

const STYLE: HandStyle = { ink: SKIN, nail: NAIL, w: .92, joint: 1.02, taper: .84, sleeve: COAT };
/** Mud as it dries on a hand: a whole coat of it at the wrist, that runs out in streaks towards the fingers. Only where there is hand already. From `x`, `y` in the sleeve to the finger tips at `u`, `w`. */
const muddy = (seed: number, [x, y]: [number, number], [u, w]: [number, number], wide: number) => (d: Draw) => {
  const c = d.k.col, r = rng(seed), tx = u - x, ty = w - y, m = Math.hypot(tx, ty), n = Math.round(wide / 9); c.save(); c.globalCompositeOperation = 'source-atop';
  for (let i = 0; i <= n; i++) { const o = (i / n - .5) * wide / m, t = .3 + r() * .22 + (r() > .7 ? .3 : 0), at = (q: number, z: number): Pt => [x + tx * q - ty * o * (1 + q * .3), y + ty * q + tx * o * (1 + q * .3), z]; d.stroke(MUD, at(-.2, 22), at(t * .6, 17), at(t, 2 + r() * 5)); if (r() > .5) d.ink(d.ell(at(t + .1, 0)[0], at(t + .1, 0)[1], 3 + r() * 3), MUD); } c.restore();
};
/** The sleeve turned up over itself, so that its lining shows. */
const turned = (x0: number, x1: number) => (d: Draw) => { const o: Pt[] = [[x0 + 4, -32], [x0 - 6, 0], [x0 + 4, 30, 1], [(x0 + x1) / 2, 40], [x1 - 4, 30, 1], [x1 + 6, 0], [x1 - 4, -32]]; d.form(o, { ink: LINING, cut: 'cloth', base: 76, top: 100, bevel: 16, ang: 4, halo: 3.4 }).within(o, () => { for (let x = x0 + 8; x < x1; x += 24) d.stroke(TICKING, [x, -36, 7], [x + 2, 0, 7], [x, 44, 7]); }).region('coat', o); };
const side = (y0: number, y1: number) => (d: Draw) => { const o: Pt[] = [[-10, y0], [36, y0 - 8], [56, y0 + 4, 1], [66, (y0 + y1) / 2], [54, y1 - 4, 1], [34, y1 + 8], [-10, y1]]; d.form(o, { ink: LINING, cut: 'cloth', base: 76, top: 100, bevel: 16, ang: 86, halo: 3.4 }).within(o, () => { for (let y = y0 + 10; y < y1; y += 24) d.stroke(TICKING, [-14, y, 7], [30, y + 2, 7], [72, y, 7]); }).region('coat', o); };
const both = (...f: ((d: Draw) => void)[]) => (d: Draw) => { for (const g of f) g(d); };
/** The same hands, smaller: she is twelve. */
const small = (l: Record<string, PersonPlate>, s: number): Record<string, PersonPlate> => Object.fromEntries(Object.entries(l).map(([n, p]) => [n, { ...p, w: Math.ceil(p.w * s), h: Math.ceil(p.h * s), at: [p.at[0] * s, p.at[1] * s] as [number, number], draw(k: Kit, v: Look) { k.scaleBy(s); p.draw(k, v); } }]));

const HEAD: PersonPlate = { w: 320, h: 260, at: [155, 243], draw: head };
/** Head and plait. The plait hangs from the back of the head, but straight down, and swings a little (`swing`). */
const top = (x: number, y: number, rot: number, mood: string, swing = 0): Place[] => { const [h, p] = on({ plate: 'tilda.head', x, y, rot, v: { mood } }, ['tilda.plait', 62, -46, -rot + swing]) as [Place, Place]; return [p, h]; };
const BODY: Place = { plate: 'tilda.body', x: 0, y: 0, v: {} }, BASKET: Place = { plate: 'tilda.basket', x: -196, y: -26, rot: -3 };

export const tilda: PersonDef = {
  id: 'tilda', looks: 'L', head: 'tilda.head', moods: ['rest', 'speak', 'sells', 'reads', 'biscuit', 'nobiscuit', 'pays', 'walks-up-and-down', 'still'],
  plates: {
    'tilda.body': { w: 560, h: 300, at: [280, 280], draw: body }, 'tilda.head': HEAD, 'tilda.plait': { w: 70, h: 190, at: [35, 7], draw: plait }, 'tilda.basket': { w: 200, h: 100, at: [100, 65], draw: basket }, 'tilda.wet': { w: 110, h: 80, at: [55, 40], draw: wet }, 'tilda.sleeve': { w: 120, h: 86, at: [60, 17], draw: nobody }, 'tilda.biscuit': { w: 65, h: 65, at: [32.5, 32.5], draw: biscuit },
    'tilda.eyes': patch(HEAD, [76, 118, 188, 184]), 'tilda.mouth': patch(HEAD, [88, 174, 164, 234]),
    ...small(handPlates('tilda', STYLE, {
      'loose.r': ['loose', both(muddy(3, [140, 30], [140, 180], 220), turned(34, 250))], 'loose.l': ['loose', both(muddy(8, [140, 30], [140, 180], 220), turned(34, 250))], 'flat.r': ['flat', both(muddy(5, [166, 40], [166, 270], 230), turned(58, 282))], 'flat.l': ['flat', both(muddy(6, [166, 40], [166, 270], 230), turned(58, 282))],
      'give.r': ['give', both(muddy(7, [180, 40], [180, 250], 230), turned(72, 292))], 'hold.r': ['hold', both(muddy(4, [60, 146], [250, 140], 150), side(60, 234))], 'point.r': ['point', both(muddy(9, [60, 130], [320, 100], 140), side(46, 220))],
    }), .74),
  },
  layout: {
    rest: [BODY, BASKET, ...top(-4, -152, -7, 'rest', 3), front('tilda.loose.r', -76, -14, -6), front('tilda.loose.l', 72, -14, 6)],
    speak: [BODY, BASKET, ...top(-8, -150, 4, 'speak', -4), front('tilda.loose.r', -76, -14, -6), front('tilda.flat.l', 82, -18, 4)],
    sells: [BODY, BASKET, ...top(-12, -146, 7, 'sells', -6), front('tilda.give.r', -58, 0, 6), front('tilda.wet', -52, 38, -4), front('tilda.loose.l', 78, -14, 6)],
    reads: [{ ...BODY, x: -6, y: 6, rot: -3 }, BASKET, ...top(-26, -132, -30, 'reads', 5), front('tilda.point.r', -96, 6, 32), front('tilda.flat.l', 82, -14, 4)],
    biscuit: [{ ...BODY, v: { arms: 'mouth' } }, BASKET, ...top(-2, -148, -4, 'biscuit', 2), { plate: 'tilda.biscuit', x: -12, y: -116, rot: 10 }, { plate: 'tilda.hold.r', x: -106, y: -66, rot: -26 }, front('tilda.loose.l', 72, -14, 6)],
    nobiscuit: [{ ...BODY, y: 4 }, BASKET, ...top(-6, -146, 6, 'nobiscuit', -3), front('tilda.sleeve', -76, -16, -4), front('tilda.sleeve', 74, -16, 5)],
    pays: [BODY, BASKET, ...top(-10, -148, 5, 'pays', -4), front('tilda.give.r', -70, 0, 4), front('tilda.loose.l', 78, -14, 6)],
    // two inches taller, and nothing on the sill
    'walks-up-and-down': [{ ...BODY, x: 8, y: -10, rot: 3, v: { arms: 'hang' } }, { ...BASKET, y: -20 }, ...top(8, -160, -11, 'walks-up-and-down', 13)],
    still: [BODY, BASKET, ...top(0, -156, 0, 'still'), front('tilda.flat.r', -80, -18, -4), front('tilda.flat.l', 80, -18, 4)],
  },
  patches: { blink: { plate: 'tilda.eyes', frames: [{ lids: .5 }, { lids: 0 }] }, speech: { plate: 'tilda.mouth', frames: [{ say: 0 }, { say: 1 }, { say: 2 }] } },
  regions: ['hair', 'brow', 'eyes', 'nose', 'mouth', 'ears', 'face', 'neck', 'hand', 'jersey', 'coat', 'pocket', 'rope', 'basket', 'right-hand', 'left-hand', 'wet', 'biscuit'],
};
