/**
 * What one clip asks of a body, besides the hands: a handful of tracks, and quick beats on top of
 * them. Everybody who has something to ask has a frame of his own, and they are added up. So a nod
 * comes on top of a lean, and when a clip is broken off, only what was its own goes back.
 */
import type { Side } from '../puppet-rig.ts';
import { Track } from './track.ts';
import type { How, Swing } from './track.ts';

/** Degrees: up, to his left, leaning to his left. Centimetres: to his right, up, to the front. */
type V3 = readonly [number, number, number];
type V2 = readonly [his_right: number, his_left: number];

export interface Bend {
  /** Hips from where they would be, centimetres. */
  shift?: V3;
  hips?: V3;
  waist?: V3;
  chest?: V3;
  neck?: V3;
  head?: V3;
  /** Centimetres: his right one up, his left one up, both to the front. */
  shoulders?: V3;
  /** Heels lifted, or toes below zero, degrees. */
  heels?: V2;
}

export interface Mien {
  /** All on top of what he feels. */
  brows?: V2;
  knit?: V2;
  lids?: V2;
  under?: V2;
  cheeks?: V2;
  jaw?: readonly [number];
}

/** A foot away from where it stands: centimetres out and to the front, degrees that the toes point out and that the heel is up. */
type Foot = readonly [out: number, front: number, yaw: number, heel: number];
/** On top of where a hand is: centimetres out, up and front, degrees of a turn about the fingers, of the wrist forward, and of the fingers outwards. */
export type Nudge = readonly [out: number, up: number, front: number, twist: number, tip: number, sway: number];
/** Degrees more in every joint of the fingers: thumb, index, middle, the last two, and spread. */
export type Curl = readonly [number, number, number, number, number, number, number, number, number];

export interface Parts extends Bend, Mien {
  foot_r?: Foot;
  foot_l?: Foot;
  /** Centimetres that a foot is off the ground. */
  lift_r?: readonly [number];
  lift_l?: readonly [number];
  hand_r?: Nudge;
  hand_l?: Nudge;
  curl_r?: Curl;
  curl_l?: Curl;
  /** Which leg carries him, 1 his right and -1 his left, and how much that counts against his own mind. */
  weight?: readonly [on: number, counts: number];
}
export type Part = keyof Parts;

const SIZE: Readonly<Record<Part, number>> = {
  shift: 3, hips: 3, waist: 3, chest: 3, neck: 3, head: 3, shoulders: 3, heels: 2, brows: 2, knit: 2, lids: 2, under: 2, cheeks: 2, jaw: 1, foot_r: 4, foot_l: 4, lift_r: 1, lift_l: 1,
  hand_r: 6, hand_l: 6, curl_r: 9, curl_l: 9, weight: 2,
};
export const PARTS = Object.keys(SIZE) as Part[];

/** How a beat goes on twos: there at once, half of it left, a little beyond, gone. */
const BEAT = [1, 0.5, -0.1] as const;

interface Hit {
  part: Part;
  to: readonly number[];
  start: number;
  long: number;
}

interface Landing {
  at: number;
  side: Side;
  over: number;
}

export class Frame {
  readonly #tracks = new Map<Part, Track>();
  readonly #hits: Hit[] = [];
  /** Feet that are up and have to come down again. */
  readonly #later: Landing[] = [];

  go(part: Part, to: readonly number[], start: number, over: number, how: How): void {
    let track = this.#tracks.get(part);
    if (track === undefined) this.#tracks.set(part, track = new Track(SIZE[part]));
    track.go(to, start, over, how);
  }

  /** There now: for what a script works out anew in every pose. */
  set(part: Part, to: readonly number[]): void {
    let track = this.#tracks.get(part);
    if (track === undefined) this.#tracks.set(part, track = new Track(SIZE[part]));
    track.set(to);
  }

  /** `long` stretches the beat: 1 is over after three poses. */
  hit(part: Part, to: readonly number[], start: number, long: number): void {
    this.#hits.push({ part, to, start, long });
  }

  /** Puts a foot somewhere else. It goes through the air: nothing that stands may slide. */
  step(side: Side, to: Foot, start: number, over: number, high: number): void {
    this.go(`foot_${side}`, to, start + over * 0.15, over * 0.7, 'drift');
    this.go(`lift_${side}`, [high], start, over * 0.5, 'drift');
    this.#later.push({ at: start + over * 0.5, side, over: over * 0.5 });
  }

  /** Everything goes back to nought. */
  calm(start: number, over: number): void {
    for (const [part, track] of this.#tracks) {
      if (track.goal.every((x) => x === 0)) continue;
      if (part === 'foot_r' || part === 'foot_l') this.step(part === 'foot_r' ? 'r' : 'l', [0, 0, 0, 0], start, 7, 3);
      else if (part !== 'lift_r' && part !== 'lift_l') this.go(part, [], start, over, 'soft');
    }
  }

  /** Once a pose, before anybody adds up. */
  tick(clock: number): void {
    for (let i = this.#later.length - 1; i >= 0; i--) {
      const { at, side, over } = this.#later[i] as Landing;
      if (clock < at) continue;
      this.#tracks.get(`lift_${side}`)?.at(clock);
      this.go(`lift_${side}`, [0], at, over, 'drift');
      this.#later.splice(i, 1);
    }
    for (let i = this.#hits.length - 1; i >= 0; i--) {
      const { start, long } = this.#hits[i] as Hit;
      if (clock > start + BEAT.length * long + 1) this.#hits.splice(i, 1);
    }
  }

  /** Adds what this frame says about a part. */
  add(part: Part, clock: number, swing: Swing, sum: number[]): void {
    const track = this.#tracks.get(part);
    if (track !== undefined && !track.idle) track.at(clock, swing).forEach((x, i) => { sum[i] = (sum[i] as number) + x; });
    for (const { part: on, to, start, long } of this.#hits) {
      if (on !== part || clock < start) continue;
      const share = beat((clock - start) / long);
      to.forEach((x, i) => { sum[i] = (sum[i] as number) + x * share; });
    }
  }

  get idle(): boolean {
    return this.#hits.length === 0 && this.#later.length === 0 && [...this.#tracks.values()].every((track) => track.idle);
  }
}

function beat(t: number): number {
  const i = Math.floor(t);
  const [a, b] = [BEAT[i] ?? 0, BEAT[i + 1] ?? 0];
  return a + (b - a) * (t - i);
}
