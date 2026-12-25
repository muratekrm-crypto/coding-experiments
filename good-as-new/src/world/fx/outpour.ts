/**
 * Everything that comes out of a car, as somebody sees it. A car only says what, where and how much
 * (`src/world/car/gives.ts`); here it becomes cotton, resin and foil. Nothing is added that the car
 * doesn't say, because all of it is evidence: the colour of a smoke, the beat of a puff, the place a drop
 * lets go of.
 *
 *     const out = new Outpour(stage, wool, { space });
 *     out.hear(view.gives, dt);      // for every car that is near
 *     out.step(dt);
 */
import type { WebGLRenderTarget } from 'three';
import { Vector3 } from 'three';
import type { Emission } from '../car/gives.ts';
import { luck } from '../looks/motion/twos.ts';
import type { Stage } from '../render/stage.ts';
import { colourIndex } from '../render/vertex.ts';
import type { ColourName } from '../render/vertex.ts';
import { Cotton, mouth } from './cotton.ts';
import type { Mouth } from './cotton.ts';
import { Puddles } from './puddles.ts';
import { OPEN } from './space.ts';
import type { Space } from './space.ts';
import { BUBBLE, GLOWING, HALO, Threads } from './threads.ts';
import { Water, source } from './water.ts';
import type { Source } from './water.ts';

/** What is known of something that comes out, from one picture to the next. */
interface Known {
  key: string;
  /** Which car it belongs to. */
  of: number;
  mouth: Mouth;
  /** Seconds since it was last heard of. */
  quiet: number;
  was: number;
  /** Counts its puffs, its flashes, its drops. */
  beat: number;
  /** How full the next drop is, 0 to 1. */
  drop: number;
  time: number;
  strings: readonly Source[];
  at: Vector3;
  colour: ColourName;
}

const clamp = (x: number): number => Math.min(1, Math.max(0, x));
/** Half the thickness of a drop when it lets go. Twice as big as in the world: it is to be seen across a bay. */
const DROP = 0.0034;
/** Seconds between two drops, when there is hardly any and when it is nearly a string. */
const SLOW = 2.6;
const FAST = 0.16;
/** Into how many strings a jet falls at most. */
const STRINGS = 5;
/** Bubbles that there are at most, and how wide the widest gets, metres. */
const BUBBLES = 24;
const BLOWN = 0.011;
/** Metres that a spark jumps at most, in how many corners. */
const LEAP = 0.055;
const CORNERS = 7;

export class Outpour {
  readonly cotton: Cotton;
  readonly water: Water;
  readonly threads: Threads;
  readonly puddles: Puddles;
  readonly #known: Known[] = [];
  readonly #hangs: Known[] = [];
  readonly #arcs: { known: Known | null; much: number; way: Vector3 }[] = [];
  readonly #bubbles = Array.from({ length: BUBBLES }, () => ({ at: new Vector3(), age: 1, life: 0, big: 0 }));
  #blown = 0;
  #arcCount = 0;
  #hangCount = 0;
  #time = 0;

  constructor(stage: Stage, wool: WebGLRenderTarget, { space = OPEN, more = 0 }: { space?: Space; more?: number } = {}) {
    this.cotton = new Cotton(stage, wool, { room: 230, more, space });
    this.puddles = new Puddles(stage);
    this.water = new Water(420, space, this.puddles);
    this.threads = new Threads(stage, 520);
    // Water that falls into water takes air down with it.
    this.water.lands = (x, y, z, speed, r) => {
      if (r > 0.0012 && speed > 1 && luck(this.#blown + x * 37, 71) < 0.16) this.#blow(spot.set(x, y, z), 0.5 + luck(this.#blown, 72) * 0.5);
    };
    for (let i = 0; i < 40; i++) {
      this.#known.push({ key: '', of: 0, mouth: mouth(), quiet: 1000, was: 0, beat: 0, drop: 0, time: 0, strings: Array.from({ length: STRINGS }, source), at: new Vector3(), colour: 'white' });
    }
    for (let i = 0; i < 6; i++) this.#arcs.push({ known: null, much: 0, way: new Vector3() });
  }

  /** Half as much of everything, for a computer that is slow. */
  set few(few: boolean) {
    this.cotton.few = this.water.few = few;
  }

  #recall(key: string, of = 0): Known {
    let oldest = this.#known[0]!;
    for (const known of this.#known) {
      if (known.key === key && known.of === of) return known;
      if (known.quiet > oldest.quiet) oldest = known;
    }
    oldest.key = key;
    oldest.of = of;
    oldest.mouth.owed = 0.7;
    oldest.was = oldest.drop = oldest.beat = 0;
    for (const string of oldest.strings) Water.cut(string);
    return oldest;
  }

  /** What a car gives in this frame. `of` tells one car from another. */
  hear(gives: readonly Emission[], dt: number, of = 0): void {
    for (const one of gives) {
      if (one.kind === 'glow') continue;
      const known = this.#recall(one.key, of);
      if (known.quiet > 0.2) for (const string of known.strings) Water.cut(string);
      known.quiet = 0;
      known.time += dt;
      known.at.copy(one.at);
      known.colour = one.colour;
      if (one.kind === 'steam') this.#steams(one, dt, known);
      else if (one.kind === 'smoke') this.#smokes(one, dt, known);
      else if (one.kind === 'jet') this.#jets(one, dt, known);
      else if (one.kind === 'drip') this.#drips(one, dt, known);
      else if (one.kind === 'spark') this.#sparks(one, known);
      else this.#dusts(one, dt, known);
      known.was = one.amount;
    }
  }

  #blow(at: Vector3, share: number): void {
    const one = this.#bubbles[this.#blown++ % BUBBLES]!;
    one.at.copy(at);
    one.at.x += (luck(this.#blown, 73) - 0.5) * 0.05;
    one.at.z += (luck(this.#blown, 74) - 0.5) * 0.05;
    one.age = 0;
    one.life = 0.5 + 1.1 * luck(this.#blown, 75);
    one.big = BLOWN * share;
  }

  #steams({ at, way, amount }: Emission, dt: number, known: Known): void {
    this.cotton.breathe('billow', known.mouth, dt, at, way, amount, 'white');
    // Where water boils it is spat out too, in gulps.
    const gulp = clamp((amount - 0.55) / 0.4) * clamp(Math.sin(known.time * 9) + Math.sin(known.time * 23.7) + 0.5);
    if (gulp > 0) this.#string(known, 0, dt, at, way, 2.5 + 3.4 * amount * gulp, 0.0035 * Math.sqrt(gulp), 'coolant', 0.10, 0.16);
    // And it froths at the rim.
    if (amount > 0.3 && Math.floor(known.time * 7) !== Math.floor((known.time - dt) * 7)) this.#blow(spot.copy(at).setY(at.y + 0.004), 0.35 + 0.4 * luck(this.#blown, 76));
  }

  /** A pot under pressure is opened: a column of water to the ceiling, for as long as somebody says so. `amount` 0 to 1. */
  geyser(dt: number, at: Vector3, way: Vector3, amount: number): void {
    const known = this.#recall('geyser');
    if (known.quiet > 0.2) for (const string of known.strings) Water.cut(string);
    known.quiet = 0;
    known.time += dt;
    // Falling pressure lets it sink back in jerks, not evenly.
    const push = amount * (0.86 + 0.14 * Math.sin(known.time * 17) * Math.sin(known.time * 6.1));
    for (let i = 0; i < STRINGS; i++) this.#string(known, i, dt, at, way, 1.4 + 7.4 * Math.sqrt(push), 0.0085 * Math.sqrt(0.25 + push), 'coolant', 0.05, 0.30);
    this.cotton.breathe('billow', known.mouth, dt, at, way, clamp(0.12 + 0.75 * amount), 'white');
  }

  #string(known: Known, i: number, dt: number, at: Vector3, way: Vector3, speed: number, r: number, colour: ColourName, astray: number, holds: number): void {
    // Each string sways by itself, so that a jet is a bundle and never a pipe.
    const t = known.time, wild = astray * speed;
    velocity.copy(way).multiplyScalar(speed * (1 - 0.05 * i));
    velocity.x += wild * (Math.sin(t * 7.3 + i * 2.1) + 0.5 * Math.sin(t * 19 + i * 5));
    velocity.y += wild * 0.5 * Math.sin(t * 8.9 + i * 3.3);
    velocity.z += wild * (Math.cos(t * 6.1 + i * 2.7) + 0.5 * Math.sin(t * 23 + i * 4));
    this.water.pour(known.strings[i]!, dt, at, velocity, r * (1 - 0.13 * i), colour, holds);
  }

  #smokes({ key, at, way, amount, colour }: Emission, dt: number, known: Known): void {
    const { cotton } = this;
    if (key.startsWith('blow_')) {
      // One puff for one beat of that cylinder. It counts when it begins, not while it dies away.
      if (amount > known.was * 1.15 + 0.01) {
        cotton.puff('puff', at, way, clamp(0.25 + amount), 'grey_dark');
        const n = known.beat++;
        for (let k = 0; k < 2; k++) {
          const wild = 0.5 * (luck(n + k, 51) - 0.5);
          this.water.crumb(at, way.x * 1.5 + wild, way.y * (1 + luck(n + k, 52)), way.z + 0.6 * (luck(n + k, 53) - 0.5), 0.0011, 'soot', 0.5);
        }
      }
    } else if (key === 'tail:white') cotton.breathe('white', known.mouth, dt, at, way, amount, 'white');
    else if (key === 'tail:blue') cotton.breathe('blue', known.mouth, dt, at, way, amount, 'blue_pale');
    else if (key === 'tail:black') {
      cotton.breathe('black', known.mouth, dt, at, way, amount, 'soot');
      known.time += dt * 9 * amount;
      if (known.time > known.beat) {
        known.beat = Math.max(known.beat + 1, Math.floor(known.time));
        const n = known.beat;
        this.water.crumb(at, way.x * 2 + luck(n, 54) - 0.5, way.y + 0.6 * luck(n, 55), way.z * 2 + luck(n, 56) - 0.5, 0.0018 + 0.0016 * luck(n, 57), 'soot', 1.6);
      }
    } else if (key === 'smoke:belt') {
      // Burnt rubber is dark. Oil on a hot pipe isn't, and that is how one tells them apart.
      cotton.breathe('rubber', known.mouth, dt, at, way, amount, 'grey_dark');
    } else {
      // Oil burns off all along the pipe and not at one point of it.
      const n = ++known.beat;
      spot.copy(at);
      spot.x += 0.03 * (luck(n, 58) - 0.5);
      spot.z += 0.26 * (luck(n, 59) - 0.5);
      cotton.breathe('fume', known.mouth, dt, spot, UP, amount, colour);
    }
  }

  #jets({ key, at, way, amount, colour }: Emission, dt: number, known: Known): void {
    if (key.startsWith('spill:')) {
      // It gushes out below and slaps down.
      spot.copy(way).setX(way.x + 0.25 * Math.sin(known.time * 5)).setZ(way.z - 0.3);
      for (let i = 0; i < 3; i++) this.#string(known, i, dt, at, spot, 0.5 + 0.5 * amount, 0.0065 * Math.sqrt(amount), colour, 0.35, 0.22);
      return;
    }
    // As the pressure falls it goes less far, gets thin and at last only runs down.
    const strings = 1 + Math.min(STRINGS - 1, Math.floor(amount * 7));
    for (let i = 0; i < strings; i++) this.#string(known, i, dt, at, way, 0.35 + 5.4 * amount, 0.0016 + 0.0028 * Math.sqrt(amount), colour, 0.03 + 0.018 * i, 0.05 + 0.16 * amount);
  }

  #drips({ amount }: Emission, dt: number, known: Known): void {
    // Not a clock: one comes a little early, the next one late.
    const every = SLOW * (FAST / SLOW) ** amount * (0.8 + 0.4 * luck(known.beat, 61));
    known.drop += dt / every;
    if (known.drop >= 1) {
      known.drop = 0;
      known.beat++;
      spot.copy(known.at).setY(known.at.y - DROP * 2);
      this.water.drop(spot, 0, -0.05, 0, DROP, known.colour);
    }
    if (this.#hangCount < 16) this.#hangs[this.#hangCount++] = known;
  }

  #sparks({ at, way, amount, colour }: Emission, known: Known): void {
    if (colour === 'glow_orange' || colour === 'glow_warm') {
      // Metal on metal.
      for (let k = 0; k < 1 + 3 * amount; k++) {
        const n = ++known.beat, speed = 1.5 + 3 * luck(n, 71);
        this.water.spark(at, way.x * speed + luck(n, 72) - 0.5, way.y * speed + luck(n, 73) - 0.3, way.z * speed + luck(n, 74) - 0.5, 0.25 + 0.4 * luck(n, 75));
      }
      return;
    }
    if (amount > known.was * 1.2) known.beat++;
    if (amount < 0.05 || this.#arcCount >= this.#arcs.length) return;
    const arc = this.#arcs[this.#arcCount++]!;
    arc.known = known;
    arc.much = amount;
    arc.way.copy(way);
  }

  #dusts({ at, amount, colour }: Emission, dt: number, known: Known): void {
    this.cotton.breathe('dust', known.mouth, dt, at, UP, amount, colour);
    known.time += dt * 60 * amount;
    if (known.time < known.beat) return;
    const n = known.beat = Math.floor(known.time) + 1;
    this.water.crumb(at, 0.9 * (luck(n, 81) - 0.5), 0.5 * luck(n, 82), 0.9 * (luck(n, 83) - 0.5), 0.0008 + 0.0012 * luck(n, 84), 'rust', 1);
  }

  /** An arc of blue foil that is cut anew for every flash. */
  #arc(known: Known, much: number, way: Vector3): void {
    const { threads } = this, n = known.beat * 17, blue = colourIndex('glow_cool'), pale = colourIndex('carbon_blue');
    const long = LEAP * (0.5 + 0.7 * luck(n, 91));
    // It runs along the lead, and from its middle down to the iron.
    side.set(luck(n, 92) - 0.5, 0.15 - 0.7 * luck(n, 93), 1.6 * (luck(n, 94) - 0.5)).addScaledVector(way, 0.5).normalize();
    a.copy(known.at);
    for (let i = 1; i <= CORNERS; i++) {
      const share = i / CORNERS, wild = 0.011 * Math.sin(share * Math.PI) + 0.002;
      b.copy(known.at).addScaledVector(side, long * share);
      b.x += wild * 2 * (luck(n + i, 95) - 0.5);
      b.y += wild * 2 * (luck(n + i, 96) - 0.5) + 0.010 * Math.sin(share * Math.PI);
      b.z += wild * 2 * (luck(n + i, 97) - 0.5);
      run.copy(b).sub(a).normalize();
      threads.span(a, 0.0008 * (1.1 - 0.7 * share), b, 0.0008 * (1.1 - 0.7 * (share + 1 / CORNERS)), run, run, blue, GLOWING, 90 * much);
      if (i === 2 || i === 4) {
        // A thin one that gets nowhere.
        c.copy(b);
        c.x += 0.02 * (luck(n + i, 98) - 0.5);
        c.y += 0.02 * (luck(n + i, 99) - 0.7);
        c.z += 0.02 * (luck(n + i, 90) - 0.5);
        run.copy(c).sub(b).normalize();
        threads.span(b, 0.0006, c, 0.0001, run, run, blue, GLOWING, 50 * much);
      }
      a.copy(b);
    }
    c.copy(known.at).addScaledVector(side, long * 0.4);
    threads.drop(c, 0.075, UP, 0, pale, HALO, 5 * much);
    threads.drop(known.at, 0.0032, UP, 0, blue, GLOWING, 120 * much);
  }

  step(dt: number): void {
    this.#time += dt;
    this.cotton.pass(dt);
    this.water.step(dt);
    this.puddles.step(dt);
    const { threads } = this;
    threads.begin();
    for (let i = 0; i < this.#hangCount; i++) {
      // It swells, gets long and lets go.
      const { drop, at, colour } = this.#hangs[i]!;
      const r = DROP * Math.cbrt(Math.max(0.02, drop));
      spot.copy(at).setY(at.y - r * (0.4 + 1.2 * drop));
      threads.drop(spot, r, DOWN, r * (0.2 + 1.6 * drop * drop), colourIndex(colour));
    }
    for (let i = 0; i < this.#arcCount; i++) {
      const { known, much, way } = this.#arcs[i]!;
      if (known !== null) this.#arc(known, much, way);
    }
    for (let i = 0; i < BUBBLES; i++) {
      const one = this.#bubbles[i]!;
      if (one.age >= one.life) continue;
      one.age += dt;
      // Blown up at once, and then it only waits. When it goes it is gone from one picture to the next.
      const r = one.big * Math.min(1, 0.25 + one.age * 5);
      threads.drop(spot.copy(one.at).setY(one.at.y + r * 0.5), r, DOWN, 0, white, BUBBLE, i * 0.13);
    }
    this.water.draw(threads);
    threads.end();
    this.#hangCount = this.#arcCount = 0;
    for (const known of this.#known) known.quiet += dt;
  }

  clear(): void {
    this.cotton.clear();
    this.water.clear();
    for (const one of this.#bubbles) one.life = 0;
    for (const known of this.#known) known.quiet = 1000;
  }

  dispose(): void {
    this.cotton.dispose();
    this.threads.dispose();
    this.puddles.dispose();
  }
}

const UP = new Vector3(0, 1, 0);
const white = colourIndex('white');
const DOWN = new Vector3(0, -1, 0);
const [velocity, spot, side, run, a, b, c] = [new Vector3(), new Vector3(), new Vector3(), new Vector3(), new Vector3(), new Vector3(), new Vector3()];
