// Draws somebody from their bones, back to front.
import { clamp, inside, mix, shadeOf, type Pt } from '../curve.ts';
import { press } from '../pen.ts';
import { sway } from '../random.ts';
import { ANKLE, BALL, trunk, type Bones } from './bones.ts';
import { averted, drawBeard, drawHead } from './head.ts';
import { band, edgeShade, mass, runs, type Quill } from './lay.ts';
import type { Stuff } from './look.ts';
import { breath, candle, canopy, caught, lantern, lanternAt, letter, line, oldBoot, rod, rodAt, signAt, signpost, snores, snowcap, stool, umbrellaAt, umbrellaPole } from './things.ts';
import { add, arc, at, between, capsule, circle, dot, facing, flat, furthest, hull, loft, near, on, seen, unit, way, type Frame, type Loft, type Ring, type V3 } from './space.ts';

/** What hangs loose and follows late. */
export interface Loose {
  /** how far the hem is behind the hips */
  hem: V3;
  /** the scarf's free end, from the neck outward */
  tail: readonly V3[];
  /** the satchel's swing, added to its place; a lantern swings the same way */
  bag: V3;
  /** seconds, for flames and fish */
  t: number;
  /** what the world has done to them */
  snow: number;
  candle: boolean;
}

/** Spots on the finished drawing, in units from the anchor, y down. */
export type Spots = Record<string, Pt>;

interface Layer {
  /** 0 is the trunk; larger is nearer to us */
  z: number;
  draw(pen: Quill): void;
}

const FRONT = Math.PI / 2;

/** Everything that others hang something on, known before a line is drawn. */
export function spotsOf(b: Bones, loose: Loose): Spots {
  const { pose, k } = b;
  const spots: Spots = {
    handL: flat(b.wrist[0]), handR: flat(b.wrist[1]), head: flat(at(b.head, 0, 0, 8.7 * k)), top: flat(at(b.head, 0, 0, 18 * k)),
    footL: flat(b.sole[0]), footR: flat(b.sole[1]), chest: flat(at(b.chest, 0, 0, 8 * k)), bag: flat(b.bag.o),
    mouth: flat(at(b.head, 0, 7 * k, 3.2 * k)),
  };
  if (pose.lantern > 0) spots.lantern = flat(lanternAt(b, loose.bag));
  if (pose.umbrella > 0) spots.umbrella = flat(umbrellaAt(b).tip);
  if (pose.sign > 0) {
    const { board } = signAt(b);
    ['signA', 'signB', 'signC', 'signD'].forEach((name, i) => (spots[name] = board[i]));
  }
  if (b.look.angler) spots.rod = flat(rodAt(b).tip);
  if (loose.candle) spots.candle = flat(at(b.head, 0, 7.6 * k, 19.4 * k));
  return spots;
}

/** `float`: where the Angler's line ends, in units from the anchor. */
export function drawFigure(pen: Quill, b: Bones, loose: Loose, float?: Pt): void {
  const { look, k, pose } = b;
  const layers: Layer[] = [];
  const rings = trunk(b, loose.hem);
  const body = loft(rings);
  const ahead = facing(b.chest.f);

  // Legs: behind a coat, except when a knee comes out towards us. Under a jacket the nearer thigh lies over its hem.
  const long = look.hem > 5;
  const lap = [0, 1].map((i) => (long ? b.knee[i][2] > b.hip[i][2] - 5 * k && b.hips.o[2] - b.sole[i][2] < 17 * k && near(b.knee[i]) - near(b.hips.o) > 1.2 * k : b.knee[i][2] > b.hip[i][2] - 9 * k && near(b.knee[i]) - near(b.hips.o) > 1.2 * k));
  const order = near(b.knee[0]) + near(b.sole[0]) < near(b.knee[1]) + near(b.sole[1]) ? [0, 1] : [1, 0];
  order.forEach((i, n) => layers.push({ z: (lap[i] ? 2 : -6) + n * 0.5, draw: (p) => leg(p, b, i as 0 | 1, long && lap[i]) }));
  layers.push({ z: 0, draw: (p) => coat(p, b, rings, body) });
  if (look.apron) layers.push({ z: 1.5, draw: (p) => apron(p, b, rings) });

  const bag: Frame = { ...b.bag, o: add(b.bag.o, loose.bag, 1 - pose.seat) };
  if (look.satchel) {
    const before = pose.seat < 0.5 && near(bag.o) > near(b.hips.o) - 0.5 * k;
    layers.push({ z: before ? 3 : -7, draw: (p) => satchel(p, b, bag) });
    if (pose.seat < 0.5) layers.push({ z: 1, draw: (p) => strap(p, b, rings, bag) });
  }

  const armZ = [0, 0];
  for (const i of [0, 1] as const) {
    const mid = between(b.elbow[i], b.wrist[i], 0.5);
    const before = near(mid) - near(at(b.chest, 0, 0, 5 * k)) - (mid[2] - b.chest.o[2] - 5 * k) * 0.36 > -1.2 * k;
    const high = b.wrist[i][2] > b.head.o[2] - 1 * k;
    const headNear = near(b.wrist[i]) - 0.36 * (b.wrist[i][2] - b.head.o[2]) > near(b.head.o);
    armZ[i] = (high ? (headNear ? 12 : -8) : before ? 5 : -8) + (i === order[1] ? 0.1 : 0);
    layers.push({ z: armZ[i], draw: (p) => arm(p, b, i, body.outline) });
  }
  const held = armZ[1] - 0.01;

  if (look.scarf) {
    const paint = look.scarf;
    layers.push({ z: ahead > 0.1 ? -9 : 7.5, draw: (p) => tail(p, loose.tail, paint, k) });
    layers.push({ z: 7, draw: (p) => scarf(p, b, paint) });
  } else layers.push({ z: 6, draw: (p) => neck(p, b) });
  let brim: V3 = b.head.o;
  if (look.beard === 'full' && averted(b)) layers.push({ z: -7.5, draw: (p) => drawBeard(p, b) });
  layers.push({ z: 8, draw: (p) => (brim = drawHead(p, b, { snow: loose.snow })) });
  if (loose.candle) layers.push({ z: facing(b.head.f) > 0 ? 8.1 : 7.9, draw: (p) => candle(p, brim[2] === b.head.o[2] ? at(b.head, 0, 7.6 * k, 11 * k) : brim, k, loose.t, 1) });
  if (loose.snow > 0) layers.push({ z: 5.9, draw: (p) => shoulders(p, b, loose.snow) });

  if (pose.letter > 0) layers.push({ z: Math.max(held, 5) - 0.02, draw: (p) => letter(p, b, pose.letter) });
  if (pose.lantern > 0) layers.push({ z: held - 0.02, draw: (p) => lantern(p, b, lanternAt(b, loose.bag), pose.lantern) });
  if (pose.umbrella > 0) {
    const u = umbrellaAt(b);
    const open = clamp((pose.umbrella - 0.15) / 0.85);
    layers.push({ z: held - 0.02, draw: (p) => umbrellaPole(p, b, u, open) }, { z: 13, draw: (p) => canopy(p, b, u, open) });
  }
  if (pose.sign > 0) {
    const s = signAt(b);
    layers.push({ z: s.behind ? -8.5 : 9, draw: (p) => signpost(p, b, s) });
  }
  if (pose.breath > 0) layers.push({ z: 14, draw: (p) => breath(p, at(b.head, 0, 7 * k, 3.2 * k), b.head.f, pose.breath, k) });

  if (look.angler) {
    if (pose.stool > 0.5) layers.push({ z: -10, draw: (p) => stool(p, b.ground, k, true) }, { z: -5, draw: (p) => stool(p, b.ground, k, false) });
    const r = rodAt(b);
    const rodZ = pose.shouldered > 0.5 ? (near(r.tip) < near(b.chest.o) ? -8.6 : 9) : Math.max(armZ[0], armZ[1]) - 0.03;
    layers.push({ z: rodZ, draw: (p) => rod(p, b, r) });
    const tip = r.curve[r.curve.length - 1];
    const rest: Pt = float ?? [tip[0] + 2 * k * Math.sign(b.ground.f[0] || 1), Math.max(tip[1] + 9 * k, (b.ground.f[1] * 42 + 6) * k)];
    if (pose.line > 0.02 && pose.shouldered < 0.5) {
      const end: Pt = [mix(tip[0], rest[0], pose.line) + loose.bag[0] * 1.5, mix(tip[1] + 5 * k, rest[1] + (pose.dip + 0.25 * Math.sin(loose.t * 1.7)) * k, pose.line)];
      layers.push({
        // Over everything, unless it hangs beyond him.
        z: b.ground.f[1] < -0.5 ? -9.5 : 15,
        draw: (p) => {
          line(p, tip, end, 5 * (1 - pose.bow) * pose.line, k, pose.fish + pose.boot < 0.5);
          if (pose.fish > 0) caught(p, end, k, loose.t, pose.fish);
          if (pose.boot > 0) oldBoot(p, end, k, 0.25 * Math.sin(loose.t * 3), pose.boot);
        },
      });
    }
  }
  if (pose.zed > 0) layers.push({ z: 16, draw: (p) => snores(p, flat(at(b.head, 0, 0, 14 * k)), loose.t, k * pose.zed) });

  layers.sort((p, q) => p.z - q.z);
  for (const l of layers) l.draw(pen);
}

function shoulders(pen: Quill, b: Bones, snow: number): void {
  const { k } = b;
  for (const i of [0, 1] as const) {
    const [x, y] = flat(b.shoulder[i]);
    snowcap(pen, [-3, -1.6, 0, 1.6, 3].map((d): Pt => [x + d * k, y - (2.7 - Math.abs(d) * 0.35) * k]), 1.7 * snow, k);
  }
}

/** A thigh and a shin in cloth, and what is on the foot. */
function leg(pen: Quill, b: Bones, i: 0 | 1, covered: boolean): void {
  const { look, k } = b;
  const [h, n, a] = [b.hip[i], b.knee[i], b.foot[i].o].map(flat);
  const g = mix(1, look.girth, 0.6) * k;
  const boots = look.shoes === 'boots';
  const bare = look.legsOf < 1;
  if (bare) {
    const calf = between(b.knee[i], b.foot[i].o, 0.3);
    mass(pen, [capsule(flat(calf), a, 2.1 * g, 1.45 * k)], look.skin, { shade: 2, w: 0.95 });
  }
  shoe(pen, b, i);
  if (boots) {
    const top = between(b.knee[i], b.foot[i].o, 0.42);
    mass(pen, [capsule(flat(top), flat(between(b.knee[i], b.foot[i].o, 0.92)), 2.75 * g, 2.35 * k)], look.leather, { shade: 2.6, open: lift(a, 2.6 * k) });
    // The folded top of the boot
    const rim = capsule(flat(between(b.knee[i], b.foot[i].o, 0.38)), flat(between(b.knee[i], b.foot[i].o, 0.5)), 3 * g, 2.9 * g);
    mass(pen, [rim], { ...look.leather, tone: 0.1 }, { w: 0.9 });
  }
  const end = boots ? 0.4 : bare ? mix(0.05, 0.86, (look.legsOf - 0.4) / 0.6) : 0.9;
  const cuff = between(b.knee[i], b.foot[i].o, end);
  mass(pen, [capsule(h, n, 3.7 * g, 2.9 * g), capsule(n, flat(cuff), 2.95 * g, (boots ? 2.5 : 2.6) * g)], look.trousers, { shade: 3 });
  if (bare) {
    // Rolled up: a thick wet roll
    const roll = capsule(flat(between(b.knee[i], b.foot[i].o, end - 0.05)), flat(between(b.knee[i], b.foot[i].o, end + 0.08)), 3 * g, 2.9 * g);
    mass(pen, [roll], look.trousers, { shade: 1.4 });
  }
  if (covered) {
    // Whoever sits in a long coat has it over the thighs.
    const over = between(b.hip[i], b.knee[i], 0.66);
    mass(pen, [capsule(h, flat(over), 4.4 * g, 3.9 * g)], look.coat, { shade: 3, open: lift(h, 5.4 * k) });
  }
  // Behind a bent knee the cloth creases.
  const fold = dot(unit(add(b.knee[i], b.hip[i], -1)), unit(add(b.foot[i].o, b.knee[i], -1)));
  if (fold < 0.9) {
    const back = flat(add(b.knee[i], b.foot[i].f, -2.4 * k));
    pen.touch(back[0], back[1], mix(back[0], n[0], 0.5), n[1] + 0.3 * k, mix(back[0], n[0], 0.9), n[1] + 1.4 * k, { w: 0.7, press: press.taper });
  }
}

/** No line close to a spot, a full line away from it */
const lift = ([x0, y0]: Pt, reach: number) => (x: number, y: number) => clamp((Math.hypot(x - x0, y - y0) / reach - 0.75) * 4);

function shoe(pen: Quill, b: Bones, i: 0 | 1): void {
  const { look, k } = b;
  const m = b.foot[i];
  const u = -ANKLE;
  const p = (r: number, f: number, h: number): Pt => flat(at(m, r * k, f * k, (u + h) * k));
  if (look.shoes === 'bare') {
    barefoot(pen, b, i, p);
    return;
  }
  const s = i ? 1 : -1;
  const clog = look.shoes === 'clogs';
  const paint = clog ? { ...look.leather } : look.leather;
  const wide = look.shoes === 'boots' ? 1.1 : 1;
  const sole = [p(-1.7, -2.5, 0), p(1.7, -2.5, 0), p(-1.9 * wide, 1, 0), p(1.9 * wide, 1, 0), p(-2.4 * wide, 3.6, 0), p(2.4 * wide, 3.6, 0), p(-1.7, 5.4, 0.1), p(1.7, 5.4, 0.1), p(0, 6.1, clog ? 1.6 : 0.2)];
  const top = [p(-1.6, -2.6, 2.6), p(1.6, -2.6, 2.6), p(-1.9, 3.9, 2.7), p(1.9, 3.9, 2.7), p(0, 5.4, 2.2), p(-1.7, 1, 4), p(1.7, 1, 4), p(-1.8, -1.6, 4.4), p(1.8, -1.6, 4.4), p(-2.2, 4.4, 1.6), p(2.2, 4.4, 1.6)];
  const shape = soften(hull([...sole, ...top]));
  mass(pen, [shape], paint, { shade: 2.2, w: 1.1, light: 0.35 });
  // The sole, as a line of its own along the side we see
  const side = facing(m.r) * s > 0 || Math.abs(facing(m.r)) < 0.3 ? s : -s;
  const edge = [p(side * 1.7, -2.4, 0.9), p(side * 1.95 * wide, 1, 0.9), p(side * 2.4 * wide, 3.7, 0.9), p(0, 6, 1)];
  pen.stroke(edge, { w: 0.58 });
  if (look.shoes === 'shoes') pen.stroke([p(-1.5, 1.6, 3.8), p(0, 2.2, 3.7), p(1.5, 1.6, 3.8)], { w: 0.6 });
}

/** A foot without a boot. It is large, it is pink, and it has all its toes. */
function barefoot(pen: Quill, b: Bones, i: 0 | 1, p: (r: number, f: number, h: number) => Pt): void {
  const { look, k, pose } = b;
  const s = i ? 1 : -1;
  // The big toe is on the inner side.
  const inner = -s;
  const shape = soften(hull([
    p(-1.6, -2.6, 0), p(1.6, -2.6, 0), p(inner * 1.5, 1, 0.1), p(-inner * 2.1, 1, 0), p(inner * 2.3, 4, 0), p(-inner * 2.6, 3.2, 0),
    p(-1.4, -2.7, 2.2), p(1.4, -2.7, 2.2), p(inner * 1.8, 4.4, 1.5), p(-inner * 1.9, 3.4, 1.2), p(-1.3, 0.8, 3.4), p(1.3, 0.8, 3.4),
  ]));
  const toes = [0, 1, 2, 3, 4].map((n) => {
    const up = pose.toes * (0.9 + 0.5 * sway(n * 9.7 + pose.toes * 3)) + (n ? 0 : 0.5);
    const r = inner * mix(2, -2.3, n / 4);
    const f = mix(5, 3.7, (n * n) / 16);
    return capsule(p(r * 0.94, f - 0.8, 0.8), p(r, f + 0.5 - up * 0.3, 0.75 + up), (n ? 0.62 : 0.95) * k, (n ? 0.58 : 0.95) * k);
  });
  mass(pen, [...toes.reverse(), shape], look.skin, { w: 0.9, light: 0.3, shade: 1.4 });
  for (const t of toes) pen.stroke(t, { closed: true, curved: false, w: 0.5, press: press.flat, weight: (_, y) => (y > flat(b.foot[i].o)[1] ? 1 : 0.4) });
  // The ankle bone
  const bone = p(s * 1.5, -0.5, 3.1);
  pen.touch(bone[0] - 0.5 * k, bone[1], bone[0], bone[1] + 0.7 * k, bone[0] + 0.6 * k, bone[1] - 0.1 * k, { w: 0.55 });
}

/** Takes the edges off a hull: each corner is cut twice. */
export function soften(shape: readonly Pt[]): Pt[] {
  let out = shape as Pt[];
  for (let n = 0; n < 2; n++) {
    out = out.flatMap((p, i): Pt[] => {
      const q = out[(i + 1) % out.length];
      return [[p[0] * 0.78 + q[0] * 0.22, p[1] * 0.78 + q[1] * 0.22], [p[0] * 0.22 + q[0] * 0.78, p[1] * 0.22 + q[1] * 0.78]];
    });
  }
  return out;
}

const DOWNWARD = (o: Ring) => furthest(o, 0, 1);
/** The near half of a cross-cut, as a line from right to left */
const girdle = (o: Ring, n = 8): Pt[] => arc(o, furthest(o, 1, 0), furthest(o, -1, 0), DOWNWARD(o), n);

function coat(pen: Quill, b: Bones, rings: readonly Ring[], body: Loft): void {
  const { look, k } = b;
  const paint = look.coat;
  const outline = pen.thin(body.outline);
  const { r } = pen;
  const lowest = rings[rings.length - 1];
  const hips = rings[5];
  const long = look.hem > 3;
  pen.stroke(outline, { closed: true, curved: false, w: 1.9, light: 0.45, press: press.flat, tremble: 0.7 });
  pen.lay([outline], paint);
  const box = { l: Infinity, r: -Infinity, t: Infinity, b: -Infinity };
  for (const [x, y] of outline) {
    box.l = Math.min(box.l, x);
    box.r = Math.max(box.r, x);
    box.t = Math.min(box.t, y);
    box.b = Math.max(box.b, y);
  }
  if (pen.k > 2.2) pen.wash(outline, { pigment: paint.wash, tone: 0.12, rim: 1, slip: [0.7, 0.6], loose: 0.6 });
  // Shade on the side turned from the light, laid in one go with a soft inner edge.
  const mid = body.left.map((p, i): Pt => {
    const q = body.right[i];
    const t = 0.56 + 0.06 * sway(i * 1.3 + 40);
    return [mix(p[0], q[0], t), mix(p[1], q[1], t)];
  });
  const dim: Pt[] = [...mid, ...body.hem.slice(0, 4).reverse(), ...body.right.slice().reverse()];
  pen.wash(dim, { pigment: paint.shade, tone: 0.42, rim: 0, slip: [0, 0], loose: 0.8 });
  const w = box.r - box.l;
  const h = box.b - box.t;
  pen.hatch(outline, {
    angle: 0.92, gap: pen.least(1.5, 3.2), w: 0.62, loose: 0.25,
    dark: (x, y) => clamp(1.5 * ((x - box.l) / w - 0.56) + 0.5 * ((y - box.t) / h - 0.5) + (y - box.t < 0.16 * h ? 0.24 : 0)),
  });

  const spot = (from: Ring, to: Ring, t: number, angle: number): V3 => between(on(from, angle), on(to, angle), t);
  if (long) {
    // Folds fall from the belt and open towards the hem. They belong to the cloth, so they turn with it.
    for (let n = 0; n < 9; n++) {
      const angle = (n / 9) * 6.2832 + 0.5 + 0.2 * sway(n * 7.3);
      if (seen(lowest, angle) < 0.12) continue;
      const from = 0.3 + 0.4 * r();
      const a = flat(spot(hips, lowest, 1, angle));
      const c = flat(spot(hips, lowest, 0.6, angle + 0.05));
      const d = flat(spot(hips, lowest, from * 0.6, angle + 0.08));
      pen.touch(a[0], a[1], c[0], c[1], d[0], d[1], { w: 0.85, press: press.taper });
    }
  }
  if (long && seen(lowest, -FRONT) > 0.1) {
    const back = [flat(on(hips, -FRONT)), flat(spot(hips, lowest, 0.5, -FRONT)), flat(on(lowest, -FRONT + 0.06))];
    pen.stroke(back, { w: 0.9, press: press.gather });
  }
  if (look.belt) {
    const o = rings[4];
    const line = girdle(o, 9);
    band(pen, line, 1.9 * k, look.leather, { tone: 1 });
    if (seen(o, FRONT) > 0.2) {
      const m = flat(on(o, FRONT, 1.02));
      const q = 1.5 * k;
      const buckle: Pt[] = [[m[0] - q, m[1] - q], [m[0] + q, m[1] - q], [m[0] + q, m[1] + q], [m[0] - q, m[1] + q]];
      pen.stroke(buckle, { closed: true, curved: false, ink: 'lamp', w: 0.9, press: press.flat });
    }
  }
  if (look.buttons !== 'none') front(pen, b, rings, spot);
  if (long) {
    // The hem again, so that its near edge is one firm line
    pen.stroke(body.hem, { curved: false, w: 1.15, press: press.even });
  }
}

/** Tied at the waist, hanging before the skirt */
function apron(pen: Quill, b: Bones, rings: readonly Ring[]): void {
  const { k } = b;
  const paint = b.look.apron!;
  const lowest = rings[rings.length - 1];
  if (seen(rings[4], FRONT) > -0.2) {
    const spread = 1.05;
    const side = (s: number) => rings.slice(4).map((o, i, all): Pt => flat(on(i === all.length - 1 ? { ...o, c: between(all[i - 1].c, o.c, 0.72) } : o, FRONT + s * spread, 1.05)));
    const shown = [-1, 0, 1].map((s) => seen(lowest, FRONT + s * spread) > -0.05);
    // Only as much of it as looks at us
    const limit = (s: number) => (shown[s + 1] ? side(s) : loft(rings.slice(4))[on(rings[4], FRONT + s * spread)[0] > on(rings[4], FRONT)[0] ? 'right' : 'left'].filter((_, i) => i % 4 === 0).slice(0, rings.length - 4));
    const [l, r] = [limit(-1), limit(1)];
    const a = l[l.length - 1];
    const c = r[r.length - 1];
    const low: Pt = [(a[0] + c[0]) / 2, Math.max(a[1], c[1]) + 1.3 * k];
    mass(pen, [[...l, low, ...r.reverse()]], paint, { shade: 2.4, w: 0.9 });
    pen.touch(low[0] - 1.6 * k, low[1] - 0.8 * k, low[0] - 1.8 * k, low[1] - 5 * k, low[0] - 1 * k, low[1] - 9 * k, { w: 0.6, press: press.taper });
    pen.touch(low[0] + 2 * k, low[1] - 0.9 * k, low[0] + 2.4 * k, low[1] - 4 * k, low[0] + 1.6 * k, low[1] - 7 * k, { w: 0.6, press: press.taper });
    if (b.look.inky) {
      pen.dot(low[0] + 2.6 * k, low[1] - 10 * k, 2, { ink: 'river' });
      pen.dot(low[0] + 3.6 * k, low[1] - 8.6 * k, 1.1, { ink: 'river' });
    }
  }
  band(pen, girdle(rings[4], 9), 1.3 * k, paint);
  if (seen(rings[4], -FRONT) > 0.2) {
    // The bow at the back
    const c = flat(on(rings[4], -FRONT, 1.05));
    for (const s of [-1, 1]) {
      pen.touch(c[0], c[1], c[0] + s * 3.4 * k, c[1] - 2.6 * k, c[0] + s * 0.4 * k, c[1] + 0.8 * k, { w: 0.95 });
      pen.touch(c[0], c[1], c[0] + s * 0.8 * k, c[1] + 2.6 * k, c[0] + s * 2 * k, c[1] + 5 * k, { w: 0.95, press: press.taper });
    }
  }
}

/** Where the coat closes: a line down the front, and buttons. */
function front(pen: Quill, b: Bones, rings: readonly Ring[], spot: (from: Ring, to: Ring, t: number, angle: number) => V3): void {
  const { look, k } = b;
  if (look.buttons === 'waistcoat') {
    waistcoat(pen, b, rings);
    return;
  }
  const two = look.buttons === 'two rows';
  const over = two ? 0.34 : 0.06;
  const line: Pt[] = [];
  const shown: boolean[] = [];
  for (let i = 1; i < rings.length; i++) {
    line.push(flat(on(rings[i], FRONT + over)));
    shown.push(seen(rings[i], FRONT + over) > 0.06);
  }
  for (const part of runs(line, shown)) pen.stroke(part, { w: 0.85, press: press.even });
  const gap = two ? 0.36 : 0;
  const size = (1.15 * k * pen.k) / pen.nib;
  for (let i = 1; i < 6; i++) {
    for (const s of two ? [-1, 1] : [0]) {
      const angle = FRONT - over * 0.1 + s * gap;
      if (i === 4 && look.belt) continue;
      if (seen(rings[i], angle) < 0.15) continue;
      const p = flat(spot(rings[i], rings[Math.min(rings.length - 1, i + 1)], 0.1, angle));
      pen.dot(p[0], p[1], size * 0.95, { ink: 'ink' });
      pen.dot(p[0] - 0.12 * k, p[1] - 0.15 * k, size * 0.62, { ink: 'lamp' });
    }
  }
}

/** Open at the neck over a shirt, three buttons, and one more that is missing */
function waistcoat(pen: Quill, b: Bones, rings: readonly Ring[]): void {
  const { look, k } = b;
  if (seen(rings[2], FRONT) < 0.1) return;
  const spot = (i: number, t: number, a: number) => flat(between(on(rings[i], a, 1.01), on(rings[i + 1], a, 1.01), t));
  if (look.sleeve) {
    const vee = [spot(0, 0.2, FRONT + 0.9), spot(1, 0.3, FRONT + 0.6), spot(3, 0.1, FRONT + 0.05), spot(1, 0.3, FRONT - 0.6), spot(0, 0.2, FRONT - 0.9)];
    mass(pen, [vee], look.sleeve, { w: 0.8 });
  }
  pen.stroke([spot(3, 0.1, FRONT), spot(4, 0, FRONT), spot(5, 0.6, FRONT)], { w: 0.85 });
  for (const [i, t] of [[3, 0.35], [3, 0.95], [4, 0.6]] as const) {
    const [x, y] = spot(i, t, FRONT - 0.16);
    pen.dot(x, y, (1.1 * k * pen.k) / pen.nib);
  }
}

function neck(pen: Quill, b: Bones): void {
  const { look, k } = b;
  mass(pen, [capsule(flat(at(b.head, 0, 0, -1.4 * k)), flat(at(b.head, 0, 0.4 * k, 3 * k)), 3 * k, 2.8 * k)], look.skin, { shade: 2.4 });
}

function arm(pen: Quill, b: Bones, i: 0 | 1, trunk: readonly Pt[]): void {
  const { look, k, pose } = b;
  const g = mix(1, look.girth, 0.4) * k;
  const s = flat(b.shoulder[i]);
  const e = flat(b.elbow[i]);
  const cuffAt = look.sleeves < 1 ? 0.12 : 0.86;
  const cuff = flat(between(b.elbow[i], b.wrist[i], cuffAt));
  const paint = look.sleeve ?? look.coat;
  hand(pen, b, i, i ? pose.gripR : pose.gripL);
  if (look.sleeves < 1) mass(pen, [capsule(e, flat(b.wrist[i]), 1.7 * g, 1.3 * k)], look.skin, { shade: 1.8, w: 0.95 });
  // The sleeve grows out of the coat: no line where the shoulder lies on it.
  const free = lift([s[0], s[1] - 1 * k], 4.6 * k);
  const open = (x: number, y: number) => {
    const v = free(x, y);
    return v < 1 && !inside(trunk, x, y) ? 1 : v;
  };
  const shapes = [capsule(s, e, 3 * g, 2.7 * g), capsule(e, cuff, 2.7 * g, 2.35 * g)];
  mass(pen, shapes, paint, { shade: 3, open, gap: 1.4 });
  // Creases in the bend of the elbow, more the more it is bent
  const up = unit(add(b.elbow[i], b.shoulder[i], -1));
  const low = unit(add(b.wrist[i], b.elbow[i], -1));
  const bend = 1 - dot(up, low);
  if (bend > 0.12) {
    const inward = flat(unit(add(low, up, -1)));
    const l = Math.hypot(inward[0], inward[1]) || 1;
    const [x, y] = [inward[0] / l, inward[1] / l];
    if (l > 0.3) {
      for (const d of [-0.5, 0.5, 1.4].slice(0, bend > 0.6 ? 3 : 2)) {
        const px = e[0] + x * 2.4 * g + y * d * 1.3 * k;
        const py = e[1] + y * 2.4 * g - x * d * 1.3 * k;
        pen.touch(px, py, px - x * 1.4 * k + y * d * 0.5 * k, py - y * 1.4 * k, px - x * 2.7 * k + y * d * 1.2 * k, py - y * 2.7 * k - x * d * 0.8 * k, { w: 0.68, press: press.taper });
      }
    }
  }
  // The cuff: a turned-back band
  const lineAt = (t: number) => {
    const m = flat(between(b.elbow[i], b.wrist[i], t));
    const l = Math.hypot(cuff[0] - e[0], cuff[1] - e[1]);
    if (l < 1.6 * k) return;
    const nx = (-(cuff[1] - e[1]) / l) * 2.35 * g;
    const ny = ((cuff[0] - e[0]) / l) * 2.35 * g;
    const bow = 0.5 * k;
    pen.touch(m[0] + nx, m[1] + ny, m[0] + ((cuff[0] - e[0]) / l) * bow, m[1] + ((cuff[1] - e[1]) / l) * bow, m[0] - nx, m[1] - ny, { w: 0.7, press: press.even });
  };
  lineAt(cuffAt - 0.22);
}

/** A hand at the end of the forearm: loose, closed, or spread. */
export function hand(pen: Quill, b: Bones, i: 0 | 1, grip: number): void {
  const { look, k } = b;
  const w = b.wrist[i];
  const along = unit(add(w, b.elbow[i], -1));
  const s = i ? 1 : -1;
  // The thumb points forward, or up when the arm is stretched out.
  const thumb = unit(add(way(b.chest, -s * 0.5, 0.75, 0.55), along, -dot(way(b.chest, -s * 0.5, 0.75, 0.55), along)));
  const from = flat(add(w, along, -1.2 * k));
  const p = (a: number, t: number): Pt => flat(add(add(w, along, a * k), thumb, t * k));
  const shapes: Pt[][] = [];
  if (grip < -0.3) {
    const wide = clamp(-grip);
    shapes.push(capsule(from, p(1.4, 0), 1.25 * k, 1.75 * k));
    for (const [a, n] of [[-0.52, 3.2], [-0.12, 3.8], [0.3, 3.6]] as const) {
      const angle = a * (0.7 + 0.6 * wide);
      shapes.push(capsule(p(1.6, angle * 2), p(1.2 + n * Math.cos(angle), n * Math.sin(angle)), 0.75 * k, 0.6 * k));
    }
    shapes.push(capsule(p(0.7, 0.9), p(1.7, 3.1), 0.75 * k, 0.62 * k));
  } else if (grip > 0.5) {
    shapes.push(capsule(from, p(1.1, 0.2), 1.25 * k, 1.95 * k));
    shapes.push(capsule(p(0.4, 1.1), p(1.9, 1.5), 0.75 * k, 0.75 * k));
  } else {
    shapes.push(capsule(from, p(1.5, 0), 1.25 * k, 1.7 * k));
    shapes.push(capsule(p(2, 0), p(3.4, 0.7), 1.35 * k, 0.95 * k));
    shapes.push(capsule(p(0.6, 1), p(2.2, 1.9), 0.72 * k, 0.6 * k));
  }
  mass(pen, shapes, look.skin, { w: 0.9, light: 0.3, shade: pen.k * k > 2.4 ? 1.2 : 0 });
  if (look.inky && i) {
    const tip = p(3, 0.4);
    pen.dot(tip[0], tip[1], 1.3, { ink: 'river' });
    const other = p(2.2, -0.6);
    pen.dot(other[0], other[1], 0.9, { ink: 'river' });
  }
}

function scarf(pen: Quill, b: Bones, paint: Stuff): void {
  const { chest, k, look } = b;
  const m = chest;
  const o = (f: number, u: number, wide: number, deep: number): Ring => ({ c: at(m, 0, f * k, (u - 29) * k), a: way(m, wide * k, 0, 0), b: way(m, 0, deep * k, 0) });
  const lift = b.pose.shrug * 0.7;
  const rings = [o(0.6, 45 + lift, 4.4, 4.1), o(0.6, 43.8 + lift, 5.6, 5.2), o(0.4, 42.1 + lift, 5.9 * look.shoulders, 5.5), o(0.2, 41 + lift, 5, 4.8)];
  const body = loft(rings, 3);
  mass(pen, [body.outline], paint, { shade: 2.4, light: 0.35 });
  // One turn lies over the other.
  const line = girdle(rings[1], 9).map(([x, y], i): Pt => [x, y + (0.9 + 0.35 * Math.sin(i * 0.9)) * k]);
  pen.stroke(line, { w: 0.8, press: press.swell });
  for (const t of [0.2, 0.42, 0.66, 0.85]) {
    const p = line[Math.round(t * 8)];
    pen.touch(p[0], p[1] + 0.2 * k, p[0] + 0.3 * k, p[1] + 1.1 * k, p[0] - 0.2 * k, p[1] + 1.9 * k, { w: 0.58, press: press.taper });
  }
}

/** The scarf's free end. */
function tail(pen: Quill, line: readonly V3[], paint: Stuff, k: number): void {
  const path = line.map(flat);
  const n = path.length;
  const left: Pt[] = [];
  const right: Pt[] = [];
  for (let i = 0; i < n; i++) {
    const a = path[Math.max(0, i - 1)];
    const b = path[Math.min(n - 1, i + 1)];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const half = mix(1.5, 2.15, i / (n - 1)) * k;
    // Seen from the edge a scarf is thin, but never a thread.
    left.push([path[i][0] + ((b[1] - a[1]) / l) * half, path[i][1] - ((b[0] - a[0]) / l) * half]);
    right.push([path[i][0] - ((b[1] - a[1]) / l) * half, path[i][1] + ((b[0] - a[0]) / l) * half]);
  }
  const shape = [...left, ...right.slice().reverse()];
  mass(pen, [shape], paint, { shade: 2 });
  const mid = (t: number) => left.map((p, i): Pt => [mix(p[0], right[i][0], t), mix(p[1], right[i][1], t)]);
  pen.stroke(mid(0.62).slice(0, n - 1), { w: 0.62, press: press.swell });
  // Fringe
  const a = left[n - 1];
  const c = right[n - 1];
  const d = path[n - 1];
  const e = path[n - 2];
  const l = Math.hypot(d[0] - e[0], d[1] - e[1]) || 1;
  for (let i = 0; i < 5; i++) {
    const x = mix(a[0], c[0], (i + 0.5) / 5);
    const y = mix(a[1], c[1], (i + 0.5) / 5);
    const long = (1.5 + 0.4 * sway(i * 5.1)) * k;
    pen.touch(x, y, x + ((d[0] - e[0]) / l) * long * 0.5, y + ((d[1] - e[1]) / l) * long * 0.5, x + ((d[0] - e[0]) / l) * long, y + ((d[1] - e[1]) / l) * long + 0.2 * k, { ink: 'oxblood', w: 0.95, press: press.taper });
  }
}

const BOX = [5.6, 1.9, 4.5] as const;

/** The satchel: a box with a flap, whichever side of it we see. */
function satchel(pen: Quill, b: Bones, m: Frame): void {
  const paint = b.look.satchel!;
  const { k } = b;
  const [w, d, h] = BOX;
  const p = (r: number, f: number, u: number): Pt => flat(at(m, r * k, f * k, u * k));
  const corners: Pt[] = [];
  for (const r of [-w, w]) for (const f of [-d, d]) for (const u of [-h, h]) corners.push(p(r * (u < 0 ? 1 : 0.95), f * (u < 0 ? 1.15 : 0.8), u));
  const shape = soften(hull(corners));
  mass(pen, [shape], paint, { shade: 3.4, light: 0.35, w: 1.1 });
  // The face with the flap looks out; from behind there is only leather.
  if (facing(m.f) > 0.08) {
    const flap = [p(-w * 0.97, d, h * 0.8), p(-w * 0.93, d * 1.1, -h * 0.05), p(-w * 0.55, d * 1.2, -h * 0.3), p(0, d * 1.25, -h * 0.36), p(w * 0.55, d * 1.2, -h * 0.3), p(w * 0.93, d * 1.1, -h * 0.05), p(w * 0.97, d, h * 0.8)];
    pen.stroke(flap, { w: 0.9, press: press.even });
    for (const r of [-0.5, 0.5]) {
      const a = p(w * r, d * 1.2, h * 0.2);
      const c = p(w * r, d * 1.2, -h * 0.62);
      pen.stroke([a, c], { w: 1.9, ink: 'bark', press: press.even });
      const m2 = p(w * r, d * 1.25, -h * 0.36);
      pen.dot(m2[0], m2[1], 1.4, { ink: 'lamp' });
    }
  }
  else pen.stroke([p(-w * 0.8, -d, -h * 0.72), p(-w * 0.8, -d, h * 0.5), p(0, -d, h * 0.72), p(w * 0.8, -d, h * 0.5), p(w * 0.8, -d, -h * 0.72)], { w: 0.55, press: press.swell });
  if (facing(m.u) > 0.1) pen.stroke([p(-w * 0.95, d * 0.8, h * 0.94), p(0, d * 0.8, h), p(w * 0.95, d * 0.8, h * 0.94)], { w: 0.7, press: press.swell });
}

/** Over the right shoulder, across chest and back, down to the bag on the left hip. */
function strap(pen: Quill, b: Bones, rings: readonly Ring[], bag: Frame): void {
  const { k } = b;
  const paint = b.look.satchel!;
  const ends = [at(bag, -BOX[0] * 0.9 * k, 0, BOX[2] * 0.9 * k), at(bag, BOX[0] * 0.9 * k, 0, BOX[2] * 0.9 * k)];
  for (const front of [true, false]) {
    const pts: V3[] = [];
    const shown: boolean[] = [];
    const n = 9;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      // From the shoulder (angle a little before or behind the right) round to the left hip
      const angle = front ? mix(0.62, Math.PI * 0.93, t) : mix(-0.62, -Math.PI * 0.8, t);
      const level = mix(1.05, 5.1, t);
      const j = Math.min(rings.length - 2, Math.floor(level));
      const p = between(on(rings[j], angle, 1.03), on(rings[j + 1], angle, 1.03), level - j);
      pts.push(p);
      shown.push(seen(rings[Math.max(1, j)], angle) > -0.06);
    }
    const end = front ? ends[near(ends[0]) > near(ends[1]) === facing(b.chest.f) > 0 ? 0 : 1] : ends[near(ends[0]) > near(ends[1]) === facing(b.chest.f) > 0 ? 1 : 0];
    if (shown[n - 1]) {
      pts.push(end);
      shown.push(true);
    }
    for (const part of runs(pts.map(flat), shown)) band(pen, part, 1.5 * k, paint);
  }
}

export { circle, edgeShade, shadeOf, BALL };
