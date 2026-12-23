/** Nora Bell: round in round, with eyes that have disappeared from laughing. */
import type { Kit } from '../render/kit.ts';
import { Draw, bun, eye, fringe, front, handPlates, knit, locks, nose, on, patch, sleeve, socket, type HandStyle, type Look, type PersonDef, type PersonPlate, type Place, type Pt } from './kit.ts';

const SKIN = '#dfae8d', SKIN2 = '#d09c7b', NAIL = '#ecc9ab', FRECKLE = '#bd8760', HAIR = '#b9b3a6', STRAW = '#45434f', PEARL = '#e4dcc8', RIBBON = '#86a3b3', COAT = '#6b4a34', MOSS = '#7c8250', LINEN = '#e6dcc4', GOLD = '#d2a13c';

interface Face { turn?: number; nod?: number; eyes: 'gone' | 'open' | 'down'; look?: [number, number]; brow?: [up: number, inner: number]; mouth: 'smile' | 'laugh' | 'soft' | 'small' }
const FACES: Record<string, Face> = {
  rest: { eyes: 'gone', mouth: 'smile' },
  speak: { eyes: 'open', look: [0, .1], brow: [8, 0], mouth: 'smile', turn: -3 },
  laugh: { eyes: 'gone', brow: [10, 4], mouth: 'laugh', nod: -7 },
  remember: { eyes: 'open', look: [.7, -.45], brow: [8, 12], mouth: 'soft', turn: 9, nod: -4 },
  ring: { eyes: 'down', look: [-.3, .9], brow: [4, 6], mouth: 'small', nod: 13, turn: -6 },
  ribbon: { eyes: 'gone', brow: [4, 12], mouth: 'soft', nod: 5 },
};

function mouth(d: Draw, f: Face, say?: number) {
  if (say === 0 || (say == null && f.mouth === 'laugh')) {
    const m: Pt[] = [[296, 470, 1], [350, 486], [420, 484], [470, 462, 1], [462, 506], [420, 536], [366, 538], [316, 512]]; d.black(m).within(m, () => { d.form([[300, 462], [350, 482], [420, 480], [474, 456], [466, 482], [420, 498], [352, 500], [310, 486]], { ink: '#ece2ca', cut: 'enamel', gloss: .2, base: 40, top: 48, bevel: 10, ang: 0 }).line([392, 480, 6], [393, 500, 7]); d.form([[330, 536], [390, 518], [446, 530], [430, 560], [340, 560]], { ink: '#a87058', cut: 'skin', base: 20, top: 40, bevel: 16 }); });
    d.line([286, 458, 1], [296, 469, 7], [350, 485, 5], [420, 483, 5], [470, 461, 7], [476, 450, 1]).line([346, 556, .6], [390, 562, 4], [430, 553, .6]);
  } else if (say === 1) {
    const m: Pt[] = [[334, 484], [370, 474], [412, 474], [440, 484], [434, 510], [404, 522], [366, 520], [342, 506]]; d.black(m); d.line([322, 490, .6], [336, 481, 4], [370, 471, 5], [412, 471, 5], [440, 481, 4], [450, 488, .6]).line([346, 538, .6], [388, 546, 4], [426, 536, .6]);
  } else if (say === 2) {
    const m: Pt[] = [[300, 478, 1], [356, 488], [420, 486], [464, 470, 1], [450, 494], [412, 506], [356, 508], [318, 496]]; d.black(m); d.line([288, 468, 1], [300, 477, 6], [356, 487, 5], [420, 485, 5], [464, 469, 6], [470, 460, 1]).line([346, 532, .6], [390, 538, 4], [430, 528, .6]);
  } else if (f.mouth === 'smile') d.line([282, 458, .6], [292, 472, 5], [330, 490, 6], [366, 494, 6], [392, 491, 5], [420, 492, 6], [454, 478, 5.5], [474, 462, 3], [478, 452, .6]).line([344, 518, .6], [390, 526, 4.5], [430, 516, .6]);
  else if (f.mouth === 'soft') d.line([312, 482, .6], [326, 490, 5], [360, 496, 6], [390, 492, 5], [416, 495, 6], [444, 486, 4], [454, 478, .6]).line([350, 520, .6], [390, 526, 4], [424, 518, .6]);
  else d.line([332, 494, .8], [352, 496, 6], [388, 490, 5], [414, 495, 6], [436, 490, .8]).line([356, 516, .6], [388, 522, 4], [416, 515, .6]);
}

function head(k: Kit, v: Look) {
  const d = new Draw(k, 640, { flip: true }), f = FACES[v.mood ?? 'rest']!, lids = v.lids ?? 1, [rise, inner] = f.brow ?? [0, 0], happy = f.mouth === 'smile' || f.mouth === 'laugh';
  d.pose({ x: 320, y: 380, rx: 200, ry: 220, ...f }, () => {
    bun(d, 144, 128, 80, 74, { ink: HAIR });
    const mane: Pt[] = [[340, 104], [210, 122], [122, 190], [92, 300], [104, 400], [150, 480], [240, 420], [300, 230], [440, 190], [496, 250], [494, 190], [430, 122]];
    d.form(mane, { ink: HAIR, cut: 'hair', bevel: 30, halo: 3, clay: d.clay().mass(mane, 76, .5, 8), along: [[500, 160], [360, 126], [200, 206], [130, 450]] }).region('hair', mane);
    const face: Pt[] = [[206, 236], [270, 186], [370, 166], [450, 194], [480, 254], [482, 304], [504, 366], [508, 438], [484, 512], [430, 566], [330, 590], [226, 572], [154, 508], [124, 420], [138, 316]];
    const c = d.clay().mass(face, 112, .46, 10).break([[250, 200], [250, 300], [214, 390], [230, 480], [320, 590]], .5, .04, 40);
    c.ridge([[250, 316, 0], [300, 296, 10], [366, 310, 0]], 34, 18).ridge([[422, 308, 0], [456, 296, 9], [486, 312, 0]], 26, 16);
    const gone = f.eyes === 'gone'; socket(c, 306, 346, 34, gone ? 7 : 12, 13); socket(c, 452, 342, 22, gone ? 6 : 10, 10); // also a shut eye is a ball: from below its lower half stays light, and the lid stands out
    // cheeks like two apples, the chin a third, and one more below it
    const lift = happy ? 0 : 14; c.ball(258, 446 + lift, 122, 104, happy ? 17 : 13).ball(482, 432 + lift, 56, 84, happy ? 11 : 8).ball(392, 548, 78, 44, 16).ridge([[190, 520, 0], [280, 566, 14], [400, 584, 16], [470, 540, 0]], 24, 32);
    const n = nose(d, c, { ridge: [[394, 322, 6], [406, 360, 30], [424, 398, 54]], wing: [374, 412, 21], side: 42, ball: 31, tip: 16, base: [418, 430], ink: .85 });
    d.form(face, { ink: SKIN, cut: 'skin', ang: 126, bevel: 22, prof: 'round', clay: c }).region('face', face);
    n(); d.region('nose', [[394, 320], [428, 350], [460, 396], [440, 434], [360, 436], [346, 410]]);
    // what laughing has drawn in sixty years
    d.line([350, 424, .5], [308, 434, 4.5], [270, 460, 5.5], [256, 496, 3.4], [264, 520, .5]).line([466, 420, .5], [490, 440, 3], [498, 468, .5]);
    d.line([206, 520, .5], [290, 566, 4.5], [390, 576, 4], [452, 554, .5]);
    d.line([270, 262, .5], [330, 246, 2.6], [410, 250, 2], [452, 262, .5]).line([282, 238, .5], [350, 222, 2.4], [430, 230, .5]);
    mouth(d, f, v.say as number | undefined); d.region('mouth', [[280, 455], [390, 480], [480, 452], [470, 520], [390, 540], [300, 520]]);
    if (f.eyes === 'gone') {
      d.line([236, 368, 1], [262, 346, 8], [304, 332, 11], [342, 343, 8.5], [362, 364, 2]).line([424, 358, 1], [442, 338, 7.5], [464, 332, 9.5], [488, 350, 2]);
      d.line([262, 372, .5], [306, 360, 3.4], [346, 372, .5]).line([438, 366, .5], [462, 356, 3], [484, 364, .5]);
    } else {
      const o = (f.eyes === 'down' ? 0 : 1) * lids; eye(d, { x: 304, y: 348, w: 33, up: 17, dn: 5, look: f.look!, open: o, slant: -8, lid: 7, bag: 1.6, r: 10.5 }); eye(d, { x: 454, y: 344, w: 23, up: 16, dn: 5, look: [f.look![0] * .8, f.look![1]], open: o, slant: 6, lid: 6, bag: 1.4, r: 9.5 });
    }
    for (const [x, y] of [[212, 330], [200, 356], [208, 384]] as const) d.line([240, 356 + (y - 356) * .34, 3.6], [x, y, .5]); if (f.eyes === 'gone') d.line([492, 346, 3], [500, 338, .5]);
    d.region('eyes', [[236, 356], [300, 326], [460, 324], [490, 348], [450, 372], [300, 378]]);
    d.line([238, 322 - rise, 1], [270, 302 - rise, 5], [324, 300 - rise - inner * .4, 6], [364, 314 - rise - inner, 1.2]).line([422, 312 - rise - inner, 1.2], [452, 298 - rise, 5.5], [486, 312 - rise, 1]).region('brow', [[236, 320 - rise], [300, 290 - rise], [460, 286 - rise], [488, 312 - rise], [360, 318 - rise]], 3);
    const ear: Pt[] = [[150, 384], [128, 372], [116, 396], [126, 436], [148, 456], [164, 436]]; d.form(ear, { ink: SKIN2, cut: 'skin', ang: 60, base: 30, top: 54, bevel: 12, halo: 2 }).line([146, 394, 1], [132, 394, 3.4], [138, 420, 3], [148, 438, 1]).region('ears', ear);
    const front: Pt[] = [[380, 136], [260, 158], [180, 226], [130, 320], [118, 392], [160, 388], [190, 316], [236, 252], [314, 204], [404, 180]];
    d.form(front, { ink: HAIR, cut: 'hair', bevel: 14, clay: d.clay().mass(front, 36, .5, 40), halo: 2, along: [[390, 156], [250, 200], [160, 340], [136, 410]] }).region('hair', front); locks(d, [[370, 144], [240, 176], [150, 310], [128, 384]], [[384, 174], [280, 210], [200, 296], [156, 380]], 6, 3.4);
  });
}
function hat(k: Kit) {
  const d = new Draw(k, 480, { flip: true }), up = (x: number) => 70 * Math.sqrt(Math.max(0, 1 - ((x - 240) / 128) ** 2)), rows = (y: number) => Math.sin(y * .62) * 1.8;
  const crown: Pt[] = [[126, 168], [116, 110], [128, 84, 1], [180, 70], [250, 66], [320, 74], [360, 92, 1], [364, 140], [352, 172]], band: Pt[] = [[116, 124], [180, 138], [300, 140], [365, 126], [360, 172], [240, 184], [120, 170]], bow: Pt[] = [[300, 96], [332, 84], [358, 100], [352, 130], [366, 156], [334, 168], [304, 158], [312, 132]];
  d.form(crown, { ink: STRAW, cut: 'hair', gloss: .55, bevel: 12, base: 10, top: 24, across: [[240, 20], [240, 180]], fn: (x, y) => up(x) + rows(y) }).region('hat', crown);
  d.form(band, { ink: '#6f7449', cut: 'cloth', base: 34, top: 40, bevel: 4, ang: 84, halo: 2, fn: up }).form(bow, { ink: '#6f7449', cut: 'cloth', base: 100, top: 122, bevel: 12, ang: 30, halo: 2.5 }).line([314, 130, 1], [330, 128, 6], [350, 130, 1]);
  const brim = d.ell(240, 178, 180, 24, -2); d.form(brim, { ink: STRAW, cut: 'hair', gloss: .55, base: 60, top: 76, bevel: 10, halo: 3, fn: (x, y) => rows(Math.hypot((x - 240) * .14, y - 178) * 1.6), across: [[240, 150], [242, 210]] }).region('hat', brim);
  const pin: Pt[] = [[92, 58, 5], [170, 92, 5]]; d.form(d.limb(pin), { ink: '#b9b4a6', cut: 'metal', base: 110, top: 116, bevel: 2, halo: 2 });
  const ball = d.ell(88, 56, 13); d.form(ball, { ink: PEARL, cut: 'enamel', base: 100, top: 124, bevel: 12, halo: 2.4 }).region('hat-pin', d.limb([[84, 54, 30], [170, 92, 14]]));
}

function ring(d: Draw, x: number, y: number, r = 17, tilt = 0) { const s = d.ell(x, y, r, r * .8, tilt); d.k.line(s, 11); d.k.form(s, { ink: GOLD, cut: 'metal', stroke: 7, base: 60, top: 68, bevel: 3.5, gloss: .9 }); d.region('ring', d.ell(x, y, r + 6)); }
/** The end of the ribbon, with its threads. */
function frayed(d: Draw, x: number, y: number, dir = 0) { for (const [a, l, w] of [[-9, 22, 2.6], [-4, 30, 3], [1, 24, 2.4], [6, 32, 3], [11, 20, 2.6]] as const) d.stroke(RIBBON, [x + a * .8, y - 4, w + 1], [x + a + dir * .4, y + l * .5, w], [x + a * 1.5 + dir, y + l, .8]); }

function body(k: Kit, v: Look) {
  const d = new Draw(k, 1120, { move: [42, 20] }), hang = v.ribbon ?? 'loose';
  const neck: Pt[] = [[404, 0], [396, 90], [380, 160], [520, 240], [650, 160], [640, 90], [636, 0]];
  d.form(neck, { ink: SKIN, cut: 'skin', ang: 60, bevel: 16, clay: d.clay().mass(neck, 70, .5, 6) }).black([[396, -20], [398, 60], [470, 98], [560, 102], [646, 64], [646, -20]]).region('neck', neck);
  const dress: Pt[] = [[386, 130], [340, 580], [720, 580], [654, 130], [520, 230]]; d.form(dress, { ink: '#4e4a4a', cut: 'cloth', base: 20, top: 56, bevel: 90, ang: 60 }).region('dress', dress);
  const c1: Pt[] = [[388, 116], [372, 160], [420, 224], [500, 246, 1], [512, 214], [440, 170]], c2: Pt[] = [[652, 116], [668, 160], [620, 224], [534, 246, 1], [520, 214], [600, 168]];
  d.form(c1, { ink: LINEN, cut: 'cloth', base: 50, top: 62, bevel: 10, ang: 40, halo: 2 }).form(c2, { ink: LINEN, cut: 'cloth', base: 50, top: 62, bevel: 10, ang: 140, halo: 2 }).region('collar', c1).region('collar', c2);
  // coat: shoulders like a loaf
  for (const s of [1, -1] as const) {
    const X = (x: number) => (s > 0 ? x : 1036 - x), m = (p: Pt[]) => p.map(q => [X(q[0]), q[1], q[2] ?? 0] as Pt), out = s > 0 ? -1 : 1;
    const o = m([[392, 100], [280, 116], [160, 158], [78, 236], [36, 350], [30, 460], [70, 580], [400, 580], [430, 400], [400, 200]]), c = d.clay().mass(o, 96, .5, 24); c.ridge(m([[236, 300, 0], [226, 380, -14], [214, 460, -16]]), 36, 26);
    c.fold(m([[216, 420, 26], [150, 400, 22], [76, 420, 0]]), 26, out).fold(m([[220, 370, 20], [160, 340, 18], [90, 350, 0]]), 24, out);
    d.form(o, { ink: COAT, cut: 'cloth', bevel: 24, ang: s > 0 ? 128 : 52, clay: c, halo: 3 }).region('coat', o); d.line(...m([[236, 330, .5], [226, 400, 7], [216, 470, 5]]));
  }
  // shawl: one end over the other, tucked in where the hands are
  const back: Pt[] = [[652, 92], [760, 104], [890, 160], [962, 270], [950, 340], [860, 380], [730, 420], [610, 520], [540, 580], [440, 580], [520, 430], [610, 260]], cb = d.clay().mass(back, 66, .5, 60);
  fringe(d, [[962, 300], [930, 350], [850, 384], [730, 424], [620, 516]], 34, MOSS, 20, 5); cb.fold([[640, 170, 22], [600, 330, 24], [500, 520, 0]], 34, 1).fold([[720, 180, 18], [690, 320, 22], [580, 470, 0]], 34, 1).fold([[820, 200, 14], [790, 310, 16], [700, 400, 0]], 30, 1);
  knit(d, back, [[700, 90], [660, 260], [560, 440], [470, 580]], { ink: MOSS, clay: cb }); d.region('shawl', back);
  const front: Pt[] = [[388, 92], [280, 104], [150, 160], [78, 270], [90, 340], [180, 380], [310, 420], [430, 516], [500, 580], [610, 580], [530, 440], [430, 260]], cf = d.clay().mass(front, 66, .5, 70);
  fringe(d, [[78, 300], [110, 350], [190, 384], [310, 424], [420, 512]], 34, MOSS, 20, 9); cf.fold([[396, 150, 24], [420, 330, 26], [530, 530, 0]], 36, -1).fold([[330, 200, 14], [348, 300, 24], [420, 410, 0]], 30, -1).fold([[180, 180, 12], [206, 280, 18], [300, 390, 0]], 34, -1);
  knit(d, front, [[340, 90], [380, 260], [480, 440], [570, 580]], { ink: MOSS, clay: cf }); d.region('shawl', front);
  // ribbon
  const loop: Pt[] = [[392, 96, 20], [440, 150, 21], [520, 172, 20], [604, 148, 21], [648, 92, 20]]; d.form(d.limb(loop), { ink: RIBBON, cut: 'cloth', base: 84, top: 88, bevel: 3, halo: 2, across: loop }).region('ribbon', d.limb(loop), 3);
  const tail = (p: Pt[]) => { d.form(d.limb(p), { ink: RIBBON, cut: 'cloth', base: 108, top: 112, bevel: 3, halo: 2, across: p }).region('ribbon', d.limb(p), 4); };
  if (hang === 'loose') { tail([[524, 176, 17], [502, 214, 24], [494, 262, 21], [508, 304, 27]]); frayed(d, 509, 306, 4); }
  else if (hang === 'ring') { tail([[498, 168, 15], [482, 230, 15], [506, 300, 15], [526, 318, 14]]); tail([[548, 166, 15], [566, 230, 15], [544, 300, 15], [528, 318, 14]]); ring(d, 527, 334, 21); }
  if (hang !== 'none') { const kn: Pt[] = [[504, 162], [524, 152], [546, 164], [544, 184], [522, 190], [502, 180]]; d.form(kn, { ink: RIBBON, cut: 'cloth', base: 112, top: 126, bevel: 10, halo: 2.4 }).line([512, 170, 1], [524, 176, 4], [538, 168, 1]); }
  for (const s of [1, -1] as const) {
    const X = (x: number) => (s > 0 ? x : 1036 - x), raised = s < 0 && v.arm; const arm: [Pt, Pt, Pt] = raised === 'side' ? [[X(160), 260, 150], [X(96), 420, 146], [X(214), 536, 110]] : raised === 'neck' ? [[X(160), 300, 150], [X(110), 470, 146], [X(330), 372, 104]] : [[X(160), 260, 150], [X(100), 440, 144], [X(272), 508, 110]];
    sleeve(d, { pts: arm, ink: COAT, base: 60, h: 70, only: 'fore', folds: 1.2 }); d.region('coat', d.limb(arm.slice(1)));
  }
}

const STYLE: HandStyle = { ink: SKIN, nail: NAIL, joint: 1.16, taper: .88, old: 1, spots: [FRECKLE, 30], cuff: LINEN, sleeve: COAT };
/** The ring gets as far as the joint and no further. */
const stuck = (d: Draw) => { const p: Pt[] = [[78, 212, 5], [98, 220, 8], [120, 214, 5]]; d.line(...p.map(q => [q[0], q[1], q[2]! + 6] as Pt)).form(d.limb([[78, 211, 7], [98, 218, 8], [120, 213, 7]]), { ink: GOLD, cut: 'metal', base: 44, top: 52, bevel: 4, gloss: .9 }).region('ring', d.limb([[74, 211, 16], [98, 218, 18], [124, 213, 16]])); };
const HEAD: PersonPlate = { w: 320, h: 340, at: [160, 296], draw: head };
const top = (x: number, y: number, rot: number, mood: string, hat: [number, number, number] = [-22, -214, -9]) => on({ plate: 'nora.head', x, y, rot, v: { mood } }, ['nora.hat', ...hat]);
const BODY: Place = { plate: 'nora.body', x: 0, y: 0, v: {} };

export const nora: PersonDef = {
  id: 'nora', looks: 'L', head: 'nora.head', moods: ['rest', 'speak', 'laugh', 'remember', 'ring', 'ribbon'],
  plates: {
    'nora.body': { w: 560, h: 300, at: [281, 280], draw: body }, 'nora.head': HEAD, 'nora.hat': { w: 240, h: 110, at: [120, 90], draw: hat },
    'nora.eyes': patch(HEAD, [68, 140, 210, 196]), 'nora.mouth': patch(HEAD, [60, 204, 200, 312]),
    ...handPlates('nora', STYLE, { fold: 'fold', 'loose.r': 'loose', 'loose.l': 'loose', 'flat.l': 'flat', 'hold.l': 'hold', 'tries.r': ['flat', stuck] }),
  },
  layout: {
    rest: [BODY, ...top(0, -200, 0, 'rest'), front('nora.fold', 0, -18)],
    speak: [BODY, ...top(-2, -198, -3, 'speak'), front('nora.loose.r', -112, -26, -6), front('nora.loose.l', 116, -26, 6)],
    laugh: [{ ...BODY, y: -8, v: { arm: 'neck' } }, ...top(4, -204, 7, 'laugh'), front('nora.loose.r', -112, -26, -6), { plate: 'nora.flat.l', x: 104, y: -122, rot: 66 }],
    remember: [{ ...BODY, v: { arm: 'neck' } }, ...top(-6, -200, -5, 'remember'), front('nora.loose.r', -112, -26, -6), { plate: 'nora.hold.l', x: 104, y: -84, rot: 24 }],
    ring: [{ ...BODY, v: { arm: 'side' } }, ...top(-2, -188, -3, 'ring'), front('nora.tries.r', -78, -34, -12), front('nora.hold.l', 122, 16, -4)],
    ribbon: [{ ...BODY, v: { ribbon: 'ring' } }, ...top(0, -198, -4, 'ribbon'), front('nora.fold', 0, -14)],
  },
  patches: { blink: { plate: 'nora.eyes', frames: [{ lids: .5 }, { lids: 0 }] }, speech: { plate: 'nora.mouth', frames: [{ say: 0 }, { say: 1 }, { say: 2 }] } },
  regions: ['hat', 'hat-pin', 'bun', 'hair', 'brow', 'eyes', 'nose', 'mouth', 'ears', 'face', 'neck', 'ribbon', 'collar', 'dress', 'shawl', 'coat', 'right-hand', 'left-hand', 'ring'],
};
