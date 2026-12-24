import { Container, Texture } from 'pixi.js';
import { RAYS, type BeanPose } from '../squeeze/types.ts';
import { CAB, CHASSIS, DARK, LINE, paintBus, WHEEL_R, type BusArt, type BusPic } from './bus/art.ts';
import { WallPath } from './bus/path.ts';
import { InkBatch, LIGHT, REG, type Pic } from './ink.ts';
import { INK, mix, PAPER, PINK, SUNFLOWER, TOMATO } from './palette.ts';
import { makeLook, PeopleView, restRing, type Mood, type PersonDraw } from './people.ts';

export const BUS_STATES = ['idle', 'driving', 'burst'] as const;
export type BusState = (typeof BUS_STATES)[number];

/** Everything the bus art reads. Units are those of the container the views sit in. */
export interface BusPose {
  /**
   * The wall round the people, x, y, …: from the upper edge of the door (at the rear, left), over the roof to the front, and
   * back along the floor to the lower edge of the door. The metal is drawn outside of it, people belong inside.
   */
  outline: ArrayLike<number>;
  /** Which points of the outline are the corners: rear top, front top, front bottom, rear bottom. */
  corners: readonly [number, number, number, number];
  /** More holes in the wall besides the door, such as a window or a hatch: first and last place in `outline`, as point numbers. */
  gaps?: readonly { from: number; to: number; heat?: number }[];
  /** How sore the lips of the door are, 0..1: they swell and go red where too many came in. The same for each gap. */
  doorHeat?: number;
  /** The good moment, 0..1: all lips swell and light up, as if the bus opened its mouth. */
  glow?: number;
  /** The stretch of the skirt for the motto: 0 = at the cab … 1 = at the door. Default: all of it. */
  motto?: { from: number; to: number };
  /** The old benches. Default: they are still in. */
  benches?: boolean;
  /** Where the luggage lies along the roof, 0 = rear … 1 = front (default 0.5), and its size (default 1). */
  rack?: { at: number; size: number };
  /** The leaf of the door, while it stands off the wall: middle, half its height, how it leans, how far it bends. */
  leaf?: { x: number; y: number; half: number; angle: number; bend: number } | null;
  /** Height of the street. */
  ground: number;
  /** 0 = at ease … 1 = about to burst. */
  strain: number;
  state: BusState;
  /** Seconds since the state began. Only the burst needs it. */
  since?: number;
  /** 0..5 */
  patches?: number;
  /** The seams have split for good and pink dough swells out between the plates: 0 = no … 1 = at the moment it happens. */
  rip?: number;
  plate: string;
  /** Units driven so far: turns the wheels. */
  distance?: number;
  /** What the headlights look at. Default: back at the belly when it is tight, else ahead. */
  lookAt?: { x: number; y: number } | null;
  /** Joint of the cab (floor, where it meets the belly). Default: from the outline. */
  cab?: { x: number; y: number; tilt: number };
}

/** Height of the bus floor above the street when nobody is in. Under full strain the springs give about 40. */
export const FLOOR_HEIGHT = 196;

/** Places to bolt things to. They follow every bulge and sag; `angle` is the way the metal runs there. */
export const ANCHORS = [
  'roof.rear', 'roof.mid', 'roof.front', 'rear.top', 'door.top', 'door.bottom', 'skirt.rear', 'skirt.mid', 'skirt.front', 'belly.mid', 'cab.roof', 'cab.hood', 'cab.mirror',
  'cab.window', 'cab.nose', 'bumper', 'exhaust', 'wheel.rear', 'wheel.front', 'whistle',
] as const;
export type Anchor = (typeof ANCHORS)[number];
export interface Spot {
  x: number;
  y: number;
  angle: number;
}

export interface BusOpts {
  /** Painted along the skirt. */
  motto?: string;
  /** Strength of the living line. */
  boil?: number;
}

const ROOF = 30;
const WALL = 25;
const SKIRT = CHASSIS;
const clamp01 = (x: number): number => (x < 0 ? 0 : x > 1 ? 1 : x);
const ramp = (x: number, a: number, b: number): number => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const hash = (n: number): number => {
  const x = Math.sin(n * 127.1 + 3.7) * 43758.5453;
  return x - Math.floor(x);
};

/**
 * The bus: a tiny cab with a face and a driver, dragging a belly of people. Put `back` behind the crowd and `front` before it.
 * Three draw calls. The two Tabela fonts must be loaded before the first BusView is made.
 */
export class BusView {
  readonly back: Container;
  readonly front = new Container({ label: 'bus front' });
  /** Upgrade parts live here; see `attach`. */
  readonly partsBack = new Container({ label: 'bus parts, behind the people' });
  readonly partsFront = new Container({ label: 'bus parts, in front' });
  boil: number;

  private readonly art: BusArt;
  private readonly texture: Texture;
  private readonly rear: InkBatch;
  private readonly over: InkBatch;
  private readonly driver = new PeopleView({ max: 1 });
  private readonly driverDraw: PersonDraw;
  private readonly path = new WallPath();
  /** What others measure with, in units of the bus: in Act II people are drawn larger than it, and `spot` answers in their units. */
  unit = 1;
  private readonly spots = Object.fromEntries(ANCHORS.map((a) => [a, { x: 0, y: 0, angle: 0 }])) as Record<Anchor, Spot>;
  private readonly bolted: { anchor: Anchor; node: Container; turn: boolean }[] = [];
  private time = 0;
  private eye = { top: 0.2, low: 0, size: 1, x: 0, y: 0, pupil: 0.42, slant: 0, brow: 0, tilt: 0 };
  private charm = { a: 0, v: 0, x: 0, y: 0, ready: false };
  private blinkAt = 1.6;
  private gone = 0;
  private readonly popped: { x: number; y: number }[] = [];
  /** Share of the rivets that this crowd has cost so far. */
  private loss = 0;

  /** Whoever sits at the wheel: for the one time that nobody does. */
  get seat(): Container {
    return this.driver.view;
  }

  constructor(opts: BusOpts = {}) {
    this.art = paintBus(opts.motto ?? 'ROOM FOR ONE MORE');
    this.boil = opts.boil ?? 1;
    this.texture = Texture.from(this.art.canvas);
    this.texture.source.autoGenerateMipmaps = true;
    this.rear = new InkBatch(this.texture.source, 'bus back');
    this.over = new InkBatch(this.texture.source, 'bus front');
    this.back = new Container({ label: 'bus back', children: [this.rear.view, this.partsBack] });
    this.front.addChild(this.driver.view, this.over.view, this.partsFront);
    const look = makeLook('driver', 7);
    this.driverDraw = {
      look, mood: 'calm', crowd: false, legs: 0, arms: 'wheel',
      pose: { id: 1, x: 0, y: 0, vx: 0, vy: 0, tilt: 0, rest: 47, ray: new Float32Array(RAYS), squeeze: 0, wall: 0 } satisfies BeanPose,
    };
  }

  /** The middle of the number plate, where it hangs now, in the units of `spot`. */
  readonly plate = { x: 0, y: 0 };

  /** Where an anchor is now. Live object: do not keep copies. */
  spot(a: Anchor): Readonly<Spot> {
    const s = this.spots[a];
    return this.unit === 1 ? s : { x: s.x * this.unit, y: s.y * this.unit, angle: s.angle };
  }

  /** Bolt a part on. It is placed at the anchor every frame, and turned with the metal unless `turn` is false. Returns "take it off". */
  attach(node: Container, anchor: Anchor, o: { behind?: boolean; turn?: boolean } = {}): () => void {
    (o.behind ? this.partsBack : this.partsFront).addChild(node);
    const entry = { anchor, node, turn: o.turn ?? true };
    this.bolted.push(entry);
    return () => {
      const i = this.bolted.indexOf(entry);
      if (i >= 0) this.bolted.splice(i, 1);
      node.removeFromParent();
    };
  }

  /** Places where a rivet came off since the last call: for sparks and pings. */
  takeRivets(): { x: number; y: number }[] {
    return this.popped.splice(0);
  }

  destroy(): void {
    this.driver.destroy();
    this.rear.destroy();
    this.over.destroy();
    this.back.destroy();
    this.front.destroy();
    this.texture.destroy(true);
  }

  update(pose: BusPose, dt: number): void {
    this.time += dt;
    const t = this.time;
    const strain = clamp01(pose.strain);
    const burst = pose.state === 'burst';
    const since = pose.since ?? 9;
    const path = this.path;
    path.set(pose.outline, pose.corners);
    const [rt, ft, fb, rb] = path.corner as unknown as [number, number, number, number];
    const o = { x: 0, y: 0 };

    // The cab hangs on the lower front corner. When it gets really tight, everything trembles.
    const shake = burst ? 0 : ramp(strain, 0.62, 1) * 3.2;
    const jx = shake * Math.sin(t * 71) + (pose.state === 'driving' ? 0.8 * Math.sin(t * 31) : 0);
    const jy = shake * Math.sin(t * 83 + 1) + (pose.state === 'driving' ? 1.6 * Math.sin(t * 27) : 0.7 * Math.sin(t * 21));
    path.at(fb, 0, o);
    const cab = pose.cab ?? { x: o.x + 26, y: o.y, tilt: ramp(strain, 0.2, 1) * -0.06 };
    const cx = cab.x + jx;
    const cy = cab.y + jy;
    const cos = Math.cos(cab.tilt);
    const sin = Math.sin(cab.tilt);
    const C = (x: number, y: number): { x: number; y: number } => ({ x: cx + x * cos - y * sin, y: cy + x * sin + y * cos });

    this.drawBack(pose, burst, rt, ft, fb, rb);
    this.drawDriver(pose, strain, burst, since, C, cab.tilt, dt);

    const b = this.over;
    const pics = this.art.pics;
    b.boil = this.boil;
    b.begin(cx, cy);

    // -- wheels and springs, under everything
    const wheels: { x: number; top: number }[] = [];
    const floor = (f: number): { x: number; y: number } => {
      const q = { x: 0, y: 0 };
      path.at(fb + (rb - fb) * (1 - f), SKIRT, q);
      return q;
    };
    if (!burst) {
      const q = floor(0.25);
      wheels.push({ x: q.x, top: q.y });
    }
    const fw = C(CAB.wheel.x, CHASSIS);
    wheels.push({ x: fw.x, top: fw.y });
    const wy = pose.ground - WHEEL_R;
    const roll = (pose.distance ?? 0) / WHEEL_R;
    for (const w of wheels) {
      const squat = 1 - 0.1 * ramp(strain, 0.3, 1);
      const cap = wy - WHEEL_R * squat - 5;
      const gap = Math.max(5, cap - w.top + 8);
      b.pic(pics.spring, { x: w.x, y: w.top - 5, sx: 1 + 0.25 * (1 - Math.min(1, gap / 44)), sy: gap / 40 });
      b.ribbon([w.x - 44, cap + 4, w.x + 44, cap + 4], 6, INK);
      b.ribbon([w.x, cap + 4, w.x, wy], 7, INK);
      b.pic(pics.wheel, { x: w.x, y: wy + (1 - squat) * WHEEL_R, rot: roll, sx: 2 - squat, sy: squat });
    }
    if (!burst) {
      path.at(rb - 40, SKIRT - 14, o);
      const chug = pose.state === 'driving' ? 1 : 0.3;
      for (let i = 0; i < 3; i++) {
        const u = (t * (0.5 + chug * 0.5) + i / 3) % 1;
        b.pic(pics.puff, { x: o.x - 66 - u * 74 * (0.6 + chug), y: o.y + 16 - u * 22, rot: u * 1.2 + i, sx: (0.14 + 0.42 * u) * Math.min(1, (1 - u) * 5) });
      }
      b.pic(pics.exhaust, { x: o.x, y: o.y + 14, rot: 0.04 * Math.sin(t * 26) });
    }

    // -- the belly's shell
    if (burst) this.drawTorn(b, path, pose.ground, since, rt, ft, fb, rb);
    else this.drawShell(b, path, strain, pose, rt, ft, fb, rb, dt);

    // -- the cab
    const place = (x: number, y: number, rot = 0, sx = 1, sy = sx): { x: number; y: number; rot: number; sx: number; sy: number } => ({ ...C(x, y), rot: rot + cab.tilt, sx, sy });
    const lag = Math.sin(t * 5.2) * 0.02 + shake * 0.02 * Math.sin(t * 60);
    if (burst) {
      b.pic(pics.torn, place(0, 0));
      // All that is left of the driving.
      b.pic(pics.steering, place(CAB.driver.x + 50, CAB.driver.y + 70 + 3 * Math.sin(t * 2.4), 0.25 * Math.sin(t * 2), 1.15));
    }
    else {
      b.pic(pics.sign, place(CAB.sign.x, CAB.sign.y + 4, lag));
      this.drawWhistle(b, place, strain, t);
      b.pic(pics.steering, place(CAB.steering.x, CAB.steering.y, 0.05 * Math.sin(t * 3)));
      b.pic(pics.cab, place(0, 0));
      b.pic(pics.mirror, place(CAB.mirror.x, CAB.mirror.y, lag * 2 + ramp(strain, 0.4, 0.9) * 0.25));
    }
    this.drawFace(b, pose, strain, burst, since, C, cab.tilt, dt);
    b.end(t);

    // -- anchors, and what is bolted to them
    const S = this.spots;
    const set = (a: Anchor, x: number, y: number, angle: number): void => {
      S[a].x = x;
      S[a].y = y;
      S[a].angle = angle;
    };
    const on = (a: Anchor, s: number, out: number, turn = 0): void => {
      path.at(s, out, o);
      set(a, o.x, o.y, path.angle(s) + turn);
    };
    on('roof.rear', rt + (ft - rt) * 0.16, ROOF);
    on('roof.mid', rt + (ft - rt) * 0.5, ROOF);
    on('roof.front', rt + (ft - rt) * 0.84, ROOF);
    on('rear.top', rt * 0.5, WALL);
    on('door.top', 0, WALL * 0.5);
    on('door.bottom', path.length, WALL * 0.5);
    on('skirt.front', fb + (rb - fb) * 0.12, SKIRT * 0.5, Math.PI);
    on('skirt.mid', fb + (rb - fb) * 0.5, SKIRT * 0.5, Math.PI);
    on('skirt.rear', fb + (rb - fb) * 0.88, SKIRT * 0.5, Math.PI);
    on('exhaust', rb - 40, SKIRT - 14, Math.PI);
    path.at((rt + ft) / 2, 0, o);
    const mx = o.x;
    const my = o.y;
    path.at((fb + rb) / 2, 0, o);
    set('belly.mid', (mx + o.x) / 2, (my + o.y) / 2, 0);
    for (const [a, p] of [['cab.roof', [116, -388]], ['cab.hood', [310, -224]], ['cab.mirror', [CAB.mirror.x + 40, CAB.mirror.y - 20]], ['cab.window', [110, -284]], ['cab.nose', [CAB.nose.x, CAB.nose.y]], ['bumper', [CAB.bumper.x, CAB.bumper.y]], ['whistle', [CAB.whistle.x, CAB.whistle.y - 50]]] as const) {
      const q = C(p[0], p[1]);
      set(a, q.x, q.y, cab.tilt);
    }
    set('wheel.rear', wheels[0]!.x, wy, roll);
    set('wheel.front', fw.x, wy, roll);
    for (const { anchor, node, turn } of this.bolted) {
      node.position.set(S[anchor].x, S[anchor].y);
      if (turn) node.rotation = S[anchor].angle;
    }
  }

  // -------------------------------------------------------------------------------------------------------- behind people

  private drawBack(pose: BusPose, burst: boolean, rt: number, ft: number, fb: number, rb: number): void {
    const b = this.rear;
    const { pics } = this.art;
    const path = this.path;
    const o = { x: 0, y: 0 };
    const q = { x: 0, y: 0 };
    path.at(fb, 0, o);
    b.boil = this.boil;
    b.begin(o.x, o.y);
    if (!burst) {
      const pts: number[] = [];
      for (let s = 0; s <= path.length; s += 24) {
        path.at(s, 8, q);
        pts.push(q.x, q.y);
      }
      path.at(path.length, 8, q);
      pts.push(q.x, q.y);
      path.at((rt + ft) / 2, 0, q);
      const top = q.y;
      const high = Math.max(60, o.y - top);
      b.area(pts, DARK, (_x, y) => 0.5 * clamp01((y - top) / high - 0.35));
      const span = ft - rt;
      const n = Math.max(1, Math.round(span / 210));
      for (let i = 0; i < n; i++) {
        path.at(rt + (span * (i + 0.5)) / n, 0, q);
        b.pic(pics.window, { x: q.x, y: q.y + high * 0.36, sx: Math.min(1.25, high / 330) });
      }
      const m = Math.max(1, Math.round(span / 190));
      for (let i = 0; i < m && pose.benches !== false; i++) {
        path.at(fb + ((rb - fb) * (i + 0.5)) / m, -2, q);
        b.pic(pics.bench, { x: q.x, y: q.y, sx: 1.1 });
      }
      const sway = Math.sin(this.time * 2.2) * 0.08;
      const h = Math.max(2, Math.round(span / 120));
      for (let i = 0; i < h; i++) {
        path.at(rt + (span * (i + 0.5)) / h, -12, q);
        b.pic(pics.handle, { x: q.x, y: q.y, rot: sway * (1 + 0.4 * Math.sin(i * 2)), sx: 1.15 });
      }
    }
    // Inside of the cab, behind the driver.
    path.at(fb, 0, o);
    const x = pose.cab?.x ?? o.x + 26;
    const y = pose.cab?.y ?? o.y;
    if (!burst) b.area([x + 6, y - 356, x + 180, y - 354, x + 230, y - 216, x + 226, y - 170, x + 6, y - 170], DARK, (_x, yy) => 0.4 * clamp01((yy - y + 330) / 160));
    b.pic(pics.seat, { x: x + 62, y: y - 118, sx: 1.05 });
    b.end(this.time);
  }

  // ------------------------------------------------------------------------------------------------------------- driver

  private drawDriver(pose: BusPose, strain: number, burst: boolean, since: number, C: (x: number, y: number) => { x: number; y: number }, tilt: number, dt: number): void {
    const d = this.driverDraw;
    const p = d.pose;
    const at = C(CAB.driver.x, CAB.driver.y + (burst ? 34 : 0) + 3 * Math.sin(this.time * 2.4));
    p.x = at.x;
    p.y = at.y;
    p.tilt = tilt + (burst ? 0.08 * Math.sin(this.time * 3) : ramp(strain, 0.4, 1) * -0.1);
    restRing(d.look, 47, p.ray as Float32Array);
    let mood: Mood = 'calm';
    if (burst) mood = since < 0.5 ? 'shocked' : 'dazed';
    else if (pose.state === 'driving') mood = strain > 0.55 ? 'squeezed' : 'calm';
    else if (strain > 0.9) mood = 'crushed';
    else if (strain > 0.62) mood = 'shocked';
    else if (strain > 0.35) mood = 'waiting';
    d.mood = mood;
    // Looks back over the shoulder as it gets tight.
    const back = this.spots['belly.mid'];
    d.lookAt = strain > 0.3 && !burst ? { x: back.x, y: at.y + 10 } : { x: at.x + 300, y: at.y + 40 };
    this.driver.boil = this.boil;
    this.driver.update([d], dt);
  }

  // -------------------------------------------------------------------------------------------------------------- shell

  private thickness(s: number, rt: number, ft: number, fb: number, rb: number): number {
    const k = (c: number, w: number): number => ramp(s, c - w, c + w);
    let w = WALL + (ROOF - WALL) * k(rt, 40);
    w += (14 - ROOF) * k(ft, 40);
    w += (SKIRT - 14) * k(fb, 34);
    w += (WALL + 4 - SKIRT) * k(rb, 34);
    return w;
  }

  private band(b: InkBatch, path: WallPath, s0: number, s1: number, width: (s: number) => number, color: number, map?: (s: number, out: number, o: { x: number; y: number }) => void): void {
    const n = Math.max(2, Math.ceil(Math.abs(s1 - s0) / 11));
    const o = { x: 0, y: 0 };
    const at = map ?? ((s: number, out: number, q: { x: number; y: number }): void => path.at(s, out, q));
    let last = -1;
    for (let i = 0; i <= n; i++) {
      const s = s0 + ((s1 - s0) * i) / n;
      const w = width(s);
      const e = LINE * 0.5 + 2;
      at(s, -e, o);
      const x0 = o.x;
      const y0 = o.y;
      at(s, w + e, o);
      const nx = (o.x - x0) / (w + 2 * e);
      const ny = (o.y - y0) / (w + 2 * e);
      const shade = -(nx * LIGHT.x + ny * LIGHT.y);
      // The colour slipped by REG: on the lit edge a sliver of paper shows.
      const lit = clamp01(-(nx * REG.x + ny * REG.y) - 0.6);
      const a = b.corner(x0, y0, lit, 0, s, -e, 3, color, w, LINE, clamp01(0.12 + shade * 0.3), w - 5);
      b.corner(o.x, o.y, lit, 0, s, w + e, 3, color, w, LINE, clamp01(0.16 + shade * 0.62), w - 5);
      if (last >= 0) {
        b.tri(last, last + 1, a);
        b.tri(last + 1, a + 1, a);
      }
      last = a;
    }
  }

  private drawShell(b: InkBatch, path: WallPath, strain: number, pose: BusPose, rt: number, ft: number, fb: number, rb: number, dt: number): void {
    const { pics } = this.art;
    const o = { x: 0, y: 0 };
    const q = { x: 0, y: 0 };
    const len = path.length;
    const t = this.time;
    const width = (s: number): number => this.thickness(s, rt, ft, fb, rb);

    // The wall in pieces, from hole to hole.
    const gaps = (pose.gaps ?? []).map((g): [number, number, number] => [path.distance(g.from), path.distance(g.to), g.heat ?? 0]).filter(([a, z]) => z - a > 6);
    const sore = pose.doorHeat ?? 0;
    const walls: [number, number][] = [];
    const lips: [number, 1 | -1, number][] = [];
    let start = 0;
    let hot = sore;
    for (const [a, z, heat] of [...gaps, [len, len, sore] as const]) {
      walls.push([start, a]);
      lips.push([start, 1, hot], [a, -1, heat]);
      start = z;
      hot = heat;
    }
    const free = (s: number, margin: number): boolean => gaps.every(([a, z]) => s < a - margin || s > z + margin);

    // Luggage first, so that its feet stand behind the edge of the roof.
    const mid = rt + (ft - rt) * (pose.rack?.at ?? 0.5);
    const room = Math.min(1.25, (ft - rt) / 520) * (pose.rack?.size ?? 1);
    if (room > 0.02) b.bent(pics.rack, 14, 1, (x, y, r) => path.at(mid + x * room, ROOF - 2 - y * room, r));

    // Rubber lips on the door: the mouth where everybody goes in.
    const glow = clamp01(pose.glow ?? 0);
    for (const [s, dir, heat] of lips) {
      const h = Math.min(1, heat);
      const fat = 1 + 0.42 * h * (1 + 0.12 * Math.sin(t * 13)) + 0.34 * glow;
      const color = mix(mix(PINK, TOMATO, h * 0.85), SUNFLOWER, glow * 0.92);
      const lip: number[] = [];
      for (let i = 0; i <= 4; i++) {
        path.at(s + dir * i * 9, WALL * 0.5, q);
        lip.push(q.x, q.y);
      }
      path.at(s, WALL * 0.5, q);
      const r = WALL * 0.5 + 6;
      b.disc(q.x, q.y, r * fat + 7, INK);
      b.ribbon(lip, [13, 13, 12, 9, 5].map((w) => (WALL * 0.5 + w - 7) * fat + 7), INK);
      b.disc(q.x, q.y, r * fat, color, 0, 0.35);
      b.ribbon(lip, [6, 6, 5, 3, 0].map((w) => (WALL * 0.5 + w) * fat), color, 0, 0.35);
      b.disc(q.x - 5, q.y - 6, 4.2 + 3 * glow, PAPER);
    }
    for (const [a, z] of walls) if (z - a > 60) this.band(b, path, a + 26, z - 26, width, TOMATO);
    for (const s of walls.flatMap(([a, z]) => (z - a > 60 ? [a + 26, z - 26] : []))) {
      const w = width(s);
      path.at(s, -LINE * 0.3, o);
      path.at(s, w + LINE * 0.3, q);
      b.ribbon([o.x, o.y, q.x, q.y], LINE * 0.5, INK);
    }

    // A painted stripe round the body.
    for (const [a, z] of walls) {
      const stripe: number[] = [];
      for (let s = a + 40; s <= Math.min(z - 40, fb - 50); s += 12) {
        path.at(s, width(s) * 0.42, q);
        stripe.push(q.x, q.y);
      }
      if (stripe.length > 4) b.ribbon(stripe, 3.2, PAPER);
    }

    // Seams: closed lines at first, then they gape and only the thread holds.
    const open = ramp(strain, 0.22, 0.95);
    const rip = Math.max(0, pose.rip ?? 0);
    const gape = (s: number, k: number): void => {
      if (!free(s, 50)) return;
      const w = width(s);
      const g = 1.6 + open * k * 13 + rip * (9 + 12 * k);
      const pt = (ds: number, out: number): number[] => {
        path.at(s + ds, out, q);
        return [q.x, q.y];
      };
      if (rip > 0.02) {
        // The belly itself: it was never only metal.
        const swell = w + rip * (15 + 9 * k) + 2.5 * open * Math.sin(t * 5 + s * 0.05);
        const wide = g * (1 + 0.35 * rip);
        const dough = (d: number): number[] => [
          ...pt(0, w * 0.4), ...pt(-wide * 0.55 - d, w * 0.08 - d), ...pt(-wide * 0.62 - d, w * 0.8), ...pt(-wide * 0.95 - d, w + (swell - w) * 0.45), ...pt(-wide * 0.55, swell * 0.98 + d),
          ...pt(0, swell + 3 + d), ...pt(wide * 0.55, swell * 0.98 + d), ...pt(wide * 0.95 + d, w + (swell - w) * 0.45), ...pt(wide * 0.62 + d, w * 0.8), ...pt(wide * 0.55 + d, w * 0.08 - d), ...pt(-wide * 0.55 - d, w * 0.08 - d),
        ];
        b.area(dough(5.5), INK);
        b.area(dough(0), PINK, () => 0.24);
        const shine = [...pt(-wide * 0.5, swell - 5), ...pt(-wide * 0.1, swell - 2)];
        b.ribbon(shine, 2.6, PAPER);
        for (let i = 0; i < 2; i++) {
          const y = w * (0.34 + 0.4 * i);
          const line = [...pt(-wide - 9, y - 3), ...pt(-wide * 0.4, y + 2), ...pt(wide * 0.4, y - 2), ...pt(wide + 9, y + 3)];
          b.ribbon(line, 4, INK);
          b.ribbon(line, 1.8, PAPER);
        }
      } else if (g > 3.4) {
        b.area([...pt(-g * 0.35, 0), ...pt(-g * 0.9, w * 0.5), ...pt(-g * 0.6, w), ...pt(g * 0.6, w), ...pt(g * 0.9, w * 0.5), ...pt(g * 0.35, 0)], INK);
        b.area([...pt(-g * 0.1, w * 0.12), ...pt(-g * 0.5, w * 0.5), ...pt(-g * 0.25, w * 0.88), ...pt(g * 0.25, w * 0.88), ...pt(g * 0.5, w * 0.5), ...pt(g * 0.1, w * 0.12)], PINK);
        const n = w > 50 ? 4 : 2;
        for (let i = 0; i < n; i++) {
          const y = (w * (i + 0.7)) / (n + 0.4);
          const line = [...pt(-g - 7, y - 3), ...pt(0, y + (i % 2 ? 2 : -2)), ...pt(g + 7, y + 3)];
          b.ribbon(line, 3.4, INK);
          b.ribbon(line, 1.4, PAPER);
        }
      } else {
        b.ribbon([...pt(0, 1), ...pt(0.6, w * 0.5), ...pt(0, w - 1)], 1.9, INK);
      }
    };
    const count = Math.max(2, Math.round((ft - rt) / 175));
    for (let i = 0; i < count; i++) gape(rt + ((ft - rt) * (i + 0.5)) / count, 0.7 + 0.5 * hash(i));
    for (const [f, k] of [[0.07, 0.9], [0.93, 1.1]] as const) gape(fb + (rb - fb) * f, k);
    gape(rt * 0.52, 0.8);

    // Rivets; from half strain on they ping off, always the same ones first. What is off stays off until the bus is empty again: it
    // breathes in many times, but nobody bolts them back on in between.
    this.loss = strain < 0.25 ? 0 : Math.max(this.loss, ramp(strain, 0.5, 1) * 0.62);
    let off = 0;
    let i = 0;
    for (let s = 46; s < len - 40; s += 41, i++) {
      if ((s > ft + 10 && s < fb + 20) || !free(s, 36)) continue;
      const w = width(s);
      const lost = hash(i * 3.1) < this.loss;
      path.at(s, s > fb ? 11 : w * 0.76, q);
      if (lost) {
        off++;
        b.disc(q.x, q.y, 2.8, INK);
        if (off > this.gone) this.popped.push({ x: q.x, y: q.y });
      } else b.disc(q.x, q.y, 5, PAPER, 2.2, 0.2);
    }
    this.gone = off;

    // Bobble fringe under the roof: kept short, because the eyes of the top row are right behind it.
    const n = Math.max(1, Math.round((ft - rt - 30) / 124));
    for (let k = 0; k < n; k++) {
      const s0 = rt + 15 + ((ft - rt - 30) * k) / n;
      const f = (ft - rt - 30) / n / 120;
      if (!free(s0, 12) || !free(s0 + 60 * f, 60) || !free(s0 + 120 * f, 12)) continue;
      b.bent(pics.fringe, 6, 1, (x, y, r) => {
        const s = s0 + x * f;
        path.at(s, 5 - y * 0.62, r);
        r.x += Math.max(0, y - 10) * (0.12 * Math.sin(t * 2.6 + s * 0.02) + 0.12 * ramp(strain, 0.6, 1) * Math.sin(t * 37 + s));
      });
    }

    // Motto on the skirt; it bends with the belly.
    const { from, to } = pose.motto ?? { from: 0, to: 1 };
    const fit = Math.min(1.08, ((rb - fb) * (to - from) - 150) / this.art.mottoWidth);
    if (fit > 0.3) b.bent(pics.motto, 26, 2, (x, y, r) => path.at(fb + ((rb - fb) * (from + to)) / 2 - x * fit, SKIRT * 0.54 + y * fit, r));

    // Patches: what earlier bursts left.
    const spots = [[rt + (ft - rt) * 0.2, ROOF * 0.5, 0.2], [fb + (rb - fb) * 0.9, SKIRT * 0.5, -0.25], [rt * 0.9, WALL * 0.4, 0.5], [rt + (ft - rt) * 0.82, ROOF * 0.45, -0.2], [fb + (rb - fb) * 0.1, SKIRT * 0.56, 0.3]] as const;
    for (let k = 0; k < Math.min(5, pose.patches ?? 0); k++) {
      const [s, out, turn] = spots[k]!;
      path.at(s, out, q);
      const pic = ([pics.patch0, pics.patch1, pics.patch2, pics.patch1, pics.patch0] as const)[k]!;
      b.pic(pic, { x: q.x, y: q.y, rot: turn, sx: k === 2 ? 0.8 : 0.92 });
    }

    if (pose.leaf) this.drawLeaf(b, pose.leaf);

    // The charm swings at the rear corner, a little behind every shove.
    path.at(rt * 0.96, WALL + 2, q);
    this.swing(q.x, q.y, dt);
    b.pic(pics.charm, { x: q.x, y: q.y, rot: this.charm.a, sx: 0.95 });
  }

  /** The door itself: a tin plate with a rubber edge and a handle, bent by whoever is behind it. */
  private drawLeaf(b: InkBatch, l: NonNullable<BusPose['leaf']>): void {
    const c = Math.cos(l.angle);
    const s = Math.sin(l.angle);
    const line = (out: number, from = -1, to = 1): number[] => {
      const p: number[] = [];
      for (let i = 0; i <= 8; i++) {
        const u = from + ((to - from) * i) / 8;
        const x = out - l.bend * (1 - u * u);
        const y = u * l.half;
        p.push(l.x + x * c - y * s, l.y + x * s + y * c);
      }
      return p;
    };
    b.ribbon(line(0), 17, INK);
    for (const u of [-1, 1]) {
      const p = line(0, u, u);
      b.disc(p[0]!, p[1]!, 24, INK);
      b.disc(p[0]!, p[1]!, 16, PINK, 0, 0.35);
      b.disc(p[0]! - 5, p[1]! - 6, 4, PAPER);
    }
    b.ribbon(line(0, -0.86, 0.86), 10.5, TOMATO, 0, 0.25);
    b.ribbon(line(-3, -0.8, 0.8), 2.6, PAPER);
  }

  /** A place on the roof: `u` 0 = rear … 1 = front and then `along` units further, `out` units off the edge. For whoever sits there. */
  onRoof(u: number, along: number, out: number, o: { x: number; y: number }): void {
    const [a, b] = this.path.corner;
    this.path.at(a! + (b! - a!) * u + along, out, o);
  }
  /** The same on the skirt: `u` 0 = cab … 1 = door. */
  onSkirt(u: number, along: number, out: number, o: { x: number; y: number }): void {
    const [, , a, b] = this.path.corner;
    this.path.at(a! + (b! - a!) * u + along, out, o);
  }

  private swing(x: number, y: number, dt: number): void {
    const c = this.charm;
    if (!c.ready) {
      c.ready = true;
      c.x = x;
      c.y = y;
    }
    c.v += (x - c.x) * 1.2 - (c.a * 43 - 2 * Math.sin(this.time * 1.7)) * dt;
    c.v *= Math.exp(-1.8 * dt);
    c.a = Math.max(-1, Math.min(1, c.a + c.v * dt));
    c.x = x;
    c.y = y;
  }

  /** What is left of the belly: the roof peeled back like a tin, the floor drooping to the street. */
  private drawTorn(b: InkBatch, path: WallPath, ground: number, since: number, rt: number, ft: number, fb: number, rb: number): void {
    const { pics } = this.art;
    const o = { x: 0, y: 0 };
    const kick = Math.exp(-since * 2.2) * Math.sin(since * 17);
    const spread = Math.min(1, since * 7);
    // The front wall still stands by the cab; from there the roof curls back like the lid of a tin.
    path.at(fb, 0, o);
    const [ax, ay] = [o.x + 4, o.y + 20];
    const long = Math.min(640, (ft - rt) * 0.95);
    const bend = (v: number): number => -Math.PI / 2 - (0.1 + 0.9 * v + 2.9 * v * v) * spread * (1 + 0.1 * kick);
    const peel = (s: number, out: number, q: { x: number; y: number }): void => {
      const u = s / long;
      let x = ax;
      let y = ay;
      const n = 14;
      for (let i = 0; i < n; i++) {
        const w = bend((u * (i + 0.5)) / n);
        x += (Math.cos(w) * s) / n;
        y += (Math.sin(w) * s) / n;
      }
      // Outside is where the light was: the right-hand side on the way up.
      const w = bend(u) + Math.PI / 2;
      q.x = x + Math.cos(w) * out;
      q.y = y + Math.sin(w) * out;
    };
    const tip = { x: 0, y: 0 };
    const near = { x: 0, y: 0 };
    peel(long, ROOF * 0.5, tip);
    peel(long - 8, ROOF * 0.5, near);
    b.pic(pics.shard, { x: tip.x, y: tip.y, rot: Math.atan2(tip.y - near.y, tip.x - near.x) + Math.PI, sx: 0.8, sy: 0.66 });
    this.band(b, path, 0, long, () => ROOF, TOMATO, peel);
    const stripe: number[] = [];
    for (let s = 60; s <= long; s += 14) {
      peel(s, ROOF * 0.42, near);
      stripe.push(near.x, near.y);
    }
    b.ribbon(stripe, 3.2, PAPER);
    for (let s = 90; s < long - 20; s += 64) {
      peel(s, ROOF * 0.76, near);
      if (hash(s) < 0.45) b.disc(near.x, near.y, 2.8, INK);
      else b.disc(near.x, near.y, 5, PAPER, 2.2, 0.2);
    }
    for (let k = 0; k < 3; k++) {
      const s0 = long * 0.36 + k * 118;
      b.bent(pics.fringe, 6, 1, (x, y, r) => {
        peel(s0 + x * 0.98, -2, r);
        const w = bend((s0 + x) / long) - Math.PI / 2;
        // The bobbles hang down, whichever way the tin points.
        const hang = 0.35 + 0.65 * Math.max(0, Math.sin(w));
        r.x += Math.cos(w) * y * 0.6;
        r.y += Math.sin(w) * y * 0.6 + y * 0.4 * hang + Math.max(0, y - 10) * 0.1 * Math.sin(this.time * 3 + x * 0.1);
      });
    }
    // The floor, still with its motto, down to the street.
    path.at(fb, 0, o);
    const [gx, gy] = [o.x, o.y];
    const floorLong = Math.min(620, rb - fb);
    const sag = (s: number, out: number, q: { x: number; y: number }): void => {
      const u = s / floorLong;
      q.x = gx - s * (1 - 0.04 * u);
      q.y = gy + (Math.max(0, ground - SKIRT - 8 - gy) * u * u - 22 * Math.sin(u * 3)) * spread + kick * 26 * u * (1 - u) + out;
    };
    sag(floorLong, SKIRT * 0.5, tip);
    sag(floorLong - 8, SKIRT * 0.5, near);
    b.pic(pics.shard, { x: tip.x, y: tip.y, rot: Math.atan2(tip.y - near.y, tip.x - near.x) + Math.PI, sx: 1.2, sy: 1.1 });
    this.band(b, path, 0, floorLong, () => SKIRT, TOMATO, sag);
    for (let s = 40; s < floorLong - 20; s += 82) {
      sag(s, 11, o);
      b.disc(o.x, o.y, hash(s) < 0.4 ? 2.8 : 5, hash(s) < 0.4 ? INK : PAPER, hash(s) < 0.4 ? 0 : 2.2);
    }
    b.pic(pics.bench, { x: gx - 150, y: gy - 6, rot: -0.1, sx: 1.2 });
    // A spring where a seat was.
    sag(400, 0, o);
    b.pic(pics.spring, { x: o.x, y: o.y - 58 + kick * 20, rot: 0.14 * Math.sin(this.time * 6) * Math.exp(-since * 0.6), sx: 0.7, sy: 1.4 });
    const m = this.art.mottoWidth;
    const fit = Math.min(1.0, (floorLong - 70) / m);
    b.bent(pics.motto, 26, 2, (x, y, r) => sag(floorLong * 0.5 - x * fit, SKIRT * 0.54 + y * fit, r));
    // One wheel lies flat, the other rolls home.
    b.pic(pics.wheel, { x: gx - floorLong * 0.72, y: ground - 12, sx: 1.05, sy: 0.36 });
    const run = Math.min(1, since * 0.8);
    b.pic(pics.wheel, { x: gx - floorLong - 40 - 130 * run, y: ground - WHEEL_R, rot: -run * 4 });
    // Smoke, slowly going.
    for (let i = 0; i < 7; i++) {
      const u = (since * (0.32 + 0.1 * hash(i)) + hash(i * 2)) % 1;
      const fade = Math.min(1, (1 - u) * 3) * Math.min(1, u * 6);
      b.pic(pics.puff, { x: gx - 60 - 360 * hash(i * 5) + 30 * Math.sin(u * 5 + i), y: gy - 30 - u * 260, rot: i + u, sx: (0.35 + 0.8 * u) * fade });
    }
  }

  // --------------------------------------------------------------------------------------------------------------- face

  private drawWhistle(b: InkBatch, place: (x: number, y: number, rot?: number, sx?: number, sy?: number) => { x: number; y: number }, strain: number, t: number): void {
    const { pics } = this.art;
    const hiss = ramp(strain, 0.66, 0.95);
    const { x, y } = CAB.whistle;
    if (hiss > 0.02) {
      for (let i = 0; i < 6; i++) {
        const u = (t * (1.1 + hiss) + i / 6) % 1;
        const s = (0.18 + 0.75 * u) * hiss * Math.min(1, (1 - u) * 4);
        b.pic(pics.puff, { ...place(x + 30 + u * 120, y - 46 - u * 84 - 14 * Math.sin(u * 6), i + u * 1.4), sx: s, sy: s });
      }
    }
    b.pic(pics.whistle, place(x, y + 2, hiss * 0.12 * Math.sin(t * 53), 1, 1 + hiss * 0.1 * Math.sin(t * 47)));
  }

  private drawFace(b: InkBatch, pose: BusPose, strain: number, burst: boolean, since: number, C: (x: number, y: number) => { x: number; y: number }, tilt: number, dt: number): void {
    const { pics } = this.art;
    const e = this.eye;
    const t = this.time;
    const widen = ramp(strain, 0.35, 0.8);
    const bulge = ramp(strain, 0.78, 1);
    // Where to look: ahead, or back at what is happening behind.
    const here = C(CAB.nose.x, CAB.nose.y - 50);
    const back = this.spots['belly.mid'];
    const aim = pose.lookAt ?? (strain > 0.3 ? { x: back.x, y: back.y + 40 } : { x: here.x + 400, y: here.y + 60 });
    const l = Math.hypot(aim.x - here.x, aim.y - here.y) + 90;
    const k = 1 - Math.pow(2, -dt / 0.06);
    e.x += (((aim.x - here.x) / l) * 0.52 - e.x) * k;
    e.y += (((aim.y - here.y) / l) * 0.52 - e.y) * k;
    e.top += ((burst ? 0.42 : 0.3 - 0.3 * widen) - e.top) * k;
    e.size += (1 + 0.06 * widen + 0.24 * bulge - e.size) * k;
    e.pupil += (0.46 - 0.12 * widen - 0.14 * bulge - e.pupil) * k;
    e.brow += (-10 * widen - 20 * bulge - e.brow) * k;
    e.tilt += ((burst ? 0.5 : 0.06 + 0.4 * widen) - e.tilt) * k;
    e.slant += (-0.28 * widen * (1 - bulge) - e.slant) * k;
    if (t > this.blinkAt + 0.14) this.blinkAt = t + 1.8 + 2.4 * hash(Math.floor(t * 5));
    const shut = t > this.blinkAt && strain < 0.75;

    // Grille: a slot when calm, clenched teeth later.
    const grit = burst ? 0.25 : ramp(strain, 0.4, 0.95);
    const m = CAB.mouth;
    const w = 56 + 14 * grit;
    const h = 8.5 + 14 * grit;
    const frown = (x: number): number => (burst ? 7 * Math.sin(x * 0.07) : -13 * (1 - 1.7 * ramp(strain, 0.2, 0.8)) * (x / w) * (x / w) + 2.2 * grit * Math.sin(x * 0.16 + Math.floor(t * 9)));
    const row = (sign: number, n = 12): number[] => {
      const out: number[] = [];
      for (let i = 0; i <= n; i++) {
        const x = (-w + (2 * w * i) / n) * sign;
        const r = Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(x / w), 5)));
        const q = C(m.x + x, m.y + frown(x) + h * r * -sign);
        out.push(q.x, q.y);
      }
      return out;
    };
    const mouth = [...row(1), ...row(-1)];
    b.area(mouth, grit > 0.3 ? PAPER : INK);
    if (grit > 0.3) {
      const q0 = C(m.x - w + 4, m.y + frown(-w));
      const q1 = C(m.x, m.y + frown(0) + 1);
      const q2 = C(m.x + w - 4, m.y + frown(w));
      b.ribbon([q0.x, q0.y, q1.x, q1.y, q2.x, q2.y], 1.8, INK);
    }
    for (let i = -3; i <= 3; i++) {
      const x = (i * w) / 3.9;
      const a = C(m.x + x, m.y + frown(x) - h * 0.92);
      const z = C(m.x + x, m.y + frown(x) + h * 0.92);
      b.ribbon([a.x, a.y, z.x, z.y], grit > 0.3 ? 1.9 : 2.4, grit > 0.3 ? INK : PAPER);
    }
    mouth.push(mouth[0]!, mouth[1]!, mouth[2]!, mouth[3]!);
    b.ribbon(mouth, 3.2, INK);

    // Bumper: the lower lip.
    const p = CAB.bumper;
    const bump: number[] = [];
    const tone: number[] = [];
    const drop = burst ? 0.16 : 0;
    for (let i = 0; i <= 14; i++) {
      const x = -p.half + (2 * p.half * i) / 14;
      const u = x / p.half;
      const y = p.y + 8 - 15 * (1 - 2.1 * ramp(strain, 0.15, 0.75)) * u * u + (grit > 0 ? 3.4 * grit * Math.sin(u * 7 + Math.floor(t * 9) * 1.3) : 0) + (burst ? (x + p.half) * drop + 8 * Math.sin(u * 4) : 0);
      const q = C(p.x + x, y);
      bump.push(q.x, q.y);
      tone.push(0.18 + 0.3 * Math.max(0, u));
    }
    const ends = [0, 14] as const;
    for (const i of ends) b.disc(bump[i * 2]!, bump[i * 2 + 1]!, 16.5, INK);
    b.ribbon(bump, 16.5, INK);
    for (const i of ends) b.disc(bump[i * 2]!, bump[i * 2 + 1]!, 10.5, PAPER, 0, 0.3);
    b.ribbon(bump, 10.5, PAPER, 0, tone);
    b.ribbon(bump.map((v, i) => (i % 2 ? v + 5 : v)).slice(2, -2), 1.5, INK);

    // Plate: the chin, on two bolts.
    const swing = burst ? 0.42 + 0.12 * Math.sin(t * 4) * Math.exp(-since * 0.5) : 0.03 * Math.sin(t * 6.3) + ramp(strain, 0.6, 1) * 0.05 * Math.sin(t * 50);
    const at = C(CAB.plate.x, CAB.plate.y + 8 + (burst ? 16 : 0));
    const rot = tilt + swing;
    b.pic(pics.plate, { ...at, rot, sx: 1.06 });
    Object.assign(this.plate, { x: at.x, y: at.y + 24 });
    this.write(b, pose.plate, at.x, at.y, rot);

    // Nose: a horn bulb.
    const n = C(CAB.nose.x, CAB.nose.y);
    b.disc(n.x, n.y + 2, 21 + 3 * bulge, INK);
    b.disc(n.x, n.y + 1, 15 + 3 * bulge, TOMATO, 0, 0.3);
    b.disc(n.x - 5, n.y - 5, 3.6, PAPER);

    // Eyes: chrome rings, glass, tin lids.
    for (const [i, spot] of [CAB.eyeFar, CAB.eyeNear].entries()) {
      const near = i === 1;
      const pop = near ? 1 : 0.97;
      const jolt = bulge * 1.4 * Math.sin(t * 60 + i);
      const q = C(spot.x + (near ? -4 : 4) * bulge + jolt, spot.y - 4 * bulge);
      const s = e.size * pop;
      b.disc(q.x, q.y, spot.ry * s + 12, INK);
      b.disc(q.x, q.y, spot.ry * s + 6, PAPER, 0, 0.45);
      const odd = burst ? (near ? 0 : 0.5) : 0;
      b.eye(q.x, q.y, spot.rx * s, spot.ry * s, {
        top: shut ? 1 : Math.max(0, e.top + odd), low: burst ? 0.12 : 0.1 * widen * (1 - bulge), lookX: burst ? 0.1 * Math.cos(t * 5 + i * 2) : e.x, lookY: burst ? 0.1 * Math.sin(t * 5 + i * 2) : e.y,
        pupil: burst ? 0.2 : e.pupil, slant: burst ? 0 : e.slant, line: 7.5, color: mix(SUNFLOWER, TOMATO, 0.35), flip: near,
      });
      // The lid's brow: worried means the inner ends go up.
      const tip = (near ? -1 : 1) * e.tilt;
      const lift = C(spot.x, spot.y + e.brow - (burst && near ? 16 : 0));
      b.pic(pics.visor, { x: lift.x + jolt, y: lift.y + 3, rot: tilt + tip * 0.8, sx: (near ? -1 : 1) * (spot.ry / 50) * 1.04, sy: (spot.ry / 50) * 1.04 });
    }
  }

  /** Text on the plate, in glyphs of the atlas. */
  private write(b: InkBatch, text: string, x: number, y: number, rot: number): void {
    const { advance, pics } = this.art;
    let w = 0;
    for (const c of text) w += advance.get(c) ?? 12;
    const k = Math.min(1, 116 / Math.max(1, w));
    const cos = Math.cos(rot);
    const sin = Math.sin(rot);
    let px = 9 - (w * k) / 2;
    const py = 26 + 15 * k + 1;
    for (const c of text) {
      const pic: Pic | undefined = pics[`g${c}` as BusPic];
      if (pic) b.pic(pic, { x: x + px * cos - py * sin, y: y + px * sin + py * cos, rot, sx: k });
      px += (advance.get(c) ?? 12) * k;
    }
  }
}
