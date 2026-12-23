/** Violet Strand: the best hat in the city. What her face does not say, the feather writes in the air. */
import type { Kit } from '../render/kit.ts';
import { Draw, barrel, eye, front, half, handPlates, locks, nose, on, patch, sleeve, socket, trace, type HandStyle, type Look, type PersonDef, type PersonPlate, type Place, type Pt } from './kit.ts';

const SKIN = '#e0b48c', NAIL = '#efd2b0', LIP = '#c08c62', PALE = '#f3e2c6', HAIR = '#4e3d2e', FELT = '#2c6f72', RIBBON = '#1c4146', PLUME = '#c4934a', BARS = '#6f4c26', COAT = '#444860', VELVET = '#2f2f3d', BRAID = '#b7a67f', LINEN = '#e6dcc4', KID = '#c3c3b8', BRASS = '#c79a35', STEEL = '#b9b4a6', IRIS = '#8d9c96';

interface Face { turn?: number; nod?: number; look: [number, number]; open?: number; brow?: [up: number, inner: number]; mouth?: 'level' | 'set' | 'wry' | 'soft' }
const FACES: Record<string, Face> = {
  rest: { look: [.15, 0] },
  speak: { look: [0, 0], open: 1.14, brow: [7, 0], turn: -3 },
  corrects: { look: [-.25, .3], open: .8, brow: [14, -4], mouth: 'set', nod: -7, turn: 4 },
  cornered: { look: [.95, .25], open: 1.24, brow: [4, 10], mouth: 'set', nod: 3, turn: 7 },
  'c03.ring': { look: [-.2, .1], open: 1.1, brow: [9, 4], mouth: 'wry', turn: -7 },
  glove: { look: [-.05, 0], open: 1, brow: [3, 9], mouth: 'soft', nod: 4, turn: -5 },
  'shelf.ring': { look: [.55, 1.1], open: .44, brow: [6, 8], mouth: 'soft', nod: 13, turn: 7 },
};

function mouth(d: Draw, f: Face, say?: number) {
  const lip = (y: number, h = 9) => d.stroke(LIP, [362, y - 1, 1], [386, y + 3, h], [416, y + 3, h], [444, y - 4, 1]), low = (y = 0) => d.line([374, 486 + y, .5], [404, 492 + y, 3.4], [430, 484 + y, .5]);
  if (say === 0) { const m: Pt[] = [[350, 460, 1], [382, 453], [410, 455], [438, 449], [450, 455, 1], [438, 478], [408, 490], [372, 482]]; lip(487, 10); d.black(m).within(m, () => { d.form([[364, 446], [400, 447], [440, 443], [436, 459], [406, 465], [374, 464]], { ink: '#e9dfc8', cut: 'enamel', gloss: .2, base: 40, top: 46, bevel: 6, ang: 0 }); }); d.line([338, 462, 1], [352, 457, 5], [384, 451, 5.5], [410, 453, 5], [438, 447, 5], [455, 455, 1]); low(14); }
  else if (say === 1) { const m: Pt[] = [[370, 460], [394, 452], [420, 452], [436, 460], [428, 477], [404, 482], [380, 476]]; lip(481); d.black(m).line([360, 465, .8], [374, 457, 4.4], [396, 449, 5], [420, 449, 4.6], [442, 459, 1]); low(12); }
  else if (say === 2) { const m: Pt[] = [[352, 463, 1], [390, 459], [424, 457], [448, 457, 1], [426, 470], [392, 474]]; lip(473); d.black(m).line([338, 465, 1], [352, 462, 4.6], [390, 457, 5], [424, 455, 5], [455, 458, 1.4]); low(4); }
  else if (f.mouth === 'set') { lip(468, 6); d.line([344, 470, .8], [358, 462, 5], [390, 463, 6.4], [420, 461, 6], [442, 457, 4.4], [452, 462, .8]).line([376, 482, .5], [404, 486, 3.2], [430, 479, .5]).line([336, 458, .5], [333, 470, 3], [339, 480, .5]); }
  else if (f.mouth === 'wry') { lip(470); d.line([340, 455, .8], [350, 462, 4.6], [382, 466, 5.6], [408, 466, 5], [434, 459, 5], [451, 449, 1]).line([333, 444, .5], [330, 457, 3], [338, 468, .5]); low(); }
  else if (f.mouth === 'soft') { lip(469); d.line([346, 459, .8], [362, 463, 4.6], [390, 463, 5.4], [406, 466, 4.4], [424, 462, 5], [444, 456, 2.6], [451, 451, .6]); low(); }
  else { lip(467); d.line([337, 469, .8], [348, 463, 4.8], [380, 460, 5.8], [406, 463, 5], [430, 458, 5.4], [446, 459, 3], [455, 465, .6]); low(); }
}

function head(k: Kit, v: Look) {
  const d = new Draw(k, 640), f = FACES[v.mood ?? 'rest']!, lids = v.lids ?? 1, [rise, inner] = f.brow ?? [0, 0];
  d.pose({ x: 336, y: 340, rx: 150, ry: 210, ...f }, () => {
    const nape: Pt[] = [[250, 200], [188, 280], [180, 380], [204, 462], [250, 500], [300, 440], [290, 260]]; d.form(nape, { ink: HAIR, cut: 'hair', bevel: 30, clay: d.clay().mass(nape, 50, .5, 6), along: [[240, 200], [204, 340], [250, 500]] }).region('hair', nape);
    const far: Pt[] = [[436, 200], [470, 236], [478, 300], [466, 356, 1], [450, 300]]; d.form(far, { ink: HAIR, cut: 'hair', base: 4, top: 26, bevel: 14, along: [[450, 200], [470, 280], [464, 360]] }).region('hair', far);
    const face: Pt[] = [[206, 300], [212, 220], [250, 160], [340, 140], [420, 160], [450, 210], [455, 262], [447, 296], [464, 340], [462, 394], [447, 448], [426, 498], [390, 538], [346, 547], [300, 530], [258, 486], [228, 420], [210, 360]];
    const c = d.clay().mass(face, 100, .46, 12).break([[282, 200], [276, 310], [254, 392], [276, 474], [344, 545]], 1, .05, 26);
    c.ridge([[262, 282, 0], [320, 262, 12], [384, 272, 0]], 32, 18).ridge([[408, 272, 0], [436, 260, 11], [464, 274, 0]], 24, 14);
    socket(c, 328, 306, 29, 22, 13); socket(c, 432, 304, 20, 18, 10); c.ball(294, 380, 62, 54, 16).ball(316, 452, 56, 60, -8).ball(386, 520, 64, 40, 13);
    const n = nose(d, c, { ridge: [[392, 286, 10], [402, 330, 32], [424, 380, 48]], wing: [384, 398, 13], side: 38, ball: 18, tip: 9, base: [414, 411], ink: .78 });
    d.form(face, { ink: SKIN, cut: 'skin', ang: 131, bevel: 24, clay: c }).region('face', face); n(); d.region('nose', [[390, 290], [412, 326], [444, 378], [430, 414], [370, 416], [366, 390]]);
    const o = (f.open ?? .92) * lids; // lids that have been up since five
    eye(d, { x: 326, y: 306, w: 32, up: 16, dn: 8, look: f.look, slant: -3, lid: 7.4, bag: 1.8, r: 11.5, iris: IRIS, open: o }); eye(d, { x: 432, y: 303, w: 21, up: 15, dn: 7, look: [f.look[0] * .8, f.look[1]], slant: 3, lid: 6.6, bag: 1.4, r: 10.2, iris: IRIS, open: o });
    d.line([302, 334, .5], [324, 342, 2.6], [348, 336, .5]).region('eyes', [[290, 308], [326, 286], [434, 284], [456, 302], [434, 324], [326, 328]]);
    d.black([[272, 288 - rise], [312, 266 - rise], [350, 264 - rise], [382, 278 - rise - inner], [350, 274 - rise], [314, 277 - rise]]).black([[412, 276 - rise - inner], [438, 260 - rise], [464, 274 - rise], [438, 270 - rise]]).region('brow', [[268, 290 - rise], [316, 258 - rise], [440, 252 - rise], [468, 276 - rise], [376, 286 - rise]], 3);
    if (inner > 7) d.line([398, 262, .5], [394, 276, 2.6], [398, 288, .5]);
    mouth(d, f, v.say); d.region('mouth', [[334, 462], [396, 446], [456, 450], [440, 482], [400, 492], [356, 484]]);
    d.black(d.ell(318, 424, 3.4)); // a mole that has never been called a beauty spot
    d.line([214, 380, .5], [234, 432, 4], [264, 490, 5], [306, 532, 5.5], [348, 548, 5.5], [392, 538, 4], [430, 492, .5]);
    // cut with the kitchen scissors, straight as a rule, and a point on the cheek
    const lock: Pt[] = [[236, 180], [200, 260], [188, 350], [200, 430], [226, 474], [292, 462, 1], [270, 420], [262, 370], [270, 300], [290, 220]]; d.form(lock, { ink: HAIR, cut: 'hair', bevel: 12, halo: 2.4, clay: d.clay().mass(lock, 30, .5, 50), along: [[262, 190], [228, 330], [250, 470]] }).region('hair', lock);
    d.within(lock, () => { locks(d, [[232, 190], [196, 300], [206, 440]], [[282, 220], [262, 340], [286, 466]], 6, 3.4); });
  });
}

/** Deep, soft, and lower on one side. In the coordinates of the head, so that it can be fitted there. */
function hat(k: Kit) {
  const d = new Draw(k, 760, { move: [40, 10] }), up = barrel(326, 172, 96);
  const crown: Pt[] = [[176, 300], [170, 214], [186, 130], [238, 68], [318, 42], [402, 52], [462, 104], [488, 178], [486, 230], [330, 270]];
  const c = d.clay().mass(crown, 26, .5, 14); c.fold([[214, 214, 24], [284, 142, 20], [392, 78, 0]], 30, 1).fold([[226, 226, 20], [330, 172, 20], [462, 140, 0]], 30, 1).fold([[206, 200, 18], [232, 130, 16], [290, 66, 0]], 26, 1);
  d.form(crown, { ink: FELT, cut: 'cloth', bevel: 14, clay: c, across: [[296, 20], [346, 280]], fn: up }).region('hat', crown);
  const band: Pt[] = [[168, 250], [240, 222], [330, 206], [420, 188], [490, 170], [494, 204], [420, 224], [330, 244], [250, 264], [172, 292]]; d.form(band, { ink: RIBBON, cut: 'cloth', base: 40, top: 45, bevel: 4, ang: 78, halo: 2, fn: up }).region('band', band);
  const brim: Pt[] = [[150, 352], [146, 304], [176, 268], [250, 246], [340, 226], [430, 204], [500, 176], [538, 158], [548, 170], [528, 206], [476, 236], [410, 252], [340, 264], [280, 290], [236, 334], [198, 372], [168, 376]];
  d.form(brim, { ink: FELT, cut: 'cloth', bevel: 13, base: 60, top: 82, halo: 3.4, across: [[300, 200], [340, 330]], fn: (x, y) => (y - 262 + (x - 340) * .3) * .4 }).region('hat', brim); d.line([176, 356, .5], [226, 316, 2.6], [282, 272, 2.6], [344, 248, 2.4], [420, 234, 2], [486, 212, .5]); // the seam
  for (const [a, l] of [[-150, 44], [-112, 48], [-74, 46], [-36, 42], [2, 40], [160, 38]] as const) { const r = a * Math.PI / 180, x = 214 + Math.cos(r) * l, y = 232 + Math.sin(r) * l, p: Pt[] = [[214, 232, 8], [(214 + x) / 2, (232 + y) / 2, 22], [x, y, 26]]; d.form(d.limb(p), { ink: RIBBON, cut: 'cloth', base: 112, top: 126, bevel: 9, halo: 2.4, along: p }); }
  d.region('band', d.ell(214, 232, 58, 54));
}

/** How the feather lies in the air, from its root: units, the hat upright. */
const LINES: Record<string, Pt[]> = {
  rest: [[0, 0], [-46, -84], [-126, -148], [-232, -156], [-326, -112], [-412, -84], [-468, -112]],
  speak: [[0, 0], [-44, -88], [-124, -160], [-230, -176], [-318, -186], [-392, -226]],
  corrects: [[0, 0], [-96, -30], [-190, -74], [-280, -136], [-346, -196], [-396, -258]],
  cornered: [[0, 0], [-90, -34], [-190, -36], [-290, -4], [-376, 58], [-440, 140]],
  'c03.ring': [[0, 0], [-30, -90], [-110, -166], [-216, -178], [-300, -124], [-306, -48]],
  glove: [[0, 0], [-70, -58], [-164, -76], [-250, -34], [-306, 56], [-324, 160]],
  'shelf.ring': [[0, 0], [16, -92], [86, -168], [200, -186], [306, -136], [366, -34]],
};
/** The tail feather of a pheasant: bare quill, down, then bars that come closer towards the tip. */
function feather(k: Kit, v: Look) {
  const d = new Draw(k, 960, { move: [500, 250] }), g = LINES[v.mood ?? 'rest']!, l = trace(g, false, undefined, 5), n = l.length - 1;
  const wide = (t: number) => (t < .05 ? 5 : t < .2 ? 5 + 27 * Math.sin((t - .05) / .15 * Math.PI / 2) : 32 * (1 - ((t - .2) / .8) ** 1.7)), at = (i: number) => { const p = l[Math.max(0, Math.min(n, i))]!, a = l[Math.max(0, i - 1)]!, b = l[Math.min(n, i + 1)]!, m = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return { x: p[0], y: p[1], tx: (b[0] - a[0]) / m, ty: (b[1] - a[1]) / m }; };
  const vane: Pt[] = l.filter((_, i) => i % 6 === 0 || i === n).map((p, i, a) => [p[0], p[1], Math.max(1.6, wide(i / (a.length - 1)))]);
  // down at the root, that every draught gets into
  for (let i = 0; i < 16; i++) { const q = at(Math.round(n * (.06 + i * .0085))), s = i % 2 ? 1 : -1, w = 20 + (i * 37 % 13), e = 14 + (i * 23 % 9); d.form(d.brush([[q.x, q.y, 9], [q.x - q.ty * s * w * .55 + q.tx * 4, q.y + q.tx * s * w * .55 + q.ty * 4, 8], [q.x - q.ty * s * w + q.tx * e, q.y + q.tx * s * w + q.ty * e, 1]]), { ink: BRAID, cut: 'feather', base: 128, top: 132, bevel: 3, halo: 1.4 }); }
  const s = d.limb(vane); d.form(s, { ink: PLUME, cut: 'feather', base: 130, top: 142, bevel: 9, halo: 2.4, along: g }).region('feather', s, 5);
  d.within(s, () => {
    for (let t = .17, i = 0; t < .95; t += .046 - .018 * t, i++) { const q = at(Math.round(n * t)), w = wide(t) * .56; for (const r of [1, -1]) { const p = (o: number, f: number, z: number): Pt => [q.x - q.ty * r * o + q.tx * f, q.y + q.tx * r * o + q.ty * f, z]; d.stroke(BARS, p(0, -5, 9), p(w * .6, 4, 9), p(w * 1.1, 12, 8)).line(p(1, -1, 3.6 * (1 - t * .5)), p(w * .55, 5, 4.4 * (1 - t * .5)), p(w * 1.1, 13, 1.6)); } }
  });
  const root = at(Math.round(n * .13)); d.region('feather', d.ell(root.x, root.y, 52, 44));
  d.cut(...l.filter((_, i) => i % 8 === 0 || i === n).map((p, i, a) => [p[0], p[1], 3.4 * (1 - i / a.length * .8)] as Pt));
}
function stud(k: Kit) { const d = new Draw(k, 60), s = d.ell(30, 30, 15); d.form(s, { ink: STEEL, cut: 'metal', base: 120, top: 136, bevel: 10, prof: 'dome', halo: 3, gloss: .8 }).region('band', s, 6); }

function body(k: Kit, v: Look) {
  const d = new Draw(k, 1000, { move: [-18, 20] }), arm = v.arm as string | undefined;
  const neck: Pt[] = [[446, 0], [448, 100], [430, 210], [518, 290], [606, 210], [590, 100], [588, 0]]; d.form(neck, { ink: SKIN, cut: 'skin', ang: 138, bevel: 16, clay: d.clay().mass(neck, 62, .5, 6) }).black([[440, -20], [448, 70], [490, 112], [556, 104], [592, 56], [592, -20]]).line([478, 130, .5], [490, 176, 4], [510, 222, 1]).line([566, 124, .5], [556, 176, 3], [536, 220, .8]).region('neck', neck);
  const linen: Pt[] = [[436, 196], [518, 262], [602, 196], [596, 420], [440, 420]]; d.form(linen, { ink: LINEN, cut: 'cloth', base: 40, top: 56, bevel: 20, ang: 20, halo: 2.4 }).region('blouse', linen); d.line([518, 262, 1], [520, 330, 3], [522, 400, 1]);
  for (const s of [-1, 1] as const) {
    const m = half(s), out = s > 0 ? -1 : 1, over = s > 0 ? 66 : 0, o = m([[444, 150], [402, 168], [350, 184], [312, 222], [300, 300], [306, 400], [300, 480], [306, 580], [520 + over, 580], [520 + over, 420], [500, 330], [462, 240]]), c = d.clay().mass(o, 86, .46, 24);
    c.fold(m([[372, 470, 20], [416, 420, 18], [500, 400, 0]]), 26, -out as 1 | -1).fold(m([[366, 330, 18], [350, 260, 18], [356, 206, 0]]), 24, out);
    d.form(o, { ink: COAT, cut: 'cloth', bevel: 18, ang: s > 0 ? 134 : 46, clay: c, halo: 3 }).region('coat', o);
    // sleeves gathered at the shoulder, the way it was done before the war
    const up: [Pt, Pt, Pt] = arm === 'up' && s < 0 ? [[X(s, 332), 246, 108], [X(s, 282), 430, 100], [X(s, 330), 300, 78]] : arm === 'back' && s < 0 ? [[X(s, 332), 246, 108], [X(s, 276), 420, 100], [X(s, 400), 356, 80]] : arm === 'raised' && s > 0 ? [[X(s, 332), 246, 108], [X(s, 280), 430, 100], [X(s, 372), 372, 80]] : [[X(s, 332), 246, 108], [X(s, 288), 420, 100], [X(s, 372), 512, 84]];
    sleeve(d, { pts: up, ink: COAT, base: 40, h: 58, folds: .8 }); d.region('coat', d.limb(up.map(q => [q[0], q[1], q[2]! + 10] as Pt))); d.line(...m([[374, 186, .5], [356, 230, 4], [360, 290, 6], [372, 350, 2]]));
    for (const [x, y] of [[334, 196], [316, 206], [352, 192]] as const) d.line(...m([[x, y, 3.4], [x - 4, y + 34, .5]]));
  }
  const lapel = (s: 1 | -1) => { const m = half(s), o = m([[446, 92], [414, 112], [384, 190], [384, 262], [424, 330, 1], [440, 320, 1], [s > 0 ? 560 : 512, 452, 1], [540, 380], [496, 300], [462, 210]]); d.form(o, { ink: VELVET, cut: 'fur', base: 88, top: 116, bevel: 20, ang: s > 0 ? 66 : 114, halo: 3 }).region('collar', o); d.within(o, () => { d.stroke(BRAID, ...m([[440, 92, 5], [418, 116, 5], [391, 192, 5], [391, 260, 5], [428, 322, 5]])).stroke(BRAID, ...m([[440, 326, 5], [s > 0 ? 552 : 506, 444, 5]])); }); };
  lapel(-1); lapel(1);
  for (const y of [474, 532]) { const b = d.ell(552, y, 17, 17); d.form(b, { ink: VELVET, cut: 'cloth', base: 100, top: 124, bevel: 14, prof: 'dome', halo: 2.6, round: [552, y] }).region('buttons', b, 4); }
}
const X = (s: number, x: number) => (s > 0 ? x : 1036 - x);

const GLOVE: HandStyle = { ink: KID, glove: 'leather', w: .84, taper: .84, sleeve: COAT }, BARE: HandStyle = { ink: SKIN, nail: NAIL, w: .84, joint: 1.03, taper: .84, old: .35, cuff: LINEN, sleeve: COAT };
/** Where a ring has been for years. */
const pale = (d: Draw) => { d.within(d.limb([[114, 126, 40], [102, 204, 38], [98, 254, 28]]), () => { d.stroke(PALE, [78, 170, 12], [106, 178, 13], [136, 172, 12]).line([80, 162, .5], [107, 170, 2], [134, 164, .5]).line([80, 179, .5], [104, 186, 2], [134, 180, .5]); }); };
const brass = (d: Draw) => { const p: Pt[] = [[84, 170, 6], [106, 178, 8], [128, 172, 6]]; d.line(...p.map(q => [q[0], q[1], q[2]! + 6] as Pt)).form(d.limb(p), { ink: BRASS, cut: 'metal', base: 46, top: 54, bevel: 4, gloss: .9 }).region('ring', d.limb(p.map(q => [q[0], q[1], 18] as Pt))); };
/** The other glove, with nobody in it: held at the wrist, the fingers hang as they like. */
function empty(k: Kit) {
  const d = new Draw(k, 200, { move: [6, 6] }), F = (p: Pt[], b = 6) => { d.form(d.limb(p), { ink: KID, cut: 'leather', base: b, top: b + 7, bevel: 7, halo: 2.4, across: p }).region('glove', d.limb(p)); d.line([p[1]![0] - 3, p[1]![1] - 14, .5], [p[1]![0] + 2, p[1]![1] + 8, 2.4], [p[2]![0], p[2]![1] - 4, .5]); };
  F([[74, 160, 30], [58, 214, 30], [66, 258, 25], [58, 272, 17]]); F([[92, 170, 31], [86, 236, 31], [96, 282, 26], [92, 300, 17]]); F([[112, 168, 30], [116, 234, 30], [108, 276, 25], [114, 292, 16]]); F([[130, 156, 28], [140, 206, 27], [134, 244, 22], [140, 256, 14]]);
  const o: Pt[] = [[70, 8, 1], [96, 16], [122, 6, 1], [116, 54], [134, 104], [144, 160], [102, 184], [58, 168], [54, 118], [74, 62]], c = d.clay().mass(o, 18, .5, 12); c.fold([[78, 40, 12], [92, 90, 14], [84, 150, 0]], 18, 1).fold([[108, 36, 10], [112, 84, 12], [124, 140, 0]], 16, -1); d.form(o, { ink: KID, cut: 'leather', bevel: 8, clay: c, ang: 108, halo: 3 }).region('glove', o);
  F([[126, 92, 30], [156, 130, 28], [152, 172, 25], [160, 186, 16]], 26); d.black([[74, 11], [96, 21], [118, 10], [108, 26], [84, 28]]);
}

const HEAD: PersonPlate = { w: 320, h: 330, at: [165, 284], draw: head }, BODY: Place = { plate: 'violet.body', x: 0, y: 0, v: {} };
/** Head, feather, hat. `quill` turns the feather against the hat. */
const top = (x: number, y: number, rot: number, mood: string, cap: [number, number, number] = [0, 0, 0], quill = 0) => {
  const [h, c] = on({ plate: 'violet.head', x, y, rot, v: { mood } }, ['violet.hat', cap[0], -159 + cap[1], cap[2]]) as [Place, Place], [, q, s] = on(c, ['violet.feather', -58, -9, quill, { mood }], ['violet.stud', -58, -9]) as [Place, Place, Place]; return [h, c, q, s];
};

export const violet: PersonDef = {
  id: 'violet', looks: 'R', head: 'violet.head', moods: ['rest', 'speak', 'corrects', 'cornered', 'c03.ring', 'glove', 'shelf.ring'],
  plates: {
    'violet.body': { w: 500, h: 300, at: [250, 280], draw: body }, 'violet.head': HEAD, 'violet.hat': { w: 310, h: 200, at: [185, 130], draw: hat }, 'violet.feather': { w: 480, h: 230, at: [250, 125], draw: feather }, 'violet.stud': { w: 30, h: 30, at: [15, 15], draw: stud },
    'violet.glove': { w: 100, h: 160, at: [51, 14], draw: empty },
    'violet.eyes': patch(HEAD, [128, 124, 240, 178]), 'violet.mouth': patch(HEAD, [152, 208, 240, 264]),
    ...handPlates('violet', GLOVE, { fold: 'fold', 'loose.r': 'loose', 'loose.l': 'loose', 'hold.r': 'hold', 'hold.l': 'hold', 'flat.r': 'flat' }), ...handPlates('violet', BARE, { 'bare.l': ['flat', pale], 'ring.l': ['flat', brass] }),
  },
  layout: {
    rest: [BODY, ...top(0, -204, 0, 'rest'), front('violet.fold', 0, -18)],
    speak: [BODY, ...top(4, -203, 2, 'speak'), front('violet.loose.r', -76, -26, -3), front('violet.loose.l', 74, -26, 3)],
    corrects: [{ ...BODY, v: { arm: 'up' } }, ...top(-4, -208, -4, 'corrects'), front('violet.loose.r', -78, -26, -4), { plate: 'violet.hold.l', x: 126, y: -132, rot: 40 }],
    cornered: [{ ...BODY, y: -8 }, ...top(-4, -198, -2, 'cornered'), front('violet.fold', 0, -34)],
    'c03.ring': [{ ...BODY, x: -6, rot: -2, v: { arm: 'back' } }, ...top(-12, -204, -4, 'c03.ring'), front('violet.flat.r', -92, -30, -4), { plate: 'violet.loose.l', x: 60, y: -96, rot: 70 }],
    glove: [BODY, ...top(0, -198, 3, 'glove'), front('violet.glove', 4, -86, 3), front('violet.hold.r', -100, -30, -18), front('violet.bare.l', 92, -30, 4)],
    'shelf.ring': [{ ...BODY, v: { arm: 'back' } }, ...top(6, -196, 6, 'shelf.ring'), front('violet.loose.r', -78, -26, -4), { plate: 'violet.ring.l', x: 92, y: -76, rot: 160 }],
  },
  patches: { blink: { plate: 'violet.eyes', frames: [{ lids: .5 }, { lids: 0 }] }, speech: { plate: 'violet.mouth', frames: [{ say: 0 }, { say: 1 }, { say: 2 }] } },
  regions: ['feather', 'hat', 'band', 'hair', 'brow', 'eyes', 'nose', 'mouth', 'face', 'neck', 'blouse', 'collar', 'coat', 'buttons', 'left-hand', 'right-hand', 'glove', 'ring'],
};
