import { Container } from 'pixi.js';
import { Rng } from '../../engine/rng.ts';
import { InkBatch, type Pic } from '../ink.ts';
import { INK, mix, PAPER, SUNFLOWER, TOMATO, TURQUOISE } from '../palette.ts';
import { CONFETTI, paintFx, PAPER_BITS, type FxArt, type WordStyle } from './art.ts';
import { Bits, type Bit } from './bits.ts';
import { InkRing, InkStar, Wash } from './burst.ts';
import { clamp01, lerp, outBack, smooth } from './ease.ts';
import { Fares, type PayOpts } from './fares.ts';
import { Lettering } from './lettering.ts';
import { LooseProps, PROPS, PROP_SIZE, type LooseProp, type PropKind } from './loose.ts';
import type { FarePlan } from './plan.ts';

export type PopQuality = 'perfect' | 'good' | 'dull';

export interface FxOpts {
  seed?: number;
  /** Words to paint, with their style. Only these can be shown. Default: `WORDS`. */
  words?: Readonly<Record<string, WordStyle>>;
  /** Strength of the living line. */
  boil?: number;
}

/** The words of Act I. Grades 1..3 of the cram bonus have a backing each. */
export const WORDS: Readonly<Record<string, WordStyle>> = {
  'TIGHT!': { color: SUNFLOWER, size: 150, plate: 'brush' },
  'SARDINES!': { color: PAPER, size: 150, plate: 'tin' },
  'ONE PERSON!': { color: TOMATO, size: 158, plate: 'star' },
  'POP!': { color: TOMATO, size: 104, plate: 'none' },
  'PERFECT!': { color: TOMATO, size: 90, plate: 'none' },
  'PFFFT!': { color: PAPER, size: 118, plate: 'none' },
  'PLOP!': { color: TURQUOISE, size: 92, plate: 'none' },
  // The three tricks of Act III: `TRICK_SHOUT` in core/data/text3.ts.
  'UPSTAIRS!': { color: TURQUOISE, size: 104, plate: 'none' },
  'DOUBLE!': { color: SUNFLOWER, size: 158, plate: 'star' },
  'EXPRESS!': { color: PAPER, size: 150, plate: 'brush' },
  'RRRING!': { color: SUNFLOWER, size: 128, plate: 'none' },
};

export interface BurstOpts {
  /** Half size of what bursts. */
  rx?: number;
  ry?: number;
  /** Height of the street. Things land from a little above it to `depth` below. */
  ground: number;
  depth?: number;
  /** Walls for what flies. */
  left?: number;
  right?: number;
  /** How many things fly, or which. Default 14. */
  props?: number | readonly PropKind[];
  /** 0..1 */
  power?: number;
  onLand?: (p: Readonly<LooseProp>, speed: number) => void;
}

/** A place breath comes out of. `size` 1 = a window or the door, 0.4 = a mouth. */
export interface Vent {
  x: number;
  y: number;
  angle: number;
  size?: number;
}

type Flow = 'steam' | 'dust' | 'drip' | 'sweat' | 'speed' | 'breath' | 'suck';
interface Order {
  x: number;
  y: number;
  angle: number;
  rate: number;
  size: number;
  /** speed: size of the field; dust, drip: ground. */
  w: number;
  h: number;
}

const DROP = mix(TURQUOISE, PAPER, 0.62);
const TAU = Math.PI * 2;

/**
 * All effects of the game. Two layers, one draw call each (and a third while a flash lasts):
 *
 *   scene.addChild(bus…, fx.scene);   // smoke, drops, hats on the pavement: in front of bus and people
 *   scene.addChild(fx.over);          // fares, words, numbers, confetti, flash
 *
 * One-shots are called once. Things that go on (steam, dust, breathe, sweat, dizzy…) are called every frame while they last,
 * before `update(dt)`. The same seed and the same calls give the same pictures.
 */
export class FxLayer {
  readonly scene = new Container({ label: 'fx scene' });
  readonly over = new Container({ label: 'fx over' });
  /** Hats and shoes in the street. */
  readonly loose: LooseProps;
  readonly art: FxArt;
  /** The player's setting: no flash over the whole picture, no inverted pictures. */
  reduceFlash = false;
  /** Where the window ends: the flash and the confetti use it. Give it `app.visible`. */
  visible = { x: 0, y: 0, width: 1920, height: 1080 };
  /**
   * When `scene` hangs in something that moves (a street under a camera) and `over` does not: the same window in the units of
   * `scene`, and the way from there to `over`. By default both layers have the same units.
   */
  sceneVisible: { x: number; y: number; width: number; height: number } | null = null;
  lift: (x: number, y: number) => { x: number; y: number } = (x, y) => ({ x, y });
  /** Wishes for screen shake, 0..1: connect it to `Shake.add`. */
  onShake: ((trauma: number) => void) | null = null;

  private readonly rng: Rng;
  private readonly low: InkBatch;
  private readonly high: InkBatch;
  private readonly near: Bits;
  private readonly top: Bits;
  private readonly fares: Fares;
  private readonly words: Lettering;
  private readonly star = new InkStar();
  private readonly ring = new InkRing();
  private readonly wash = new Wash();
  private readonly flows = new Map<Flow, { n: number; orders: Order[]; due: number[] }>();
  private readonly dizzies: { x: number; y: number; r: number; k: number }[] = [];
  private dizzyCount = 0;
  private readonly coins: { x: number; y: number; to: { x: number; y: number }; age: number; value: number; done: ((value: number) => void) | null }[] = [];
  private onLand: BurstOpts['onLand'];
  private time = 0;
  private lastFlow = 0;
  private readonly place = { x: 0, y: 0, rot: 0, sx: 1, sy: 1 };

  /** The two Tabela fonts must be loaded. */
  constructor(opts: FxOpts = {}) {
    this.rng = new Rng(opts.seed ?? 1);
    this.art = paintFx(new Map(Object.entries(opts.words ?? WORDS)));
    this.low = new InkBatch(this.art.source, 'fx scene');
    this.high = new InkBatch(this.art.source, 'fx over');
    this.low.boil = this.high.boil = opts.boil ?? 0.6;
    // The flash lies under the star: it hides the bus, not the drawing.
    this.scene.addChild(this.wash.view, this.low.view);
    this.over.addChild(this.high.view);
    const splat = this.art.pic['splat']!;
    this.near = new Bits(this.rng, 520, splat);
    this.top = new Bits(this.rng, 420, splat);
    this.loose = new LooseProps(this.rng);
    this.fares = new Fares(this.art, this.rng, this.top);
    this.words = new Lettering(this.art);
  }

  // ------------------------------------------------------------------------------------------------------------- fares

  /** The fare chain: coins from hand to hand to the driver, on to a pile, into the counter. */
  pay(o: PayOpts): FarePlan {
    return this.fares.pay(o);
  }

  /** A painted word slams on to the picture. `grade` 1..3 decides how hard, `sub` is written beside it ('×2.4'). */
  stamp(word: string, x: number, y: number, o: { grade?: 1 | 2 | 3; sub?: string; hold?: number; tilt?: number; size?: number; onHit?: () => void } = {}): void {
    const grade = o.grade ?? 1;
    const size = o.size ?? 1;
    const { w, h } = this.words.size(word);
    this.words.add('stamp', word, x, y, {
      size, sub: o.sub, hold: o.hold ?? 0.9 + 0.25 * grade, tilt: o.tilt ?? -0.07,
      onHit: () => {
        this.onShake?.(0.2 + 0.13 * grade);
        o.onHit?.();
        const n = 8 + 4 * grade;
        for (let i = 0; i < n; i++) {
          const a = ((i + this.rng.range(-0.25, 0.25)) / n) * TAU;
          const rx = (w * 0.5 + 60 + 40 * grade) * size;
          const ry = (h * 0.5 + 60 + 24 * grade) * size;
          const r = 1 / Math.hypot(Math.cos(a) / rx, Math.sin(a) / ry);
          this.top.stroke(x, y, a, r, r + this.rng.range(70, 120) + 30 * grade, 9 + 2 * grade, 0.26, PAPER, 5).z = 0;
        }
        for (const s of [-1, 1]) {
          for (let i = 0; i < 1 + grade; i++) {
            const b = this.puff(this.top, 'paper', x + s * (w * 0.5 + 30) * size, y + this.rng.range(0, h * 0.5 + 40) * size, this.rng.range(0.5, 0.95), 0.5);
            b.vx = s * this.rng.range(220, 520);
            b.vy = this.rng.range(-60, 40);
            b.drag = 5;
            b.z = 0;
          }
        }
      },
    });
  }

  /** Size of a painted word, for whoever has to find a place for it. */
  wordSize(word: string): { w: number; h: number } {
    return this.words.size(word);
  }

  /** "+12" rises from a place. */
  fareNumber(x: number, y: number, amount: number, o: { size?: number; coin?: boolean; hold?: number } = {}): void {
    const n = Math.round(Math.abs(amount)).toString().replace(/\B(?=(\d{3})+$)/g, ',');
    this.words.add('number', (amount < 0 ? '-' : '+') + n, x, y, { size: o.size ?? 0.7, coin: o.coin ?? true, hold: o.hold ?? 0.55 });
  }

  // ------------------------------------------------------------------------------------------------------------- shove

  /**
   * Someone pops in at the door. `angle` points out of the door, to where the hand is (Math.PI = left). `word` for a perfect one;
   * `at` = where it stands, in the units of `over`.
   */
  pop(x: number, y: number, quality: PopQuality, o: { angle?: number; word?: string; size?: number; wordSize?: number; at?: { x: number; y: number } } = {}): void {
    const out = o.angle ?? Math.PI;
    const k = o.size ?? 1;
    const { rng, near, art } = this;
    if (quality === 'dull') {
      // A sack against a wall: grey air is pressed out along the metal, sinks and is gone. No lines fly.
      for (let i = 0; i < 6; i++) {
        const side = i % 2 ? 1 : -1;
        const b = this.puff(near, 'dull', x + rng.range(-10, 10), y + side * rng.range(10, 50) * k, rng.range(0.4, 0.74) * k, rng.range(0.45, 0.8));
        const a = out + side * rng.range(0.35, 1.3);
        const v = rng.range(330, 900);
        b.vx = Math.cos(a) * v * k;
        b.vy = Math.sin(a) * v * k + 30;
        b.gravity = 420;
        b.drag = 5.5;
        b.fade = 0.16;
        b.stretch = 1.12;
      }
      for (const s of [-1, 0, 1]) {
        const b = near.stroke(x, y, out + s * 0.62, 66 * k, 104 * k, 11 * k, 0.24, mix(PAPER, INK, 0.3), 4);
        b.bow = 12 * s;
        b.z = 2;
      }
      this.drops(x, y, 2, out, 0.5, 240, 0.7 * k);
      this.onShake?.(0.16);
      return;
    }
    const perfect = quality === 'perfect';
    if (perfect) {
      const b = near.add();
      b.pics = [art.pic['bang']!, art.pic['bang2']!, art.pic['bang2']!];
      // Outside, where the hand is: whoever goes in keeps their face.
      b.x = x + Math.cos(out) * 52 * k;
      b.y = y + Math.sin(out) * 52 * k;
      b.size = 1.5 * k;
      b.swell = 1.25;
      b.rot = rng.range(-0.2, 0.2);
      b.life = 0.17;
      b.grow = 0.045;
      b.z = 2;
      this.star4(near, x + Math.cos(out - 0.9) * 190 * k, y + Math.sin(out - 0.9) * 190 * k, 0.9 * k, 0.1);
      this.star4(near, x + Math.cos(out + 1) * 160 * k, y + Math.sin(out + 1) * 160 * k, 0.6 * k, 0.17);
    }
    const n = perfect ? 11 : 6;
    for (let i = 0; i < n; i++) {
      const a = out + ((i + 0.5) / n - 0.5) * (perfect ? 4.4 : 2.5) + rng.range(-0.08, 0.08);
      const long = i % 2 ? 1 : 0.66;
      const b = near.stroke(x, y, a, (perfect ? 104 : 62) * k, (perfect ? 104 + 176 * long : 62 + 84 * long) * k, (perfect ? 13 : 9) * k, perfect ? 0.3 : 0.22, PAPER, perfect ? 5.5 : 4.5);
      b.z = 3;
      b.delay = perfect ? 0.03 : 0;
    }
    this.drops(x, y, perfect ? 8 : 4, out, perfect ? 1.5 : 1, perfect ? 760 : 520, (perfect ? 1.15 : 0.9) * k);
    for (let i = 0; i < (perfect ? 3 : 2); i++) {
      const b = this.puff(near, 'paper', x, y, rng.range(0.3, 0.55) * k, 0.42);
      const a = out + rng.range(-1.1, 1.1);
      b.vx = Math.cos(a) * 460 * k;
      b.vy = Math.sin(a) * 460 * k;
      b.drag = 5;
      b.z = 0;
    }
    if (perfect && o.word) {
      const at = o.at ?? this.lift(x + Math.cos(out) * 80 * k, y - 170 * k);
      this.words.add('pop', o.word, at.x, at.y, { size: o.wordSize ?? k, tilt: -0.1, hold: 0.42 });
    }
    this.onShake?.(perfect ? 0.12 : 0.07);
  }

  /** A word that somebody, or something, lets out. */
  blurt(word: string, x: number, y: number, o: { size?: number; tilt?: number; hold?: number } = {}): void {
    this.words.add('pop', word, x, y, { size: o.size ?? 0.7, tilt: o.tilt ?? -0.1, hold: o.hold ?? 0.42 });
  }

  /** Droplets thrown from a place. */
  drops(x: number, y: number, n: number, angle = -Math.PI / 2, spread = 1.2, speed = 420, size = 0.8, delay = 0): void {
    for (let i = 0; i < n; i++) {
      const b = this.near.add();
      const a = angle + ((i + this.rng.range(0.1, 0.9)) / n - 0.5) * 2 * spread;
      const v = speed * this.rng.range(0.6, 1.1);
      b.pics = [this.art.pic['drop']!];
      b.x = x + Math.cos(a) * 24;
      b.y = y + Math.sin(a) * 24;
      b.vx = Math.cos(a) * v;
      b.vy = Math.sin(a) * v - 120;
      b.gravity = 1500;
      b.point = true;
      b.size = size * this.rng.range(0.65, 1.1);
      b.life = 0.6;
      b.fade = 0.18;
      b.delay = delay > 0 ? delay + this.rng.range(0, 0.08) : 0;
      b.z = 2;
    }
  }

  /** A rivet shoots out, hits the street or a wall and sings off. `onHit` is called for each hit. */
  rivet(x: number, y: number, angle: number, o: { ground?: number; onHit?: (x: number, y: number) => void } = {}): void {
    const flash = (hx: number, hy: number): void => {
      const s = this.near.add();
      s.pics = [this.art.pic['ping']!];
      s.x = hx;
      s.y = hy - 6;
      s.rot = this.rng.range(0, 3);
      s.size = 1.25;
      s.life = 0.13;
      s.grow = 0.03;
      s.z = 3;
      for (let i = 0; i < 3; i++) this.near.stroke(hx, hy - 6, -Math.PI / 2 + (i - 1) * 0.8, 26, 74, 6, 0.16, PAPER, 3.6).z = 3;
      o.onHit?.(hx, hy);
    };
    flash(x, y);
    const b = this.near.add();
    const v = this.rng.range(1150, 1500);
    b.pics = [this.art.pic['rivet']!];
    b.x = x;
    b.y = y;
    b.vx = Math.cos(angle) * v;
    b.vy = Math.sin(angle) * v;
    b.vr = 26;
    b.size = 1.1;
    b.gravity = 1900;
    b.life = 1.3;
    b.fade = 0.12;
    b.floor = o.ground ?? Infinity;
    b.onFloor = 'bounce';
    b.onHit = flash;
    b.trail = 0.055;
    b.width = 9;
    b.edge = 0;
    b.color = INK;
    b.z = 2;
  }

  // ---------------------------------------------------------------------------------------------------- every frame

  /** Kettle steam from a whistle. `power` 0..1. */
  steam(x: number, y: number, angle: number, power: number): void {
    this.order('steam', x, y, angle, 7 + 8 * power, power);
  }
  /** Dust from under a wheel. `angle` = where it flies. */
  dust(x: number, y: number, angle: number, power: number): void {
    this.order('dust', x, y, angle, 5 + 6 * power, power);
  }
  /** Drops that fall from a place on to `ground`. */
  drip(x: number, y: number, ground: number, rate = 1.5): void {
    this.order('drip', x, y, 0, rate, 0.7, 0, ground);
  }
  /** Sweat that jumps off a head. */
  sweat(x: number, y: number, power: number): void {
    this.order('sweat', x, y, 0, 2 + 5 * power, 0.5 + 0.4 * power);
  }
  /** Strokes of speed across a field around (x, y); they run along `angle`. */
  speedLines(x: number, y: number, w: number, h: number, angle: number, power: number): void {
    this.order('speed', x, y, angle, 8 + 26 * power, power, w, h);
  }
  /**
   * The breath of the crowd. `flow` 1 = breathing out at full strength: curls of air drift out of every vent together, and there
   * is room. `flow` -1 = breathing in: short strokes are drawn in towards the door and the windows.
   */
  breathe(vents: readonly Vent[], flow: number): void {
    const begins = flow > 0.12 && this.lastFlow <= 0.12;
    this.lastFlow = flow;
    if (Math.abs(flow) < 0.04) return;
    // The breath begins everywhere at once: that is what the eye catches.
    if (begins) {
      for (const v of vents) {
        const s = v.size ?? 1;
        this.huff(v.x, v.y, v.angle - (s > 0.7 ? 0.22 : 0), s);
        if (s > 0.7) this.huff(v.x, v.y, v.angle + 0.26, s * 0.8);
      }
    }
    for (const v of vents) {
      const size = v.size ?? 1;
      if (flow > 0) this.order('breath', v.x, v.y, v.angle, (size > 0.7 ? 5.5 : 1.8) * flow, size * (0.65 + 0.35 * flow));
      else if (size > 0.7) this.order('suck', v.x, v.y, v.angle, -8 * flow, size);
    }
  }
  /** One puff of air out of every vent, now: a beat that can be seen. */
  huffs(vents: readonly Vent[], strength = 1): void {
    for (const v of vents) this.huff(v.x, v.y, v.angle, (v.size ?? 1) * strength);
  }
  /**
   * Haaa: a whole bus breathes out through this hole. A white cloud rolls out along `angle`, the first billow large and quick, the others behind it, and hangs in
   * the air for as long as there is room. Whoever sees nothing else sees this, with a full bus, too.
   */
  haa(x: number, y: number, angle: number, size = 1): void {
    const { rng } = this;
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    for (let i = 0; i < 6; i++) {
      const side = (i % 2 ? 1 : -1) * (i / 6) * 0.42;
      const b = this.puff(this.near, 'paper', x + c * 14, y + s * 14, (i === 0 ? 1.15 : rng.range(0.5, 0.85)) * size, rng.range(0.62, 0.8));
      const v = (i === 0 ? 620 : 860 - 95 * i) * (0.55 + 0.45 * size);
      b.vx = Math.cos(angle + side) * v;
      b.vy = Math.sin(angle + side) * v;
      b.drag = 3.1;
      b.gravity = -120;
      b.delay = i * 0.045;
      b.grow = 0.16;
      b.swell = 1.35;
      b.z = 1;
    }
  }
  /** Three short strokes at each lip of a hole, now. `half` = half the length of the hole, `angle` points out of it. */
  tick(x: number, y: number, angle: number, half: number, strength = 1): void {
    for (const s of [-1, 1]) {
      const px = x - Math.sin(angle) * half * s;
      const py = y + Math.cos(angle) * half * s;
      for (let i = 0; i < 3; i++) {
        const a = angle + s * (0.28 + 0.42 * i);
        // Long against their width: `Bits` leaves out strokes that would look like beans.
        this.near.stroke(px, py, a, 30, 30 + (64 + 66 * strength) * (i === 1 ? 1 : 0.76), 6.5 + 4.5 * strength, 0.24, PAPER, 4.6).z = 3;
      }
    }
  }
  /** Somebody claps, there: three short strokes at each side of a pair of hands. */
  clap(x: number, y: number, size = 1, delay = 0): void {
    for (const s of [0, Math.PI]) {
      for (let i = -1; i <= 1; i++) {
        const b = this.near.stroke(x, y, s + i * 0.55, 15 * size, (i ? 34 : 42) * size, 6.5 * size, 0.15, PAPER, 4);
        b.z = 3;
        b.delay = delay;
      }
    }
  }

  /** A note of music that floats up from there, or the z of a snore. */
  note(x: number, y: number, size = 1, delay = 0, what: 'note' | 'zed' = 'note'): void {
    const b = this.near.add();
    b.pics = [this.art.pic[what === 'zed' ? 'zed' : this.rng.next() < 0.5 ? 'note0' : 'note1']!];
    b.x = x;
    b.y = y;
    b.vx = this.rng.range(-60, 60);
    b.vy = -this.rng.range(190, 260);
    b.drag = 1.1;
    b.rot = this.rng.range(-0.25, 0.25);
    b.vr = this.rng.range(-0.5, 0.5);
    b.sway = 26;
    b.size = size;
    b.grow = 0.08;
    b.fade = 0.22;
    b.life = this.rng.range(0.9, 1.3);
    b.delay = delay;
    b.z = 3;
  }

  /** Somebody shouts through a horn: arcs run out along `angle`, one after another. */
  shout(x: number, y: number, angle: number, far = 520, n = 5): void {
    for (let i = 0; i < n; i++) {
      const b = this.near.add();
      b.pics = [this.art.pic[i % 2 ? 'wave1' : 'wave0']!];
      b.x = x + Math.cos(angle) * 40;
      b.y = y + Math.sin(angle) * 40;
      b.rot = angle;
      b.vx = Math.cos(angle) * far * 2.6;
      b.vy = Math.sin(angle) * far * 2.6;
      b.drag = 1.9;
      b.size = 0.34;
      b.swell = 7;
      b.fade = 0.16;
      b.life = 0.62;
      b.z = 3;
      b.delay = i * 0.085;
    }
  }

  /** Everything in the scene slides along: the street runs away under what lies on it. */
  scroll(dx: number): void {
    if (dx === 0) return;
    this.near.scroll(dx);
    const end = (this.sceneVisible ?? this.visible).x - 300;
    for (const p of this.loose.list) {
      p.x += dx;
      if (p.x < end) p.state = 'gone';
    }
    this.loose.left += dx;
  }
  /** Stars that circle over a head of radius r. */
  dizzy(x: number, y: number, r: number, strength = 1): void {
    const d = (this.dizzies[this.dizzyCount] ??= { x: 0, y: 0, r: 0, k: 0 });
    this.dizzyCount++;
    Object.assign(d, { x, y, r, k: strength });
  }

  // --------------------------------------------------------------------------------------------------------- big moments

  /** The bus bursts. */
  burst(x: number, y: number, o: BurstOpts): void {
    const { rng, near, art } = this;
    const rx = o.rx ?? 420;
    const ry = o.ry ?? 300;
    const power = o.power ?? 1;
    this.onLand = o.onLand;
    // Whatever was praised a moment ago is in pieces now.
    this.words.retract();
    const seen = this.sceneVisible ?? this.visible;
    this.loose.left = (o.left ?? seen.x) + 60;
    this.loose.right = (o.right ?? seen.x + seen.width) - 60;
    if (!this.reduceFlash) this.wash.fire(mix(PAPER, SUNFLOWER, 0.25), x, y, 0.035, 0.2);
    this.star.fire(x, y, rx * 1.25, ry * 1.25, rng.int(1000), this.reduceFlash);
    this.ring.fire(x, y, rx * 2.3, 0.72, 0.5, rng.int(1000));
    this.onShake?.(0.9 * power);

    // Smoke: a billow that is there when the star tears, then a few that drift off on their own.
    const big = 15;
    for (let i = 0; i < big; i++) {
      const a = ((i + rng.range(-0.3, 0.3)) / big) * TAU;
      const b = this.puff(near, i % 3 === 1 ? 'warm' : 'paper', x + Math.cos(a) * rx * 0.5, y + Math.sin(a) * ry * 0.5, rng.range(1.3, 2.1), rng.range(0.6, 1.05));
      b.vx = Math.cos(a) * rng.range(700, 1250) * power;
      b.vy = Math.sin(a) * rng.range(450, 800) * power;
      b.drag = 4.6;
      b.gravity = -90;
      b.delay = 0.13 + rng.range(0, 0.07);
      b.grow = 0.1;
      b.fade = 0.3;
      b.z = i % 3 === 1 ? 0 : 1;
    }
    for (let i = 0; i < 9; i++) {
      const b = this.puff(near, 'paper', x + rng.range(-rx, rx) * 0.9, y + rng.range(-ry, ry) * 0.6, rng.range(0.6, 1.2), rng.range(1.2, 2.2));
      b.vx = rng.range(-60, 60);
      b.vy = rng.range(-110, -40);
      b.delay = rng.range(0.35, 0.8);
      b.sway = rng.range(4, 12);
      b.grow = 0.16;
    }
    // Dust runs along the street both ways.
    for (let i = 0; i < 12; i++) {
      const s = i % 2 ? 1 : -1;
      const b = this.puff(near, 'dust', x + s * rng.range(40, rx * 0.8), o.ground - rng.range(4, 26), rng.range(0.7, 1.4), rng.range(0.6, 1.1));
      b.vx = s * rng.range(500, 1300);
      b.vy = -rng.range(10, 60);
      b.drag = 3.6;
      b.delay = 0.05 + i * 0.008;
      b.stretch = 1.2;
    }
    for (let i = 0; i < 16; i++) {
      const a = ((i + rng.range(-0.3, 0.3)) / 16) * TAU;
      const b = near.stroke(x, y, a, rx * 1.1, rx * rng.range(2, 2.9), 20, 0.36, PAPER, 7);
      b.z = 3;
      b.delay = 0.02;
    }
    // Shreds of poster, tassels, drops.
    for (let i = 0; i < 40; i++) {
      const tassel = i % 9 === 8;
      const b = near.add();
      b.pics = [art.pic[tassel ? `tassel${i % 2}` : `torn${i % PAPER_BITS}`]!];
      const a = rng.range(-Math.PI * 1.08, Math.PI * 0.08);
      const v = rng.range(500, 1700) * power;
      const from = rng.range(0.2, 1);
      b.x = x + Math.cos(a) * rx * from;
      b.y = y + Math.sin(a) * ry * from;
      b.vx = Math.cos(a) * v;
      b.vy = Math.sin(a) * v * 0.95;
      b.drag = 2.4;
      b.gravity = tassel ? 1300 : 560;
      b.vr = rng.range(-7, 7);
      b.size = rng.range(0.7, 1.35);
      if (!tassel) b.flutter = rng.range(0.7, 1.7);
      b.sway = tassel ? 0 : rng.range(6, 26);
      b.life = rng.range(2.1, 3.4);
      b.fade = 0.25;
      b.floor = o.ground + rng.range(-20, o.depth ?? 60);
      b.onFloor = 'lie';
      b.delay = 0.12 + rng.range(0, 0.07);
      b.grow = 0.08;
      b.z = 2;
    }
    this.drops(x, y - ry * 0.7, 10, -Math.PI / 2, 1.3, 1100, 1.1, 0.09);

    // Hats, shoes, groceries. The hubcap comes last, when all is quiet.
    const list = typeof o.props === 'object' ? o.props : Array.from({ length: o.props ?? 14 }, (_, i) => (i < PROPS.length ? PROPS[(i * 4) % PROPS.length]! : rng.pick(PROPS)));
    const depth = o.depth ?? 60;
    let late = false;
    list.forEach((kind, i) => {
      const a = -Math.PI / 2 + ((i + rng.range(0.1, 0.9)) / list.length - 0.5) * 2.7;
      const v = rng.range(850, 1750) * (0.55 + 0.45 * power);
      const ground = o.ground + rng.range(-14, depth);
      // Out of the smoke, not off the star.
      const from = rng.range(0.25, 0.75);
      const px = x + Math.cos(a) * rx * from;
      const py = y + Math.sin(a) * ry * from;
      if (kind === 'hubcap' && !late) {
        late = true;
        this.loose.throw(kind, x + rng.range(-0.3, 0.3) * rx, seen.y - 80, rng.range(-160, 160), 500, ground, 0.95);
      } else this.loose.throw(kind, px, py, Math.cos(a) * v, Math.sin(a) * v, ground, 0.1 + rng.range(0, 0.06));
    });
  }

  /** Pick up what lies at a place: it turns into a coin that flies to `to`. False if there is nothing. */
  pickUp(x: number, y: number, o: { to: { x: number; y: number }; value?: number; reach?: number; onArrive?: (value: number) => void }): boolean {
    const p = this.loose.at(x, y, o.reach ?? 30);
    if (!p) return false;
    this.turnToCoin(p, o.to, o.value ?? 1, o.onArrive ?? null, 0);
    return true;
  }

  /** Everything that lies about becomes coins, one after another. `total` is shared out exactly. Returns how many. */
  sweep(o: { to: { x: number; y: number }; total?: number; onArrive?: (value: number) => void }): number {
    const list = this.loose.list.filter((p) => p.state !== 'gone');
    const total = o.total ?? list.length;
    list.forEach((p, i) => this.turnToCoin(p, o.to, Math.floor((total * (i + 1)) / list.length) - Math.floor((total * i) / list.length), o.onArrive ?? null, (i / list.length) * Math.min(0.6, list.length * 0.05)));
    return list.length;
  }

  private turnToCoin(p: LooseProp, to: { x: number; y: number }, value: number, done: ((value: number) => void) | null, delay: number): void {
    p.state = 'gone';
    const b = this.puff(this.near, 'paper', p.x, p.y, 0.7, 0.34);
    b.delay = delay;
    b.z = 3;
    for (let i = 0; i < 5; i++) this.near.stroke(p.x, p.y, -Math.PI / 2 + (i - 2) * 0.6, 44, 92, 7, 0.2).delay = delay;
    this.coins.push({ ...this.lift(p.x, p.y), to, age: -delay, value, done });
  }

  /** Bought: glints run round the new part. */
  sparkle(x: number, y: number, r = 90): void {
    const n = 7;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU - 1.9 + this.rng.range(-0.15, 0.15);
      const d = r * this.rng.range(0.75, 1.15);
      this.star4(this.top, x + Math.cos(a) * d, y + Math.sin(a) * d, this.rng.range(0.55, 1.1), i * 0.045, i % 2 === 0);
    }
    for (let i = 0; i < 12; i++) this.top.stroke(x, y, (i / 12) * TAU + 0.13, r * 1.25, r * (i % 2 ? 1.95 : 1.65), 9, 0.3, i % 2 ? PAPER : SUNFLOWER, 4.4).z = 0;
  }

  /** A milestone: paper and tassels, shot up from both lower corners, coming down across the whole picture. */
  confetti(n = 110): void {
    const v = this.visible;
    const { rng, top, art } = this;
    for (let i = 0; i < n; i++) {
      const s = i % 2 ? 1 : -1;
      const b = top.add();
      const tassel = i % 10 === 9;
      b.pics = [art.pic[tassel ? `tassel${rng.int(2)}` : `conf${rng.int(CONFETTI)}`]!];
      b.x = s > 0 ? v.x + 30 : v.x + v.width - 30;
      b.y = v.y + v.height * 0.86;
      const a = -Math.PI / 2 + s * rng.range(0.12, 0.86);
      const speed = rng.range(1500, 3300);
      b.vx = Math.cos(a) * speed;
      b.vy = Math.sin(a) * speed;
      b.drag = tassel ? 1.5 : 2.1;
      b.gravity = tassel ? 1050 : 620;
      b.vr = rng.range(-6, 6);
      b.size = rng.range(0.8, 1.5);
      if (!tassel) b.flutter = rng.range(0.8, 2);
      b.sway = rng.range(8, 30);
      b.life = rng.range(2.4, 3.8);
      b.fade = 0.3;
      b.delay = rng.range(0, 0.22);
      b.z = tassel ? 3 : 1 + rng.int(2);
    }
    for (const s of [1, -1]) {
      const x = s > 0 ? v.x + 30 : v.x + v.width - 30;
      for (let i = 0; i < 5; i++) {
        const b = this.puff(top, 'paper', x, v.y + v.height * 0.86, rng.range(0.8, 1.4), 0.6);
        const a = -Math.PI / 2 + s * rng.range(0.1, 0.9);
        b.vx = Math.cos(a) * 900;
        b.vy = Math.sin(a) * 900;
        b.drag = 5;
        b.z = 0;
      }
    }
  }

  // ------------------------------------------------------------------------------------------------------------ running

  /** Something is still moving (not counting things at rest in the street). */
  get busy(): boolean {
    return this.near.live + this.top.live > 0 || this.fares.busy || this.words.busy || this.star.on || this.coins.length > 0 || !this.loose.settled;
  }

  get counts(): { bits: number; loose: number } {
    return { bits: this.near.live + this.top.live, loose: this.loose.list.length };
  }

  /** Take everything off the picture. */
  clear(): void {
    this.near.clear();
    this.top.clear();
    this.loose.clear();
    this.fares.clear();
    this.words.clear();
    this.star.stop();
    this.ring.stop();
    this.wash.stop();
    this.coins.length = 0;
  }

  update(dt: number): void {
    this.time += dt;
    this.runFlows(dt);
    this.near.update(dt);
    this.top.update(dt);
    this.loose.update(dt, { onLand: this.landed });
    this.fares.update(dt);
    this.words.update(dt);
    this.star.update(dt);
    this.ring.update(dt);
    this.wash.update(dt, this.sceneVisible ?? this.visible);
    for (const c of this.coins) {
      c.age += dt;
      if (c.age >= 0.55) c.done?.(c.value);
    }
    let j = 0;
    for (const c of this.coins) if (c.age < 0.55) this.coins[j++] = c;
    this.coins.length = j;

    const { low, high } = this;
    low.begin();
    this.drawShadows(low);
    this.star.draw(low);
    this.ring.draw(low);
    this.near.draw(low);
    this.drawLoose(low);
    this.drawDizzy(low);
    low.end(this.time);
    high.begin();
    this.fares.draw(high);
    this.drawCoins(high);
    this.top.draw(high);
    this.words.draw(high, this.visible);
    high.end(this.time);
    this.dizzyCount = 0;
  }

  destroy(): void {
    this.low.destroy();
    this.high.destroy();
    this.wash.destroy();
    this.scene.destroy();
    this.over.destroy();
    this.art.source.destroy();
  }

  private readonly landed = (p: Readonly<LooseProp>, speed: number): void => {
    this.onLand?.(p, speed);
    if (speed < 0.35) return;
    for (const s of [-1, 1]) {
      const b = this.puff(this.near, 'dust', p.x + s * 30, p.ground - 6, 0.25 + 0.4 * speed, 0.36);
      b.vx = s * 260 * speed;
      b.vy = -40;
      b.drag = 5;
      b.stretch = 1.15;
    }
    if (p.kind === 'melon' && speed > 0.63) {
      for (let i = 0; i < 7; i++) this.near.stroke(p.x, p.ground - 24, -Math.PI / 2 + (i - 3) * 0.42, 40, 118, 11, 0.26, TOMATO, 4).z = 2;
    }
  };

  private puff(to: Bits, kind: keyof FxArt['puff'], x: number, y: number, size: number, life: number): Bit {
    const b = to.add();
    b.pics = this.art.puff[kind][this.rng.int(3)]!;
    b.x = x;
    b.y = y;
    b.size = size;
    b.swell = 1.25;
    b.life = life;
    b.grow = 0.07;
    b.rot = this.rng.range(0, TAU);
    b.vr = this.rng.range(-0.9, 0.9);
    return b;
  }

  private star4(to: Bits, x: number, y: number, size: number, delay: number, yellow = false): void {
    const b = to.add();
    b.pics = [this.art.pic[yellow ? 'glinty' : 'glint']!];
    b.x = x;
    b.y = y;
    b.size = size;
    b.delay = delay;
    b.life = 0.36;
    b.grow = 0.09;
    b.fade = 0.15;
    b.vr = 0.8;
    b.rot = -0.12;
    b.z = 3;
  }

  private order(kind: Flow, x: number, y: number, angle: number, rate: number, size: number, w = 0, h = 0): void {
    let f = this.flows.get(kind);
    if (!f) this.flows.set(kind, (f = { n: 0, orders: [], due: [] }));
    const o = (f.orders[f.n] ??= { x: 0, y: 0, angle: 0, rate: 0, size: 0, w: 0, h: 0 });
    o.x = x;
    o.y = y;
    o.angle = angle;
    o.rate = rate;
    o.size = size;
    o.w = w;
    o.h = h;
    f.due[f.n] ??= this.rng.next();
    f.n++;
  }

  /** Every vent has its own count of what is due, so that many of them do not puff in step. */
  private runFlows(dt: number): void {
    for (const [kind, f] of this.flows) {
      for (let i = 0; i < f.n; i++) {
        const o = f.orders[i]!;
        f.due[i]! += o.rate * dt;
        while (f.due[i]! >= 1) {
          f.due[i]!--;
          this.emit(kind, o);
        }
      }
      f.n = 0;
    }
  }

  private emit(kind: Flow, o: Order): void {
    const { rng, near } = this;
    const c = Math.cos(o.angle);
    const s = Math.sin(o.angle);
    if (kind === 'steam') {
      const b = this.puff(near, 'paper', o.x, o.y, 0.34 + 0.4 * o.size, 0.5 + 0.35 * o.size);
      const a = o.angle + rng.range(-0.13, 0.13);
      const v = 620 + 1100 * o.size;
      b.vx = Math.cos(a) * v;
      b.vy = Math.sin(a) * v;
      b.drag = 3.4;
      b.gravity = -130;
      b.grow = 0.3;
      b.swell = 1.7;
      if (o.size > 0.55 && rng.chance(0.5)) near.stroke(o.x, o.y, o.angle + rng.pick([-1, 1]) * rng.range(0.5, 0.95), 24, 84, 7, 0.16, PAPER, 4).z = 2;
    } else if (kind === 'dust') {
      const b = this.puff(near, 'dust', o.x + rng.range(-16, 16), o.y - 8, 0.4 + 0.6 * o.size * rng.range(0.6, 1), 0.5 + 0.35 * o.size);
      const a = o.angle + rng.range(-0.25, 0.25);
      const v = 300 + 560 * o.size;
      b.vx = Math.cos(a) * v;
      b.vy = Math.sin(a) * v - 30;
      b.drag = 3;
      b.gravity = -60;
    } else if (kind === 'drip') {
      const b = near.add();
      b.pics = [this.art.pic['drop']!];
      b.x = o.x;
      b.y = o.y;
      b.vy = 30;
      b.gravity = 1500;
      b.point = true;
      b.size = o.size;
      b.life = 1.4;
      b.grow = 0.12;
      b.floor = o.h;
      b.onFloor = 'splat';
    } else if (kind === 'sweat') this.drops(o.x, o.y, 1, -Math.PI / 2, 1.15, 380, o.size);
    else if (kind === 'speed') {
      const u = rng.range(-0.5, 0.5) * o.w;
      const w = rng.range(-0.5, 0.5) * o.h;
      const b = near.stroke(o.x + u * c - w * s, o.y + u * s + w * c, o.angle, 0, rng.range(180, 420) * (0.6 + 0.6 * o.size), rng.range(7, 13), 0.3, PAPER, 4.5);
      b.vx = c * 500;
      b.vy = s * 500;
    } else if (kind === 'breath') this.huff(o.x, o.y, o.angle + rng.range(-0.34, 0.34), o.size);
    else {
      // In: a stroke that ends at the opening.
      const a = o.angle + rng.range(-0.75, 0.75);
      const b = near.stroke(o.x, o.y, a, rng.range(120, 170) * o.size, 26 * o.size, 5.5, 0.34, PAPER, 3.4);
      b.bow = rng.range(-18, 18);
    }
  }

  private huff(x: number, y: number, angle: number, size: number): void {
    const { rng } = this;
    const b = this.near.add();
    b.pics = this.art.huff[rng.int(2)]!;
    const v = rng.range(330, 430) * (0.45 + 0.55 * size);
    const side = rng.range(-22, 22) * size;
    b.x = x - Math.sin(angle) * side;
    b.y = y + Math.cos(angle) * side;
    b.vx = Math.cos(angle) * v;
    b.vy = Math.sin(angle) * v;
    b.drag = 2.3;
    b.gravity = -90;
    b.point = true;
    b.size = 1.1 * size * rng.range(0.85, 1.15);
    b.swell = 1.6;
    b.life = 0.6 + 0.35 * size;
    b.grow = 0.14;
    b.z = 2;
  }

  private drawShadows(b: InkBatch): void {
    const pic = this.art.pic['shadow']!;
    const p = this.place;
    for (const o of this.loose.list) {
      if (o.state === 'wait') continue;
      const h = clamp01((o.ground - o.y) / 700);
      if (h >= 1) continue;
      p.x = o.x + 8;
      p.y = o.ground - 1;
      p.rot = 0;
      p.sx = (PROP_SIZE[o.kind].w / 50) * o.size * (1 - 0.6 * h);
      p.sy = 1 - 0.6 * h;
      b.pic(pic, p, 1 - h);
    }
  }

  private drawLoose(b: InkBatch): void {
    const p = this.place;
    for (const o of this.loose.list) {
      if (o.state === 'wait') continue;
      const q = clamp01(o.squash * (o.kind === 'spring' ? 1.6 : 1) * 0.5 + 0.5) - 0.5;
      p.x = o.x;
      // Squashed against the ground, not in the air.
      p.y = o.y + q * PROP_SIZE[o.kind].h * o.size * 0.6;
      p.rot = o.flat > 0 ? o.rot * (1 - o.flat) : o.rot;
      const k = o.size;
      // A disc that lies down rattles round its rim, faster and faster.
      const lie = o.flat * (0.62 + (o.state === 'rest' ? 0 : 0.12 * Math.sin(o.flat * o.flat * 60)));
      if (o.flat > 0 && o.state !== 'rest') p.rot += 0.16 * o.flat * (1 - o.flat) * 4 * Math.cos(o.flat * o.flat * 60);
      p.sx = k * (1 + 0.55 * q);
      p.sy = k * (1 - 0.7 * q) * (1 - lie);
      b.pic(this.art.pic[o.kind]!, p);
      // Now and then a glint: this can be picked up.
      if (o.state === 'rest') {
        const u = (o.rested + (o.id % 7) * 0.31) % 2.6;
        if (u > 2.1 && u < 2.46) {
          const g = Math.sin(((u - 2.1) / 0.36) * Math.PI);
          p.x = o.x + PROP_SIZE[o.kind].w * 0.6 * k;
          p.y = o.y - PROP_SIZE[o.kind].h * 0.7 * k * (1 - lie);
          p.rot = u * 1.5 - 3.4;
          p.sx = p.sy = 0.62 * g;
          b.pic(this.art.pic['glint']!, p);
        }
      }
    }
  }

  private drawCoins(b: InkBatch): void {
    const p = this.place;
    for (const c of this.coins) {
      if (c.age < 0) continue;
      const t = c.age / 0.55;
      // First up, then away.
      const u = smooth((t - 0.22) / 0.78);
      p.x = lerp(c.x, c.to.x, u);
      p.y = lerp(c.y - 90 * outBack(clamp01(t / 0.22), 1.2), c.to.y, u) - Math.sin(u * Math.PI) * 60;
      p.rot = 0;
      const f = Math.floor(c.age * 22) % 4;
      p.sx = p.sy = 1.5 - 0.6 * u;
      if (f === 3) p.sx = -p.sx;
      b.pic(this.art.pic[f === 0 ? 'coin0' : f === 2 ? 'coin2' : 'coin1']!, p);
    }
  }

  private drawDizzy(b: InkBatch): void {
    const p = this.place;
    const pic: [Pic, Pic] = [this.art.pic['star']!, this.art.pic['starp']!];
    for (let i = 0; i < this.dizzyCount; i++) {
      const d = this.dizzies[i]!;
      const n = d.r > 50 ? 5 : 4;
      // Far ones first.
      for (let pass = 0; pass < 2; pass++) {
        for (let j = 0; j < n; j++) {
          const a = this.time * 4.2 + (j / n) * TAU + i;
          const z = Math.sin(a);
          if (z > 0 !== (pass === 1)) continue;
          p.x = d.x + Math.cos(a) * d.r * 1.05;
          p.y = d.y + z * d.r * 0.3 - 4 * Math.sin(this.time * 9 + j * 2);
          p.rot = Math.sin(this.time * 5 + j) * 0.4;
          p.sx = p.sy = (d.r / 56) * (0.72 + 0.26 * z) * clamp01(d.k);
          b.pic(pic[j % 2 ? 1 : 0]!, p);
        }
      }
    }
  }
}
