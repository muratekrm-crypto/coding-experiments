/** Lionel Tarrant: a very good coat and a very tired collar. One shoulder hangs lower than the other, from twenty years of carrying the samples. */
import type { Kit } from '../render/kit.ts';
import { Draw, eye, front, half, handPlates, nose, patch, sleeve, socket, type HandStyle, type Look, type PersonDef, type PersonPlate, type Place, type Pt } from './kit.ts';

const SKIN = '#dcab82', EAR = '#cd9b72', NAIL = '#ecccaa', HAIR = '#6a5238', STRAND = '#4d3b28', COAT = '#bd8f45', VELVET = '#4a3c2b', LINING = '#5c6c7c', CLOTH = '#d3c8aa', LINEN = '#ddd2b6', SHADE = '#b5a684', TIE = '#2c4a56', SPOT = '#e4d9bc', SOUP = '#b98a3a', VEST = '#53524e';

interface Face { turn?: number; nod?: number; look: [number, number]; open?: number; brow?: [up: number, inner: number]; mouth: 'amused' | 'round' | 'well' | 'gone' }
const FACES: Record<string, Face> = {
  rest: { look: [.05, 0], mouth: 'amused' },
  speak: { look: [0, 0], open: 1.15, brow: [12, 2], mouth: 'amused', turn: -4, nod: -2 },
  opens: { look: [.1, .1], open: 1.1, brow: [14, -4], mouth: 'amused', turn: -5, nod: 2 },
  compares: { look: [.35, .95], open: .72, brow: [10, 6], mouth: 'round', nod: 11, turn: 2 },
  well: { look: [.35, -.2], open: .95, brow: [8, 0], mouth: 'well', turn: 8, nod: -8 },
  alone: { look: [.3, .9], open: .62, brow: [-3, 11], mouth: 'gone', nod: 8, turn: 5 },
  'looks-at-cuff': { look: [-.15, 1], open: .74, brow: [15, 0], mouth: 'amused', nod: 9, turn: -5 },
};

function mouth(d: Draw, f: Face, say?: number) {
  const low = () => d.line([368, 528, .5], [398, 535, 4], [430, 526, .5]);
  if (say === 0) { const m: Pt[] = [[344, 494, 1], [378, 500], [420, 499], [460, 484, 1], [452, 514], [420, 532], [380, 532], [354, 516]]; d.black(m).within(m, () => { d.form([[348, 486], [380, 495], [420, 494], [460, 478], [450, 502], [418, 510], [382, 511], [358, 502]], { ink: '#e6d9ba', cut: 'enamel', gloss: .2, base: 40, top: 46, bevel: 6, ang: 0 }).line([396, 494, 2], [397, 512, 2.6]); }); d.line([334, 488, 1], [346, 494, 6.5], [378, 499, 5], [420, 498, 5], [458, 483, 6], [466, 474, 1]).line([370, 548, .5], [402, 555, 3.6], [430, 547, .5]); }
  else if (say === 1) { const m: Pt[] = [[366, 502], [388, 494], [414, 494], [434, 501], [428, 524], [402, 532], [376, 526]]; d.black(m).line([354, 506, .8], [368, 499, 4.4], [390, 491, 5], [414, 491, 5], [436, 498, 4], [444, 502, .8]).line([372, 546, .5], [402, 552, 3.6], [428, 545, .5]); }
  else if (say === 2) { const m: Pt[] = [[346, 500, 1], [384, 503], [422, 501], [456, 491, 1], [430, 512], [388, 516]]; d.black(m).line([334, 494, 1], [348, 500, 6], [384, 502, 5], [422, 500, 5], [456, 489, 5.6], [464, 480, 1]).line([370, 540, .5], [402, 546, 3.6], [430, 538, .5]); }
  else if (f.mouth === 'amused') { d.line([338, 492, .8], [350, 501, 6], [382, 506, 6], [404, 503, 5], [430, 503, 5.4], [456, 488, 6], [466, 472, 1.4]).line([474, 456, .5], [480, 474, 3.4], [474, 492, .5]); low(); }
  else if (f.mouth === 'round') { d.line([360, 506, .8], [374, 501, 5], [396, 499, 6], [414, 502, 5], [432, 497, 4.6], [444, 499, .8]).line([374, 520, .5], [400, 526, 4], [426, 519, .5]); }
  else if (f.mouth === 'well') { d.line([340, 496, .8], [354, 501, 5.4], [384, 501, 6], [404, 499, 5], [430, 499, 5.4], [452, 490, 4], [460, 482, .8]).line([370, 522, .5], [400, 528, 4], [430, 521, .5]); }
  else { d.line([342, 514, .8], [352, 507, 4], [382, 503, 5.6], [404, 505, 5], [428, 503, 5], [446, 507, 3], [452, 513, .6]).line([372, 526, .5], [398, 531, 3.4], [424, 525, .5]); }
}

function head(k: Kit, v: Look) {
  const d = new Draw(k, 640, { flip: true }), f = FACES[v.mood ?? 'rest']!, lids = v.lids ?? 1, [rise, inner] = f.brow ?? [0, 0], up = f.mouth === 'amused' || f.mouth === 'well';
  d.pose({ x: 340, y: 350, rx: 150, ry: 235, ...f }, () => {
    const back: Pt[] = [[262, 140], [210, 184], [178, 262], [172, 350], [186, 414], [216, 424], [244, 320], [290, 190]]; d.form(back, { ink: HAIR, cut: 'hair', bevel: 26, clay: d.clay().mass(back, 50, .5, 6), along: [[270, 140], [204, 240], [190, 420]] }).region('hair', back);
    const face: Pt[] = [[204, 336], [206, 250], [224, 168], [280, 106], [360, 90], [430, 122], [464, 192], [468, 264], [461, 304], [477, 346], [479, 400], [466, 458], [440, 522], [398, 566], [348, 576], [300, 558], [256, 510], [224, 440], [208, 390]];
    const c = d.clay().mass(face, 108, .46, 12).break([[284, 170], [276, 310], [250, 400], [274, 500], [350, 575]], 1, .05, 28);
    c.ridge([[266, 296, 0], [330, 270, 8], [394, 288, 0]], 34, 20).ridge([[414, 286, 0], [446, 270, 7], [476, 288, 0]], 26, 16);
    socket(c, 334, 322, 29, 24, 7); socket(c, 444, 318, 20, 20, 6); c.ball(332, 356, 42, 20, 9, 1.6).ball(446, 352, 26, 18, 7, 1.6); // the pouches
    c.ball(290, 434, 64, 74, 11).ball(300, 500, 50, 50, -7).ball(392, 548, 60, 40, 14);
    const black = nose(d, c, { ridge: [[410, 296, 12], [424, 356, 40], [442, 424, 56]], wing: [398, 438, 18], side: 44, ball: 27, tip: 14, base: [436, 456], ink: .95 });
    d.form(face, { ink: SKIN, cut: 'skin', ang: 131, bevel: 26, clay: c }).region('face', face); black(); d.region('nose', [[408, 298], [436, 352], [472, 420], [452, 460], [378, 462], [376, 432]]);
    const ear: Pt[] = [[222, 316], [186, 288], [158, 312], [162, 366], [184, 414], [204, 434], [222, 410]]; d.form(ear, { ink: EAR, cut: 'skin', ang: 60, base: 32, top: 56, bevel: 14, halo: 2, fn: (x, y) => -12 * Math.max(0, 1 - ((x - 190) / 15) ** 2 - ((y - 350) / 32) ** 2) }).line([210, 316, 1], [184, 308, 3.6], [174, 340, 2.6], [192, 366, 4.6], [194, 392, 1]).region('ears', ear);
    const o = (f.open ?? 1) * lids; // eyes that have heard this one before, and like it
    eye(d, { x: 334, y: 322, w: 29, up: 13, dn: 6, look: f.look, slant: -6, lid: 7.6, bag: 1.4, r: 10.4, open: o }); eye(d, { x: 444, y: 318, w: 20, up: 12, dn: 5.5, look: [f.look[0] * .8, f.look[1]], slant: 5, lid: 6.8, bag: 1.2, r: 9.4, open: o });
    d.line([302, 344, .5], [316, 362, 3.6], [344, 368, 4], [370, 352, .5]).line([424, 346, .5], [442, 360, 3.4], [466, 346, .5]).region('eyes', [[294, 324], [332, 300], [446, 298], [468, 318], [446, 338], [332, 342]]);
    if (up) d.line([298, 320, 2.6], [270, 308, .5]).line([298, 330, 2.6], [266, 332, .5]).line([302, 340, 2.4], [276, 354, .5]);
    // the brows have been combed as well
    const B = (p: Pt[]) => p.map(q => [q[0], q[1] - rise - (q[2] ?? 0) * inner] as Pt); d.black(B([[272, 298], [296, 278], [340, 268], [380, 278, .6], [398, 294, 1], [366, 290, .5], [320, 287]])).black(B([[414, 292, 1], [432, 274, .5], [456, 268], [478, 284], [456, 283], [434, 288, .5]]));
    for (let i = 0; i < 8; i++) { const x = 284 + i * 14, y = 283 - rise - Math.sin(i / 7 * 2.6) * 11 - (i / 7) ** 2 * inner; d.line([x + 4, y + 2, 3.4], [x - 5, y - 6, 1.8], [x - 16, y - 8 - i % 2 * 2, .5]); } for (let i = 0; i < 4; i++) { const x = 430 + i * 12, y = 278 - rise - Math.sin(i / 3 * 2) * 8 - (1 - i / 3) * inner * .6; d.line([x - 3, y + 2, 3], [x + 6, y - 6, .5]); }
    d.region('brow', [[268, 300 - rise], [320, 256 - rise], [450, 252 - rise], [482, 284 - rise], [398, 296 - rise]], 3);
    d.line([286, 236, .5], [340, 222, 3], [420, 228, .5]).line([300, 206, .5], [360, 196, 2.6], [416, 204, .5]); if (rise > 9) d.line([290, 254 - rise * .4, .5], [336, 240 - rise * .4, 2.6], [392, 246 - rise * .4, .5]);
    if (up) d.line([376, 446, .5], [346, 466, 4], [330, 498, 4.4], [334, 524, .5]); else d.line([376, 450, .5], [350, 480, 4], [338, 520, 3.4], [344, 544, .5]);
    mouth(d, f, v.say); d.region('mouth', [[334, 490], [396, 494], [470, 468], [452, 520], [400, 536], [350, 522]]); d.line([396, 546, .5], [399, 556, 3.6], [396, 566, .5]);
    d.line([214, 420, .5], [246, 498, 4], [296, 560, 5], [350, 579, 6], [404, 566, 4], [446, 512, .5]);
    // what is left, and where it has been put
    for (let i = 0; i < 5; i++) { const t = i / 4, p: Pt[] = [[254 + t * 22, 200 - t * 80, 5], [312 + t * 14, 150 - t * 53, 5], [382 + t * 2, 130 - t * 41, 4.2], [440 - t * 4, 158 - t * 40, 3.4], [468 - t * 6, 212 - t * 46, 1]]; d.line(...p.map(q => [q[0], q[1] + 1, q[2]! + 2] as Pt)).form(d.limb(p), { ink: STRAND, cut: 'hair', gloss: .4, base: 100, top: 106, bevel: 3, along: p }).region('hair', d.limb(p)); }
    const side: Pt[] = [[282, 136], [232, 170], [204, 230], [190, 300], [198, 346], [214, 344], [224, 296], [240, 246], [268, 204], [286, 172]]; d.form(side, { ink: HAIR, cut: 'hair', bevel: 10, halo: 2.4, clay: d.clay().mass(side, 28, .5, 46), along: [[284, 146], [232, 200], [204, 340]] }).region('hair', side); d.line([272, 158, .5], [234, 200, 3.6], [212, 260, 3], [204, 320, .5]).line([282, 176, .5], [250, 212, 3], [226, 270, .5]);
  });
}

/** One sample. Horn, corozo, pearl, jet, and what else is asked for: no two of them alike. */
function sample(d: Draw, x: number, y: number, n: number) {
  const [ink, r, cut, holes] = ([['#7a5c3a', 15, 'leather', 4], ['#efe6d0', 11, 'enamel', 2], ['#25242e', 12, 'glass', 0], ['#c69c3e', 14, 'metal', 0], ['#c9a266', 13, 'stone', 4], ['#4c7a7c', 10, 'enamel', 2], ['#d9d2c0', 14, 'enamel', 4], ['#5d4a33', 12, 'leather', 2], ['#8a96a0', 11, 'metal', 4], ['#b5823e', 12, 'wood', 2], ['#eadfc4', 9, 'enamel', 0]] as const)[n % 11]!, s = d.ell(x, y, r);
  d.form(s, { ink, cut, base: 130, top: 142, bevel: n % 3 ? 4 : r * .8, halo: 2.8 }); if (n % 4 === 1) d.k.line(d.ell(x, y, r * .62), 1.6);
  if (holes) for (const [a, b] of holes === 4 ? [[-1, -1], [1, -1], [-1, 1], [1, 1]] : [[-1, 0], [1, 0]]) d.black(d.ell(x + a! * r * .28, y + b! * r * .28, 1.9)); else d.white(d.ell(x + r * .3, y - r * .34, 2.4));
}
/** Buttons in rows on a piece of cloth, inside the coat. */
function samples(d: Draw, o: Pt[], at: (u: number, v: number) => [number, number], cols: number, rows: number, first = 0) {
  d.form(o, { ink: CLOTH, cut: 'cloth', base: 104, top: 112, bevel: 6, ang: 12, halo: 3 }); d.region('buttons', o); for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) { const [x, y] = at((i + .5) / cols, (j + .5) / rows); sample(d, x, y, first + i * 4 + j * 7); }
}

/** The shoulder that carried the case is the lower one. */
const slope = (s: 1 | -1) => { const h = half(s); return (p: readonly Pt[]): Pt[] => h(p).map(q => [q[0], q[1] + (s > 0 ? 30 : -4) * Math.max(0, Math.min(1, (470 - q[1]) / 300)), q[2] ?? 0]); };
const FRONT: Pt[] = [[420, 112], [350, 142], [262, 168], [178, 214], [128, 296], [106, 410], [112, 580], [462, 580], [470, 440], [452, 330], [436, 220]];
/** Velvet, and below it the lapel of a coat that was the best in the shop. */
function lapel(d: Draw, s: 1 | -1, only = false) {
  const m = slope(s), low = m([[372, 226, 1], [324, 214, 1], [320, 268], [354, 372], [448, 520, 1], [474, 470], [458, 360], [430, 250]]), top = m([[424, 74], [392, 104], [362, 172], [360, 232, 1], [424, 262, 1], [450, 214], [444, 140]]);
  d.form(low, { ink: COAT, cut: 'cloth', base: 88, top: 106, bevel: 10, ang: s > 0 ? 66 : 114, halo: 3.4 }).region('coat', low); if (!only) d.form(top, { ink: VELVET, cut: 'fur', gloss: .2, base: 96, top: 122, bevel: 20, ang: s > 0 ? 70 : 110, halo: 3.4 }).region('coat', top);
}
function body(k: Kit, v: Look) {
  const d = new Draw(k, 1240, { move: [162, 20] }), open = v.r === 'wing';
  const neck: Pt[] = [[444, 0], [440, 90], [424, 170], [518, 240], [618, 170], [602, 90], [598, 0]]; d.form(neck, { ink: SKIN, cut: 'skin', ang: 56, bevel: 16, clay: d.clay().mass(neck, 64, .5, 6) }).black([[436, -20], [440, 76], [494, 104], [564, 100], [606, 56], [606, -20]]).line([492, 116, .5], [500, 150, 4], [516, 180, 1]).region('neck', neck);
  const shirt: Pt[] = [[416, 160], [400, 420], [640, 420], [628, 160], [518, 226]]; d.form(shirt, { ink: LINEN, cut: 'cloth', base: 24, top: 40, bevel: 30, ang: 100 }).region('shirt', shirt);
  const vest: Pt[] = [[400, 250], [450, 300], [520, 420, 1], [590, 300], [640, 250], [680, 580], [360, 580]]; d.form(vest, { ink: VEST, cut: 'cloth', base: 40, top: 66, bevel: 30, ang: 94, halo: 3 }).region('waistcoat', vest); d.line([520, 420, 2], [523, 500, 4], [522, 580, 3]);
  const blade: Pt[] = [[500, 224], [540, 224], [556, 330], [548, 430, 1], [494, 430, 1], [486, 330]], knot: Pt[] = [[492, 180], [548, 180], [542, 230], [502, 230]]; d.form(blade, { ink: TIE, cut: 'cloth', base: 50, top: 70, bevel: 20, ang: 84, halo: 3 }).form(knot, { ink: TIE, cut: 'cloth', base: 68, top: 88, bevel: 14, ang: 12, halo: 3 });
  for (const [x, y] of [[508, 196], [532, 206], [512, 220], [505, 250], [530, 262], [508, 284], [540, 296], [516, 318], [500, 344], [534, 342], [516, 372], [544, 378], [500, 402], [530, 408]] as const) d.ink(d.ell(x, y, y === 250 ? 7 : 5.4), y === 250 ? SOUP : SPOT); d.region('tie', blade).region('tie', knot); for (const y of [462, 520]) d.form(d.ell(504, y, 9), { ink: '#2f2c30', cut: 'enamel', base: 70, top: 80, bevel: 6, halo: 2 });
  for (const s of [-1, 1] as const) {
    const m = slope(s), out = s > 0 ? -1 : 1, wing = open && s > 0;
    if (wing) { // the whole front thrown back, and the shop is open
      const inside: Pt[] = [[420, 150], [300, 196], [190, 226], [70, 236], [-16, 250, 1], [-26, 360], [-10, 470], [6, 556, 1], [120, 580], [462, 580], [462, 420], [446, 260]]; d.form(inside, { ink: LINING, cut: 'cloth', bevel: 18, clay: d.clay().mass(inside, 40, .44, 40).fold([[420, 300, 24], [404, 420, 24], [396, 570, 0]], 34, -1), ang: 100, halo: 3 }).region('coat', inside);
      const hem: Pt[] = [[62, 238, 26], [-12, 252, 28], [-24, 360, 28], [-8, 470, 28], [8, 556, 26]]; d.form(d.limb(hem), { ink: COAT, cut: 'cloth', base: 90, top: 108, bevel: 10, halo: 3, across: hem }).region('coat', d.limb(hem));
      const card: Pt[] = [[36, 270, 1], [180, 266], [336, 262, 1], [340, 420], [344, 562, 1], [190, 566], [52, 560, 1], [40, 420]]; samples(d, card, (u, w) => [44 + u * 294 + w * 8, 268 + w * 292], 6, 6); d.line([40, 276, 1], [48, 420, 2.4], [56, 556, 1]).line([332, 268, 1], [336, 420, 2.4], [340, 558, 1]); continue;
    }
    const o = m(FRONT), c = d.clay().mass(o, 84, .44, 24); c.fold(m([[246, 420, 24], [186, 400, 22], [122, 420, 0]]), 28, out as 1 | -1).fold(m([[262, 270, 18], [212, 236, 16], [160, 240, 0]]), 26, out as 1 | -1).fold(m([[330, 300, 0], [336, 420, 22], [330, 560, 26]]), 34, 0);
    if (s > 0) { const edge: Pt[] = [[430, 380], [476, 374, 1], [486, 470], [488, 580], [420, 580]]; samples(d, edge, (u, w) => [474 + u * 4 + w * 6, 392 + w * 190], 1, 5, 3); } // the shop is never quite shut
    d.form(o, { ink: COAT, cut: 'cloth', bevel: 18, ang: s > 0 ? 126 : 54, clay: c, halo: 3 }).region('coat', o); d.line(...m([[262, 170, .5], [272, 260, 4], [262, 350, 8], [256, 440, 4]]));
    const pocket = m([[300, 470, 1], [396, 462, 1], [402, 496, 1], [304, 506, 1]]); d.form(pocket, { ink: COAT, cut: 'cloth', base: 96, top: 104, bevel: 5, ang: 88, halo: 3 });
  }
  lapel(d, -1); if (!open) lapel(d, 1); else { const top: Pt[] = [[420, 92], [380, 124], [330, 180], [318, 226, 1], [396, 250], [446, 236], [444, 150]]; d.form(top, { ink: VELVET, cut: 'fur', gloss: .2, base: 96, top: 122, bevel: 20, ang: 60, halo: 3.4 }).region('coat', top); }
  collar(d);
  const R: Record<string, [Pt, Pt, Pt]> = { down: [[212, 290, 146], [152, 446, 140], [300, 512, 110]], neck: [[212, 300, 146], [170, 560, 150], [330, 336, 104]], wing: [[60, 640, 120], [-84, 640, 128], [-40, 452, 100]] }, L: Record<string, [Pt, Pt, Pt]> = { down: [[826, 262, 146], [888, 436, 140], [742, 512, 110]], tuck: [[826, 262, 146], [888, 448, 140], [648, 386, 108]], lapel: [[826, 262, 146], [892, 452, 140], [748, 330, 104]], point: [[826, 262, 146], [894, 440, 140], [760, 420, 106]] };
  const l = L[(v.l as string) ?? 'down']!, r = R[(v.r as string) ?? 'down']!; for (const a of [l, r]) { sleeve(d, { pts: a, ink: COAT, base: 60, h: 72, only: 'fore' }); d.region('coat', d.limb(a.slice(1))); }
}
/** It has been turned once. The points know it. */
function collar(d: Draw) {
  const near: Pt[] = [[428, 84], [406, 116], [404, 168], [432, 214], [470, 250, 1], [494, 212], [506, 180], [470, 150]], far: Pt[] = [[614, 82], [634, 112], [638, 164], [612, 206], [588, 250, 1], [552, 212], [534, 180], [576, 146]];
  for (const [o, a] of [[near, 34], [far, 146]] as const) d.form(o, { ink: LINEN, cut: 'cloth', base: 78, top: 96, bevel: 12, ang: a, halo: 3, clay: d.clay().mass(o, 18, .5, 80) }).region('collar', o);
  const c1: Pt[] = [[470, 250, 1], [434, 220, 1], [446, 200], [476, 206], [490, 218]], c2: Pt[] = [[588, 250, 1], [566, 226], [576, 206], [606, 206, 1]]; d.form(c1, { ink: SHADE, cut: 'cloth', base: 104, top: 116, bevel: 6, ang: 120, halo: 2.4 }).form(c2, { ink: SHADE, cut: 'cloth', base: 104, top: 116, bevel: 6, ang: 60, halo: 2.4 }).region('collar', c1).region('collar', c2);
  d.line([424, 130, .5], [440, 160, 3], [468, 184, .5]).line([418, 152, .5], [430, 178, 2.4], [448, 194, .5]).line([620, 126, .5], [604, 154, 3], [576, 180, .5]); // where it has been folded, and folded
  for (const [x, y, a] of [[406, 132, -1], [404, 150, -1], [407, 172, -.8], [416, 192, -.7], [637, 134, 1], [638, 152, 1], [630, 178, .8]] as const) d.stroke(LINEN, [x, y, 2.6], [x + a * 7, y + 4, 2], [x + a * 12, y + 11, .6]); // threads
}

const STYLE: HandStyle = { ink: SKIN, nail: NAIL, w: .94, taper: .9, old: .3, cuff: LINEN, sleeve: COAT };
const HEAD: PersonPlate = { w: 320, h: 310, at: [150, 298], draw: head };
const BODY = (l: string, r = 'down', o: Partial<Place> = {}): Place => ({ plate: 'tarrant.body', x: 0, y: 0, v: { l, r }, ...o }), top = (x: number, y: number, rot: number, mood: string): Place => ({ plate: 'tarrant.head', x, y, rot, v: { mood } });

export const tarrant: PersonDef = {
  id: 'tarrant', looks: 'L', head: 'tarrant.head', moods: ['rest', 'speak', 'opens', 'compares', 'well', 'alone', 'looks-at-cuff'],
  plates: {
    'tarrant.body': { w: 640, h: 300, at: [340, 280], draw: body }, 'tarrant.head': HEAD,
    // the lapel once more, over the fingers that have gone to the pocket
    'tarrant.lapel': { w: 110, h: 220, at: [110, 220], draw(k) { k.translate(-170, -60); lapel(new Draw(k, 1120, { move: [42, 20] }), 1, true); } },
    'tarrant.eyes': patch(HEAD, [80, 134, 196, 190]), 'tarrant.mouth': patch(HEAD, [74, 228, 164, 288]),
    ...handPlates('tarrant', STYLE, { 'loose.r': 'loose', 'loose.l': 'loose', 'flat.r': 'flat', 'flat.l': 'flat', 'give.r': 'give', 'give.l': 'give', 'hold.r': 'hold', 'hold.l': 'hold', 'point.l': 'point', 'point.r': 'point' }),
  },
  layout: {
    rest: [BODY('tuck'), { plate: 'tarrant.flat.l', x: 73, y: -82, rot: 97 }, { plate: 'tarrant.lapel', x: 0, y: 0 }, top(2, -198, 4, 'rest'), front('tarrant.loose.r', -104, -24, -6)],
    speak: [BODY('down'), top(-4, -196, -3, 'speak'), front('tarrant.give.r', -104, -30, -4), front('tarrant.loose.l', 108, -24, 6)],
    opens: [BODY('point', 'wing'), top(-2, -196, -6, 'opens'), { plate: 'tarrant.hold.r', x: -280, y: -54, rot: -58 }, { plate: 'tarrant.point.l', x: 122, y: -72, rot: 8 }],
    compares: [BODY('down'), top(-2, -186, -5, 'compares'), front('tarrant.give.r', -92, -58, 4), front('tarrant.give.l', 96, -58, -4)],
    well: [BODY('lapel', 'down', { y: -8 }), top(6, -208, 3, 'well'), { plate: 'tarrant.hold.l', x: 116, y: -116, rot: 30 }, front('tarrant.loose.r', -104, -24, -6)],
    alone: [BODY('down', 'neck', { y: 12 }), top(-8, -176, -8, 'alone'), { plate: 'tarrant.hold.r', x: -100, y: -100, rot: -42 }, front('tarrant.loose.l', 108, -20, 6)],
    'looks-at-cuff': [BODY('tuck'), { plate: 'tarrant.flat.l', x: 73, y: -82, rot: 97 }, { plate: 'tarrant.lapel', x: 0, y: 0 }, top(-8, -188, -5, 'looks-at-cuff'), front('tarrant.point.r', -110, -10, 48)],
  },
  patches: { blink: { plate: 'tarrant.eyes', frames: [{ lids: .5 }, { lids: 0 }] }, speech: { plate: 'tarrant.mouth', frames: [{ say: 0 }, { say: 1 }, { say: 2 }] } },
  regions: ['hair', 'brow', 'eyes', 'nose', 'mouth', 'ears', 'face', 'neck', 'collar', 'tie', 'shirt', 'waistcoat', 'coat', 'buttons', 'right-hand', 'left-hand'],
};
