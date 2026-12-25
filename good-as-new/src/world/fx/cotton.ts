/**
 * How cotton moves when it is steam, smoke or dust: it is pushed out, slows down in the air, is pulled
 * apart, turns and gets thin, in twelve poses a second. Somebody has touched it between two of them, so
 * no pose is like the last one. Fast things leave longer tufts, and what meets the ceiling goes along it.
 *
 *     cotton.breathe('billow', mouth, dt, at, way, amount, 'white');   // for as long as it comes out
 *     cotton.pass(dt);
 */
import type { WebGLRenderTarget } from 'three';
import type { ColourName } from '../render/palette.ts';
import type { Stage } from '../render/stage.ts';
import { colourIndex } from '../render/vertex.ts';
import { Twos, luck } from '../looks/motion/twos.ts';
import { Cloud, TUFTS } from './cloud.ts';
import type { Tuft } from './cloud.ts';
import { OPEN } from './space.ts';
import type { Space } from './space.ts';

/** From a trace of it to all there can be. */
type Range = readonly [little: number, much: number];

interface Breed {
  /** Which tufts: a clump, a torn one, a strand. */
  tuft: keyof typeof TUFTS;
  /** Tufts a second, and seconds that one lives. */
  rate: Range;
  life: Range;
  /** Half its width when it is born and when it is gone, metres. */
  first: Range;
  last: Range;
  /** Metres a second out of the hole, and share of it that goes astray. */
  speed: Range;
  astray: number;
  /** What the air takes of it each second, and how it rises, m/s². */
  drag: number;
  rise: number;
  /** m/s² that the air in the room pushes it about with. */
  wander: number;
  /** How far it is drawn out by its own speed, and at least. */
  pull: number;
  long: number;
  /** Radians a second. */
  turn: number;
  /** How torn it is from the start. */
  thin: Range;
  /** Light that is left at its underside. */
  shade: number;
}

/**
 * The three smokes differ by more than their colour, because lamps have colours too. White is fat and
 * climbs, blue is combed and lies in the air like a scarf, black is short, hard and falls apart.
 */
const BREEDS = {
  billow: { tuft: 'clump', rate: [8, 32], life: [1.3, 3.4], first: [0.012, 0.125], last: [0.075, 0.56], speed: [0.45, 5.0], astray: 0.12, drag: 2.2, rise: 0.75, wander: 0.5, pull: 0.12, long: 0.10, turn: 0.9, thin: [0.30, 0.03], shade: 0.66 },
  white: { tuft: 'clump', rate: [4, 12], life: [2.2, 4.6], first: [0.03, 0.07], last: [0.14, 0.42], speed: [0.7, 1.7], astray: 0.13, drag: 1.5, rise: 0.30, wander: 0.22, pull: 0.35, long: 0.05, turn: 0.55, thin: [0.22, 0.02], shade: 0.70 },
  blue: { tuft: 'strand', rate: [2.2, 4.6], life: [3.4, 6.5], first: [0.045, 0.08], last: [0.22, 0.44], speed: [0.6, 1.5], astray: 0.16, drag: 0.95, rise: -0.015, wander: 0.18, pull: 0.22, long: 0.18, turn: 0.22, thin: [0.32, 0.17], shade: 0.8 },
  black: { tuft: 'clump', rate: [7, 20], life: [0.9, 1.7], first: [0.022, 0.05], last: [0.07, 0.19], speed: [1.6, 3.4], astray: 0.15, drag: 2.6, rise: 0.10, wander: 0.3, pull: 0.12, long: 0, turn: 1.8, thin: [0.16, 0.02], shade: 0.45 },
  puff: { tuft: 'clump', rate: [0, 0], life: [0.45, 0.62], first: [0.012, 0.024], last: [0.034, 0.075], speed: [0.8, 1.5], astray: 0.05, drag: 2.4, rise: 0.2, wander: 0, pull: 0.10, long: 0, turn: 0.8, thin: [0.05, 0.0], shade: 0.7 },
  rubber: { tuft: 'torn', rate: [5, 14], life: [1.1, 2.4], first: [0.012, 0.03], last: [0.05, 0.13], speed: [0.5, 1.5], astray: 0.35, drag: 2.0, rise: 0.40, wander: 0.35, pull: 0.45, long: 0.25, turn: 1.2, thin: [0.30, 0.08], shade: 0.6 },
  fume: { tuft: 'strand', rate: [3, 9], life: [1.6, 3.2], first: [0.018, 0.035], last: [0.07, 0.17], speed: [0.14, 0.34], astray: 0.35, drag: 0.7, rise: 0.22, wander: 0.18, pull: 0.4, long: 0.25, turn: 0.35, thin: [0.36, 0.18], shade: 0.85 },
  dust: { tuft: 'torn', rate: [9, 26], life: [0.7, 1.8], first: [0.012, 0.05], last: [0.05, 0.2], speed: [0.25, 0.9], astray: 0.6, drag: 2.6, rise: -0.25, wander: 0.2, pull: 0.2, long: 0.1, turn: 0.9, thin: [0.35, 0.16], shade: 0.7 },
  breath: { tuft: 'torn', rate: [9, 14], life: [0.9, 1.5], first: [0.016, 0.022], last: [0.07, 0.12], speed: [0.5, 0.9], astray: 0.12, drag: 2.4, rise: 0.12, wander: 0.15, pull: 0.3, long: 0.15, turn: 0.5, thin: [0.42, 0.30], shade: 0.8 },
  curl: { tuft: 'strand', rate: [2.2, 3.2], life: [1.4, 1.9], first: [0.008, 0.010], last: [0.022, 0.032], speed: [0.09, 0.12], astray: 0.15, drag: 0.4, rise: 0.05, wander: 0.09, pull: 3.0, long: 0.9, turn: 0.15, thin: [0.32, 0.26], shade: 0.9 },
} as const satisfies Record<string, Breed>;
export type BreedName = keyof typeof BREEDS;

interface One extends Tuft {
  breed: Breed | null;
  age: number;
  life: number;
  vx: number;
  vy: number;
  vz: number;
  first: number;
  last: number;
  thin: number;
  spin: number;
  salt: number;
}

/** Where something comes out of. Whoever lets it out keeps this from one picture to the next. */
export interface Mouth {
  owed: number;
}
export const mouth = (): Mouth => ({ owed: 0.7 });

const POSE = 1 / 12;
const between = (range: Range, much: number): number => range[0] + (range[1] - range[0]) * much;
const smooth = (t: number): number => t * t * (3 - 2 * t);

export class Cotton {
  readonly cloud: Cloud;
  space: Space;
  /** Metres a second that the air moves with. */
  readonly wind = { x: 0, z: 0 };
  /** Fewer and shorter-lived, for a computer that is slow. */
  few = false;
  /** What else is laid out in the same call: motes. */
  also: ((cloud: Cloud) => void) | null = null;
  readonly #ones: One[] = [];
  readonly #twos = new Twos();
  #next = 0;
  #count = 0;
  #changed = true;

  constructor(stage: Stage, wool: WebGLRenderTarget, { room, more = 0, space = OPEN }: { room: number; more?: number; space?: Space }) {
    this.cloud = new Cloud(stage, wool, room + more);
    this.space = space;
    for (let i = 0; i < room; i++) {
      this.#ones.push({ breed: null, age: 0, life: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, big: 0, first: 0, last: 0, thin: 0, spin: 0, salt: 0, px: 0, py: 0, pz: 0, turn: 0, colour: 0, tile: 0, cut: 1, open: 1 });
    }
  }

  get alive(): number {
    let sum = 0;
    for (const one of this.#ones) if (one.breed !== null) sum++;
    return sum;
  }

  /** It comes out for `dt` more seconds. `amount` 0 to 1 says how much, and with it how fast and how far. */
  breathe(breed: BreedName, from: Mouth, dt: number, at: P, way: P, amount: number, colour: ColourName): void {
    from.owed += dt * between(BREEDS[breed].rate, amount) * (this.few ? 0.6 : 1);
    while (from.owed >= 1) {
      from.owed--;
      // All that came out in the same pose have come out one after the other, or they would fly in bunches.
      this.#born(breed, at, way, amount, colour, POSE * luck(this.#count, 13));
    }
  }

  /** One tuft, at once: what beats is seen on the beat, and everything else with the next pose. */
  puff(name: BreedName, at: P, way: P, amount: number, colour: ColourName): void {
    this.#born(name, at, way, amount, colour, 0);
    this.#changed = true;
  }

  /** `ahead` is how many seconds it is already on its way. */
  #born(name: BreedName, at: P, way: P, amount: number, colour: ColourName, ahead: number): void {
    const breed: Breed = BREEDS[name];
    const one = this.#ones[this.#next]!;
    this.#next = (this.#next + 1) % (this.few ? this.#ones.length >> 1 : this.#ones.length);
    const n = this.#count++;
    const speed = between(breed.speed, amount) * (0.75 + 0.5 * luck(n, 1));
    const wild = breed.astray * speed;
    one.breed = breed;
    one.salt = n;
    one.vx = way.x * speed + (luck(n, 2) - 0.5) * 2 * wild;
    one.vy = way.y * speed + (luck(n, 3) - 0.5) * 2 * wild;
    one.vz = way.z * speed + (luck(n, 4) - 0.5) * 2 * wild;
    one.first = between(breed.first, amount) * (0.8 + 0.4 * luck(n, 5));
    one.last = between(breed.last, amount) * (0.6 + 0.8 * luck(n, 6));
    one.life = between(breed.life, amount) * (0.65 + 0.7 * luck(n, 7)) * (this.few ? 0.85 : 1);
    one.thin = between(breed.thin, amount);
    one.spin = (luck(n, 8) - 0.5) * 2 * breed.turn;
    one.turn = breed.tuft === 'strand' ? (luck(n, 9) - 0.5) * 1.5 : luck(n, 9) * 6.28;
    one.colour = colourIndex(colour);
    const [from, many] = TUFTS[breed.tuft];
    one.tile = from + Math.floor(luck(n, 10) * many);
    one.age = ahead;
    one.x = at.x + one.vx * ahead;
    one.y = at.y + one.vy * ahead;
    one.z = at.z + one.vz * ahead;
    this.#dress(one);
  }

  /** Lets time pass, and lays everything out anew when a pose is due. */
  pass(dt: number): void {
    this.#twos.pass(dt, this.#pose);
    if (!this.#changed) return;
    this.#changed = false;
    this.lay();
  }

  lay(): void {
    const { cloud } = this;
    // Three pictures full is all that may lie over the scene, and rain and glass want some of it.
    cloud.most = this.few ? 1.25 : 2.5;
    cloud.begin();
    for (const one of this.#ones) if (one.breed !== null) cloud.add(one);
    this.also?.(cloud);
    cloud.end();
  }

  readonly #pose = (step: number): void => {
    this.#changed = true;
    for (const one of this.#ones) if (one.breed !== null) this.#move(one, one.breed, step);
  };

  #move(one: One, breed: Breed, step: number): void {
    one.age += POSE;
    if (one.age >= one.life) {
      one.breed = null;
      return;
    }
    const kept = Math.exp(-breed.drag * POSE);
    const t = step * POSE;
    // The air of a room moves in slow rolls: what is close together goes the same way.
    const push = breed.wander * POSE;
    const [wx, wz] = [Math.sin(one.y * 3.1 + t * 0.9 + one.z * 1.7) + 0.6 * Math.sin(one.salt * 2.4 + t * 1.9), Math.sin(one.y * 2.6 - t * 0.7 + one.x * 1.9) + 0.6 * Math.cos(one.salt * 1.7 + t * 1.6)];
    const { wind } = this;
    one.vx = wind.x + (one.vx - wind.x) * kept + wx * push;
    one.vz = wind.z + (one.vz - wind.z) * kept + wz * push;
    one.vy = one.vy * kept + (breed.rise * (1 - 0.5 * (one.age / one.life)) + 0.35 * breed.wander * Math.sin(one.salt + t * 2.1)) * POSE;
    one.x += one.vx * POSE;
    one.y += one.vy * POSE;
    one.z += one.vz * POSE;
    const top = this.space.ceiling(one.x, one.z) - one.big * 0.45;
    if (one.y > top && one.vy > 0) {
      // Up there it has only one way left, and that is to the side.
      const a = luck(one.salt, 11) * 6.28, aside = 0.25 + one.vy * 0.75;
      one.vx += Math.cos(a) * aside;
      one.vz += Math.sin(a) * aside;
      one.vy = 0;
      one.y = top;
    }
    const low = this.space.floor(one.x, one.z) + one.big * 0.35;
    if (one.y < low) {
      one.y = low;
      one.vy = Math.max(0, one.vy);
    }
    one.turn += one.spin * POSE + (luck(one.salt, step) - 0.5) * 0.20;
    this.#dress(one);
  }

  /** What it looks like at its age. */
  #dress(one: One): void {
    const breed = one.breed!;
    const share = one.age / one.life;
    const pose = Math.round(one.age * 12);
    // Grows fast as long as it is pushed, and then only drifts apart.
    const grown = 1 - (1 - share) ** 2.4;
    one.big = (one.first + (one.last - one.first) * grown) * (0.95 + 0.10 * luck(one.salt + 0.5, pose));
    // Whole for a third of its life. Then the holes come, and at last there are only threads.
    one.cut = one.thin + (1 - one.thin) * smooth(Math.max(0, (share - 0.22) / 0.78)) * 0.98;
    const speed = Math.hypot(one.vx, one.vy, one.vz);
    const long = Math.min(0.8, breed.long + breed.pull * speed);
    const s = long / Math.max(speed, 1e-3);
    one.px = one.vx * s;
    one.py = one.vy * s;
    one.pz = one.vz * s;
    // Lower down there is more of it above, and less light.
    one.open = breed.shade + (1 - breed.shade) * Math.min(1, 0.25 + share * 1.1 + 0.3 * luck(one.salt, 12));
  }

  clear(): void {
    for (const one of this.#ones) one.breed = null;
    this.#changed = true;
  }

  dispose(): void {
    this.cloud.dispose();
  }
}

type P = { readonly x: number; readonly y: number; readonly z: number };
