import { Container, Texture } from 'pixi.js';
import { approach, Spring } from '../../engine/spring.ts';
import { strips } from '../../engine/strips.ts';
import { curve, InkBatch, noise1, PicAtlas, printShop, LIGHT, type Pic } from '../ink.ts';
import { INK, mix, PAPER, PINK, SUNFLOWER } from '../palette.ts';
import { artOf } from './art/index.ts';
import { ell, F, Kit, openAt, resample } from './kit.ts';
import { dipBrush, FOLK, orderFolk, type Feel } from './folk.ts';
import { SoftBody, type Doorway, type Drive, type SoftSpec, type Spot } from './soft.ts';
import { MOUTHS, type GiantArt, type GiantKind, type GiantMood, type GiantPose, type MouthShape, type Stage } from './types.ts';

/** What a mood does to the face. Lids: 0 open … 1 shut; `slant` > 0 = worried; `brow` < 0 = up. */
interface Face {
  top: number;
  low: number;
  slant: number;
  pupil: number;
  eye: number;
  brow: number;
  tilt: number;
  mouth: MouthShape;
  folk: Feel;
  shake: number;
  sweat: number;
}
const FACES: Record<GiantMood, Face> = {
  calm: { top: 0.2, low: 0, slant: 0, pupil: 1, eye: 1, brow: 0, tilt: 0, mouth: 'smile', folk: 'calm', shake: 0, sweat: 0 },
  worried: { top: 0.1, low: 0, slant: 0.18, pupil: 0.86, eye: 1.05, brow: -14, tilt: 0.24, mouth: 'wavy', folk: 'worried', shake: 0.15, sweat: 0.4 },
  squeezed: { top: 0.3, low: 0.26, slant: -0.12, pupil: 0.72, eye: 1.08, brow: 8, tilt: -0.16, mouth: 'grit', folk: 'worried', shake: 0.6, sweat: 1 },
  stuck: { top: 0, low: 0, slant: 0.1, pupil: 0.62, eye: 1.2, brow: -26, tilt: 0.34, mouth: 'grit', folk: 'scream', shake: 1, sweat: 1.6 },
  popped: { top: 0, low: 0, slant: 0.2, pupil: 0.5, eye: 1.28, brow: -34, tilt: 0.24, mouth: 'scream', folk: 'scream', shake: 0, sweat: 0.6 },
  asleep: { top: 0.97, low: 0, slant: 0.05, pupil: 1, eye: 0.98, brow: 8, tilt: 0.12, mouth: 'sleep', folk: 'asleep', shake: 0, sweat: 0 },
  jetlag: { top: 0.56, low: 0.14, slant: 0.14, pupil: 0.92, eye: 1, brow: -4, tilt: 0.2, mouth: 'wavy', folk: 'asleep', shake: 0, sweat: 0 },
};

/** Pixels per unit of a giant's own sheet. */
const SCALE = 1.2;
const SHEET = 2048;
const FOLK_R = 24;

interface Bit {
  name: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  grow: number;
  life: number;
  age: number;
  rot: number;
  spin: number;
  g: number;
}
interface Swing {
  angle: number;
  speed: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
}

const GLYPHS = '0123456789,.KM-+×';
const P: Spot = { x: 0, y: 0, angle: 0 };
const Q: Spot = { x: 0, y: 0, angle: 0 };

export interface GiantOpts {
  /** Do not paint at once: call `work` in every frame until it says true. Default false. */
  slices?: boolean;
  boil?: number;
}

/**
 * One building full of people, as soft as they are.
 *
 *   const ferry = new GiantView('ferry', { slices: true });     // paints nothing yet
 *   while (!ferry.work(4)) await nextFrame;                     // a few ms at a time; about a second altogether
 *   box.addChild(belly.back, crowd.view, ferry.view, belly.front, hand.view);   // the lips of the door go over its waist
 *   ferry.update({ x, y, door, way, press, breath, people: 84000 }, dt);
 *
 * World units are those of whatever `view` hangs in; a giant is 420 to 1,400 of them long. The left end has the face and is pushed (put the
 * hand at `palm`), the right end goes in. One draw call. Free it with `destroy` as soon as its people are aboard.
 */
export class GiantView {
  readonly view = new Container({ label: 'giant' });
  readonly art: GiantArt;
  readonly body: SoftBody;
  /** Where the hand leans on it, and which way it pushes. Live. */
  readonly palm: Readonly<Spot>;

  private readonly spec: SoftSpec;
  private readonly atlas = new PicAtlas<string>();
  private readonly canvas: HTMLCanvasElement;
  private jobs: (() => void)[];
  private readonly jobCount: number;
  private texture: Texture | null = null;
  private batch: InkBatch | null = null;
  private readonly boil: number;
  private readonly line: number[];
  private readonly corner: boolean[];
  private readonly face: Omit<Face, 'mouth' | 'folk'> & { mouth: MouthShape; folk: Feel; mood: GiantMood };
  private readonly look = { x: 0, y: 0 };
  private readonly gape = new Spring(1, { freq: 5, damping: 0.35 });
  private readonly swings: Swing[];
  private readonly bits: Bit[] = [];
  private readonly clocks = new Map<string, number>();
  private readonly glides = new Map<string, number>();
  private readonly drive: Drive = { x: 0, y: 0, door: 0, way: null, press: 0, breath: 0, lean: 0, folds: 0, slump: 0, inside: 0.72 };
  private readonly advance = new Map<string, number>();
  private time = 0;
  private blinkAt = 2;
  private blink = 0;
  private fresh = true;
  private popAt = -1;
  private dice = 1;
  private readonly stage: Stage;
  private pose: GiantPose = { x: 0, y: 0 };
  private step_ = 0;

  constructor(
    readonly kind: GiantKind,
    opts: GiantOpts = {},
  ) {
    const art = (this.art = artOf(kind));
    this.boil = opts.boil ?? 1;
    this.spec = { box: art.box, outline: curve(art.outline, true, 5), upright: art.upright, floors: art.floors, floor: art.floor };
    this.body = new SoftBody(this.spec);
    this.palm = this.body.palm;
    this.line = resample(art.outline, 15);
    this.corner = corners(this.line);
    this.face = { ...FACES.calm, mood: 'calm' };
    this.swings = [...(art.hangs ?? []), art.sign].map(() => ({ angle: 0, speed: 0, x: 0, y: 0, vx: 0, vy: 0 }));
    this.order();
    // The shop keeps its own list of work; this giant wants one for itself.
    const [patient, others] = [printShop.patient, printShop.jobs];
    printShop.patient = true;
    printShop.jobs = [];
    this.canvas = this.atlas.print(SHEET, SCALE);
    const dip = (): void => {
      if (!dipBrush()) this.jobs.unshift(dip);
    };
    this.jobs = [dip, ...printShop.jobs];
    printShop.patient = patient;
    printShop.jobs = others;
    this.jobCount = this.jobs.length;
    const self = this;
    this.stage = {
      get time() { return self.time; },
      get dt() { return self.step_; },
      get pose() { return self.pose; },
      get mood() { return self.face.mood; },
      get body() { return self.body; },
      lay: (n, x, y, o) => self.lay(n, x, y, o),
      pin: (n, x, y, o) => self.pin(n, x, y, o),
      bend: (n, nx, ny, map, alpha = 1) => self.batch!.bent(self.pic(n), nx, ny, map, alpha),
      put: (n, x, y, rot = 0, size = 1) => self.batch!.pic(self.pic(n), { x, y, rot, sx: size * self.shrunk }),
      fly: (n, x, y, o) => self.fly(n, x, y, o),
      every: (id, gap) => self.every(id, gap),
      rope: (p, w, c, l) => self.rope(p, w, c, l),
      glide: (id, to, half) => self.glide(id, to, half),
    };
    if (!opts.slices) this.work(Infinity);
  }

  // ------------------------------------------------------------------------------------------------------------- its sheet

  /** Paint for about `ms`. True = it is ready. */
  work(ms: number): boolean {
    if (this.batch) return true;
    const till = performance.now() + ms;
    while (this.jobs.length > 0) {
      this.jobs.shift()!();
      if (performance.now() >= till) break;
    }
    if (this.jobs.length > 0) return false;
    if (!this.texture) {
      this.texture = Texture.from(this.canvas);
      this.texture.source.autoGenerateMipmaps = true;
      this.jobs = strips(this.texture.source);
      if (this.jobs.length > 0) return this.work(till - performance.now());
    }
    this.batch = new InkBatch(this.texture.source, `giant ${this.kind}`);
    this.batch.boil = this.boil;
    this.view.addChild(this.batch.view);
    return true;
  }
  get ready(): boolean {
    return this.batch !== null;
  }
  /** 0..1: how much is painted. */
  get painted(): number {
    return this.batch ? 1 : Math.max(0, 1 - this.jobs.length / this.jobCount);
  }
  /** Texture memory in bytes, small sizes included. */
  get bytes(): number {
    return Math.round((this.canvas.width * this.canvas.height * 4 * 4) / 3);
  }

  destroy(): void {
    this.jobs = [];
    this.batch?.destroy();
    this.texture?.destroy(true);
    this.view.destroy();
    this.batch = null;
    // Some 25 MB each: not left lying about until somebody collects them all in one go.
    this.canvas.width = this.canvas.height = 0;
  }

  private order(): void {
    const { art, atlas } = this;
    const on = (draw: (k: Kit) => void) => (p: ConstructorParameters<typeof Kit>[0]): void => draw(new Kit(p));
    atlas.add('back', art.box, art.back.map(on));
    atlas.add('front', art.box, art.front.map(on));
    const [e] = art.eyes;
    const b = 1.42;
    const eye = [-e.rx * b - 16, -e.ry * b - 16, e.rx * b + 16, e.ry * b + 16] as const;
    atlas.add('glass', eye, on(art.eye.glass), 1.1);
    atlas.add('lid', [-e.rx, -e.ry, e.rx, e.ry], on(art.eye.lid), 1.1);
    if (art.eye.low) atlas.add('low', [-e.rx, -e.ry, e.rx, e.ry], on(art.eye.low), 1.1);
    atlas.add('rim', eye, on(art.eye.rim), 1.1);
    atlas.add('pupil', [-48, -56, 48, 48], on(art.pupil), 1.2);
    atlas.add('brow', [-110, -64, 110, 64], on(art.brow), 1.1);
    const { w, h } = art.mouth;
    for (const m of MOUTHS) atlas.add(`mouth_${m}`, [-w * 0.5 - 40, -h * 0.5 - 34, w * 0.5 + 40, h * 0.5 + 34], on((k) => art.mouth.draw(k, m)), 1.1);
    const s = art.sign;
    atlas.add('sign', [-s.w / 2 - 14, -s.h / 2 - 52, s.w / 2 + 14, s.h / 2 + 14], on(s.draw), 1.2);
    const probe = document.createElement('canvas').getContext('2d')!;
    probe.font = '400 50px "Tabela Display"';
    for (const c of GLYPHS) {
      const a = probe.measureText(c).width;
      this.advance.set(c, a);
      atlas.add(`g${c}`, [-3, -46, a + 4, 14], (p) => void p.text(c, 0, 0, 50, INK, { align: 'left' }), 1.1);
    }
    for (const [n, m] of Object.entries(art.more ?? {})) atlas.add(n, m.box, on(m.draw));
    common(atlas, on);
    orderFolk(atlas, art.theme, FOLK_R, SCALE);
  }

  // ---------------------------------------------------------------------------------------------------------------- events

  /** Where its foot has to stand to touch the door with its nose; a tower comes nearer with every floor that is folded. */
  standAt(way: Doorway, folds = 0): number {
    return SoftBody.stand(this.spec, way, folds);
  }
  /** Be as the pose says, at once. */
  settle(pose: GiantPose): void {
    this.tell(pose);
    this.body.settle(this.drive);
    this.bits.length = 0;
    this.fresh = true;
  }
  /** Hit it, in world units and units/s. */
  kick(x: number, y: number, vx: number, vy: number, r = 160): void {
    this.body.kick(x, y, vx, vy, r);
  }
  /** The shove at the palm: a wave runs through it. `force` about 0..1. */
  shove(force = 1): void {
    const { x, y, angle } = this.palm;
    this.body.kick(x, y, Math.cos(angle) * 1500 * force, Math.sin(angle) * 1500 * force, 190);
    this.gape.kick(3 * force);
  }
  /** A stamp comes down at (u, v). Call it when its `age` begins. */
  thump(u: number, v: number, force = 1): void {
    const [x0, y0, x1, y1] = this.extent();
    this.body.at(x0 + (x1 - x0) * u, y0 + (y1 - y0) * v, P);
    this.body.kick(P.x, P.y, 0, 900 * force, 130);
    this.gape.kick(2.5 * force);
  }
  /** Out of the bus after a burst: from (x, y) with a speed, rolling over the street until it sits at `pose.x`. */
  tumble(x: number, y: number, vx: number, vy: number, spin = -5): void {
    this.body.tumble(x, y, vx, vy, spin);
    this.popAt = -1;
  }
  /** True while it flies and rolls. */
  get tumbling(): boolean {
    return this.body.tumbling;
  }
  /** The last bit has popped through and nothing of it is left to see. */
  get gone(): boolean {
    return this.body.gone > 0.36;
  }
  /** How hard it has hit the street since the last call, in units/s: for dust, sound and shake. */
  takeThud(): number {
    const t = this.body.thud;
    this.body.thud = 0;
    return t;
  }
  /** A place of the drawing in the world: to hang things on it. u and v as for stamps. */
  spot(u: number, v: number, out: Spot): Spot {
    const [x0, y0, x1, y1] = this.extent();
    this.body.spot(x0 + (x1 - x0) * u, y0 + (y1 - y0) * v, out);
    return out;
  }
  private extent(): readonly [number, number, number, number] {
    if (this.bounds) return this.bounds;
    let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity];
    for (let i = 0; i < this.line.length; i += 2) {
      x0 = Math.min(x0, this.line[i]!);
      x1 = Math.max(x1, this.line[i]!);
      y0 = Math.min(y0, this.line[i + 1]!);
      y1 = Math.max(y1, this.line[i + 1]!);
    }
    return (this.bounds = [x0, y0, x1, y1]);
  }
  private bounds: readonly [number, number, number, number] | null = null;

  // ---------------------------------------------------------------------------------------------------------------- update

  update(pose: GiantPose, dt: number): void {
    if (!this.batch) return;
    this.step_ = dt;
    this.time += dt;
    this.tell(pose);
    if (this.fresh) {
      this.body.settle(this.drive);
      this.fresh = false;
    }
    this.body.step(this.drive, dt);
    if (this.body.gone >= 0 && this.popAt < 0) this.popAt = this.time;
    if (this.body.gone < 0) this.popAt = -1;
    this.view.visible = !this.gone;
    this.feel(dt);
    this.swing(dt);
    this.move(dt);
    this.draw();
  }

  private tell(p: GiantPose): void {
    this.pose = p;
    const d = this.drive;
    d.x = p.x;
    d.y = p.y;
    d.door = p.door ?? 0;
    d.way = p.way ?? null;
    d.press = p.press ?? 0;
    // Where one has to go by its breath and not by that of the bus, one has to see it.
    const air = p.breath ?? 0;
    d.breath = air * (this.kind === 'airliner' ? (air > 0 ? 17 : 9) : this.kind === 'tower' ? 2.6 : 1);
    d.wave = p.wave ?? null;
    d.lean = (p.lean ?? 0) + (p.slosh ?? 0) * 0.55;
    // On soap nothing stands still: the foot slides one way and the domes go the other.
    const soap = this.glide('slip', this.kind === 'hamam' ? (p.soap ?? 0) * (1 - Math.min(1, (p.door ?? 0) * 5)) : 0, 0.2);
    if (soap > 0) {
      d.x += soap * 34 * Math.sin(this.time * 2.3);
      d.lean -= soap * 0.5 * Math.sin(this.time * 2.3 + 0.5);
    }
    d.folds = p.folds ?? 0;
    d.inside = p.inside ?? 0.72;
    const mood = this.moodOf(p);
    d.slump = this.glide('slump', mood === 'asleep' ? 1 : mood === 'jetlag' ? 0.35 : 0, 0.3);
  }

  private moodOf(p: GiantPose): GiantMood {
    if (p.mood) return p.mood;
    const door = this.body.door;
    if (this.body.tumbling || door > 0.9) return 'popped';
    // By night others may be asleep on their feet, too.
    if ((this.kind === 'campus' || p.awake !== undefined) && (p.awake ?? 0) < 0.5 && door < 0.3) return 'asleep';
    if (door > 0.3) return 'stuck';
    if ((p.press ?? 0) > 0.25) return 'squeezed';
    if (door > 0.04 || (p.press ?? 0) > 0.02) return 'worried';
    if (this.kind === 'airliner') return 'jetlag';
    return 'calm';
  }

  private feel(dt: number): void {
    const { face, look } = this;
    const mood = this.moodOf(this.pose);
    const want = FACES[mood];
    if (mood !== face.mood) {
      if (want.mouth !== face.mouth) this.gape.kick(6);
      face.mood = mood;
      face.mouth = want.mouth;
      face.folk = want.folk;
    }
    // Everybody has a face of their own when nothing happens.
    const own = mood === 'calm' ? this.art.manner : undefined;
    if (mood === 'calm') face.mouth = own?.mouth ?? 'smile';
    for (const k of ['top', 'low', 'slant', 'pupil', 'eye', 'brow', 'tilt', 'shake', 'sweat'] as const) face[k] = approach(face[k], own?.[k as 'top'] ?? want[k], k === 'eye' ? 0.04 : 0.06, dt);
    this.gape.step(dt);
    // They look at what they are told to, or about; and blink.
    const at = this.pose.lookAt;
    const [e0, e1] = this.art.eyes;
    this.body.spot((e0.x + e1.x) / 2, (e0.y + e1.y) / 2, P);
    let [gx, gy] = [0, 0];
    if (at) {
      const [dx, dy] = [at.x - P.x, at.y - P.y];
      const d = Math.hypot(dx, dy) || 1;
      const reach = Math.min(1, d / 160) / d;
      const [c, s] = [Math.cos(P.angle), Math.sin(P.angle)];
      gx = (dx * c + dy * s) * reach;
      gy = (dy * c - dx * s) * reach;
    } else {
      const t = Math.floor(this.time / 1.7);
      gx = noise1(t * 3.3 + 0.5, 4) * 0.8;
      gy = noise1(t * 2.1 + 0.5, 9) * 0.5;
    }
    look.x = approach(look.x, gx, 0.045, dt);
    look.y = approach(look.y, gy, 0.045, dt);
    if (this.time > this.blinkAt) {
      this.blink = 0.16;
      this.blinkAt = this.time + 1.6 + 2.6 * this.random();
    }
    this.blink = Math.max(0, this.blink - dt);
    if (face.sweat > 0.05 && this.every('sweat', 0.34 / face.sweat)) {
      const e = this.art.eyes[this.random() < 0.5 ? 0 : 1];
      const side = this.random() < 0.5 ? -1 : 1;
      this.fly('drop', e.x + side * e.rx * 1.1, e.y - e.ry * 1.3, { vx: side * (120 + 160 * this.random()), vy: -260 - 200 * this.random(), size: 0.7 + 0.5 * this.random(), life: 0.75, g: 1300, rot: side * 0.5, spin: side * 2 });
    }
  }

  /** Everything on nails is a pendulum: what its nail does, it does later. */
  private swing(dt: number): void {
    const list = [...(this.art.hangs ?? []), this.art.sign];
    list.forEach((h, i) => {
      const s = this.swings[i]!;
      this.body.spot(h.x, h.y, P);
      if (this.time - dt <= 0 || dt === 0) {
        Object.assign(s, { x: P.x, y: P.y });
        return;
      }
      const [vx, vy] = [(P.x - s.x) / dt, (P.y - s.y) / dt];
      const n = Math.max(1, Math.ceil(dt * 240));
      const [ax, ay] = [Math.max(-9000, Math.min(9000, (vx - s.vx) / dt)), Math.max(-9000, Math.min(9000, (vy - s.vy) / dt))];
      const long = (h.long ?? 60) * 1.4;
      for (let k = 0; k < n; k++) {
        const e = dt / n;
        s.speed += (-(ax * Math.cos(s.angle) + (2400 + ay) * Math.sin(s.angle)) / long - 2.6 * s.speed) * e;
        s.angle += s.speed * e;
      }
      s.angle = Math.max(-1.5, Math.min(1.5, s.angle));
      Object.assign(s, { x: P.x, y: P.y, vx, vy });
    });
  }

  private move(dt: number): void {
    for (let i = this.bits.length - 1; i >= 0; i--) {
      const b = this.bits[i]!;
      b.age += dt;
      if (b.age >= b.life) {
        this.bits.splice(i, 1);
        continue;
      }
      b.vy += b.g * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.rot += b.spin * dt;
    }
  }

  // ----------------------------------------------------------------------------------------------------------------- stage

  /** The same dice in every run. */
  private random(): number {
    this.dice = (Math.imul(this.dice, 1103515245) + 12345) & 0x7fffffff;
    return this.dice / 0x7fffffff;
  }
  private every(id: string, gap: number): boolean {
    const t = (this.clocks.get(id) ?? 0) + this.step_;
    const hit = t >= gap;
    this.clocks.set(id, hit ? Math.min(gap, t - gap) : t);
    return hit;
  }
  private glide(id: string, to: number, half: number): number {
    const v = this.time === 0 || !this.glides.has(id) ? to : approach(this.glides.get(id)!, to, half, this.step_);
    this.glides.set(id, v);
    return v;
  }
  private fly(name: string, x: number, y: number, o: Parameters<Stage['fly']>[3]): void {
    if (this.bits.length >= 48) this.bits.shift();
    this.body.at(x, y, P);
    this.bits.push({ name, x: P.x, y: P.y, vx: o.vx ?? 0, vy: o.vy ?? 0, size: o.size ?? 1, grow: o.grow ?? 0, life: o.life ?? 1, age: 0, rot: o.rot ?? 0, spin: o.spin ?? 0, g: o.g ?? 0 });
  }
  private lay(name: string, x: number, y: number, o: { sx?: number; sy?: number; rot?: number; nx?: number; ny?: number; alpha?: number } = {}): void {
    const { sx = 1, sy = sx, rot = 0, nx = 3, ny = 3, alpha = 1 } = o;
    const [c, s] = [Math.cos(rot), Math.sin(rot)];
    const pic = this.pic(name);
    this.batch!.bent(pic, nx, ny, (px, py, out) => {
      const [a, b] = [px * sx, py * sy];
      this.body.at(x + a * c - b * s, y + a * s + b * c, out);
    }, alpha);
  }
  private pin(name: string, x: number, y: number, o: { sx?: number; sy?: number; rot?: number; turn?: number; alpha?: number } = {}): void {
    this.body.spot(x, y, P);
    const sx = (o.sx ?? 1) * this.shrunk;
    this.batch!.pic(this.pic(name), { x: P.x, y: P.y, rot: (o.rot ?? 0) + P.angle * (o.turn ?? 1), sx, sy: (o.sy ?? o.sx ?? 1) * this.shrunk }, o.alpha ?? 1);
  }
  private rope(pts: readonly number[], w: number, color = INK, line = 0): void {
    const out: number[] = [];
    for (let i = 0; i < pts.length; i += 2) {
      this.body.at(pts[i]!, pts[i + 1]!, P);
      out.push(P.x, P.y);
    }
    this.batch!.ribbon(out, w * this.shrunk, color, line);
  }
  private pic(name: string): Pic {
    const p = this.atlas.pics[name];
    if (!p) throw new Error(`The ${this.kind} has no picture '${name}'`);
    return p;
  }
  /** What is stiff gets smaller with the rest of it when it is swallowed. */
  private get shrunk(): number {
    const g = this.body.gone;
    return g < 0 ? 1 : Math.max(0.02, 1 - g / 0.34);
  }

  // ------------------------------------------------------------------------------------------------------------------ draw

  private draw(): void {
    const { batch, art, body, time, face } = this;
    const b = batch!;
    const [x0, y0, x1, y1] = art.box;
    const [nx, ny] = [Math.round((x1 - x0) / 26), Math.round((y1 - y0) / 26)];
    const map = (x: number, y: number, o: { x: number; y: number }): void => body.at(x, y, o);
    body.at(0, 0, Q);
    b.begin(Q.x, Q.y);
    this.shadow();
    this.hung(true);
    art.under?.(this.stage);
    this.fling(true);
    b.bent(this.pic('back'), nx, ny, map);
    this.folk(false);
    b.bent(this.pic('front'), nx, ny, map);
    this.edge();
    art.mid?.(this.stage);
    this.folk(true);
    this.hung(false);
    this.look_(face.shake * (face.mood === 'stuck' ? 1 : 0.5) * Math.sin(time * 71) * 2.2);
    this.board();
    this.stamps();
    art.over?.(this.stage);
    this.fling(false);
    b.end(time);
  }

  private shadow(): void {
    // Dots on the street where it stands, or flies.
    const d = this.body.door;
    const w = (this.extent()[2] - this.extent()[0]) * 0.54;
    if (d > 0.72 || this.body.tumbling) return;
    const { y } = this.pose;
    this.body.at((this.extent()[0] + this.extent()[2]) / 2 - d * w * 0.8, 0, P);
    this.batch!.pic(this.pic('shadow'), { x: P.x - 10, y: y + 5, sx: (w * (1 - d * 0.75)) / 200, sy: 1 }, 1);
  }

  /** The silhouette once more, always as thick: a squeezed line would be a thin one. */
  private edge(): void {
    const { line, corner, body, batch } = this;
    const n = line.length / 2;
    const k = this.shrunk;
    const out = EDGE;
    out.length = 0;
    const w = WIDTH;
    w.length = 0;
    for (let i = 0; i <= n; i++) {
      const j = (i % n) * 2;
      body.at(line[j]!, line[j + 1]!, P);
      out.push(P.x, P.y);
    }
    for (let i = 0; i <= n; i++) {
      const [a, z] = [((i + n - 1) % n) * 2, ((i + 1) % n) * 2];
      const [tx, ty] = [out[z]! - out[a]!, out[z + 1]! - out[a + 1]!];
      const l = Math.hypot(tx, ty) || 1;
      const press = 1 - 0.3 * ((ty / l) * LIGHT.x - (tx / l) * LIGHT.y);
      w.push(5.6 * press * (1 + 0.2 * noise1(i * 0.42, 3)) * k);
    }
    w[n] = w[0]!;
    batch!.ribbon(out, w, INK);
    for (let i = 0; i < n; i++) if (corner[i]) batch!.disc(out[i * 2]!, out[i * 2 + 1]!, w[i]! * 0.96, INK);
  }

  private folk(over: boolean): void {
    const { art, body, time, pose, face } = this;
    const wave = pose.wave;
    const slosh = pose.slosh ?? 0;
    const breath = pose.breath ?? 0;
    let who = 0;
    art.rows.forEach((r, ri) => {
      who += 5;
      if ((r.over ?? false) !== over) {
        who += r.n;
        return;
      }
      const [ax, ay, bx, by] = r.at;
      const k = r.r / FOLK_R;
      for (let i = 0; i < r.n; i++) {
        who++;
        if (r.skip?.includes(i)) continue;
        const own = noise1(who * 1.9 + 0.5, 21);
        const t = r.n > 1 ? i / (r.n - 1) : 0.5;
        let x = ax + (bx - ax) * t;
        let y = ay + (by - ay) * t + (r.sag ?? 0) * 4 * t * (1 - t);
        let stretch = 1 + 0.03 * breath + 0.02 * Math.sin(time * 2 + who);
        let feel: Feel = face.folk;
        let arms = 0;
        let big = 1;
        // Not all of them feel the same.
        if (feel === 'scream' && own > 0.25) feel = 'worried';
        else if (feel === 'worried' && own > 0.4) feel = 'calm';
        else if (feel === 'calm' && own > 0.75) feel = 'worried';
        else if (feel === 'asleep' && face.mood === 'jetlag' && own > 0.1) feel = 'worried';
        if (r.run) {
          // They run to where the deck goes down, bump into each other, and look for something to hold on to.
          const to = slosh < 0 ? t : 1 - t;
          x += slosh * r.run * (0.4 + 1.1 * to) + 3 * Math.sin(time * 9 + who * 2) * Math.abs(slosh);
          y -= Math.abs(Math.sin(time * 8 + who)) * 6 * Math.abs(slosh);
          if (Math.abs(slosh) > 0.55 && own > -0.3) feel = 'scream';
        }
        if (wave) {
          const [w0, , w1] = this.extent();
          const d = ((x - w0) / (w1 - w0) - wave.at) / 0.09;
          const up = Math.exp(-d * d) * wave.high;
          // They jump, whatever stands on their heads: one has to see it run from across the street.
          y -= up * Math.max(r.r * 1.35, 46);
          stretch += 0.34 * up;
          big = 1 + 0.35 * up;
          arms = up;
          if (up > 0.3) feel = 'calm';
        }
        y += face.shake * 1.6 * Math.sin(time * 60 + who * 2.3);
        if (arms > 0.35) this.lay('arms', x, y - r.r * 0.5, { sx: k * big, sy: k * arms * big, rot: 0.14 * Math.sin(time * 21 + who * 3), nx: 1, ny: 1 });
        this.lay(`f${(who * 5 + ri) % FOLK}_${feel}`, x, y, { sx: ((who * 7) % 3 === 0 ? -k : k) * (2 - stretch) * big, sy: k * stretch * big, rot: 0.09 * own + slosh * (r.run ? 0.16 : 0.03), nx: 1, ny: 2 });
      }
    });
  }

  private hung(behind: boolean): void {
    (this.art.hangs ?? []).forEach((h, i) => {
      if ((h.behind ?? false) !== behind) return;
      const s = this.swings[i]!;
      this.batch!.pic(this.pic(h.pic), { x: s.x, y: s.y, rot: s.angle, sx: this.shrunk });
    });
  }

  private look_(shake: number): void {
    const { art, face, look, body } = this;
    const b = this.batch!;
    const shut = this.blink > 0 ? Math.sin((Math.PI * Math.min(0.16, this.blink)) / 0.16) : 0;
    const top = Math.max(face.top, shut * 0.98);
    const m = art.mouth;
    const g = this.gape.value;
    this.lay(`mouth_${face.mouth}`, m.x + shake * 0.7, m.y, { sx: 1 + (g - 1) * 0.5, sy: 1 + (1 - g) * 0.4, nx: 6, ny: 3 });
    for (const [i, e] of art.eyes.entries()) {
      const k = face.eye;
      // One a little wider than the other: symmetry is for the calm.
      const own = k * (i ? 1 - (k - 1) * 0.35 : 1 + (k - 1) * 0.25);
      const at = (x: number, y: number, o: { x: number; y: number }): void => body.at(e.x + x * own + shake, e.y + y * own, o);
      b.bent(this.pic('glass'), 4, 4, at);
      const pr = 27 * face.pupil;
      const px = look.x * Math.max(0, e.rx - pr * 0.8) * 0.9;
      const py = look.y * Math.max(0, e.ry - pr) * 0.85;
      this.lay('pupil', e.x + px * own + shake, e.y + py * own, { sx: face.pupil * own, nx: 2, ny: 2 });
      const side = i ? 1 : -1;
      this.lid('lid', e, 0, top, face.slant * side, at);
      if (face.low > 0.02) this.lid(art.eye.low ? 'low' : 'lid', e, 1 - face.low, 1, -face.slant * side * 0.6, at);
      b.bent(this.pic('rim'), 5, 5, at);
      const cocked = face.mood === 'calm' && i ? (art.manner?.cocked ?? 0) : 0;
      this.lay('brow', e.x + shake * 0.5, e.y + art.browAt * (0.6 + 0.4 * own) + face.brow - cocked, { sx: -side, sy: 1, rot: face.tilt * side, nx: 4, ny: 2 });
    }
  }

  /** What comes down over a window: the part of the picture between two heights, with an inked edge. */
  private lid(name: string, e: { rx: number; ry: number; shape: 'round' | 'rect' | 'arch' }, from: number, to: number, slant: number, at: (x: number, y: number, o: { x: number; y: number }) => void): void {
    if (to - from < 0.02) return;
    const pic = this.pic(name);
    const [u0, v0, u1, v1] = pic.uv;
    const [y0, y1] = [-e.ry + 2 * e.ry * from, -e.ry + 2 * e.ry * to];
    const part: Pic = { box: [-e.rx, y0, e.rx, y1], uv: [u0, v0 + (v1 - v0) * from, u1, v0 + (v1 - v0) * to] };
    const lower = from > 0;
    // Only the edge is slanted; at the frame it stays where it is.
    const skew = (x: number, y: number): number => y + slant * (x / e.rx) * e.ry * (lower ? (y1 - y) / (y1 - y0) : (y - y0) / (y1 - y0));
    this.batch!.bent(part, 4, 3, (x, y, o) => at(x, skew(x, y), o));
    const edge = lower ? y0 : y1;
    const half = openAt(e.shape, edge / e.ry) * e.rx * 1.02;
    const line: number[] = [];
    for (let i = 0; i <= 6; i++) {
      const x = -half + (i * half) / 3;
      at(x, skew(x, edge), P);
      line.push(P.x, P.y);
    }
    this.batch!.ribbon(line, 3.4 * this.shrunk, INK);
  }

  /** The sign, and on it how many they are. */
  private board(): void {
    const { art, pose, advance } = this;
    const s = art.sign;
    const w = this.swings[this.swings.length - 1]!;
    const k = this.shrunk;
    // The nail is the origin of the picture's ropes: (0, -h / 2 - 38).
    const nail = s.h / 2 + 38;
    const rot = w.angle + (s.tilt ?? 0);
    const [c, n] = [Math.cos(rot) * k, Math.sin(rot) * k];
    const place = (x: number, y: number): { x: number; y: number } => ({ x: w.x + x * c - (y + nail) * n, y: w.y + x * n + (y + nail) * c });
    this.batch!.pic(this.pic('sign'), { ...place(0, 0), rot, sx: k });
    if (pose.people === undefined) return;
    const text = typeof pose.people === 'number' ? Math.round(pose.people).toString().replace(/\B(?=(\d{3})+$)/g, ',') : pose.people;
    let long = 0;
    for (const g of text) long += advance.get(g) ?? 20;
    const f = Math.min((s.h * 0.8) / 50, (s.w - 34 - (s.less ?? 0)) / long);
    let x = (-long * f) / 2 + (s.dx ?? 0);
    for (const g of text) {
      if (advance.has(g)) this.batch!.pic(this.pic(`g${g}`), { ...place(x, 17 * f - 3), rot, sx: f * k });
      x += (advance.get(g) ?? 20) * f;
    }
  }

  private stamps(): void {
    const { stamps } = this.pose;
    if (!stamps?.length || !this.atlas.pics.stamp) return;
    // Where they came down has been measured on the box, as everything has.
    const [x0, y0, x1, y1] = this.art.box;
    for (const s of stamps) {
      const age = s.age ?? 1;
      const x = x0 + (x1 - x0) * s.u;
      const y = y0 + (y1 - y0) * s.v;
      const k = 1 + 1.1 * Math.max(0, 1 - age * 6) ** 2;
      this.lay(s.ok === false ? 'stampNo' : 'stamp', x, y, { sx: k, rot: s.rot ?? -0.2, nx: 6, ny: 6, alpha: Math.min(1, 0.3 + age * 6) * (1 - (s.used ?? 0)) });
    }
  }

  private fling(behind: boolean): void {
    for (const p of this.bits) {
      if (BEHIND.has(p.name) !== behind) continue;
      const t = p.age / p.life;
      const k = p.size * (1 + p.grow * t * 2) * Math.min(1, (1 - t) * 4) * Math.min(1, 0.4 + p.age * 9);
      this.batch!.pic(this.pic(p.name), { x: p.x, y: p.y, rot: p.rot, sx: Math.max(0.01, k) });
    }
  }
}

const BEHIND = new Set(['puff']);
const EDGE: number[] = [];
const WIDTH: number[] = [];

/** Where an evenly spaced line turns so sharply that a ribbon alone would have a notch. */
function corners(line: readonly number[]): boolean[] {
  const n = line.length / 2;
  return Array.from({ length: n }, (_, i) => {
    const [a, b, c] = [((i + n - 1) % n) * 2, i * 2, ((i + 1) % n) * 2];
    const u = Math.atan2(line[b + 1]! - line[a + 1]!, line[b]! - line[a]!);
    const v = Math.atan2(line[c + 1]! - line[b + 1]!, line[c]! - line[b]!);
    return Math.abs(Math.sin((v - u) / 2)) > 0.12;
  });
}

/** What flies and lies about at all of them. */
function common(at: PicAtlas<string>, on: (draw: (k: Kit) => void) => (p: ConstructorParameters<typeof Kit>[0]) => void): void {
  at.add('shadow', [-200, -16, 200, 16], on((k) => void k.dusk(ell(0, 0, 196, 13, 0, 20), 0.55, 6)));
  at.add('drop', [-16, -24, 16, 20], on((k) => {
    const s = [0, -20, 0, -20, 7, -4, 11, 7, 2, 16, -9, 11, -10, -2];
    k.piece(s, mix(PAPER, 0x12a6a0, 0.35), F * 1.15, 0.2).line([-3, 5, 0, 9], F * 0.7, [0.5, 0.5], PAPER);
  }));
  at.add('puff', [-52, -44, 52, 44], on((k) => {
    const s = [-40, 6, -36, -12, -20, -14, -10, -32, 14, -32, 22, -16, 38, -12, 42, 8, 28, 20, 12, 18, 4, 32, -16, 28, -24, 18];
    k.p.fill(s, PAPER, { slip: 0.5 });
    k.tone(s, mix(PAPER, PINK, 0.4), (x, y) => 0.15 + Math.max(0, (x * 0.5 + y) / 60) * 0.7);
    k.edge(s, 6).line([-12, -4, 0, -12, 8, -4], F, [0.4, 0.4]);
  }));
  // Two arms up, for whoever is glad.
  at.add('arms', [-46, -66, 46, 4], on((k) => {
    for (const e of [-1, 1]) k.line([e * 14, 0, e * 27, -26, e * 25, -46], 17, [1, 1]).line([e * 14, 0, e * 27, -26, e * 25, -46], 9, [1, 1], SUNFLOWER).piece(ell(e * 25, -52, 10.5, 11, 0, 10), PAPER, F, 0);
  }));
  at.add('spark', [-22, -22, 22, 22], on((k) => {
    const s: number[] = [];
    for (let i = 0; i < 10; i++) for (let e = 0; e < 2; e++) s.push(Math.sin((i * Math.PI) / 5) * (i % 2 ? 8 : 18), -Math.cos((i * Math.PI) / 5) * (i % 2 ? 8 : 18));
    k.piece(s, SUNFLOWER, F * 1.1, 0.2);
  }));
}
