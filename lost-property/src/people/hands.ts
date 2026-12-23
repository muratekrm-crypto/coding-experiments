/** Hands: single fingers, and eight poses to start from. */
import { poly, rng, type Cut, type Kit } from '../render/kit.ts';
import { Draw, lengths, nearest, trace, type Near, type Pt } from './draw.ts';

export interface Finger { ink: string; /** Height at the edge and on top. */ base?: number; top?: number; /** Ink of the nail; left out: seen from below or gloved. */ nail?: string; /** How far the nail is turned away: 0 seen from above, 1 seen edge on. */ turn?: number; /** Which points are joints with creases. */ joints?: number[]; cut?: Cut;
  /** The first joint grows out of a surface of this height, without an edge: a thumb out of its ball. */
  root?: number }
/** One finger through its joints: [x, y, width] from the knuckle to the tip. */
export function finger(d: Draw, pts: readonly Pt[], f: Finger) {
  const l = pts.length, w = Math.max(...pts.map(p => p[2] ?? 20)), base = f.base ?? 10, top = base + (f.top ?? w * .52);
  if (f.root == null) d.form(d.limb(pts), { ink: f.ink, cut: f.cut ?? 'skin', base, top, bevel: w * .5, prof: 'round', across: pts, halo: 2.2 });
  else {
    const m = trace(pts, false, undefined, 6), n = m.length, root = f.root, len = lengths(m), r: Near = { s: 0, d: 0, w: 0, past: false }, at = (x: number, y: number) => { const u = Math.max(0, Math.min(1, (nearest(m, len, x, y, r).s / len[n - 1]! - .05) / .5)); return u * u * (3 - 2 * u); };
    d.black(d.brush(m.slice(Math.floor(n * .3)).map((q, i) => [q[0], q[1], q[2] + Math.min(4.4, i * 1.2)] as Pt)));
    d.form(d.limb(pts), { ink: f.ink, cut: f.cut ?? 'skin', base: 0, top: 1, bevel: w * .5, prof: 'round', across: pts, fn: (x, y, t) => { const u = at(x, y); return u * (base + (top - base) * t) + (1 - u) * (root + 4 * t) - t; } });
  }
  for (const j of f.joints ?? pts.map((_, i) => i).slice(1, -1)) {
    const p = pts[j]!, a = pts[Math.max(0, j - 1)]!, b = pts[Math.min(l - 1, j + 1)]!, q = Math.hypot(b[0] - a[0], b[1] - a[1]), tx = (b[0] - a[0]) / q, ty = (b[1] - a[1]) / q, h = (p[2] ?? 20) * .3;
    for (const s of [-3.2, 2.6]) d.line([p[0] - ty * -h + tx * (s - 1.5), p[1] + tx * -h + ty * (s - 1.5), .5], [p[0] + tx * (s + 1), p[1] + ty * (s + 1), 2.3], [p[0] - ty * h + tx * (s - 1.5), p[1] + tx * h + ty * (s - 1.5), .5]);
  }
  if (f.nail) {
    const p = pts[l - 1]!, a = pts[l - 2]!, q = Math.hypot(p[0] - a[0], p[1] - a[1]), tx = (p[0] - a[0]) / q, ty = (p[1] - a[1]) / q, h = (p[2] ?? 16) * .36, s = f.turn ?? 0, m = s * h * .8, at = (u: number, v: number, c = 0): Pt => [p[0] + tx * u + ty * (v * (1 - Math.abs(s) * .5) + m), p[1] + ty * u - tx * (v * (1 - Math.abs(s) * .5) + m), c];
    d.form([at(-h * 1.5, -h * .8), at(-h * 1.9, 0), at(-h * 1.5, h * .8), at(h * .2, h * .95), at(h * .75, 0), at(h * .2, -h * .95)], { ink: f.nail, cut: 'enamel', gloss: .25, base: top - 1, top: top + 1.5, bevel: 3, ang: 0 });
    d.line(at(-h * 1.3, -h * .95, .5), at(-h * 2, 0, 1.8), at(-h * 1.3, h * .95, .5)).line(at(h * .1, h * 1.05, .8), at(h * .9, 0, 2.2), at(h * .1, -h * 1.05, .8));
  }
}

export type HandPose = 'flat' | 'loose' | 'fold' | 'hold' | 'point' | 'up' | 'give' | 'take';
/** What makes a hand somebody's own. */
export interface HandStyle {
  ink: string; nail?: string;
  /** 1 is a middling hand. Thickness of the fingers; size of the joints compared with the rest; how much the tips taper. */
  w?: number; joint?: number; taper?: number;
  /** Sinews and veins on the back, 0..1. */ old?: number;
  /** A glove: this material, no nails, seams on the back. */ glove?: Cut;
  /** Freckles or stains: [ink, how many]. */ spots?: [string, number];
  /** Shirt cuff and end of the sleeve, drawn behind the hand. */
  cuff?: string; sleeve?: string; cut?: Cut; /** Width of the wrist opening, units. */ open?: number;
}
/** Size of the plate each pose needs, in units, and where the sleeve enters it. */
export const HANDS: Record<HandPose, { w: number; h: number; at: [number, number] }> = {
  flat: { w: 340, h: 330, at: [168, 30] }, loose: { w: 300, h: 240, at: [140, 30] }, fold: { w: 480, h: 250, at: [240, 60] }, hold: { w: 340, h: 280, at: [40, 150] }, point: { w: 400, h: 260, at: [40, 130] }, up: { w: 340, h: 420, at: [150, 390] }, give: { w: 360, h: 310, at: [180, 30] }, take: { w: 320, h: 270, at: [160, 30] },
};
/** The Draw a hand wants on a plate of the size above. */
export const handDraw = (k: Kit, pose: HandPose, right = false) => new Draw(k, HANDS[pose].w, { flip: right, move: [0, pose === 'flat' || pose === 'give' || pose === 'take' || pose === 'loose' ? 28 : 0] });
/**
 * A hand as it belongs on the left of the picture (the right hand of whoever stands there). For the other one make the Draw with `flip`.
 * Only a beginning: a person's special hands are drawn in their own file with `finger` and a Clay.
 */
export function hand(d: Draw, pose: HandPose, st: HandStyle) {
  const { w = 1, joint = 1, taper = 1, old = 0, ink, glove, nail } = st, cut = glove ?? 'skin';
  const F = (pts: Pt[], o: Partial<Finger> = {}) => finger(d, pts.map((p, i) => [p[0], p[1], p[2]! * w * (i === pts.length - 1 ? taper : i > 0 ? joint : 1)] as Pt), { ink, cut, ...(glove || !nail ? {} : { nail }), base: 8, ...o });
  const bare: Partial<Finger> = { nail: undefined };
  const back = (o: Pt[], knuckles: Pt[], base = 22, h = 16) => {
    const c = d.clay().mass(o, h, .4, base); for (const q of knuckles) c.ball(q[0], q[1], 28 * w, 24 * w, 11 * joint, 1.7);
    d.form(o, { ink, cut, ang: 120, bevel: 10, clay: c });
  };
  const palm = (o: Pt[], pads: [number, number, number, number, number][], base = 16) => { const c = d.clay().mass(o, 14, .4, base); for (const [x, y, a, b, h] of pads) c.ball(x, y, a, b, h, 1.6); d.form(o, { ink, cut, ang: 60, bevel: 10, clay: c }); };
  const web = (...l: Pt[][]) => { for (const q of l) d.line(...q); };
  const seams = (l: Pt[][]) => { if (glove) for (const q of l) { d.k.scratch(d.brush(q.map(p => [p[0], p[1], 4] as Pt)), 2, 4); d.line(...q); } };
  const sinews = (l: Pt[][]) => { if (old) for (const q of l) { d.line(...q.map((p, i) => [p[0], p[1], i === 1 ? 3 * old : .5] as Pt)); } };
  // The cuff comes out of the sleeve, the hand out of the cuff. Without a cuff it is the wrist, or the shaft of the glove.
  const cuffs = (c: Pt[]) => { d.form(c, { ink: st.cuff ?? ink, cut: st.cuff ? 'cloth' : cut, base: 18, top: 38, bevel: 18, ang: 10, halo: 2 }); }, sleeves = (s: Pt[], l: Pt[], ang: number) => { if (st.sleeve) d.form(s, { ink: st.sleeve, cut: st.cut ?? 'cloth', base: 40, top: 72, bevel: 22, ang, halo: 3 }).line(...l); };
  const above = (x0: number, x1: number, m: number) => sleeves([[x0 + 10, -26], [x0, -4], [x0 + 6, 14, 1], [(x0 + m) / 2, 22], [m, 24], [(x1 + m) / 2, 22], [x1 - 6, 14, 1], [x1, -4], [x1 - 10, -26], [m, -18]], [[x0 + 12, 0, .5], [m, 10, 2.4], [x1 - 12, 0, .5]], 6);
  const beside = (y0: number, y1: number) => { const m = (y0 + y1) / 2; sleeves([[2, y0 + 8], [22, y0], [40, y0 + 6, 1], [47, m], [40, y1 - 6, 1], [22, y1], [2, y1 - 8], [8, m]], [[28, y0 + 12, .5], [34, m, 2.4], [28, y1 - 12, .5]], 84); };
  const mark = (o: Pt[]) => { if (st.spots) { const r = rng(pose), s = d.shape(o), b = s.b; d.within(s, () => { for (let i = 0; i < st.spots![1]; i++) { const x = b[0] + r() * (b[2] - b[0]), y = b[1] + r() * (b[3] - b[1]), a = 1.6 + r() * 2.4; d.k.ink(poly([[x - a, y], [x, y - a * .8], [x + a, y], [x, y + a * .8]]), st.spots![0]); } }); } };

  if (pose === 'flat') {
    cuffs([[92, 0], [82, 40], [160, 58], [252, 40], [248, 0]]);
    F([[222, 74, 62], [276, 110, 48], [312, 142, 38]]); F([[66, 116, 45], [42, 172, 43], [30, 214, 36]]); F([[114, 130, 49], [102, 204, 46], [98, 254, 39]]); F([[214, 128, 49], [232, 194, 45], [244, 244, 38]]); F([[164, 134, 51], [168, 214, 47], [170, 270, 40]]);
    const o: Pt[] = [[96, 44], [54, 92], [42, 128], [66, 144], [90, 144], [114, 158], [140, 152], [164, 160], [190, 150], [214, 154], [240, 128], [250, 96], [240, 44]];
    back(o, [[66, 124], [114, 138], [164, 142], [212, 132]]); mark(o); web([[88, 124, .5], [88, 140, 4], [80, 158, 3]], [[140, 130, .5], [140, 150, 5], [134, 170, 3]], [[188, 126, .5], [190, 146, 5], [196, 164, 3]]);
    sinews([[[116, 60, 0], [114, 92, 3], [112, 118, 0]], [[160, 62, 0], [164, 96, 3], [164, 120, 0]], [[196, 60, 0], [206, 92, 3], [210, 112, 0]]]); seams([[[118, 70, 1], [114, 104, 2.4], [112, 134, 1]], [[158, 70, 1], [160, 106, 2.4], [162, 136, 1]], [[198, 70, 1], [206, 100, 2.4], [210, 126, 1]]]);
    above(58, 282, 166);
  } else if (pose === 'loose') {
    // a hand at rest on its side of the counter, fingers rolled in, first joints towards us
    cuffs([[68, 0], [58, 38], [140, 56], [226, 38], [220, 0]]);
    F([[210, 70, 58], [246, 118, 50], [214, 164, 42]]);
    for (const [x, y, z] of [[58, 100, 46], [100, 108, 50], [146, 110, 52], [190, 104, 50]] as const) F([[x, y, z], [x - 4, y + 48, z], [x + 4, y + 74, z * .86]], { joints: [1], ...bare });
    const o: Pt[] = [[72, 42], [38, 84], [36, 122], [60, 130], [80, 126], [102, 138], [124, 132], [146, 140], [170, 132], [190, 134], [216, 112], [226, 80], [212, 42]];
    back(o, [[58, 112], [102, 120], [146, 122], [190, 116]]); mark(o); web([[80, 108, .5], [80, 130, 5], [78, 164, 4]], [[123, 114, .5], [124, 136, 5], [122, 174, 4]], [[168, 112, .5], [169, 134, 5], [168, 174, 4]]);
    sinews([[[96, 58, 0], [98, 82, 3], [100, 104, 0]], [[140, 58, 0], [144, 84, 3], [146, 106, 0]], [[180, 58, 0], [186, 80, 3], [190, 98, 0]]]); seams([[[98, 60, 1], [100, 90, 2.4], [101, 114, 1]], [[140, 60, 1], [144, 90, 2.4], [146, 116, 1]], [[180, 58, 1], [186, 86, 2.4], [190, 108, 1]]]);
    above(34, 250, 140);
  } else if (pose === 'fold') {
    d.form([[50, 34], [84, 24], [104, 70], [84, 140], [48, 146]], { ink: st.cuff ?? ink, cut: st.cuff ? 'cloth' : cut, base: 20, top: 44, bevel: 18, ang: 80, halo: 2 }); d.form([[430, 34], [396, 24], [376, 70], [396, 140], [432, 146]], { ink: st.cuff ?? ink, cut: st.cuff ? 'cloth' : cut, base: 20, top: 44, bevel: 18, ang: 100, halo: 2 });
    F([[286, 146, 44], [212, 176, 42], [150, 190, 35]]); F([[292, 168, 43], [226, 202, 41], [172, 214, 34]]);
    const u: Pt[] = [[394, 44], [320, 36], [262, 70], [244, 130], [272, 176], [330, 184], [390, 150]]; back(u, [[286, 150], [300, 172]], 10); mark(u);
    F([[204, 78, 46], [282, 74, 45], [340, 100, 38]], { base: 26 }); F([[212, 104, 48], [292, 110, 46], [352, 138, 39]], { base: 28 }); F([[204, 130, 47], [278, 146, 45], [334, 172, 38]], { base: 30 }); F([[184, 152, 43], [246, 176, 41], [296, 198, 34]], { base: 32 });
    const o: Pt[] = [[84, 40], [150, 34], [206, 58], [232, 84], [226, 106], [236, 120], [222, 136], [220, 152], [196, 172], [140, 166], [82, 132]]; back(o, [[206, 82], [214, 106], [206, 130], [188, 152]], 44); mark(o);
    web([[196, 92, .5], [222, 92, 5], [258, 92, 3]], [[200, 118, .5], [226, 122, 5], [260, 130, 3]], [[190, 142, .5], [212, 150, 5], [244, 162, 3]]); sinews([[[120, 62, 0], [160, 70, 3], [190, 80, 0]], [[122, 92, 0], [162, 98, 3], [194, 104, 0]], [[120, 118, 0], [154, 126, 3], [184, 130, 0]]]);
    for (const X of [(x: number) => x, (x: number) => 480 - x]) sleeves(([[14, 30], [36, 14], [58, 18, 1], [70, 86], [56, 156, 1], [34, 162], [12, 150], [22, 90]] as Pt[]).map(p => [X(p[0]), p[1], p[2] ?? 0] as Pt), [[X(42), 30, .5], [X(52), 88, 2.4], [X(42), 144, .5]], 84);
    seams([[[120, 60, 1], [160, 68, 2.4], [198, 80, 1]], [[122, 88, 1], [162, 96, 2.4], [204, 104, 1]], [[118, 114, 1], [154, 122, 2.4], [194, 128, 1]]]);
  } else if (pose === 'hold') {
    cuffs([[20, 88], [60, 80], [82, 134], [70, 206], [24, 214]]);
    F([[150, 176, 40], [196, 192, 39], [176, 218, 32]], bare); F([[158, 150, 44], [214, 162, 43], [190, 192, 36]], bare); F([[160, 122, 46], [224, 126, 45], [212, 160, 38]], bare); F([[150, 92, 48], [216, 64, 44], [268, 88, 34]]);
    const o: Pt[] = [[62, 90], [110, 66], [156, 68], [178, 96], [184, 130], [182, 164], [160, 198], [110, 206], [64, 196]]; back(o, [[158, 92], [168, 124], [166, 152], [154, 178]], 26); mark(o);
    F([[104, 162, 62], [180, 142, 47], [252, 112, 37]], { base: 38, root: 40 }); 
    beside(66, 228);
  } else if (pose === 'point') {
    cuffs([[20, 74], [60, 66], [82, 120], [70, 192], [24, 200]]);
    F([[150, 80, 48], [240, 72, 45], [330, 78, 35]]); F([[150, 164, 40], [196, 174, 41], [160, 198, 36]], bare); F([[160, 138, 44], [216, 146, 45], [178, 176, 38]], bare); F([[162, 110, 46], [226, 116, 47], [190, 150, 40]], bare);
    const o: Pt[] = [[62, 76], [110, 52], [156, 56], [180, 84], [184, 118], [180, 152], [158, 184], [110, 192], [64, 182]]; back(o, [[158, 80], [168, 110], [166, 138], [154, 164]], 26); mark(o);
    F([[100, 140, 62], [162, 120, 46], [218, 108, 37]], { base: 38, turn: .3, root: 40 });
    beside(52, 212);
  } else if (pose === 'up') {
    cuffs([[84, 380], [82, 330], [150, 316], [222, 330], [220, 380]]);
    F([[82, 180, 42], [60, 122, 40], [46, 76, 33]], bare); F([[112, 164, 46], [98, 90, 44], [90, 38, 36]], bare); F([[146, 158, 48], [146, 76, 46], [148, 20, 37]], bare); F([[180, 166, 46], [194, 94, 44], [204, 42, 36]], bare); F([[200, 250, 58], [252, 206, 47], [284, 154, 38]], bare);
    palm([[94, 330], [76, 270], [62, 204], [66, 172], [96, 160], [130, 150], [164, 150], [196, 164], [206, 196], [236, 214], [222, 266], [206, 300], [206, 330]], [[104, 262, 40, 66, 14], [196, 256, 48, 60, 20], [84, 180, 26, 22, 8], [116, 170, 26, 22, 8], [150, 166, 26, 22, 8], [184, 172, 26, 22, 8]]);
    web([[176, 204, .6], [160, 236, 4], [158, 290, .8]], [[80, 214, .8], [130, 214, 4], [190, 194, .8]], [[92, 240, .6], [134, 236, 3], [170, 216, .6]], [[96, 176, .5], [96, 158, 5], [86, 136, 2]], [[130, 170, .5], [129, 150, 5], [122, 124, 2]], [[164, 170, .5], [164, 150, 5], [170, 126, 2]]);
    sleeves([[62, 418], [56, 376], [70, 356, 1], [150, 344], [234, 356, 1], [246, 376], [240, 418]], [[76, 372, .5], [150, 362, 2.4], [228, 372, .5]], 6);
  } else if (pose === 'give') {
    cuffs([[104, 0], [96, 48], [180, 64], [266, 48], [260, 0]]);
    F([[92, 110, 56], [48, 142, 48], [26, 178, 38]], bare); F([[128, 150, 46], [112, 206, 45], [108, 240, 37]], bare); F([[172, 158, 49], [168, 222, 47], [168, 258, 39]], bare); F([[216, 154, 47], [226, 214, 46], [232, 248, 38]], bare); F([[256, 136, 42], [278, 188, 41], [290, 220, 33]], bare);
    palm([[112, 56], [80, 92], [74, 120], [98, 146], [128, 164], [150, 160], [172, 172], [196, 162], [216, 168], [238, 154], [262, 154], [284, 116], [268, 76], [254, 56]], [[118, 104, 40, 40, 14], [250, 104, 38, 48, 14], [128, 150, 26, 20, 9], [172, 156, 26, 20, 9], [216, 152, 26, 20, 9], [256, 138, 24, 20, 9]]);
    web([[150, 70, .6], [152, 104, 4], [120, 142, .8]], [[134, 132, .8], [190, 126, 4], [262, 112, .8]], [[166, 100, .6], [210, 100, 3], [258, 90, .6]], [[150, 144, .5], [150, 162, 5], [142, 182, 2]], [[194, 146, .5], [194, 164, 5], [196, 186, 2]], [[236, 140, .5], [238, 156, 5], [246, 176, 2]]);
    above(72, 292, 180);
  } else {
    cuffs([[86, 0], [78, 40], [160, 56], [248, 40], [242, 0]]);
    F([[232, 90, 56], [262, 150, 47], [238, 206, 37]], bare);
    for (const [x, y, z, k] of [[66, 108, 45, -10], [110, 118, 49, -4], [156, 120, 51, 0], [202, 114, 49, 6]] as const) F([[x, y, z], [x + k, y + 50, z * .98], [x + k * .4, y + 102, z * .8]], { nail: undefined });
    const o: Pt[] = [[92, 44], [52, 86], [44, 122], [66, 134], [88, 130], [110, 144], [134, 138], [156, 146], [180, 138], [204, 142], [230, 118], [244, 88], [234, 44]]; back(o, [[66, 116], [110, 126], [156, 128], [202, 122]]); mark(o);
    web([[88, 112, .5], [88, 134, 5], [82, 176, 3]], [[133, 118, .5], [133, 142, 5], [130, 186, 3]], [[179, 118, .5], [180, 140, 5], [184, 182, 3]]); sinews([[[112, 60, 0], [112, 88, 3], [110, 110, 0]], [[156, 60, 0], [158, 90, 3], [156, 112, 0]], [[196, 60, 0], [200, 86, 3], [202, 106, 0]]]); seams([[[114, 64, 1], [112, 94, 2.4], [110, 120, 1]], [[156, 64, 1], [158, 96, 2.4], [156, 122, 1]], [[196, 62, 1], [200, 92, 2.4], [202, 116, 1]]]); above(54, 274, 160);
  }
}
