/** Six heads in ten lines each, to try the kit on other shapes: a beginning for whoever draws the next person, not anybody in particular. */
import type { Kit, PlateDef } from '../src/render/kit.ts';
import { Draw, HANDS, brim, collar, crown, ear, eye, fringe, gape, handPlates, locks, moustache, muffler, nose, peak, skull, socket, tuft, type HandPose, type Pt, type Skull } from '../src/people/kit.ts';

interface Study { skull: Skull; a: number; b: number; skin: string; flip?: boolean; mass?: number; side?: number; back?(d: Draw): void; brows: [weight: number, up: number, inner: number]; eye: { w: number; up: number; dn: number; r?: number; iris?: string; look?: [number, number]; bag?: number }; nose: { len: number; out: number; ball: number }; mouth?(d: Draw): void; ear?: number; front?(d: Draw): void; neck?: string }
const X = 340, Y = 390;
function draw(k: Kit, s: Study) {
  const d = new Draw(k, 680, { flip: !!s.flip }), { a, b } = s, { face, edge } = skull(s.skull, X, Y, a, b), ex = X + a * .12, fx = X + a * .7, ey = Y - b * .26, tip: Pt = [X + a * .62 + s.nose.out, ey + s.nose.len, 58 * s.nose.ball / 30];
  const neck: Pt[] = [[X - a * .62, Y + b * .4], [X - a * .7, 800], [X + a * .8, 800], [X + a * .56, Y + b * .5]]; d.form(neck, { ink: s.neck ?? s.skin, cut: 'skin', ang: 128, bevel: 14, clay: d.clay().mass(neck, 60, .5, 4) }).black([[X - a * .6, Y + b * .6], [X - a * .4, Y + b * 1.1], [X + a * .3, Y + b * 1.16], [X + a * .6, Y + b * .7]]);
  s.back?.(d); const c = d.clay().mass(face, s.mass ?? 100, .46, 12).break(edge, s.side ?? 1, .05, 26);
  c.ridge([[ex - 90, ey - 16, 0], [ex - 10, ey - 42, 14], [ex + 70, ey - 26, 0]], 34, 20).ridge([[fx - 26, ey - 26, 0], [fx + 10, ey - 42, 12], [fx + 44, ey - 26, 0]], 28, 16); socket(c, ex, ey, s.eye.w, 18, 12); socket(c, fx, ey - 4, s.eye.w * .72, 15, 10); c.ball(X - a * .1, ey + 96, 90, 74, 13).ball(X + a * .3, Y + b * .84, 80, 44, 16);
  const cut = nose(d, c, { ridge: [[X + a * .46, ey - 34, 12], [(X + a * .5 + tip[0]) / 2, ey + s.nose.len * .4, 40], tip], wing: [tip[0] - s.nose.ball * 1.8, tip[1] + s.nose.ball * .7, s.nose.ball * .7], side: 46, ball: s.nose.ball, tip: 12, base: [tip[0] - s.nose.ball * .1, tip[1] + s.nose.ball * 1.25] });
  d.form(face, { ink: s.skin, cut: 'skin', ang: 130, bevel: 24, clay: c }); if (s.ear !== 0) ear(d, { x: X - a * .92, y: ey + 40, w: 28 * (s.ear ?? 1), h: 58 * (s.ear ?? 1), ink: s.skin }); cut();
  eye(d, { x: ex, y: ey, fold: 9, ...s.eye }); eye(d, { x: fx, y: ey - 4, fold: 7, ...s.eye, w: s.eye.w * .7, r: (s.eye.r ?? 10) * .9 });
  const [w, up, inner] = s.brows; d.line([ex - 60, ey - 30 - up, 2], [ex - 14, ey - 52 - up, w], [ex + 54, ey - 40 - up - inner, w * .3]).line([fx - 30, ey - 40 - up - inner, w * .3], [fx + 8, ey - 52 - up, w * .8], [fx + 38, ey - 34 - up, 2]); s.mouth?.(d); s.front?.(d);
}
const shut = (x: number, y: number, w: number, bow = 0): Pt[] => [[x - w, y - bow, 1], [x - w * .6, y + 4, 5], [x - w * .1, y - 2, 6], [x + w * .5, y + 3, 5], [x + w * .8, y - bow * .8, 1]];

const STUDIES: Record<string, Study> = {
  // a loaf, a beard like a wave, a cap
  loaf: { skull: 'loaf', a: 176, b: 200, skin: '#c48d62', mass: 110, eye: { w: 28, up: 12, dn: 7, iris: '#7d9db0', bag: 2 }, brows: [16, 0, -8], nose: { len: 104, out: 26, ball: 38 }, ear: 1.1,
    front(d) { const o: Pt[] = [[170, 430], [150, 540], [190, 690], [300, 770], [430, 760], [530, 660], [560, 520], [520, 470], [440, 500], [330, 510], [240, 470]]; tuft(d, o, [[176, 420], [160, 540], [230, 720]], [[540, 460], [560, 560], [470, 730]], { ink: '#d8d3c4', n: 22, h: 80, ends: 60, w: 4.4 }); moustache(d, { x: 440, y: 486, w: 120, h: 46, ink: '#e2ddcd', droop: .5 });
      crown(d, [[150, 262], [128, 150, 1], [250, 110], [430, 108], [556, 158, 1], [530, 266]], { ink: '#39465a', h: 100, band: [[146, 214], [340, 232], [540, 212], [530, 270], [340, 284], [152, 268]], bandInk: '#23242f' }); peak(d, [[240, 262], [360, 276], [520, 258], [566, 292], [470, 322], [320, 318]], '#24242c'); } },
  // a block with a brush under the nose
  block: { skull: 'block', a: 190, b: 236, skin: '#cf9a63', eye: { w: 24, up: 9, dn: 5, iris: '#a9b7ae', look: [.6, -.1], bag: 1.6 }, brows: [11, -4, 0], nose: { len: 122, out: 22, ball: 32 }, ear: 1.2,
    back(d) { d.form([[190, 190], [150, 240], [146, 340], [180, 380], [240, 260]], { ink: '#8d8a84', cut: 'hair', base: 4, top: 40, bevel: 40, along: [[160, 170], [170, 380]] }); },
    mouth(d) { moustache(d, { x: 420, y: 500, w: 104, h: 48, ink: '#9a958a', brush: true }); d.line(...shut(410, 556, 60)); } },
  // a wedge, thin and quick: hair like a brush, a smile that starts on one side
  wedge: { skull: 'wedge', a: 138, b: 246, skin: '#8a5a3c', flip: true, mass: 90, eye: { w: 30, up: 17, dn: 8, r: 11, look: [.1, 0], bag: .6 }, brows: [9, 12, 6], nose: { len: 118, out: 40, ball: 24 }, ear: 1.25,
    front(d) { tuft(d, [[200, 310], [186, 200], [240, 164], [400, 152], [484, 180], [480, 240], [400, 218], [300, 226], [236, 270]], [[214, 300], [200, 230], [196, 176]], [[470, 236], [474, 210], [484, 176]], { ink: '#2b2733', n: 16, h: 40, ends: 70, w: 5 }); },
    mouth(d) { d.line([322, 530, 1], [350, 538, 5], [392, 536, 6], [432, 522, 6], [462, 500, 4], [468, 490, .8]).line([476, 478, .5], [486, 498, 3.4], [480, 516, .5]).line([362, 562, .5], [396, 566, 3.6], [430, 556, .5]); } },
  // a pear in a muffler, under two furious brows
  pear: { skull: 'pear', a: 180, b: 220, skin: '#d2a07c', flip: true, eye: { w: 27, up: 11, dn: 7, look: [0, .1], bag: 2.4 }, brows: [0, 0, 0], nose: { len: 110, out: 30, ball: 36 }, ear: 1.2,
    front(d) { for (const [x, y, s] of [[ex(.12), 288, 1], [ex(.68), 284, .7]] as const) tuft(d, [[x - 60 * s, y + 6], [x - 30 * s, y - 30], [x + 40 * s, y - 16], [x + 62 * s, y + 18], [x + 20 * s, y + 14]], [[x + 56 * s, y + 16], [x, y - 8], [x - 60 * s, y - 14]], [[x + 40 * s, y + 20], [x, y + 8], [x - 62 * s, y + 10]], { ink: '#b8b2a4', h: 20, base: 70, n: 6, ends: 26 });
      muffler(d, [[190, 690, 110], [330, 760, 120], [520, 690, 110]], '#7a7d4d'); muffler(d, [[150, 560, 104], [320, 610, 118], [540, 540, 104]], '#7a7d4d', { base: 90, stripe: '#d0b57e', at: [.2, .5, .8] }); crown(d, [[170, 250], [140, 180], [240, 110], [400, 120], [520, 200], [500, 262], [330, 240]], { ink: '#6d5c49', h: 60 }); peak(d, [[330, 232], [430, 226], [540, 252], [556, 290], [440, 280], [340, 262]], '#6d5c49', .05); } },
  // a long oval, everything combed
  oval: { skull: 'oval', a: 142, b: 250, skin: '#dcab84', eye: { w: 30, up: 11, dn: 9, look: [.2, .1], bag: 3 }, brows: [8, 10, 10], nose: { len: 134, out: 18, ball: 26 }, ear: 1,
    back(d) { d.form([[250, 130], [200, 180], [180, 280], [196, 370], [230, 380], [250, 260]], { ink: '#6b5238', cut: 'hair', base: 4, top: 44, bevel: 36, along: [[250, 110], [196, 250], [190, 390]] }); },
    front(d) { const o: Pt[] = [[204, 250], [210, 176], [290, 130], [400, 126], [462, 170], [470, 214], [400, 178], [300, 190], [240, 226]]; d.form(o, { ink: '#6b5238', cut: 'hair', bevel: 12, clay: d.clay().mass(o, 24, .5, 60), along: [[230, 240], [290, 160], [470, 190]], halo: 2 }); d.within(o, () => { locks(d, [[214, 240], [270, 150], [440, 140]], [[240, 240], [320, 184], [470, 214]], 8, 3); });
      collar(d, [[232, 640], [250, 600], [330, 660], [400, 700], [370, 760, 1], [250, 730]], [[404, 700], [470, 650], [500, 600], [520, 650], [500, 730], [430, 760, 1]], '#d8cfb8', { stiff: false }); },
    mouth(d) { gape(d, [[346, 538, 1], [380, 532], [424, 532], [452, 536, 1], [440, 562], [404, 576], [366, 566]], { teeth: [[336, 528], [384, 526], [424, 526], [460, 530], [444, 546], [400, 549], [356, 546]], gaps: [372, 396, 420], tongue: [[366, 580], [404, 562], [440, 574], [420, 590]], skin: '#b07f60' }); } },
  // a ball under a brim, with fringe
  ball: { skull: 'ball', a: 176, b: 184, skin: '#a9764e', eye: { w: 32, up: 17, dn: 8, r: 11, look: [-.2, 0], bag: .8 }, brows: [7, 10, 0], nose: { len: 86, out: 14, ball: 26 }, ear: .8,
    back(d) { tuft(d, [[210, 200], [150, 280], [140, 420], [170, 520], [230, 500], [250, 300]], [[200, 190], [140, 340], [150, 510]], [[260, 220], [230, 340], [230, 500]], { ink: '#3a2f2c', n: 8, h: 50, base: 4, ends: 30 }); },
    front(d) { crown(d, [[200, 236], [206, 120], [280, 76], [400, 80], [462, 130], [470, 240]], { ink: '#c9ac72', cut: 'hair', rows: 13, h: 90, band: [[202, 190], [330, 206], [468, 190], [472, 240], [330, 254], [198, 240]], bandInk: '#2f5c60' }); brim(d, 335, 246, 220, 34, { ink: '#c9ac72', cut: 'hair', rows: 13, tilt: 3 }); fringe(d, [[210, 620], [330, 660], [470, 610]], 40, '#5e4d6a', 16); muffler(d, [[200, 600, 60], [330, 640, 66], [480, 590, 60]], '#5e4d6a'); },
    mouth(d) { d.line(...shut(398, 506, 56, 7)).line([368, 532, .5], [398, 537, 3.4], [430, 530, .5]); } },
};
function ex(u: number) { return X + 180 * u; }
export const studies: Record<string, PlateDef> = Object.fromEntries(Object.entries(STUDIES).map(([id, s]) => [`study.${id}`, { w: 340, h: 400, draw: (k: Kit) => draw(k, s) }]));

/** Every pose of a hand: bare and old on the left, in a glove on the right. */
export const POSES = Object.keys(HANDS) as HandPose[];
const both = (id: string, st: Parameters<typeof handPlates>[1]) => handPlates(id, st, Object.fromEntries(POSES.map(p => [p + '.r', p])));
export const hands: Record<string, PlateDef> = { ...both('study.bare', { ink: '#d2a07c', nail: '#e6c19c', old: .8, cuff: '#e4dbc4', sleeve: '#4d5a68' }), ...both('study.glove', { ink: '#6d5c49', glove: 'leather', sleeve: '#39465a' }) } as Record<string, PlateDef>;
