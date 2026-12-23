/**
 * The render core at work: a dark desk, a lamp and six things that do not belong to the game. They show every kind of
 * shape and joint, and how a thing is meant to be drawn. docs/engine/render.md explains the calls.
 */
import { installShow } from '../src/render/show.ts';
import { circle, curve, CUTS, ell, fbm, join, noise, P, poly, rect, rng, type Cut, type FormOpts, type Kit, type PlateDef, type Shape } from '../src/render/kit.ts';
import { FONTS } from '../src/render/content.ts';
import { definePlates, defineThings } from '../src/render/registry.ts';
import { develop, frame, snap, type Print, type PrintSize, type Recipe } from '../src/render/snap.ts';
import { Stage, type Picture, type Rect } from '../src/render/stage.ts';
import { makeThing } from '../src/render/things.ts';
import type { Part, ThingDef } from '../src/render/types.ts';
import { paper, type Block, type Doc } from '../src/paper/index.ts';
import { clock } from '../src/core/clock.ts';
import { hooks } from '../src/core/hooks.ts';
import { Input } from '../src/core/input.ts';
import { Spring } from '../src/core/spring.ts';
import { Hold, HELD } from '../src/desk/hold.ts';
import { Lamp } from '../src/desk/lamp.ts';

// ───────────────────────────────────────────────────────────── inks and small tools

const CREAM = '#ead9b4', OCHRE = '#c8963f', STRAW = '#dcb766', BRASS = '#c79b46', PETROL = '#2f5c64', TEAL = '#4c7f84', NIGHT = '#23434b', BROWN = '#7a5638', TAN = '#a9794a', DARK = '#4b3626', STEEL = '#8496a0', LEAD = '#5d6d78';
interface Clip { box: Rect; recipe: Recipe; print: Print; picture: Picture }
const F = { print: 'px "paper-form"', bold: 'px "paper-form-bold"', italic: 'px "paper-form-italic"', caps: 'px "paper-form-caps"', sign: 'px "paper-sign"', hand: 'px "paper-belle-aurore"', pen: 'px "paper-marck-script"' };
const font = (px: number, f: keyof typeof F) => px + F[f];

/** A limb: a tube of changing width around a line of points [x, y, radius]. Joined together they make hands, handles, birds. */
function limb(pts: readonly (readonly [number, number, number])[]): Shape {
  const n = pts.length, l: [number, number][] = [], r: [number, number][] = [];
  const at = (i: number, t: number) => { const p = (j: number) => pts[Math.max(0, Math.min(n - 1, j))]!, [a, b, c, d] = [p(i - 1), p(i), p(i + 1), p(i + 2)]; return [0, 1, 2].map(k => .5 * (2 * b![k]! + (c![k]! - a![k]!) * t + (2 * a![k]! - 5 * b![k]! + 4 * c![k]! - d![k]!) * t * t + (3 * b![k]! - a![k]! - 3 * c![k]! + d![k]!) * t ** 3)) as [number, number, number]; };
  const line: [number, number, number][] = []; for (let i = 0; i < n - 1; i++) for (let k = 0; k < 8; k++) line.push(at(i, k / 8)); line.push(at(n - 1, 0));
  line.forEach(([x, y, w], i) => { const a = line[Math.max(0, i - 1)]!, b = line[Math.min(line.length - 1, i + 1)]!, dx = b[0] - a[0], dy = b[1] - a[1], q = Math.hypot(dx, dy) || 1; l.push([x - dy / q * w, y + dx / q * w]); r.push([x + dy / q * w, y - dx / q * w]); });
  const cap = ([x, y, w]: [number, number, number], from: [number, number]) => { const a0 = Math.atan2(from[1] - y, from[0] - x); return Array.from({ length: 9 }, (_, i): [number, number] => { const a = a0 - (i + 1) / 10 * Math.PI; return [x + Math.cos(a) * w, y + Math.sin(a) * w]; }); };
  return poly([...l, ...cap(line.at(-1)!, l.at(-1)!), ...r.reverse(), ...cap(line[0]!, r.at(-1)!)]);
}
/** Points along a smooth curve, a step apart, with the direction there. For stitches, beads, rope. */
function along(pts: readonly (readonly [number, number])[], step: number, closed = false): { x: number; y: number; a: number }[] {
  const n = pts.length, at = (i: number) => (closed ? pts[(i + n) % n]! : pts[Math.max(0, Math.min(n - 1, i))]!), line: [number, number][] = [];
  for (let i = 0; i < (closed ? n : n - 1); i++) for (let k = 0; k < 24; k++) { const t = k / 24, [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)]; line.push([0, 1].map(q => .5 * (2 * b[q]! + (c[q]! - a[q]!) * t + (2 * a[q]! - 5 * b[q]! + 4 * c[q]! - d[q]!) * t * t + (3 * b[q]! - a[q]! - 3 * c[q]! + d[q]!) * t ** 3)) as [number, number]); } line.push([...at(closed ? 0 : n - 1)] as [number, number]);
  const out: { x: number; y: number; a: number }[] = []; let left = 0; for (let i = 1; i < line.length; i++) { const [x0, y0] = line[i - 1]!, [x1, y1] = line[i]!, l = Math.hypot(x1 - x0, y1 - y0), a = Math.atan2(y1 - y0, x1 - x0) * 180 / Math.PI; while (left <= l) { const t = left / (l || 1); out.push({ x: x0 + (x1 - x0) * t, y: y0 + (y1 - y0) * t, a }); left += step; } left -= l; } return out;
}
const DEG = Math.PI / 180, dash = (x: number, y: number, a: number, l: number) => { const c = Math.cos(a * DEG) * l / 2, s = Math.sin(a * DEG) * l / 2; return `M${x - c} ${y - s}L${x + c} ${y + s}`; };
/** A seam: thread in and out of the cloth, each stitch in its own little dent. */
function stitch(k: Kit, pts: readonly (readonly [number, number])[], o: { step?: number; len?: number; w?: number; ink?: string; up?: number; closed?: boolean } = {}) {
  const { step = 13, len = 8, w = 2.6, ink = STRAW, up = 1.6, closed = false } = o; k.bump(curve(pts, closed), -1.6, 7); for (const s of along(pts, step, closed)) { const d = dash(s.x, s.y, s.a, len); k.ink(d, ink, w); k.bump(d, up, w + 1.4); k.line(dash(s.x + 1, s.y + 2, s.a, len), 1.1, .8); }
}
/** Twisted cord along a line. */
function rope(k: Kit, pts: readonly (readonly [number, number])[], r: number, ink: string, base = 4, closed = false) {
  const c = curve(pts, closed); k.line(c, r * 2 + 4); k.form(c, { ink, cut: 'fur', stroke: r * 2, base, top: base + r * 1.1, bevel: r, ang: 60 });
  for (const s of along(pts, r * .92, closed)) { const d = P(`M${s.x + Math.cos((s.a + 125) * DEG) * r} ${s.y + Math.sin((s.a + 125) * DEG) * r}Q${s.x} ${s.y} ${s.x + Math.cos((s.a - 55) * DEG) * r} ${s.y + Math.sin((s.a - 55) * DEG) * r}`); k.bump(d, -r * .34, r * .5); k.line(d, 1.5, .85); }
}
/** Fine scratches of long use. */
function wear(k: Kit, w: number, h: number, n: number, depth = .7, seed = 5) { const r = rng(seed); for (let i = 0; i < n; i++) { const x = r() * w, y = r() * h, a = (r() - .5) * 2.4, l = 8 + r() * r() * 90; k.scratch(`M${x} ${y}q${Math.cos(a) * l * .5 + r() * 6} ${Math.sin(a) * l * .5} ${Math.cos(a) * l} ${Math.sin(a) * l}`, depth * (.4 + r()), 1.6 + r()); } }

const plates: Record<string, PlateDef<any>> = {}, things: Record<string, ThingDef> = {};

// ───────────────────────────────────────────────────────────── the desk

const KNOTS = [[430, 300, 40], [1690, 905, 54], [2160, 250, 34], [880, 1120, 30]] as const;
/** The grain runs along the boards and gives way around knots. */
const grain = (x: number, y: number) => { let v = y + noise(x * .0022, y * .011) * 46 + noise(x * .008 + 9, y * .03) * 9; for (const [kx, ky, r] of KNOTS) { const dx = (x - kx) / (r * 3.2), dy = (y - ky) / r; v += Math.sign(dy || 1) * r * 1.1 * Math.exp(-(dx * dx + dy * dy) * .55); } return v; };
plates['demo.desk'] = { w: 2560, h: 1240, density: .75, draw(k) {
  const all = rect(0, 0, 2560, 1240), boards = [0, 268, 520, 806, 1050, 1240]; k.form(all, { ink: BROWN, cut: 'wood', top: 0, bevel: 0, prof: 'flat', flow: grain });
  k.rough(all, (x, y) => { const g = grain(x, y); return Math.sin(g * .23) * .5 + Math.sin(g * .071 + 1.3) * .9; }, 4); k.rough(all, (x, y) => (noise(x * .012, y * .5) - .5) * 1.4);
  boards.slice(1, -1).forEach((y, i) => { k.ink(rect(0, y, 2560, (boards[i + 2] ?? 1240) - y), ['rgba(40,24,12,.16)', 'rgba(255,220,160,.06)', 'rgba(40,24,12,.22)', 'rgba(255,220,160,.05)'][i]!); k.bump(`M0 ${y}L2560 ${y + 2}`, -5, 9); k.line(`M0 ${y}L2560 ${y + 2}`, 2.6); });
  for (const [x, y, r] of KNOTS) { k.ink(ell(x, y, r * .9, r * .5, 4), '#5a3d27'); k.form(ell(x, y, r * .8, r * .42, 4), { mode: 'add', top: -2.6, bevel: r * .3 }); k.line(ell(x, y, r * .5, r * .24, 6), 2.4); }
  // a life of cups, ink and penknives
  k.form(circle(620, 1010, 88), { stroke: 9, mode: 'add', top: -.7, bevel: 4 }); k.ink(circle(620, 1010, 88), 'rgba(35,20,10,.42)', 9); k.ink(circle(676, 1030, 86), 'rgba(35,20,10,.22)', 5); k.ink('M1880 1080c30 -14 62 2 66 24c4 20 -30 30 -58 22c-26 -8 -32 -36 -8 -46Z', 'rgba(20,22,40,.8)'); k.ink(circle(1970, 1140, 7), 'rgba(20,22,40,.8)'); k.ink(circle(1846, 1130, 4), 'rgba(20,22,40,.8)');
  wear(k, 2560, 1240, 150, 1.1, 3); k.region('desk', all);
} };
plates['demo.mat'] = { w: 1300, h: 860, density: 1, draw(k) {
  const all = rect(6, 6, 1288, 848, 26), w = 1300, h = 860; k.form(all, { ink: PETROL, cut: 'cloth', base: 2, top: 6, bevel: 8, ang: 90 }); k.grain(rect(20, 20, 1260, 820), 'wool', .8); k.rough(all, (x, y) => (fbm(x * .006, y * .006) - .47) * 9, 8);
  k.form(rect(17, 17, 1266, 826, 18), { mode: 'add', stroke: 3, top: -2, bevel: 2 }); k.ink(rect(20, 20, 1260, 820, 16), STRAW, 1.6);
  for (const [x, y, a] of [[0, 0, 0], [w, 0, 90], [w, h, 180], [0, h, 270]] as const) k.at(x, y, a, () => { const c = P('M6 150L6 32Q6 6 32 6L150 6Q144 44 116 78Q66 134 6 150Z'); k.form(c, { ink: DARK, cut: 'leather', base: 7, top: 13, bevel: 8, ang: 45 }); k.line(c, 2.6); k.grain(c, 'leather', 1.1); stitch(k, [[16, 134], [70, 112], [112, 66], [134, 16]], { ink: STRAW }); });
  k.region('mat', all);
} };

// ───────────────────────────────────────────────────────────── a tobacco tin, and what is in it

const heron = (k: Kit) => { // a night heron on one leg, moon behind
  const body = join(limb([[-86, 74, 5], [-52, 40, 26], [0, 4, 46], [44, -30, 38], [62, -66, 24], [58, -98, 21]]), P('M40 -120Q66 -136 92 -112Q120 -104 166 -92Q120 -86 92 -90Q74 -74 44 -84Z')); k.line(body, 7);
  k.form(body, { ink: CREAM, cut: 'feather', base: 6, top: 24, bevel: 34, ang: 38, flow: 'along' }); const cape = limb([[-92, 78, 4], [-56, 36, 20], [-8, -10, 34], [30, -46, 24], [44, -84, 14], [70, -112, 15]]);
  k.form(cape, { ink: LEAD, cut: 'feather', base: 14, top: 32, bevel: 26, ang: 52 }); k.line(cape, 2.4); for (let i = 0; i < 9; i++) k.scratch(`M${-14 - i * 7} ${-6 + i * 9}q${-20} ${22} ${-36} ${34}`, 2.4, 4);
  k.line('M44 -118Q8 -128 -20 -104M52 -124Q20 -142 -8 -132', 3.4); k.white('M44 -119Q12 -126 -14 -106', 1.4); k.white(circle(84, -106, 6)); k.solid(circle(85, -106, 3.4)); k.solid('M96 -101L166 -93L112 -92Z');
  k.form('M8 44L14 128M34 34L30 78L12 92', { ink: OCHRE, stroke: 7, base: 4, top: 9, bevel: 3 }); k.line('M8 44L14 128M34 34L30 78L12 92', 2); k.line('M14 128l-20 8M14 128l22 6M14 128l4 12', 4);
};
const TIN = { w: 438, h: 308, r: 46 };
plates['demo.tin.lid'] = { w: 438, h: 308, draw(k) {
  const { w, h, r } = TIN, all = rect(0, 0, w, h, r), oval = ell(w / 2, 150, 118, 92); k.form(all, { ink: OCHRE, cut: 'enamel', base: 0, top: 7, bevel: 16, ang: 8, gloss: .5 });
  const frame = rect(17, 17, w - 34, h - 34, 32); k.form(frame, { ink: NIGHT, cut: 'enamel', stroke: 7, base: 7, top: 10, bevel: 3, gloss: .7 }); k.line(rect(22, 22, w - 44, h - 44, 28), 1.6); k.line(rect(12.5, 12.5, w - 25, h - 25, 35), 1.6);
  for (const s of along([[60, 30], [219, 29], [378, 30], [408, 60], [409, 154], [408, 248], [378, 278], [219, 279], [60, 278], [30, 248], [29, 154], [30, 60]], 17.4, true)) { k.ink(circle(s.x, s.y, 3), NIGHT); k.bump(circle(s.x, s.y, 1.5), 2, 5); }
  // the picture: moonlight over a reed bed
  k.form(oval, { ink: NIGHT, cut: 'air', base: 7, top: 8, bevel: 3, ang: 0, gloss: .3 }); k.within(oval, () => {
    k.ink(circle(258, 112, 44), STRAW); k.form(circle(258, 112, 44), { mode: 'add', top: 3, bevel: 20 }); k.line(circle(258, 112, 44), 2); k.form(rect(90, 196, 260, 60), { ink: TEAL, cut: 'water', base: 7, top: 8, bevel: 2, ang: 0 }); for (let i = 0; i < 9; i++) k.white(`M${236 + (i % 3) * 7 - i * 2} ${203 + i * 5}h${40 - i * 3}`, 2);
    k.at(196, 162, 0, () => heron(k), .56); const r2 = rng(12); for (let i = 0; i < 26; i++) { const x = 108 + r2() * 222, y = 250, t = (r2() - .5) * 30, hgt = 46 + r2() * 58; if (Math.abs(x - 196) < 30) continue; k.line(`M${x} ${y}Q${x + t * .2} ${y - hgt * .6} ${x + t} ${y - hgt}`, 3.2); if (i % 3 === 0) k.form(limb([[x + t, y - hgt - 18, 4], [x + t * .9, y - hgt, 4.6]]), { ink: BROWN, base: 9, top: 14, bevel: 4 }); }
  }); k.form(oval, { ink: CREAM, cut: 'enamel', stroke: 6, base: 8, top: 13, bevel: 3 }); k.line(ell(w / 2, 150, 122, 96), 1.8).line(ell(w / 2, 150, 114, 88), 1.8);
  // lettering on a ribbon
  const band = P('M52 226Q219 268 386 226L386 266Q219 306 52 266Z'); k.line(band, 6); k.form(band, { ink: CREAM, cut: 'enamel', base: 11, top: 15, bevel: 5, gloss: .4 }); k.line(band, 2.4); k.form('M52 226L30 214L42 244L28 262L52 266Z', { ink: STRAW, base: 7, top: 10, bevel: 3 }); k.form('M386 226L408 214L396 244L410 262L386 266Z', { ink: STRAW, base: 7, top: 10, bevel: 3 }); k.line('M52 226L30 214L42 244L28 262L52 266M386 226L408 214L396 244L410 262L386 266', 2.4);
  const name = 'NIGHT HERON'; [...name].forEach((c, i) => { const u = (i - (name.length - 1) / 2) / name.length, x = 219 + u * 300; k.text(c, x, 268 - u * u * 4 * 23 + 4, font(31, 'sign'), { align: 'center', rot: -u * 25 }); });
  for (const [t, x] of [['NAVY', 78], ['CUT', 360]] as const) k.text(t, x, 66, font(24, 'caps'), { align: 'center', track: 1.5 });
  // use has rubbed the corners down to the metal
  const rub = rng(8); for (const [x, y] of [[34, 20], [404, 292], [418, 30], [14, 270], [230, 303]] as const) for (let i = 0; i < 9; i++) { const q = ell(x + (rub() - .5) * 46, y + (rub() - .5) * 26, 2 + rub() * 9, 1 + rub() * 4, rub() * 180); k.form(q, { ink: STEEL, cut: 'metal', mode: 'over', base: 5, top: 5.5, bevel: 1, gloss: .8 }); }
  wear(k, w, h, 34, .8, 21); k.form(ell(330, 92, 44, 30, 20), { mode: 'add', top: -5, bevel: 30 });
  k.region('lid', all).region('border', frame, 4).region('picture', oval).region('ribbon', band).region('dent', ell(330, 92, 26, 18));
} };
/** The way round, 62 deep: a printed band. */
const tinWall = (h: number): PlateDef => ({ w: 1384, h, draw(k) { const all = rect(0, 0, 1384, h); k.form(all, { ink: OCHRE, cut: 'enamel', top: 0, bevel: 0, ang: 0, gloss: .5 }); k.ink(rect(0, 5, 1384, 4), NIGHT); k.ink(rect(0, h - 9, 1384, 4), NIGHT); if (h > 40) for (let i = 0; i < 9; i++) k.text(i % 2 ? '✦ ✦ ✦' : 'NIGHT HERON', 60 + i * 154, h / 2 + 8, font(20, 'caps'), { align: 'center', track: 3 }); wear(k, 1384, h, 40, .8, 4); k.region('side', all); } });
plates['demo.tin.wall'] = tinWall(62); plates['demo.tin.lidwall'] = tinWall(30);
plates['demo.tin.floor'] = { w: 422, h: 292, draw(k) {
  const all = rect(0, 0, 422, 292, 40); k.form(all, { ink: STEEL, cut: 'metal', top: 0, bevel: 0, ang: 4, gloss: .5 }); k.grain(all, 'brushed', .5, 4); k.form(rect(12, 12, 398, 268, 32), { mode: 'add', stroke: 5, top: -2, bevel: 3 });
  // crumbs of tobacco in the corners
  const r = rng(31); for (let i = 0; i < 330; i++) { const c = i % 3, x = c === 0 ? 30 + r() * r() * 170 : c === 1 ? 392 - r() * r() * 200 : r() * 422, y = c === 2 ? 282 - r() * r() * 60 : 270 - r() * r() * 190, a = r() * 180, l = 6 + r() * 15; const d = P(`M${x} ${y}q${Math.cos(a) * l * .5 + 3} ${Math.sin(a) * l * .5 - 3} ${Math.cos(a) * l} ${Math.sin(a) * l}`); k.line(d, 4.4, .9); k.form(d, { ink: [TAN, BROWN, OCHRE, DARK][i % 4]!, stroke: 3, base: 3, top: 6 + r() * 3, bevel: 1.5, cut: 'fur' }); }
  k.region('inside', all).region('crumbs', 'M0 150L120 200L220 250L300 200L422 160L422 292L0 292Z');
} };
/** Inside of the lid: a name, and somebody who did not want it to be read. Seen upright when the lid is open. The switch is for the check: what does the name itself change in the picture? */
plates['demo.tin.name'] = { w: 430, h: 300, flags: ['scratched'], draw(k, v) {
  k.rotate(180, 215, 150); const all = rect(0, 0, 430, 300, 42); k.form(all, { ink: STEEL, cut: 'metal', top: 0, bevel: 0, ang: 0, gloss: .4 }); k.form(rect(14, 14, 402, 272, 32), { mode: 'add', stroke: 5, top: 2, bevel: 3 }); k.grain(all, 'brushed', .3, 0);
  k.text('NIGHT HERON', 215, 70, font(25, 'caps'), { align: 'center', track: 4 }); k.text('Keep the lid shut and the pipe lit.', 215, 100, font(20, 'italic'), { align: 'center' }); k.line('M120 118H310', 1.6);
  // a name scratched with a nail
  if (v.scratched) k.scratch('M78 158L76 201M79 159L104 156M77 178L98 176M76 201L104 199M118 199l1 1M136 201L141 157L156 184L172 156L178 200M192 200L207 157L223 199M198 184L218 183M236 200L235 158Q262 154 260 169Q257 181 236 181L262 200M276 157L277 200L300 198M326 157Q308 160 310 180Q313 202 330 200Q347 196 344 175Q341 156 326 157M355 158L365 199L375 172L387 199L394 156', 2.6, 9); const r = rng(77); for (let i = 0; i < 26; i++) { const x = 74 + i * 11 + r() * 8, y = 146 + r() * 10; k.scratch(`M${x} ${y}l${14 + r() * 20} ${46 + r() * 10}`, .4 + r() * .4, 1.6); } for (let i = 0; i < 7; i++) k.scratch(`M${70 + r() * 20} ${152 + i * 7 + r() * 5}q140 ${r() * 14 - 7} ${300 + r() * 24} ${r() * 12 - 6}`, .4 + r() * .4, 1.6);
  k.text('two ounces net', 215, 252, font(19, 'italic'), { align: 'center' }); wear(k, 430, 300, 26, .5, 9); k.region('lid.inside', all).region('scratches', rect(66, 142, 300, 66)).region('print', rect(80, 46, 270, 62)).region('weight', rect(140, 232, 150, 28));
} };
plates['demo.tin.back'] = { w: 430, h: 300, draw(k) { const all = rect(0, 0, 430, 300, 44); k.form(all, { ink: STEEL, cut: 'metal', base: 0, top: 6, bevel: 12, ang: 0, gloss: .6 }); k.form(rect(20, 20, 390, 260, 30), { mode: 'add', stroke: 6, top: -3, bevel: 3 }); k.grain(all, 'brushed', .6, 0); for (const [t, y, z] of [['HARBOUR', 118, 34], ['TOBACCO WORKS', 156, 29], ['B 204', 200, 34]] as const) k.engrave(t, 215, y, font(z, 'bold'), 3.6, { align: 'center', track: 2, bevel: 3 }); wear(k, 430, 300, 80, 1.1, 14); const r = rng(3); for (let i = 0; i < 26; i++) k.form(circle(r() * 430, i % 2 ? 8 + r() * 30 : 292 - r() * 30, 2 + r() * 7), { ink: BROWN, cut: 'stone', base: 5, top: 7, bevel: 3 }); k.region('bottom', all).region('stamp', rect(70, 86, 290, 122)); } };
things['demo.tin'] = {
  mat: 'tin', weight: .45, rest: .82, flags: { scratched: true },
  parts: [
    { id: 'tray', geo: { kind: 'shell', w: 430, h: 300, d: 62, outline: { r: 44 }, wall: 4, bevel: 7 }, skin: { wall: 'demo.tin.wall', floor: 'demo.tin.floor', back: 'demo.tin.back', all: { ink: STEEL, cut: 'metal', ang: 0 } }, region: 'edge' },
    { id: 'lid', at: [0, 0, 20], rot: [0, 180, 0], geo: { kind: 'shell', w: 438, h: 308, d: 30, outline: { r: 47 }, wall: 4, bevel: 8 }, skin: { back: 'demo.tin.lid', wall: 'demo.tin.lidwall', floor: 'demo.tin.name', all: { ink: STEEL, cut: 'metal', ang: 0 } }, region: 'edge', joint: { type: 'hinge', at: [0, -154, 13], axis: 'x', to: -146 } },
  ],
  moves: { lid: { ms: 300, sound: 'tin.lid' } }, slots: [{ id: 'inside', part: 'tray', at: [-6, 4, -23], rot: [0, 0, -84], holds: 'demo.card', out: [0, 0, 90], when: 'lid' }],
};

const TREFOIL = Array.from({ length: 36 }, (_, i): [number, number] => { const t = i / 36 * Math.PI * 2; return [95 + (Math.sin(t) + 2 * Math.sin(2 * t)) * 22, 138 + (Math.cos(t) - 2 * Math.cos(2 * t)) * 22]; });
plates['demo.card.front'] = { w: 190, h: 290, draw(k) {
  const all = rect(0, 0, 190, 290, 7), sea = rect(14, 14, 162, 214); k.form(all, { ink: CREAM, cut: 'paper', top: 0, bevel: 0 }); k.form(sea, { ink: TEAL, cut: 'air', top: 0, bevel: 0, ang: 0 }); k.line(sea, 3).line(rect(9, 9, 172, 224), 1.4);
  k.within(sea, () => { k.form('M14 178Q60 168 95 178T176 176V228H14Z', { ink: NIGHT, cut: 'water', top: 0, bevel: 0 }); for (let i = 0; i < 4; i++) k.white(`M${26 + i * 40} ${194 + (i % 2) * 14}q10 -6 20 0t20 0`, 1.6); });
  rope(k, TREFOIL, 9, STRAW, 5, true); for (const m of [4, 16, 28]) { const p = Array.from({ length: 7 }, (_, i) => TREFOIL[(m - 3 + i + 36) % 36]!); k.line(curve(p.slice(1, 6)), 23); k.form(curve(p), { ink: STRAW, cut: 'fur', stroke: 18, base: 12, top: 21, bevel: 9, ang: 60 }); for (const s of along(p, 8.3)) { const d = P(`M${s.x + Math.cos((s.a + 125) * DEG) * 9} ${s.y + Math.sin((s.a + 125) * DEG) * 9}Q${s.x} ${s.y} ${s.x + Math.cos((s.a - 55) * DEG) * 9} ${s.y + Math.sin((s.a - 55) * DEG) * 9}`); k.bump(d, -3, 4.5); k.line(d, 1.5, .85); } }
  k.text('TREFOIL', 95, 256, font(24, 'sign'), { align: 'center', track: 2 }); k.text('No. 7', 95, 277, font(17, 'italic'), { align: 'center' }); k.region('card', all).region('knot', circle(95, 132, 66)).region('title', rect(40, 236, 110, 46));
} };
plates['demo.card.back'] = { w: 190, h: 290, draw(k) {
  const all = rect(0, 0, 190, 290, 7); k.form(all, { ink: CREAM, cut: 'paper', top: 0, bevel: 0 }); k.line(rect(10, 10, 170, 270), 1.6).line(rect(14, 14, 162, 262), .8); k.text('NIGHT HERON', 95, 42, font(18, 'caps'), { align: 'center', track: 1 }); k.text('A SERIES OF 25', 95, 60, font(12.5, 'caps'), { align: 'center' }); k.line('M50 70H140', 1.2); k.text('No. 7', 95, 94, font(19, 'bold'), { align: 'center' });
  ['The trefoil is the simplest', 'knot that has no ends. Tie', 'an overhand knot, splice the', 'cord, and it can never again', 'be undone, which is why it', 'is given at weddings and', 'cursed at in fishing boats.'].forEach((t, i) => k.text(t, 95, 122 + i * 18, font(12.6, 'print'), { align: 'center' })); k.line('M50 246H140', 1.2); k.text('Harbour Tobacco Works', 95, 265, font(13, 'italic'), { align: 'center' }); k.region('card', all).region('text', rect(20, 104, 150, 132)).region('maker', rect(20, 250, 150, 22));
} };
things['demo.card'] = { mat: 'card', weight: .05, rest: 1, parts: [{ id: 'card', geo: { kind: 'sheet', w: 190, h: 290, thick: 1.6 }, skin: { front: 'demo.card.front', back: 'demo.card.back' } }] };

// ───────────────────────────────────────────────────────────── a leather glove

const FINGERS = [[[112, 345, 33], [86, 245, 30], [70, 168, 26]], [[160, 325, 36], [146, 195, 34], [137, 102, 29]], [[214, 318, 37], [212, 172, 35], [210, 66, 30]], [[268, 330, 36], [281, 200, 34], [288, 112, 29]]] as const, THUMB = [[262, 474, 46], [330, 392, 40], [366, 296, 32]] as const;
const HAND = join(...FINGERS.map(f => limb(f)), limb(THUMB), curve([[78, 430], [100, 510], [94, 604], [304, 604], [296, 512], [316, 430], [305, 340], [264, 306], [120, 318], [80, 335]], true));
function glove(k: Kit, palm: boolean) {
  k.form(HAND, { ink: BROWN, cut: 'leather', base: 5, top: 26, bevel: 36, edge: 8, flow: (x, y) => y * .97 + Math.sin(x * .016 + 1.2) * 14 }); k.grain(HAND, 'leather', .9); // round the fingers, not along them: so one sees that they are round
  for (const f of FINGERS) { const [a, b, c] = f; k.within(HAND, () => { k.bump(curve([[a[0], a[1] + 30], [b[0], b[1]], [c[0], c[1]]]), 5, 34); }); }
  k.within(HAND, () => { k.bump(curve(THUMB.map(p => [p[0], p[1]] as const)), 7, 44); k.swell(ell(200, 420, 90, 80), palm ? -5 : 6, 60); });
  // where finger meets finger
  for (const [x, y, l] of [[126, 316, 34], [186, 304, 38], [242, 308, 36]] as const) { k.scratch(`M${x} ${y}q-3 ${l * .5} 2 ${l}`, 7, 13); k.line(`M${x} ${y - 6}q-3 ${l * .5} 2 ${l * .8}`, 3.4); }
  if (palm) {
    k.scratch('M300 372C262 400 236 456 246 530', 6, 14); k.scratch('M96 400C150 376 220 372 292 352', 4, 12); k.scratch('M100 440C150 420 210 428 246 452', 3.4, 11);
    // slit at the wrist, held by a brass stud
    const slit = P('M196 604L200 520Q202 508 206 520L212 604Z'); k.form(slit, { ink: STRAW, cut: 'cloth', base: 3, top: 4, bevel: 2 }); k.line('M196 604L200 520Q202 508 206 520L212 604', 4); k.form(rect(168, 540, 76, 30, 13), { ink: DARK, cut: 'leather', base: 24, top: 31, bevel: 7, ang: 0 }); k.line(rect(168, 540, 76, 30, 13), 3); k.form(circle(228, 555, 10), { ink: BRASS, cut: 'metal', base: 32, top: 40, bevel: 9, flow: 'round' }); k.line(circle(228, 555, 10), 2.4); k.region('stud', circle(228, 555, 13));
    for (const [x, y, a] of [[88, 236, 14], [146, 186, 4], [212, 164, 0], [282, 192, -7]] as const) for (const d of [-26, 26]) k.scratch(dash(x, y + d * 1.6, a, 44), 3.4, 9);
    k.ink(ell(210, 74, 17, 20), 'rgba(20,22,44,.62)'); k.ink(ell(284, 122, 15, 20, 8), 'rgba(20,22,44,.5)'); k.region('ink.stains', join(ell(210, 74, 22, 26), ell(284, 122, 20, 26)));
  } else {
    for (const [x, y, x2, y2] of [[140, 356, 150, 470], [196, 346, 196, 474], [252, 354, 240, 470]] as const) { k.bump(curve([[x, y], [(x + x2) / 2 + 2, (y + y2) / 2], [x2, y2]]), 6, 11); stitch(k, [[x + 7, y + 4], [(x + x2) / 2 + 9, (y + y2) / 2], [x2 + 5, y2]], { step: 11, len: 6, w: 2 }); k.line(curve([[x - 5, y + 2], [(x + x2) / 2 - 4, (y + y2) / 2], [x2 - 4, y2]]), 2); }
    for (const [x, y, a] of [[88, 240, 14], [146, 192, 4], [212, 170, 0], [282, 196, -7]] as const) for (const d of [-7, 0, 7]) k.scratch(`${dash(x, y + d, a, 40 - Math.abs(d) * 2)}`, 2.6, 5);
    k.scratch('M306 384q20 -4 38 12M300 396q20 0 34 16', 3, 6);
  }
  // cuff: a turned hem with a double seam
  const hem = P('M90 566Q200 578 306 566L306 606L92 606Z'); k.within(HAND, () => { k.form(hem, { ink: DARK, cut: 'leather', base: 20, top: 30, bevel: 10, ang: 0 }); k.line('M88 566Q200 578 308 566', 3); }); if (!palm) { stitch(k, [[98, 577], [200, 588], [298, 577]], { step: 12, len: 7 }); stitch(k, [[100, 556], [200, 567], [300, 556]], { step: 12, len: 7, w: 2.2 }); }
  for (const f of FINGERS) { const [a, b, c] = f; stitch(k, [[a[0] + a[2] - 7, a[1] - 40], [b[0] + b[2] - 6, b[1]], [c[0] + c[2] - 7, c[1]]], { step: 10, len: 5.5, w: 1.8, up: 1.2 }); }
  k.region('back', HAND).region('fingers', join(...FINGERS.map(f => limb(f))), 0).region('thumb', limb(THUMB)).region('cuff', hem).region('wrist', rect(90, 500, 215, 66)); if (palm) { k.region('stud', circle(228, 555, 13)).region('ink.stains', join(ell(210, 74, 22, 26), ell(284, 122, 20, 26))); }
}
plates['demo.glove.back'] = { w: 420, h: 620, draw: k => glove(k, false) };
plates['demo.glove.palm'] = { w: 420, h: 620, draw: k => { k.transform(-1, 0, 0, 1, 420, 0); glove(k, true); } };
things['demo.glove'] = { mat: 'leather', weight: .25, rest: .5, parts: [{ id: 'glove', geo: { kind: 'relief' }, skin: { front: 'demo.glove.back', back: 'demo.glove.palm' }, region: 'edge' }] };

// ───────────────────────────────────────────────────────────── a ring with something to say

const RING = { r: 122, w: 78, thick: 13 };
plates['demo.ring.outer'] = { w: 848, h: 78, density: 3, draw(k) {
  const all = rect(0, 0, 848, 78); k.form(all, { ink: OCHRE, cut: 'metal', top: 0, bevel: 0, ang: 0 }); for (const y of [9, 69]) { for (let x = 5.3; x < 848; x += 10.6) k.form(circle(x, y, 4.2), { mode: 'add', top: 3, bevel: 4 }); k.scratch(`M0 ${y < 40 ? 16 : 62}H848`, 2.6, 4); k.line(`M0 ${y < 40 ? 16 : 62}H848`, 1.4); }
  // laurel all the way round on black enamel: 32 pairs, so that it closes
  const ground = rect(0, 19, 848, 40); k.form(ground, { mode: 'add', top: -2, bevel: 2 }); k.solid(ground);
  k.form('M0 39H848', { ink: OCHRE, cut: 'metal', stroke: 3, base: 1, top: 3, bevel: 1.5, ang: 0 });
  for (let i = 0; i < 32; i++) for (const up of [-1, 1]) k.at(13 + i * 26.5, 39, up < 0 ? 58 : 122, () => { const l = P('M0 -1C-7 -8 -7 -19 0 -27C7 -19 7 -8 0 -1Z'); k.form(l, { ink: OCHRE, cut: 'metal', base: 1, top: 5, bevel: 5, ang: 90, gloss: .8 }); k.line('M0 -5V-21', 1.3); });
  wear(k, 848, 78, 50, .6, 4); k.region('laurel', all).region('beads', join(rect(0, 0, 848, 16), rect(0, 62, 848, 16)));
} };
plates['demo.ring.inner'] = { w: 767, h: 78, density: 3, draw(k) {
  const all = rect(0, 0, 767, 78); k.form(all, { ink: OCHRE, cut: 'metal', top: 0, bevel: 0, ang: 0, gloss: .45 }); k.grain(all, 'brushed', .35); const word = (t: string, x: number, f: keyof typeof F, z: number, y = 51) => k.engrave(t, x, y, font(z, f), 2.4, { align: 'center', fill: .82, bevel: 2 });
  word('A. M. to J. H.', 383, 'italic', 42, 53); word('4 June', 590, 'italic', 38, 52); word('ever', 176, 'italic', 38, 52); for (const [i, x] of [30, 62, 94].entries()) { k.form(rect(x - 11, 27, 22, 24, i === 1 ? 11 : 4), { mode: 'add', top: -2.4, bevel: 2 }); k.line(rect(x - 11, 27, 22, 24, i === 1 ? 11 : 4), 1.6); k.text(['✶', '18', 'h'][i]!, x, 46, font(17, 'bold'), { align: 'center' }); }
  wear(k, 767, 78, 26, .5, 6); k.region('inside', all).region('names', rect(250, 14, 266, 52)).region('date', rect(528, 16, 124, 50)).region('ever', rect(130, 18, 92, 48)).region('hallmark', rect(14, 22, 98, 34));
} };
things['demo.ring'] = { mat: 'gold', weight: .15, rest: .55, lies: { pitch: 34 }, parts: [{ id: 'band', geo: { kind: 'ring', ...RING }, skin: { outer: 'demo.ring.outer', inner: 'demo.ring.inner', all: { ink: OCHRE, cut: 'metal', ang: 0 } }, region: 'edge' }], sides: [{ id: 'inside', yaw: 0, pitch: 24, round: true }, { id: 'round', yaw: 0, pitch: 0, round: true }, { id: 'through', yaw: 0, pitch: 90 }, { id: 'below', yaw: 0, pitch: -24, round: true }] };

// ───────────────────────────────────────────────────────────── a letter, folded in three

const SHEET = { w: 500, h: 690 };
const page = (k: Kit) => { const all = rect(0, 0, SHEET.w, SHEET.h); k.form(all, { ink: CREAM, cut: 'paper', top: 0, bevel: 0 }); k.rough(all, (x, y) => (fbm(x * .012, y * .012) - .47) * 5 + (noise(x * .5, y * .5) - .5) * .25); for (const y of [230, 460]) { k.bump(`M0 ${y}H${SHEET.w}`, 1.2, 7); k.ink(`M0 ${y}H${SHEET.w}`, 'rgba(90,60,25,.16)', 5); } return all; };
plates['demo.letter.front'] = { w: 500, h: 690, density: 3, draw(k) {
  const all = page(k), pen = (t: string, x: number, y: number, z = 30, i = 0) => k.text(t, x, y, font(z, 'hand'), { rot: -.5 + (i % 3) * .35, a: .94 }); k.text('Orchard House', 456, 52, font(19, 'caps'), { align: 'right', track: 1 }); k.text('Little Marl', 456, 74, font(17, 'italic'), { align: 'right' }); k.line('M300 86H456', 1);
  pen('Dear Toby,', 46, 134, 36); ['the heron is back. He stands in', 'the shallows as if somebody had', 'forgotten him there, and does not', 'look at us. Your tin is safe, the', 'moth has been at your glove, and', 'the bell has been put where the', 'cat cannot ring it.', 'Come before the ice does.'].forEach((t, i) => pen(t, i === 0 ? 74 : 46, 184 + i * 45 + (i > 6 ? 8 : 0), 30, i)); pen('Yours, A.', 296, 596, 36);
  k.line(curve([[300, 612], [350, 606], [430, 618], [452, 604]]), 1.8); k.ink('M96 588c14 -10 34 -4 34 10c0 16 -22 20 -34 12c-10 -6 -10 -16 0 -22Z', 'rgba(24,26,46,.86)'); k.ink(circle(140, 616, 3.6), 'rgba(24,26,46,.86)'); k.ink(circle(84, 622, 2.4), 'rgba(24,26,46,.86)');
  k.region('paper', all).region('head', rect(296, 30, 166, 60)).region('greeting', rect(40, 98, 170, 50)).region('text', rect(40, 152, 430, 356)).region('last.line', rect(40, 508, 330, 48)).region('signature', rect(284, 560, 178, 62)).region('blot', circle(112, 602, 36));
} };
plates['demo.letter.back'] = { w: 500, h: 690, density: 3, draw(k) {
  const all = page(k); k.rotate(180, 250, 345); // lies on the front, head down, when the letter is folded
  k.text('Mr Tobias Wren', 250, 556, font(43, 'hand'), { align: 'center', rot: -1, a: .94 }); k.text('by hand', 252, 606, font(33, 'hand'), { align: 'center', rot: -1.5, a: .94 }); k.line('M206 616Q250 610 298 614', 1.8); k.region('paper', all).region('address', rect(110, 514, 280, 112));
} };
things['demo.letter'] = { mat: 'paper', weight: .05, rest: .62, parts: [{ id: 'sheet', geo: { kind: 'sheet', w: 500, h: 690, thick: 1.4, folds: [{ y: 115, turn: 'bottom', open: 9 }, { y: -115, turn: 'top', open: 11 }] }, skin: { front: 'demo.letter.front', back: 'demo.letter.back' }, joint: { type: 'fold', move: 'letter' } }], moves: { letter: { sound: 'paper.unfold' } } };

// ───────────────────────────────────────────────────────────── a hand bell

plates['demo.bell.outer'] = { w: 804, h: 262, density: 3, draw(k) {
  const all = rect(0, 0, 804, 262); k.form(all, { ink: BRASS, cut: 'metal', top: 0, bevel: 0, ang: 0 }); for (const [y, d] of [[60, 4], [70, 3], [152, 3], [160, 5], [226, 4]] as const) { k.bump(`M0 ${y}H804`, d, 7); k.line(`M0 ${y + 4}H804`, 2.2); }
  const words = 'I CALL THE LATE AND WAKE THE LAZY  ✦  '; k.engrave(words + words, 402, 206, font(26, 'caps'), 2.2, { align: 'center', fill: .85, track: 3.3 });
  wear(k, 804, 262, 60, .8, 12); k.form(ell(300, 232, 26, 14, 12), { mode: 'add', top: -5, bevel: 12 }); k.region('bell', all).region('waist', rect(0, 80, 804, 64)).region('writing', rect(0, 180, 804, 40)).region('rim', rect(0, 226, 804, 36)).region('dent', ell(300, 232, 22, 14));
} };
plates['demo.bell.inner'] = { w: 804, h: 262, draw(k) { const all = rect(0, 0, 804, 262); k.form(all, { ink: BRASS, cut: 'metal', top: 0, bevel: 0, ang: 0, gloss: .3 }); k.grain(all, 'hammered', 1.2); for (const x of [160, 560]) { k.form(ell(x, 214, 40, 15), { mode: 'add', top: -3, bevel: 12 }); k.ink(ell(x, 214, 36, 12), STRAW); } k.region('inside', all).region('worn.spots', join(ell(160, 214, 46, 20), ell(560, 214, 46, 20))); } };
plates['demo.bell.handle'] = { w: 176, h: 206, draw(k) { const all = rect(0, 0, 176, 206); k.form(all, { ink: DARK, cut: 'wood', top: 0, bevel: 0, ang: 90, gloss: .5 }); k.grain(all, 'wood', .8, 90); for (const y of [104, 112, 150]) { k.scratch(`M0 ${y}H176`, 3, 4); k.line(`M0 ${y}H176`, 1.8); } wear(k, 176, 206, 14, .8, 2); k.region('handle', all); } };
const PLAIN = { brass: { ink: BRASS, cut: 'metal' as const, ang: 0 }, iron: { ink: LEAD, cut: 'metal' as const, ang: 0 } };
things['demo.bell'] = {
  mat: 'brass', weight: .5, rest: .72, lies: { pitch: 22 }, sides: [{ id: 'front', yaw: 0, pitch: 8, round: true }, { id: 'below', yaw: 0, pitch: -58, round: true }, { id: 'top', yaw: 0, pitch: 62, round: true }],
  parts: [{ id: 'all', joint: { type: 'hinge', at: [0, -190, 0], axis: 'z', to: 13, move: 'ring' }, parts: [
    { id: 'body', at: [0, 44, 0], geo: { kind: 'lathe', profile: [[18, -66], [44, -58], [62, -30], [70, 20], [80, 74], [104, 118], [127, 142, 1], [125, 152]], wall: 7 }, skin: { outer: 'demo.bell.outer', inner: 'demo.bell.inner', all: PLAIN.brass }, region: 'rim', parts: [
      { id: 'clapper', geo: { kind: 'lathe', profile: [[4, -52], [4, 62], [15, 80], [21, 102], [15, 122], [0, 130]] }, skin: { all: { ...PLAIN.iron, gloss: .5 } }, region: 'clapper', joint: { type: 'hinge', at: [0, -52, 0], axis: 'z', to: -30, move: 'ring' } }] },
    { id: 'handle', at: [0, 44, 0], geo: { kind: 'lathe', profile: [[0, -256], [15, -252], [26, -228], [23, -200], [15, -172], [18, -132], [28, -104], [22, -84, 1], [27, -80], [27, -66]] }, skin: { all: 'demo.bell.handle' } }] }],
  moves: { ring: { ms: 900, back: true, sound: 'bell.hand' } },
};

// ───────────────────────────────────────────────────────────── a felt pouch with a key in it

const FELT = '#6b7f96', INKY = '#1f2c44', BAG = P('M20 26Q20 10 36 10H294Q310 10 310 26V326Q310 388 248 388H82Q20 388 20 326Z'), FLAP = P('M10 6H320V74Q320 104 268 120L186 158Q165 168 144 158L62 120Q10 104 10 74Z');
const felt = (k: Kit, s: Shape, ink = FELT) => { k.form(s, { ink, cut: 'cloth', base: 3, top: 9, bevel: 10, ang: 96 }); k.grain(s, 'wool', .8); k.line(s, 5); };
const dots = (k: Kit, rows: number) => { for (let y = 0; y < rows; y++) for (let x = 0; x < 11; x++) k.ink(circle(36 + x * 27 + (y % 2) * 13.5, 24 + y * 27, 3.4), OCHRE); };
/** Satin stitch: threads side by side across a leaf or a wing. */
const satin = (k: Kit, s: Shape, ink: string, ang: number) => { k.line(s, 3); k.form(s, { ink, cut: 'feather', base: 9, top: 14, bevel: 5, ang }); };
plates['demo.pouch.front'] = { w: 330, h: 400, draw(k) {
  const s = P('M20 116Q165 136 310 116V326Q310 388 248 388H82Q20 388 20 326Z'); felt(k, s); k.within(s, () => { k.swell(ell(165, 280, 120, 90), 9, 80); }); const hem = P('M20 116Q165 136 310 116V136Q165 156 20 136Z'); k.form(hem, { ink: INKY, cut: 'cloth', base: 9, top: 14, bevel: 6, ang: 0 }); k.line('M20 137Q165 157 310 137', 2.2);
  stitch(k, [[32, 150], [31, 322], [44, 360], [84, 377], [246, 377], [286, 360], [299, 322], [298, 150]], { step: 14, len: 9 });
  k.at(164, 268, -24, () => { // a swallow, in satin stitch
    satin(k, P('M-30 0C-62 -16 -96 -20 -132 -10C-100 -6 -68 6 -34 12Z'), INKY, 8); satin(k, P('M-32 8C-58 20 -82 40 -100 66C-72 50 -48 34 -24 18Z'), INKY, -34);
    satin(k, P('M-6 -8C-22 -46 -18 -88 6 -128C16 -92 30 -52 34 -14C22 -2 6 0 -6 -8Z'), INKY, 74); satin(k, P('M22 4C24 44 6 84 -36 112C-32 76 -26 40 -10 8C2 0 14 -2 22 4Z'), INKY, 106);
    satin(k, P('M-38 6C-22 -12 14 -22 40 -18C58 -14 62 4 48 14C24 26 -12 22 -38 6Z'), CREAM, 6); satin(k, P('M-38 6C-22 -12 14 -22 40 -18C58 -16 62 -6 60 0C36 -8 -4 -6 -38 6Z'), INKY, 12); satin(k, P('M46 -2C56 -4 62 0 58 8C52 14 40 14 36 8C38 2 42 -1 46 -2Z'), OCHRE, 70);
    k.solid('M59 -8L76 -3L59 1Z'); k.white(circle(47, -9, 3)); k.solid(circle(47.6, -9, 1.5));
  });
  for (const [x, y, r] of [[72, 194, 0], [262, 344, 40], [76, 344, 80]] as const) k.at(x, y, r, () => { for (let i = 0; i < 5; i++) k.at(0, 0, i * 72, () => satin(k, P('M0 -4C-8 -10 -8 -20 0 -24C8 -20 8 -10 0 -4Z'), STRAW, 0)); k.form(circle(0, 0, 4.4), { ink: BROWN, base: 12, top: 17, bevel: 4 }); });
  k.region('front', s).region('hem', hem).region('swallow', ell(158, 268, 118, 96, -24)).region('flowers', join(circle(72, 194, 28), circle(262, 344, 28), circle(76, 344, 28)));
} };
plates['demo.pouch.back'] = { w: 330, h: 400, draw(k) { felt(k, BAG); k.within(BAG, () => { k.swell(ell(165, 260, 120, 110), 8, 90); }); stitch(k, [[32, 26], [31, 322], [44, 360], [84, 377], [246, 377], [286, 360], [299, 322], [298, 26]], { step: 14, len: 9 }); const patch = poly([[196, 236], [268, 224], [280, 296], [204, 306]]); k.line(patch, 5); k.form(patch, { ink: TAN, cut: 'cloth', base: 12, top: 16, bevel: 5, ang: 20 }); k.grain(patch, 'canvas', 1); stitch(k, [[202, 242], [262, 231], [273, 290], [209, 299]], { closed: true, ink: INKY, step: 11, len: 7 }); k.region('back', BAG).region('patch', patch); } };
plates['demo.pouch.lining'] = { w: 330, h: 400, draw(k) { felt(k, BAG, CREAM); k.within(BAG, () => dots(k, 14)); k.region('lining', BAG); } };
plates['demo.pouch.flap'] = { w: 330, h: 172, draw(k) { felt(k, FLAP); k.form('M10 6H320V74Q320 104 268 120L186 158Q165 168 144 158L62 120Q10 104 10 74Z', { mode: 'add', stroke: 12, top: 3, bevel: 6 }); stitch(k, [[22, 14], [22, 74], [34, 92], [68, 108], [148, 146], [165, 151], [182, 146], [262, 108], [296, 92], [308, 74], [308, 14]], { step: 13, len: 8 }); for (const [x, y, w] of [[90, 58, 1], [240, 58, -1]] as const) k.at(x, y, 0, () => { k.scaleBy(w, 1); satin(k, P('M-34 18C-24 -6 4 -20 36 -14C20 2 -8 18 -34 18Z'), TEAL, 40); satin(k, P('M-20 -4C-22 -18 -8 -28 10 -28C6 -14 -6 -4 -20 -4Z'), TEAL, 130); k.line('M-34 18Q0 10 36 -14', 1.6); }); k.form(P('M147 124H183'), { ink: INKY, cut: 'cloth', stroke: 9, base: 12, top: 15, bevel: 4 }); k.line('M147 124H183', 3); k.region('flap', FLAP).region('leaves', join(ell(90, 56, 44, 28), ell(240, 56, 44, 28))).region('buttonhole', rect(138, 112, 54, 24, 10)); } };
plates['demo.pouch.flapin'] = { w: 330, h: 172, draw(k) { felt(k, FLAP, CREAM); k.within(FLAP, () => dots(k, 6)); k.at(165, 74, 180, () => { const tape = rect(-66, -17, 132, 34); k.line(tape, 4); k.form(tape, { ink: '#efe3c8', cut: 'cloth', base: 11, top: 13, bevel: 3, ang: 0 }); k.text('Ada Quill', 0, 10, font(28, 'pen'), { align: 'center', ink: INKY }); stitch(k, [[-60, -12], [60, -12]], { ink: BROWN, step: 9, len: 5, w: 1.6 }); stitch(k, [[-60, 13], [60, 13]], { ink: BROWN, step: 9, len: 5, w: 1.6 }); }); k.region('lining', FLAP).region('name.tape', rect(97, 55, 136, 38)); } };
plates['demo.button'] = { w: 40, h: 40, draw(k) { const c = circle(20, 20, 20); k.form(c, { ink: BRASS, cut: 'metal', base: 0, top: 7, bevel: 12, flow: 'round', gloss: .8 }); k.form(circle(20, 20, 12), { mode: 'add', stroke: 2, top: -2, bevel: 1 }); k.line(circle(20, 20, 12), 1.4); k.at(20, 20, 0, () => { k.form('M0 -7V6M-5 1Q0 9 5 1M-3 -3H3', { mode: 'add', stroke: 2.4, top: 3, bevel: 1.2 }); k.line('M0 -7V6M-5 1Q0 9 5 1M-3 -3H3', 1.2); }); k.region('button', c); } };
things['demo.pouch'] = {
  mat: 'felt', weight: .2, rest: .68,
  parts: [
    { id: 'back', at: [0, 0, -9], geo: { kind: 'relief' }, skin: { front: 'demo.pouch.lining', back: 'demo.pouch.back' }, region: 'edge' },
    { id: 'front', at: [0, 0, 9], geo: { kind: 'relief' }, skin: { front: 'demo.pouch.front', back: { ink: CREAM, cut: 'cloth' } }, region: 'edge' },
    { id: 'flap', at: [0, -108, 24], geo: { kind: 'relief', depth: .6 }, skin: { front: 'demo.pouch.flap', back: 'demo.pouch.flapin' }, region: 'edge', joint: { type: 'hinge', at: [0, -82, -20], axis: 'x', to: 168 } },
    { id: 'button', at: [0, -70, 36], geo: { kind: 'disc', r: 20, d: 10, bevel: 5 }, skin: { front: 'demo.button', all: PLAIN.brass }, region: 'button', joint: { type: 'hinge', at: [0, 0, 0], axis: 'z', to: 90 } },
  ],
  moves: { flap: { ms: 260, after: 'button', sound: 'cloth.flap' }, button: { ms: 90, sound: 'button' } }, slots: [{ id: 'pocket', part: 'back', at: [34, -24, 10], rot: [0, 0, 7], holds: 'demo.key', out: [0, -170, 20], when: 'flap' }],
};
const BOW = join(circle(75, 44, 34), circle(44, 84, 32), circle(106, 84, 32)), WARD = P('M66 246H18V262H34V276H18V302H40V290H52V302H66Z');
plates['demo.key'] = { w: 150, h: 330, draw(k) {
  const stem = rect(64, 104, 22, 216, 9), body = join(BOW, stem, WARD, rect(56, 112, 38, 14, 6), rect(58, 132, 34, 9, 4), rect(58, 232, 34, 9, 4)); k.line(body, 7); k.form(BOW, { ink: LEAD, cut: 'metal', base: 4, top: 15, bevel: 13, ang: 38, flow: 'along', gloss: .5 }); for (const [x, y] of [[75, 44], [44, 84], [106, 84]] as const) { const h = circle(x, y, 15.5); k.line(h, 6); k.hole(h); }
  k.form(stem, { ink: LEAD, cut: 'metal', base: 4, top: 17, bevel: 11, ang: 90, gloss: .5 }); k.form(WARD, { ink: LEAD, cut: 'metal', base: 5, top: 11, bevel: 4, ang: 0, gloss: .5 }); k.line(WARD, 2.4); for (const [x, y, w, h] of [[56, 112, 38, 14], [58, 132, 34, 9], [58, 232, 34, 9]] as const) { const c = rect(x, y, w, h, 5); k.line(c, 4); k.form(c, { ink: LEAD, cut: 'metal', base: 9, top: 21, bevel: 6, ang: 0, gloss: .6 }); }
  k.line(stem, 2); k.grain(body, 'pitted', .8); k.within(body, () => { const r = rng(6); for (const [x, y, n] of [[66, 118, 9], [84, 196, 12], [70, 292, 10], [40, 60, 8], [112, 100, 8], [30, 296, 7]] as const) for (let i = 0; i < n; i++) { const q = ell(x + (r() - .5) * 16, y + (r() - .5) * 30, .8 + r() * 3.4, .6 + r() * 1.6, r() * 180); k.ink(q, i % 3 ? BROWN : TAN); k.bump(q, .8, 2); } }); wear(k, 150, 330, 18, .8, 8); k.region('stem', stem).region('bow', BOW).region('bit', WARD, 2).region('collar', rect(54, 108, 42, 36));
} };
plates['demo.tag.front'] = { w: 74, h: 122, density: 3, draw(k) { const s = P('M18 2H56L72 22V116Q72 120 68 120H6Q2 120 2 116V22Z'); k.form(s, { ink: '#e2cd9c', cut: 'paper', top: 0, bevel: 0 }); k.line(s, 2.4); k.form(circle(37, 18, 8), { ink: TAN, base: 1, top: 2, bevel: 1 }); k.line(circle(37, 18, 8), 1.4); k.hole(circle(37, 18, 4)); k.text('Boat', 37, 62, font(29, 'pen'), { align: 'center', rot: -4 }); k.text('house', 38, 92, font(29, 'pen'), { align: 'center', rot: -4 }); k.region('tag', s); } };
plates['demo.tag.back'] = { w: 74, h: 122, density: 3, draw(k) { const s = P('M18 2H56L72 22V116Q72 120 68 120H6Q2 120 2 116V22Z'); k.form(s, { ink: '#e2cd9c', cut: 'paper', top: 0, bevel: 0 }); k.line(s, 2.4); k.form(circle(37, 18, 8), { ink: TAN, base: 1, top: 2, bevel: 1 }); k.hole(circle(37, 18, 4)); k.text('stiff!', 37, 76, font(27, 'pen'), { align: 'center', rot: 5 }); k.region('tag', s); } };
things['demo.key'] = { mat: 'iron', weight: .3, rest: .8, parts: [
  { id: 'key', geo: { kind: 'relief', depth: .8 }, skin: { front: 'demo.key' }, region: 'edge' },
  { id: 'string', geo: { kind: 'tube', path: [[30, -84, 0], [42, -92, 14], [58, -78, 15], [66, -56, 13]], r: 1.8 }, skin: { all: { ink: CREAM, cut: 'fur' } }, region: 'string' },
  { id: 'tag', at: [70, -4, 13], rot: [0, 0, -9], geo: { kind: 'sheet', w: 74, h: 122, thick: 1.4 }, skin: { front: 'demo.tag.front', back: 'demo.tag.back' }, joint: { type: 'hinge', at: [0, -44, 0], axis: 'z', to: 26, move: 'tag' } }], moves: { tag: { ms: 700, back: true, sound: 'card' } } };

// ───────────────────────────────────────────────────────────── a writing pad, set by the paper kit. What was written on the sheet above has pressed through

const PAD: Doc = {
  id: 'pad', w: 430, h: 560, stock: 'form', tint: '#e8e3d0', ruled: { from: 150, lead: 46, ink: '#8fa9ac' },
  body: [
    { raw: 'HARBOUR TOBACCO WORKS', x: 215, y: 48, face: 'formCaps', size: 22, align: 'center', track: 1, id: 'maker' }, { raw: 'Night Heron Navy Cut. Two ounces, sealed for sea.', x: 215, y: 76, face: 'form', size: 17, align: 'center', id: 'advertisement' },
    { raw: 'Memoranda', x: 40, y: 116, face: 'formItalic', size: 20, id: 'heading' }, { raw: 'No. 31', x: 390, y: 116, face: 'form', size: 20, align: 'right', id: 'number' }, { rule: [40, 126, 390, 126], double: true },
    { raw: 'Oil for the bell', x: 48, y: 190, hand: 'rose', size: 26, id: 'list' }, { raw: 'one brass button', x: 48, y: 236, hand: 'rose', size: 26, id: 'list.2' },
    ...['Third reed bed,', 'after the tide turns.', 'Bring the ring', 'and tell nobody.'].map((raw, i): Block => ({ raw, x: 48, y: 328 + i * 46, hand: 'edith', size: 32, strength: .03, press: .85, id: `sheet.${i + 1}` })),
  ],
};
const say = (key: string) => key, BLANK: Doc = { ...PAD, body: PAD.body!.slice(0, -4) };
plates['demo.pad.front'] = { w: 430, h: 560, flags: ['pressed'], draw: (k, v) => paper(v.pressed ? PAD : BLANK, say).front.plate.draw(k, v) };
plates['demo.pad.back'] = { w: 430, h: 560, draw(k) { const all = rect(0, 0, 430, 560); k.form(all, { ink: '#8f8468', cut: 'paper', top: 0, bevel: 0 }); k.grain(all, 'paper', 1.2); const r = rng(4); for (let i = 0; i < 260; i++) k.ink(ell(r() * 430, r() * 560, .8 + r() * 1.6, .6, r() * 180), i % 2 ? '#6d644e' : '#a89c7e'); k.region('back', all); } };
plates['demo.pad.side'] = { w: 1980, h: 18, density: 3, draw(k) { const all = rect(0, 0, 1980, 18); k.form(all, { ink: '#e2dcc6', cut: 'paper', top: 0, bevel: 0 }); for (let y = 1.5; y < 15; y += 1.7) k.line(`M0 ${y}H1980`, .5, .55); k.ink(rect(0, 15, 1980, 3), '#8f8468'); k.form(rect(0, 0, 430, 18), { ink: PETROL, cut: 'cloth', base: 1, top: 2, bevel: 2, ang: 0 }); k.region('sheets', all).region('glue', rect(0, 0, 430, 18)); } };
things['demo.pad'] = { mat: 'paper', weight: .2, rest: .6, flags: { pressed: true }, parts: [{ id: 'pad', geo: { kind: 'slab', w: 430, h: 560, d: 18 }, skin: { front: 'demo.pad.front', back: 'demo.pad.back', wall: 'demo.pad.side' } }] };

// ───────────────────────────────────────────────────────────── a ship's compass in a box, sealed with a strip of paper that tears when the lid comes off

const WOOD = { ink: BROWN, cut: 'wood' as const, ang: 0 };
/** A compass star of eight points, the four great ones on top. `cut` draws each half of a point: light or dark, with the direction of the point. */
const star = (r: number, cut: (half: Shape, light: boolean, ang: number) => void) => {
  const at = (deg: number, d: number): [number, number] => [Math.sin(deg * DEG) * d * r, -Math.cos(deg * DEG) * d * r];
  for (const [from, long, waist] of [[45, .74, .2], [0, 1, .25]] as const) for (let i = 0; i < 4; i++) for (const side of [-1, 1]) { const a = from + i * 90; cut(poly([[0, 0], at(a, long), at(a + side * 45, waist)]), side < 0, a + 90); }
};
/** Protective brass on the corners of a square board. */
const corners = (k: Kit, size: number) => { for (let i = 0; i < 4; i++) k.at(size / 2, size / 2, i * 90, () => k.at(-size / 2, -size / 2, 0, () => {
  const c = P('M2 12Q2 2 12 2H60Q50 14 42 18Q34 22 30 30Q22 34 18 42Q14 50 2 60Z'); k.line(c, 5); k.form(c, { ink: BRASS, cut: 'metal', base: 2, top: 5, bevel: 4, ang: 45 });
  k.form(circle(18, 18, 6), { ink: BRASS, cut: 'metal', base: 5, top: 8, bevel: 5, flow: 'round' }); k.line(circle(18, 18, 6), 1.8); k.line('M14 22L22 14', 2.4);
})); };
plates['demo.compass.lid'] = { w: 304, h: 304, draw(k) {
  // inlaid work: every piece of wood has its own colour and its own grain
  const all = rect(0, 0, 304, 304, 10), m = 152, inlay = (s: Shape, ink: string, ang: number, line = 1.6) => { k.form(s, { ink, cut: 'wood', top: 0, bevel: 0, ang, gloss: .3 }); k.line(s, line); };
  for (let i = 0; i < 4; i++) k.at(m, m, i * 90, () => inlay(poly([[-152, -152], [152, -152], [116, -116], [-116, -116]]), DARK, 0, 2)); inlay(rect(36, 36, 232, 232), '#8d6644', 90); k.ink(rect(37.5, 37.5, 229, 229), STRAW, 3); k.line(rect(40, 40, 224, 224), 1.4);
  for (let i = 0; i < 32; i++) { const at = (a: number, r: number): [number, number] => [m + Math.sin(a * DEG) * r, m - Math.cos(a * DEG) * r], a = i * 11.25; inlay(poly([at(a, 95), at(a, 106), at(a + 5.6, 106.4), at(a + 11.25, 106), at(a + 11.25, 95), at(a + 5.6, 95.4)]), i % 2 ? STRAW : DARK, a, 1.2); }
  inlay(circle(m, m, 95), '#4a3323', 40, 2.4); k.at(m, m, 0, () => star(90, (h, light, ang) => inlay(h, light ? STRAW : TAN, ang)));
  k.form(circle(m, m, 9), { ink: BRASS, cut: 'metal', base: 0, top: 6, bevel: 8, flow: 'round' }); k.line(circle(m, m, 9), 2.4); k.grain(all, 'wood', .45); corners(k, 304);
  k.form(all, { mode: 'add', base: -9, top: 0, bevel: 13 }); wear(k, 304, 304, 26, .9, 13); k.region('lid', all).region('corners', join(rect(0, 0, 56, 56), rect(248, 0, 56, 56), rect(0, 248, 56, 56), rect(248, 248, 56, 56))).region('star', circle(m, m, 106));
} };
plates['demo.compass.deck'] = { w: 300, h: 300, draw(k) { const all = rect(0, 0, 300, 300); k.form(all, { ink: '#6b4a30', cut: 'wood', top: 0, bevel: 0, ang: 0, gloss: .15 }); k.grain(all, 'wood', .8); k.ink(rect(10, 10, 280, 280), STRAW, 2.4); k.line(rect(12, 12, 276, 276), 1.4); k.line(circle(150, 150, 121), 6); k.solid(circle(150, 150, 116)); corners(k, 300); k.region('wood', all); } };
const boxSide = (mouth: boolean): PlateDef => ({ w: 300, h: 78, draw(k) {
  const all = rect(0, 0, 300, 78); k.form(all, { ...WOOD, top: 0, bevel: 0, gloss: .3 }); k.grain(all, 'wood', .8);
  const tails = [0, 300].flatMap(x => [5, 30, 55].map(y => P(`M${x} ${y + 3}L${x ? 274 : 26} ${y - 2}V${y + 20}L${x} ${y + 15}Z`))); for (const t of tails) { k.form(t, { ink: TAN, cut: 'wood', top: 0, bevel: 0, ang: 90 }); k.line(t, 2); }
  if (mouth) { k.solid(rect(57, 34, 186, 38)); k.line(rect(56, 33, 188, 40), 2.4); } wear(k, 300, 78, 12, .8, mouth ? 3 : 7); k.region('side', all).region('joints', join(rect(0, 0, 30, 78), rect(270, 0, 30, 78)));
} });
plates['demo.compass.side'] = boxSide(false); plates['demo.compass.mouth'] = boxSide(true);
plates['demo.compass.lidwall'] = { w: 1199, h: 38, draw(k) { const all = rect(0, 0, 1199, 38); k.form(all, { ink: DARK, cut: 'wood', top: 0, bevel: 0, ang: 0, gloss: .3 }); k.grain(all, 'wood', .8); k.ink('M0 27H1199', STRAW, 2.4); k.line('M0 29H1199', 1.2); k.region('lid', all); } };
plates['demo.compass.base'] = { w: 300, h: 300, draw(k) {
  const all = rect(0, 0, 300, 300, 6), tag = ell(150, 150, 104, 62); k.form(all, { ink: PETROL, cut: 'cloth', base: 0, top: 4, bevel: 8, ang: 90 }); k.grain(all, 'wool', .9); k.form(tag, { ink: '#e2cd9c', cut: 'paper', base: 5, top: 5, bevel: 1 }); k.line(tag, 2.4); k.line(ell(150, 150, 97, 55), 1.2);
  for (const [t, y, z, f] of [['OGILVY & NIECE', 134, 20, 'sign'], ['INSTRUMENTS FOR SHIPS', 156, 11, 'caps'], ['No. 418', 181, 19, 'italic']] as const) k.text(t, 150, y, font(z, f), { align: 'center', track: f === 'caps' ? .8 : 0 }); k.region('felt', all).region('maker', tag);
} };
plates['demo.compass.bowl'] = { w: 214, h: 214, draw(k) { const all = circle(107, 107, 107); k.form(all, { ink: NIGHT, cut: 'enamel', top: 0, bevel: 0, flow: 'round' }); k.white('M107 1V13', 3.4); k.region('bowl', all); } };
plates['demo.compass.rose'] = { w: 192, h: 192, density: 3, draw(k) {
  const m = 96, all = circle(m, m, 96), dark = NIGHT; k.form(all, { ink: '#efe2c2', cut: 'paper', top: 0, bevel: 0 }); k.line(circle(m, m, 94.6), 1.4).line(circle(m, m, 80), 1.1).line(circle(m, m, 61), .9);
  for (let i = 0; i < 72; i++) k.at(m, m, i * 5, () => k.line(`M0 -80V${i % 2 ? -85 : i % 6 ? -87 : -83}`, i % 2 ? .9 : 1.2)); for (let i = 0; i < 12; i++) k.at(m, m, i * 30, () => k.text(String(i * 30 || 360), 0, -86, font(8, 'bold'), { align: 'center' }));
  k.at(m, m, 0, () => { for (let i = 0; i < 16; i++) k.at(0, 0, 11.25 + i * 22.5, () => k.line('M0 -20V-58', 1)); star(60, (h, light) => { k.ink(h, light ? '#efe2c2' : dark); if (!light) k.solid(h, .8); k.line(h, 1.1); }); k.ink(circle(0, 0, 11), OCHRE); k.line(circle(0, 0, 11), 1.4); });
  for (const [t, a, z] of [['E', 90, 17], ['S', 180, 17], ['W', 270, 17], ['NE', 45, 10.5], ['SE', 135, 10.5], ['SW', 225, 10.5], ['NW', 315, 10.5]] as const) k.at(m, m, a, () => k.text(t, 0, -64.5, font(z, 'bold'), { align: 'center' }));
  k.at(m, m - 62, 0, () => { const l = P('M0 -17C5 -10 4 -4 1.6 0H-1.6C-4 -4 -5 -10 0 -17ZM-3 -1C-6 -8 -13 -8 -12 -2C-11 1 -7 0 -8 -3M3 -1C6 -8 13 -8 12 -2C11 1 7 0 8 -3M-6 1.6H6'); k.solid(l); k.line(l, 1.4); }); k.region('card', all).region('star', circle(m, m, 60));
} };
plates['demo.compass.needle'] = { w: 30, h: 156, density: 3, draw(k) {
  const north = P('M15 2L23 78H7Z'), south = P('M15 154L23 78H7Z'), cap = circle(15, 78, 11); k.line(join(north, south), 3.4); k.form(north, { ink: INKY, cut: 'metal', base: 1, top: 6, bevel: 8, ang: 90, prof: 'chamfer' }); k.form(south, { ink: STEEL, cut: 'metal', base: 1, top: 6, bevel: 8, ang: 90, prof: 'chamfer' });
  k.line('M15 2V154', 1); k.line(cap, 3); k.form(cap, { ink: BRASS, cut: 'metal', base: 5, top: 11, bevel: 10, flow: 'round' }); k.white(circle(12.4, 75, 1.8)); k.region('needle', join(north, south, cap), 3);
} };
plates['demo.compass.glass'] = { w: 214, h: 214, draw(k) { const all = circle(107, 107, 107); k.form(all, { ink: '#a9c3c6', cut: 'glass', top: 34, bevel: 92, prof: 'dome', ang: 34 }); k.white('M30 78C40 52 58 34 82 26', 5); k.white('M41 84C48 66 62 50 78 42', 2.6); k.white('M178 146C170 162 158 174 144 182', 2.6); } };
plates['demo.compass.label'] = { w: 294, h: 294, flags: ['owner'], draw(k, v) {
  const all = rect(0, 0, 294, 294, 6), page = rect(26, 30, 242, 234); k.form(all, { ...WOOD, top: 0, bevel: 0, ang: 90 }); k.grain(all, 'wood', .8, 90); k.form(page, { ink: '#e6d5ab', cut: 'paper', base: 1, top: 1, bevel: 0 }); k.line(page, 2); k.line(rect(32, 36, 230, 222), 1.2);
  k.text('TABLE OF DEVIATION', 147, 62, font(16, 'caps'), { align: 'center', track: 1 }); for (const y of [72, 188]) k.line(`M44 ${y}H250`, 1.4); k.line('M147 76V184', 1);
  [['N', '2° W', 'S', '1° E'], ['NE', '4° W', 'SW', '3° E'], ['E', '5° W', 'W', '6° E'], ['SE', '3° W', 'NW', '2° E']].forEach((row, i) => row.forEach((t, j) => k.text(t, [58, 134, 162, 238][j]!, 98 + i * 27, font(j % 2 ? 22 : 17, j % 2 ? 'pen' : 'bold'), { align: j % 2 ? 'right' : 'left' })));
  k.text('Property of', 46, 224, font(16, 'italic')); if (v.owner) k.text(String(v.owner), 128, 226, font(30, 'pen'), { rot: -2 }); k.line('M124 232H248', 1); k.region('wood', all).region('table', rect(26, 30, 242, 160)).region('owner', rect(36, 194, 222, 60));
} };
/** The strip over the edge of the lid. `part`: what stays on the lid, or on the box, once it is torn. */
plates['demo.compass.seal'] = { w: 54, h: 138, density: 3, draw(k, v) {
  const all = rect(0, 0, 54, 138), tear = [[0, 101], [6, 96], [11, 103], [18, 99], [24, 105], [31, 97], [38, 102], [45, 98], [54, 104]] as const; k.form(all, { ink: '#dcd3b4', cut: 'paper', top: 0, bevel: 0 }); k.line(all, 2); for (const x of [4, 50]) k.line(`M${x} 0V138`, 1);
  k.at(27, 30, -8, () => { const ink = '#2f5c64'; k.ink(circle(0, 0, 19), ink, 2.6); k.ink(circle(0, 0, 13.5), ink, 1.2); k.ink('M0 -8V9M-7 3Q0 13 7 3M-4 -5H4', ink, 2.2); }); k.text('SEALED', 27, 122, font(11.5, 'caps'), { align: 'center', track: .6 }); k.text('4 Nov.', 27, 78, font(17, 'pen'), { align: 'center', rot: -5 }); k.region('seal', all);
  if (v.part) { const rest = v.part === 'lid' ? [[54, 140], [0, 140]] as const : [[54, -2], [0, -2]] as const; k.white(poly(tear, false), 3); k.hole(poly([...tear, ...rest])); }
} };
plates['demo.compass.drawer'] = { w: 170, h: 116, draw(k) { const all = rect(0, 0, 170, 116); k.form(all, { ink: TEAL, cut: 'cloth', top: 0, bevel: 0, ang: 90 }); k.grain(all, 'wool', .8); const r = rng(19); for (let i = 0; i < 9; i++) k.at(20 + r() * 130, 70 + r() * 36, r() * 360, () => { const c = P('M0 0C6 -9 17 -8 18 0C18 6 10 7 9 2'); k.line(c, 5.6); k.form(c, { ink: STRAW, cut: 'wood', stroke: 4, base: 1, top: 4, bevel: 2 }); }); k.region('drawer', all); } };
plates['demo.compass.front'] = { w: 621, h: 36, draw(k) { const all = rect(0, 0, 621, 36); k.form(all, { ink: '#8d6644', cut: 'wood', top: 0, bevel: 0, ang: 0, gloss: .3 }); k.grain(all, 'wood', .8); k.ink(rect(2, 5, 172, 26, 2), STRAW, 2); k.line(rect(4, 7, 168, 22, 1), 1.2); k.region('drawer', all); } };
const SEAL = { at: [-121, 162, 77.9], geo: { kind: 'sheet', w: 54, h: 138, thick: 1.2, folds: [{ y: -9, turn: 'bottom', open: -88 }] }, region: 'seal' } satisfies Partial<Part>, sealed = (part: string) => ({ all: { plate: 'demo.compass.seal', v: { part } } });
things['demo.compass'] = {
  mat: 'wood', weight: .5, rest: .62, flags: { torn: false, owner: 'Ada Quill' },
  parts: [
    { id: 'case', geo: { kind: 'box', w: 300, h: 300, d: 78, bevel: 5 }, skin: { front: 'demo.compass.deck', back: 'demo.compass.base', bottom: 'demo.compass.mouth', all: 'demo.compass.side' }, region: 'edge' },
    { id: 'bowl', at: [0, 0, 46], geo: { kind: 'shell', w: 232, h: 232, d: 30, outline: { round: true }, wall: 9, bevel: 3 }, skin: { floor: 'demo.compass.bowl', all: { ...PLAIN.brass, gloss: .8 } }, region: 'rim' },
    { id: 'rose', at: [0, 0, 44], geo: { kind: 'disc', r: 96, d: 4, bevel: 1 }, skin: { front: 'demo.compass.rose', all: { ink: CREAM, cut: 'paper' } }, region: 'edge', joint: { type: 'spin', stops: 16 } },
    { id: 'needle', at: [0, 0, 48], geo: { kind: 'relief', depth: .6 }, skin: { front: 'demo.compass.needle' }, joint: { type: 'spin', stops: 360 } },
    { id: 'glass', at: [0, 0, 57], geo: { kind: 'disc', r: 107, d: 4, bevel: 1 }, skin: { all: 'demo.compass.glass' } },
    { id: 'drawer', at: [0, 86.5, -14], geo: { kind: 'shell', w: 184, h: 130, d: 36, outline: { r: 4 }, wall: 7, bevel: 2 }, skin: { floor: 'demo.compass.drawer', wall: 'demo.compass.front', all: WOOD }, region: 'drawer', joint: { type: 'slide', by: [0, 112, 0] }, parts: [{ id: 'knob', at: [0, 65, 0], geo: { kind: 'lathe', profile: [[5, 0], [4, 6], [10, 11], [11, 17], [7, 22], [0, 23]] }, skin: { all: PLAIN.brass }, region: 'knob' }] },
    { id: 'seal.box', ...SEAL, if: 'torn', skin: sealed('box') },
    // A joint works in the coordinates of its part. The lid is turned over, so a part without a shape does the lifting.
    { id: 'lid', joint: { type: 'lift', up: 120, by: [330, 0, -78], turn: 6 }, parts: [
      { id: 'cover', at: [0, 0, 58], rot: [0, 180, 0], geo: { kind: 'shell', w: 304, h: 304, d: 38, outline: { r: 10 }, wall: 5, bevel: 6 }, skin: { back: 'demo.compass.lid', wall: 'demo.compass.lidwall', floor: 'demo.compass.label', all: WOOD }, region: 'edge' },
      { id: 'seal', ...SEAL, if: '!torn', skin: { all: 'demo.compass.seal' } }, { id: 'seal.lid', ...SEAL, if: 'torn', skin: sealed('lid') }] },
  ],
  moves: { lid: { ms: 460, sound: 'wood.lid' }, drawer: { ms: 240, sound: 'wood.drawer' }, rose: { ms: 190, sound: 'click' }, needle: { hand: false } },
  slots: [{ id: 'drawer', part: 'drawer', at: [4, -8, -2], rot: [0, 0, 76], holds: 'demo.stub', out: [0, 20, 90], when: 'drawer' }],
};
/** What is left of a pencil. Somebody has chewed it. */
plates['demo.stub'] = { w: 57, h: 146, density: 4, draw(k) {
  const all = rect(0, 0, 57, 146); k.form(all, { ink: PETROL, cut: 'enamel', top: 0, bevel: 0, ang: 90, gloss: .7 }); const cone = P('M0 0H57V30Q50 38 43 30Q36 38 29 30Q21 38 14 30Q7 38 0 30Z'); k.form(cone, { ink: STRAW, cut: 'wood', top: 0, bevel: 0, ang: 90 }); k.line('M0 30Q7 38 14 30Q21 38 29 30Q36 38 43 30Q50 38 57 30', 1.6); k.solid(rect(0, 0, 57, 10));
  k.ink(rect(0, 116, 57, 5), STRAW); k.ink(rect(0, 124, 57, 2), STRAW); k.text('HB', 24, 74, font(14, 'caps'), { align: 'center', rot: 90, ink: STRAW }); k.ink(rect(0, 137, 57, 9), TAN); k.solid(rect(0, 143, 57, 3)); const r = rng(6); for (let i = 0; i < 9; i++) { const d = ell(r() * 57, 92 + r() * 20, 5, 2.4, -20 + r() * 40); k.form(d, { mode: 'add', top: -2.6, bevel: 2.4 }); k.line(d, .9, .7); } k.region('pencil', all).region('tooth.marks', rect(0, 88, 57, 26)).region('letters', rect(12, 60, 24, 28));
} };
things['demo.stub'] = { mat: 'wood', weight: .05, rest: 1, parts: [{ id: 'stub', geo: { kind: 'lathe', profile: [[0, -72], [2.2, -68], [9, -45, 1], [9, 60, 1], [8.4, 64], [0, 65]] }, skin: { all: 'demo.stub' } }], sides: [{ id: 'side', yaw: 0, pitch: 0, round: true }, { id: 'point', yaw: 0, pitch: 60, round: true }] };

// ───────────────────────────────────────────────────────────── the lamp

plates['demo.lamp.shade'] = { w: 660, h: 190, draw(k) { const all = rect(0, 0, 660, 190); k.form(all, { ink: '#3a4048', cut: 'enamel', top: 0, bevel: 0, ang: 0, gloss: .8 }); k.form(rect(0, 176, 660, 14), { ink: BRASS, cut: 'metal', base: 3, top: 6, bevel: 4, ang: 0 }); k.line('M0 176H660', 2.4); for (const y of [40, 48]) { k.scratch(`M0 ${y}H660`, 3, 4); k.line(`M0 ${y}H660`, 1.8); } k.region('shade', all); } };
plates['demo.lamp.handle'] = { w: 150, h: 150, draw(k) { const all = rect(0, 0, 150, 150); k.form(all, { ink: BROWN, cut: 'wood', top: 0, bevel: 0, ang: 90, gloss: .4 }); k.grain(all, 'wood', .8, 90); for (const y of [22, 124]) k.line(`M0 ${y}H150`, 2); k.region('handle', all); } };
plates['demo.lamp.cord'] = { w: 700, h: 44, density: 1, draw(k) { const all = rect(0, 0, 700, 44); k.form(all, { ink: DARK, cut: 'fur', top: 0, bevel: 0, ang: 50 }); for (let x = -40; x < 740; x += 14) { k.ink(`M${x} 0L${x + 34} 44`, OCHRE, 4); k.bump(`M${x} 0L${x + 34} 44`, 2, 7); } k.region('cord', all); } };
things['demo.lamp'] = { mat: 'enamel', casts: false, parts: [
  { id: 'head', rot: [-58, 0, 36], geo: { kind: 'lathe', profile: [[17, -150], [30, -140], [44, -112], [78, -74], [98, -26], [105, 0, 1], [104, 3]], wall: 4 }, skin: { outer: 'demo.lamp.shade', inner: { ink: CREAM, cut: 'enamel' }, all: PLAIN.brass }, region: 'shade', parts: [{ id: 'grip', geo: { kind: 'lathe', profile: [[0, -290], [14, -287], [21, -262], [23, -216], [16, -168], [20, -146]] }, skin: { all: 'demo.lamp.handle' } }] },
  { id: 'cord', geo: { kind: 'tube', path: [[84, -124, 246], [122, -190, 262], [190, -330, 230], [176, -620, 150], [250, -1100, 90], [240, -1700, 40]], r: 7 }, skin: { all: 'demo.lamp.cord' } }] };

// ───────────────────────────────────────────────────────────── a sample of every material: node tools/sheet.mjs plates "demo.cut.*" --demo render

const SAMPLE: Record<Cut, string> = { plain: TAN, skin: '#c99a72', cloth: PETROL, metal: BRASS, leather: BROWN, wood: TAN, hair: DARK, fur: '#8d7a5f', enamel: OCHRE, glass: TEAL, stone: LEAD, paper: CREAM, air: NIGHT, rubber: '#3f454c', feather: STEEL, water: TEAL };
for (const cut of CUTS) plates[`demo.cut.${cut}`] = { w: 280, h: 330, draw(k) {
  const all = rect(8, 8, 264, 314, 14), ball = circle(110, 108, 76), ink = SAMPLE[cut]; k.form(all, { ink, cut, top: 9, bevel: 12, ang: 12 }); k.form(ball, { ink, cut, base: 9, top: 74, bevel: 76, ang: 12, edge: 3 });
  for (let i = 0; i < 3; i++) k.bump(curve([[206, 30 + i * 52], [232, 38 + i * 52], [262, 28 + i * 52]]), i - 1 ? 7 : -7, 15); // a ridge, a groove, a ridge
  k.scratch('M24 214C90 196 170 232 256 206', 2, 5); k.form(P('M40 250H240V304H40Z'), { ink: CREAM, cut: 'paper', base: 9, top: 11, bevel: 2, edge: 2.4 }); k.text(cut, 140, 286, font(28, 'print'), { align: 'center' }); k.region('sample', all).region('ball', ball);
} };

definePlates(plates); defineThings(things);

// ───────────────────────────────────────────────────────────── the scene (only in the page: a worker loads this file for the plates alone)

if (typeof document !== 'undefined') {
  const NORTH = -24;
  document.body.style.cssText = 'margin:0;height:100vh;overflow:hidden;background:#0c0b10';
  const used = /form|sign|belle-aurore|marck-script|playwrite-us|swanky/, stage = new Stage({ worker: 'worker.js', modules: [import.meta.url], files: FONTS.filter(f => used.test(f)) }), input = new Input(stage.canvas, stage.toStage);
  stage.picture('desk', 'demo.desk', { x: 960, y: 540, order: 0 }, { name: 'desk' }); stage.picture('desk', 'demo.mat', { x: 960, y: 580, order: 1 }, { name: 'mat' });
  const centre = [960, 560] as [number, number], mode = location.hash.includes('flip') ? 'flip' : 'free', hold = new Hold(stage, input, { centre, size: [1000, 900], mat: [40, 40, 1840, 1000], mode, dims: ['desk', 'papers'] }), lamp = new Lamp(stage, input, { home: [700, 170], centre, head: makeThing(stage, 'demo.lamp'), plane: () => (hold.held.length ? HELD : 0) });
  for (const [id, x, y, roll] of [['demo.letter', 1000, 860, 5], ['demo.pad', 790, 640, -8], ['demo.tin', 520, 380, -6], ['demo.glove', 1430, 400, 14], ['demo.bell', 1070, 390, 0], ['demo.pouch', 1320, 770, -9], ['demo.ring', 480, 790, 0]] as const) hold.lay(makeThing(stage, id), x, y, roll);
  // Shift is the pencil: a click cuts out what is under it, and the clipping lands on the wood at the right, at two thirds of its size.
  const cut: Clip[] = [];
  input.add({ down: p => {
    const hit = p.shift && !p.button ? stage.pick(p.x, p.y) : null; if (!hit) return false; const box = frame(stage, hit, p.x, p.y), small = Math.min(1, 210 / box[2]), { recipe, print } = snap(stage, box, { w: Math.round(box[2] * small), rim: 7 }), n = cut.length;
    const picture = stage.picture('papers', { print }, { x: 1748 + (n % 3) * 9 - 9, y: 190 + (n % 5) * 176, z: 1 + n, rot: (n * 37) % 7 - 3, order: 9 }, { name: 'clipping', casts: true }); cut.push({ box, recipe, print, picture }); return true;
  } }, 30);
  const log: unknown[] = []; hold.on(e => log.push({ ...e, thing: e.thing.id })); installShow(stage);
  // The needle points north whichever way the box is turned, and swings when somebody moves it. The seal tears when the lid comes off.
  const compass = makeThing(stage, 'demo.compass'), needle = new Spring(NORTH - 9, { f: 1.5, z: .2 }, .05); hold.lay(compass, 845, 345, 9); compass.place('needle', needle.x);
  clock.onStep(dt => { needle.to = NORTH - compass.pose.roll; const swings = needle.step(dt); compass.place('needle', needle.x); return swings; }, 6);
  hold.on(e => { if (e.thing !== compass) return; if (e.type === 'lift' || e.type === 'put') { needle.v += 190; clock.wake(); } if (e.type === 'work' && e.move === 'lid') compass.set('torn', true); });
  hooks.add({ demo: { stage, hold, lamp, input, log, cut, HELD, make: (id: string) => makeThing(stage, id), snap: (box: Rect, o?: PrintSize) => snap(stage, box, o), develop: (r: Recipe, o?: PrintSize) => develop(stage, r, o), frame: (x: number, y: number, o?: Parameters<typeof frame>[4]) => { const h = stage.pick(x, y); return h && frame(stage, h, x, y, o); } } });
}
export type { FormOpts };
