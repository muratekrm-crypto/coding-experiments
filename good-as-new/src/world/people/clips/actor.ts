/**
 * What a clip can say. A clip is a script of verbs, written like a puppet animator plans a scene:
 *
 *     const tea = clip(['hands', 'eyes'], function* (a) {
 *       a.look('tea');
 *       yield 3;                                        // the eyes are there first
 *       a.hand('r', { on: () => a.where('tea') });
 *       yield 8;
 *       a.take('tea', 'r');
 *       a.hand('r', 'sip', { over: 9 });
 *       a.bend({ head: [8, 0, 0] }, { at: 6 });
 *       yield* a.hold(14);
 *     });
 *
 * `yield n` lets n poses go by, twelve to the second. All times and sizes are bent by the manner of
 * whoever does it. Numbers are degrees and centimetres: up, to his left, leaning to his left;
 * to his right, up, to the front. For hands `out` is away from the middle of him.
 */
import type { Vector3 } from 'three';
import type { Expression, Feeling } from '../face.ts';
import type { Mouth } from '../puppet-mesh.ts';
import { ahead, between, Path, yawOf } from '../puppet-moves.ts';
import type { Gait, Seat } from '../puppet-moves.ts';
import { POSES } from '../puppet-poses.ts';
import type { Pose, PoseName } from '../puppet-poses.ts';
import type { Side } from '../puppet-rig.ts';
import type { Puppet } from '../puppet.ts';
import type { Bend, Curl, Frame, Mien, Nudge, Part, Parts } from './frame.ts';
import type { Manner } from './manner.ts';
import type { Palm } from './palm.ts';
import { SPOTS } from './spots.ts';
import type { HandShape, Spot, SpotName, Touch, Where } from './spots.ts';
import type { ThingName, Things } from './things.ts';
import type { How } from './track.ts';

/** Poses that go by. */
export type Script = Generator<number, void, void>;
/** Clips that need the same layer make way for each other. */
/** `feet` is for a step to the side while everything else goes on. */
export type Layer = 'body' | 'hands' | 'face' | 'eyes' | 'feet';
export const LAYERS: readonly Layer[] = ['body', 'hands', 'face', 'eyes', 'feet'];

/** A place by its name, by a mark of the shop, or in metres. It can be saved. */
export type At = string | readonly [number, number, number];
/** What a clip is told besides its name. It can be saved, so there is nothing in it but words and numbers. */
export interface Args {
  readonly at?: At;
  readonly with?: ThingName;
  readonly side?: Side;
  readonly yaw?: number;
  readonly times?: number;
  readonly how?: string;
  readonly much?: number;
}
/** Metres more than that nobody goes round somebody who only has to step aside. */
const LONG_WAY = 2.2;
/** Poses that it takes to get past somebody who has made room. */
const PASSES = 36;
/** Metres between two people. Nearer than that, one walks through the other. */
const SHOULDERS = 0.42;
/** Metres on the floor. */
const apart = (a: Vector3, b: Vector3): number => Math.hypot(a.x - b.x, a.z - b.z);
/** Poses that he thinks ahead, and metres at which two ways count as one. */
const AHEAD = 18;
const CROSSES = 0.5;

export interface Clip {
  readonly layers: readonly Layer[];
  readonly script: (a: Actor, args: Args) => Script;
}
export const clip = (layers: readonly Layer[], script: Clip['script']): Clip => ({ layers, script });
export const ALL = LAYERS;

/** What he hears of a car right now. The game keeps it up to date, a clip acts on it. */
export interface Ears {
  /** 0 off, 1 a starter turns it, 2 it runs. */
  engine: 0 | 1 | 2;
  /** The noise that is wrong with it: nothing, one that comes and goes, or one that nobody can stand beside. */
  noise: 'quiet' | 'chirps' | 'screams';
  /** Counts chirps: whoever hears one is startled by each. */
  chirps: number;
}

/** Somebody who is in the way right now. */
export interface Met {
  readonly who: unknown;
  /** Where he is now, and not where he was. */
  at(): Vector3;
  /** Metres that are left before one would touch him. */
  readonly room: number;
  /** He goes first. */
  readonly first: boolean;
  /** He doesn't go anywhere right now. */
  readonly stands: boolean;
}
/** Ways for somebody (`who` is the `Person` himself): `Ways` in `walk.ts`. */
export interface Paths {
  way(who: unknown, from: Vector3, to: Vector3, round?: boolean, past?: boolean): readonly Vector3[];
  free(who: unknown, place: Vector3): boolean;
  ahead(who: unknown, from: Vector3, yaw: number, past?: boolean): Met | null;
  walks_by(who: unknown, from: Vector3): number;
  into(who: unknown, from: Vector3, line: readonly Vector3[]): Met | null;
  walking(who: unknown): readonly { readonly who: unknown; readonly at: Vector3; readonly first: boolean }[];
  nook(who: unknown, from: Vector3, comes: Vector3): Vector3 | null;
  aside(who: unknown, from: Vector3): Vector3 | null;
  asks(who: unknown, other: unknown, line: readonly Vector3[]): void;
  makes_room(who: unknown, from: Vector3): { readonly at: Vector3; readonly for: unknown } | null;
  fits(x: number, z: number): boolean;
  /** Where you stand; null while you walk about, or are under a car. */
  stood(): Vector3 | null;
}

/** The name of whatever is driving just now: a car. */
export const ROLLS = 'what rolls';

export interface Around {
  /** The eyes of whoever plays. */
  you(): Vector3;
  /** Things and marks by name, metres in the world; null for what isn't here. */
  where(name: string): Vector3 | null;
  seat?(name: string): Seat | null;
  /** Round whatever stands in between. Left out: straight on, and through everybody. */
  readonly ways?: Paths;
  /** A clip has done something to the world: `door 1`, `key 2`, `rap 1`. Sounds and cars hear of it here. */
  tell?(what: string, much: number): void;
}

/** Whoever plays the clips: `act.ts`. */
/** How he stands while there is nothing to do: where his hands live and what his eyes are on, each for so many poses more. */
export interface Idle {
  home: PoseName | null;
  stays: number;
  at: string;
  looks: number;
}

export interface Stage {
  readonly name: string;
  readonly puppet: Puppet;
  readonly manner: Manner;
  readonly palms: Readonly<Record<Side, Palm>>;
  readonly things: Things;
  readonly ears: Ears;
  readonly around: Around;
  readonly luck: () => number;
  readonly idle: Idle;
  /** Is this hand anybody's who is more important than `part`? */
  free(part: Actor, side: Side): boolean;
  hand(part: Actor, side: Side, to: Where | null, start: number, over: number, how: How, arc: number | undefined): void;
  gaze(part: Actor, at: Gaze | null): void;
  glance(at: Gaze, start: number, long: number): void;
  mood(part: Actor, what: Feeling | Expression | null, over: number): void;
  mouth(part: Actor, shape: Mouth | null): void;
  /** Where something is that has a name; himself included. */
  find(name: string): Vector3;
  /** `backs`: without turning round, however far it is. */
  walk(points: readonly Vector3[], yaw?: number | null, backs?: boolean): void;
  /** Stops after the step that has begun. */
  stop(): void;
  /** Takes slower steps because of somebody in front of him: 1 is his own pace. */
  yields(share: number): void;
  sit(seat: Seat): void;
  tell(what: string, much: number): void;
  /** What he is saying, or doing the noise of. */
  readonly voice: Voice | null;
  readonly seat: Seat | null;
  readonly feels: Feeling | Expression;
  /** Height of what he puts his feet on, the floor of a car. `null` is the floor of the shop. */
  stands(on: number | null): void;
  /** On a seat, at once: for whoever slides across one. */
  seatAt(seat: Seat): void;
  /** A foot somewhere in the world until it is let go, however far the rest of him goes. */
  plant(side: Side, at: Vector3 | null, yaw: number, start: number, over: number, high: number, heel: number): void;
  /** Steps take this share of their time until the clip is over, but not fewer than `least` poses while he is calm. */
  pace(part: Actor, share: number, least?: number): void;
  strides(part: Actor, how: Partial<Gait> | null): void;
}

/** What `src/audio/voice.ts` knows about somebody who speaks. `Speaker` is one. */
export interface Voice {
  readonly now: {
    readonly seconds: number;
    readonly beats: readonly { readonly at: number; readonly seconds: number; readonly stress: number }[];
    at(seconds: number): { readonly open: number; readonly shape: string; readonly loud: number; readonly pitch: number; readonly stress: number };
  } | null;
  /** Seconds since it began. */
  readonly clock: number;
}

export type Gaze = At | Vector3 | (() => Vector3);

interface Timing {
  /** Poses until it is there. */
  over?: number;
  how?: How;
  /** Poses from now until it begins. */
  at?: number;
}
interface Bending extends Timing {
  /** What sets off first; the rest comes after it. */
  lead?: 'hips' | 'head' | 'all';
  /** Exactly this much, whoever does it. */
  exact?: boolean;
}
interface Handling extends Timing {
  /** How far round it goes, as a share of the way. */
  arc?: number;
}

const LATER: Readonly<Record<'hips' | 'head', Readonly<Partial<Record<Part, number>>>>> = {
  hips: { shift: 0, hips: 0, waist: 0.6, chest: 1.2, shoulders: 1.5, neck: 1.8, head: 2.4 },
  head: { head: 0, neck: 0.5, shoulders: 1, chest: 1.4, waist: 2, hips: 2.6, shift: 2.6 },
};
const WHOLE_BODY: ReadonlySet<Part> = new Set(['shift', 'hips', 'waist', 'chest', 'neck', 'head', 'shoulders', 'heels']);

export class Actor {
  readonly stage: Stage;
  readonly frame: Frame;
  /** When the line is spoken that is being read, in poses. `act.ts` moves it on. */
  now = 0;
  /** False as soon as somebody wants it to end. Clips that hold go on until then. */
  on = true;
  /** What he didn't have in a hand before: it goes back when he is done, or is called away. */
  readonly fetched = new Set<ThingName>();
  /** No tempo of his own: a clip that follows a sound. */
  strict = false;
  /** His mouth does what this clip says even while his voice is heard: he does the noise of a car, and a voice alone never opens a mouth that far. */
  mouths = false;
  /** His manner, as it is this time. */
  manner: Manner;
  readonly #luck: () => number;
  /** Centimetres: his hand never comes to exactly the same place in the air twice. */
  readonly #off: readonly [number, number, number];
  readonly #round: number;

  constructor(stage: Stage, frame: Frame, luck: () => number) {
    this.stage = stage;
    this.frame = frame;
    this.#luck = luck;
    // Nobody does a thing twice in the same way, and what is saved with its seed is done again as it was.
    const { tempo, size } = stage.manner;
    this.manner = { ...stage.manner, tempo: tempo * this.between(0.91, 1.13), size: size * this.between(0.88, 1.1) };
    this.#off = [this.between(-1.3, 1.6), this.between(-1.6, 1.4), this.between(-1.2, 1.2)];
    this.#round = this.between(0.05, 0.26);
  }

  // ---- Who he is

  /** Everything in this clip is meant to be seen from farther away than usual, or from less far. */
  grows(share: number): void {
    this.manner = { ...this.manner, size: this.manner.size * share };
  }

  get puppet(): Puppet {
    return this.stage.puppet;
  }

  get ears(): Ears {
    return this.stage.ears;
  }

  /** The hand that works, and the other one. Whoever holds his hat in it works with the one that is free. */
  get right(): Side {
    const { hand } = this.manner;
    const full = this.has('hat') === hand || this.has('cap') === hand;
    return full ? (hand === 'r' ? 'l' : 'r') : hand;
  }

  get left(): Side {
    return this.right === 'r' ? 'l' : 'r';
  }

  /** Whichever of these is closest to him. */
  nearest(names: readonly At[]): Vector3 {
    const { root } = this.puppet.moves;
    return names.map((name) => this.where(name)).reduce((best, at) => (at.distanceTo(root) < best.distanceTo(root) ? at : best));
  }

  /** The hand on whose side something is. Straight ahead it is the one that works. */
  nearer(at: At): Side {
    const off = between(this.puppet.moves.yaw, yawOf(this.where(at).sub(this.puppet.moves.root)));
    return Math.abs(off) < 14 ? this.right : off > 0 ? 'l' : 'r';
  }

  get sits(): boolean {
    return this.puppet.moves.sits;
  }

  poses(n: number): number {
    return this.strict ? n : n * this.manner.tempo;
  }

  // ---- Chance: the same every time this clip is played with the same seed

  luck(): number {
    return this.#luck();
  }

  between(low: number, high: number): number {
    return low + (high - low) * this.#luck();
  }

  odds(share: number): boolean {
    return this.#luck() < share;
  }

  pick<T>(of: readonly T[]): T {
    return of[Math.min(of.length - 1, Math.floor(this.#luck() * of.length))] as T;
  }

  // ---- Body

  bend(parts: Bend, { over = 7, how = 'soft', at = 0, lead = 'hips', exact = false }: Bending = {}): void {
    const size = exact ? 1 : this.manner.size ** 0.6;
    for (const [part, to] of Object.entries(parts) as [Part, readonly number[]][]) {
      const later = lead === 'all' ? 0 : (LATER[lead][part] ?? 0) * this.manner.loose;
      this.frame.go(part, to.map((x) => x * size), this.now + this.poses(at + later), this.poses(over + later * 0.5), how);
    }
  }

  /** There and back within a quarter of a second, on top of everything: a nod, a knock, a shock. */
  hit(parts: Parts, { long = 1, at = 0, exact = false }: { long?: number; at?: number; exact?: boolean } = {}): void {
    const size = exact ? 1 : this.manner.size ** 0.6;
    for (const [part, to] of Object.entries(parts) as [Part, readonly number[]][]) {
      this.frame.hit(part, to.map((x) => (WHOLE_BODY.has(part) ? x * size : x)), this.now + this.poses(at), long);
    }
  }

  /** Exactly here in this pose. For movements that a script draws itself, pose by pose: circles, trembling, following a note. */
  follow(parts: Parts): void {
    const size = this.manner.size ** 0.6;
    for (const [part, to] of Object.entries(parts) as [Part, readonly number[]][]) this.frame.set(part, WHOLE_BODY.has(part) ? to.map((x) => x * size) : to);
  }

  /** Stands on this leg from now on. */
  weight(on: Side | 'both', { over = 9, at = 0 }: Timing = {}): void {
    this.frame.go('weight', [on === 'r' ? 1 : on === 'l' ? -1 : 0, 1], this.now + this.poses(at), this.poses(over), 'soft');
  }

  /** Puts a foot elsewhere without going anywhere. Whoever stands takes the weight off it first. */
  foot(side: Side, to: { out?: number; front?: number; yaw?: number; heel?: number }, { over = 7, at = 0, high = 4 }: Timing & { high?: number } = {}): void {
    const { out = 0, front = 0, yaw = 0, heel = 0 } = to;
    if (!this.sits) this.weight(side === 'r' ? 'l' : 'r', { over: over * 0.8, at });
    this.frame.step(side, [out, front, yaw, heel], this.now + this.poses(at + (this.sits ? 0 : 2)), this.poses(over), high);
  }

  /** A foot to a place in the world, through the air, and there it stays: over a sill, on a bumper. `null` puts it back under him. */
  plant(side: Side, at: Vector3 | null, { over = 8, at: later = 0, high = 8, yaw = 0, heel = 0 }: Timing & { high?: number; yaw?: number; heel?: number } = {}): void {
    this.stage.plant(side, at, yaw, this.now + this.poses(later), this.poses(over), high * 0.01, heel);
  }

  /** Hurries (0.6) or drags his feet (1.5) from the next step on. */
  pace(share: number, least = 0): void {
    this.stage.pace(this, share, least);
  }

  /** Other steps than usual, until this clip is over or `null` ends it: one long one over a puddle. */
  strides(how: Partial<Gait> | null): void {
    this.stage.strides(this, how);
  }

  // ---- Hands

  /** One hand to a place on him, in front of him or in the world; `null` lets it fall. */
  hand(side: Side | 'both', to: SpotName | Where | null, { over = 7, how = 'soft', at = 0, arc }: Handling = {}): void {
    if (side === 'both') {
      this.hand('r', to, { over, how, at, ...(arc !== undefined && { arc }) });
      // Two hands never arrive together.
      this.hand('l', to, { over: over + 0.6, how, at: at + 0.8 * this.manner.loose, ...(arc !== undefined && { arc }) });
      return;
    }
    const where: Where | null = typeof to === 'string' ? SPOTS[to] : to;
    this.stage.hand(this, side, where === null ? null : this.#sized(where), this.now + this.poses(at), this.poses(over), how, arc ?? this.#round);
  }

  /** Large people's gestures take room. What lies on the body stays on it. */
  #sized(where: Where): Where {
    if ('on' in where || where.from === 'head' || where.from === 'neck' || where.from === 'knee' || where.at[2] < 6) return where;
    const size = this.manner.size ** 0.55;
    const [out, up, front] = where.at;
    const [x, y, z] = this.#off;
    return { ...where, at: [out * size + x, up + y, front * size + z] };
  }

  /** Where a hand is, shifted by so much, and with another grip if need be. */
  at(name: SpotName, more: Partial<Spot> & { by?: readonly [number, number, number] } = {}): Spot {
    const { by, ...rest } = more;
    const spot: Spot = SPOTS[name];
    return { ...spot, ...(by !== undefined && { at: [spot.at[0] + by[0], spot.at[1] + by[1], spot.at[2] + by[2]] }), ...rest };
  }

  /** A palm on something in the world. */
  touch(name: At | (() => Vector3), rest: Omit<Touch, 'on'> & { by?: readonly [number, number, number] } = {}): Touch {
    const { by, ...how } = rest;
    const place = typeof name === 'function' ? name : () => this.where(name);
    return { on: by === undefined ? place : () => place().clone().add({ x: by[0], y: by[1], z: by[2] } as Vector3), ...how };
  }

  /** Both arms and the back as a pose of the kit has them. */
  pose(name: PoseName, { over = 8, at = 0 }: Timing = {}): void {
    const { r, l, both, waist, chest, neck, head, shoulders }: Pose = POSES[name];
    const [one, two] = [r ?? both, l ?? both];
    if (one !== undefined) this.hand('r', one as Where, { over, at });
    if (two !== undefined) this.hand('l', two as Where, { over: over + 0.6, at: at + 0.8 });
    this.bend({ ...(waist && { waist }), ...(chest && { chest }), ...(neck && { neck }), ...(head && { head }), ...(shoulders && { shoulders: [shoulders[0], shoulders[0], shoulders[1]] }) }, { over, at });
  }

  free(side: Side): boolean {
    return this.stage.free(this, side);
  }

  grip(side: Side, shape: HandShape, { over = 3, at = 0 }: Timing = {}): void {
    this.stage.palms[side].close(shape, this.now + this.poses(at), this.poses(over));
  }

  /** On top of where the hand is: how it taps, turns a key, rocks. */
  nudge(side: Side, to: Nudge, { over = 3, how = 'soft', at = 0 }: Timing = {}): void {
    this.frame.go(`hand_${side}`, to, this.now + this.poses(at), this.poses(over), how);
  }

  curl(side: Side, to: Curl, { over = 2, how = 'soft', at = 0 }: Timing = {}): void {
    this.frame.go(`curl_${side}`, to, this.now + this.poses(at), this.poses(over), how);
  }

  // ---- Things

  /** From now on he has it in this hand. */
  take(thing: ThingName, side: Side): void {
    const has = this.has(thing);
    if (has !== 'r' && has !== 'l') this.fetched.add(thing);
    this.stage.things.hold(thing, side);
  }

  /** Lets go of it: it stays where it is put, or is gone, in a pocket or in a mouth. */
  put(thing: ThingName, at: At | null = null, yaw = 0): void {
    if (at === null) this.stage.things.hide(thing);
    else this.stage.things.leave(thing, this.where(at), yaw);
  }

  /** On the head. */
  wear(thing: ThingName): void {
    this.stage.things.wear(thing);
  }

  has(thing: ThingName): Side | 'worn' | 'left' | null {
    return this.stage.things.where(thing);
  }

  // ---- Face and eyes

  /** `null`: as he felt before. */
  feel(what: Feeling | Expression | null, over = 5): void {
    this.stage.mood(this, what, this.poses(over));
  }

  /** On top of what he feels: brows, lids, cheeks, jaw. */
  mien(parts: Mien, { over = 4, how = 'soft', at = 0 }: Timing = {}): void {
    for (const [part, to] of Object.entries(parts) as [Part, readonly number[]][]) this.frame.go(part, to, this.now + this.poses(at), this.poses(over), how);
  }

  mouth(shape: Mouth | null): void {
    this.stage.mouth(this, shape);
  }

  /** What the eyes are on from now on; the head follows them. */
  look(at: Gaze | null): void {
    this.stage.gaze(this, at);
  }

  /** The eyes only, and back. */
  glance(at: Gaze, long = 7): void {
    this.stage.glance(at, this.now, this.poses(long));
  }

  // ---- Where things are

  where(at: At): Vector3 {
    return this.stage.find(typeof at === 'string' ? at : `${at[0]} ${at[1]} ${at[2]}`);
  }

  /** Tells the world: a door is opened, a key is turned, knuckles are on tin. */
  tell(what: string, much = 1): void {
    this.stage.tell(what, much);
  }

  /** Is there such a thing here? */
  knows(name: string): boolean {
    return this.stage.around.where(name) !== null;
  }

  // ---- Time

  /** Stays like this for so long, and never dead still: he shifts, breathes, looks. Ends early when he is asked to. */
  *hold(poses: number): Script {
    for (let left = poses; left > 0 && this.on; left -= 2) yield Math.min(2, left);
  }

  /** Until something is true, or he is asked to stop. */
  *until(is: () => boolean, most = Infinity): Script {
    for (let gone = 0; !is() && this.on && gone < most; gone++) yield 1;
  }

  /** Everything he asked for goes back: a good end for a gesture. */
  calm(over = 8): void {
    this.frame.calm(this.now, this.poses(over));
    for (const side of ['r', 'l'] as const) this.stage.hand(this, side, null, this.now, this.poses(over), 'soft', undefined);
  }

  /** Back only with these. */
  ease(parts: readonly Part[], over = 7): void {
    for (const part of parts) this.frame.go(part, [], this.now, this.poses(over), 'soft');
  }

  /** Walks there and arrives: round things, and politely round people. */
  *walk(to: At | Vector3, yaw: number | null = null): Script {
    const place = typeof to === 'string' || Array.isArray(to) ? this.where(to as At) : to as Vector3;
    const { stage, puppet: { moves } } = this;
    const { ways } = stage.around;
    if (ways === undefined) {
      stage.walk([place], yaw);
      yield* this.still();
      return;
    }
    let taken = false;
    // Until this pose they have made room for him.
    let past = 0;
    let you: Vector3 | null = null;
    let line: readonly Vector3[] = [];
    // Whoever the next step would lead into. Not through anybody, whatever it costs: whoever plays the scene has him do it from here in the end.
    let held = false;
    const into = (): Met | null => ways.into(stage, moves.root, line);
    const goes = (round: boolean): Vector3 => {
      you = ways.stood()?.clone() ?? null;
      taken = !ways.free(stage, place);
      const points = ways.way(stage, moves.root.clone(), place, round, past > 0);
      line = [moves.root.clone().setY(0), ...points];
      held = into() !== null;
      if (held) stage.stop();
      else stage.walk(points, yaw);
      return points.at(-1) as Vector3;
    };
    yield* this.#waits_for_gap();
    if (yield* this.#elbows(place)) past = PASSES;
    // Somebody has told him something else while he was letting the others by.
    if (!this.on) return;
    goes(false);
    yield 1;
    // Whoever is still in the way after that many tries stays there, and so does he.
    let tries = 0;
    const crossing = this.#crossing();
    while (this.on && (held || !this.puppet.still)) {
      past--;
      const wall = into();
      if (wall !== null && !held) {
        held = true;
        stage.stop();
      } else if (wall === null && held) goes(false);
      const way = crossing();
      if (way !== null && tries < 3) {
        tries++;
        yield* this.#lets_cross(way);
        if (this.on) goes(false);
        yield 1;
        continue;
      }
      const met = wall ?? (moves.drive > 0.15 ? ways.ahead(stage, moves.root, moves.yaw, past > 0) : null);
      // Whoever goes to somebody has them in front of him all the way, and they aren't in it.
      const left = Math.hypot(place.x - moves.root.x, place.z - moves.root.z);
      const near = met !== null && (wall !== null || (met.room < (met.stands ? 0.8 : met.first ? 1.1 : 0.75) && left > met.room + 0.12));
      // Nobody walks up to somebody's back at full speed.
      stage.yields(met === null || met.room > 1.3 ? 1 : 1.2 + 0.45 * (1 - Math.max(0, met.room) / 1.3));
      if (near && tries < 5) {
        tries++;
        stage.stop();
        this.glance(() => met.at().setY(1.45), 14);
        yield* this.until(() => this.puppet.still, 14);
        if (!met.stands) {
          yield* met.first ? this.#lets(met, place) : this.#goes_first(met, place);
          past = PASSES;
        } else if (this.#detour(place) > LONG_WAY) {
          yield* this.#asks(met, place, tries);
          if (met.who !== 'you') past = PASSES;
        }
        // Two who have waited for each other set out in the same moment, and choose the same side. Whoever came first goes first.
        const sets_out = (): boolean => ways.walking(stage).some(({ who }) => who === met.who);
        if (met.first && ((met.who as { busy?: boolean }).busy ?? false)) yield* this.until(sets_out, 10);
        if ((met.first || met.stands) && sets_out()) yield* this.#until_past(met, () => false, 30);
        stage.yields(1);
        if (this.on && goes(true).distanceTo(moves.root) < 0.2) yield* this.hold(this.between(10, 24));
      } else if (wall !== null) {
        if (wall.who !== 'you') ways.asks(stage, wall.who, this.#line(place));
        yield* this.hold(8);
        if (this.on) goes(true);
      }
      // You have come to stand somewhere else meanwhile. That one sees from afar, and not when one bumps into you.
      const stood = ways.stood();
      if (stood !== null && (you === null || (you as Vector3).distanceTo(stood) > 0.4)) goes(false);
      // Somebody stood where he wants to go, and has left.
      if (taken && ways.free(stage, place)) goes(false);
      yield 1;
    }
    stage.yields(1);
  }

  /** Metres by which the way round everybody is longer than the one through them. What is missing at the end of it counts as well. */
  /** Looks ahead as far as one does in a room full of people: whose way he would cross in a moment, if that one goes first. */
  #crossing(): () => unknown {
    const { stage, puppet: { moves: { root } } } = this;
    const last = new Map<unknown, Vector3>();
    const from = root.clone();
    return () => {
      const mine = root.clone().sub(from).setY(0);
      from.copy(root);
      let found: unknown = null;
      for (const { who, at, first } of stage.around.ways!.walking(stage)) {
        const was = last.get(who);
        last.set(who, at);
        if (was === undefined || !first || mine.length() < 0.02) continue;
        const [far, nearer] = [at.clone().sub(root).setY(0), at.clone().sub(was).sub(mine)];
        const poses = -far.dot(nearer) / Math.max(1e-6, nearer.lengthSq());
        if (poses > 0 && poses < AHEAD && far.length() < 3 && far.addScaledVector(nearer, poses).length() < CROSSES) found = who;
      }
      return found;
    };
  }

  /** Stands and watches the other one go by. */
  *#lets_cross(who: unknown): Script {
    const { stage, puppet: { moves: { root } } } = this;
    const at = (): Vector3 | undefined => stage.around.ways!.walking(stage).find((one) => one.who === who)?.at;
    stage.stop();
    this.glance(() => (at() ?? root.clone()).setY(1.45), 12);
    let far = Infinity;
    yield* this.until(() => {
      const now = at()?.distanceTo(root) ?? Infinity;
      const goes = now > far + 0.01 || now === Infinity;
      far = now;
      return goes;
    }, 30);
  }

  /** Nobody steps out in front of somebody who is coming this way. Two seconds, and then he has to look out himself. */
  *#waits_for_gap(): Script {
    const { stage, puppet: { moves: { root } } } = this;
    let far = Infinity;
    yield* this.until(() => {
      const now = stage.around.ways!.walks_by(stage, root);
      const comes = now < Infinity && (far === Infinity || now < far - 0.01);
      far = now;
      return !comes;
    }, 24);
  }

  /** Somebody stands right before him. He asks first, and doesn't set out into their arms. */
  *#elbows(place: Vector3): Generator<number, boolean, void> {
    const { stage, puppet: { moves: { root } } } = this;
    const ways = stage.around.ways!;
    const line = new Path([root.clone().setY(0), ...ways.way(stage, root.clone(), place)]);
    if (line.length < 0.4) return false;
    const yaw = yawOf(line.at(0.4).sub(root).setY(0));
    const met = ways.ahead(stage, root, yaw);
    if (met === null || met.who === 'you' || met.room > 0.12) return false;
    // Side by side isn't in the way.
    const at = met.at().setY(0);
    if (![0.2, 0.4, 0.6, 0.8].some((far) => line.at(Math.min(far, line.length)).distanceTo(at) < SHOULDERS)) return false;
    ways.asks(stage, met.who, this.#line(place));
    this.glance(() => met.at().setY(1.45), 14);
    yield* this.until(() => {
      const now = ways.ahead(stage, root, yaw);
      return now === null || now.who !== met.who || now.room > 0.3;
    }, 36);
    return true;
  }

  #detour(place: Vector3): number {
    const { stage, puppet: { moves: { root } } } = this;
    const long = (points: readonly Vector3[]): number => {
      let [sum, last] = [0, root];
      for (const point of points) [sum, last] = [sum + last.distanceTo(point), point];
      return sum + 4 * last.distanceTo(place);
    };
    const { ways } = stage.around;
    return ways === undefined ? 0 : long(ways.way(stage, root.clone(), place, true)) - long(ways.way(stage, root.clone(), place));
  }

  /** "May I?" With the eyebrows, and a hand that says where to. Whoever stands there makes room, and you do if you like. */
  *#asks(met: Met, place: Vector3, tries: number): Script {
    const { stage, puppet: { moves } } = this;
    const { ways } = stage.around;
    const you = met.who === 'you';
    this.glance(() => met.at().setY(1.5), 30);
    this.mien({ brows: [0.9, 0.9], lids: [0.2, 0.2] }, { over: 3 });
    this.hit({ head: [-7, 0, 5] }, { long: 1.5, at: 2 });
    if (!you) ways?.asks(stage, met.who, this.#line(place));
    const side = this.free(this.right) ? this.right : this.left;
    if (tries > 1 && this.free(side)) this.hand(side, { from: 'waist', at: [20, 10, 26], fingers: [0.5, 0, 0.8], palm: [0, 1, 0.2], elbow: [0.9, -0.8, -0.2], grip: 'open' }, { over: 5, at: 2 });
    const { yaw } = moves;
    yield 6;
    // Whoever plays has all the time in the world, and he hasn't.
    yield* this.until(() => {
      const now = ways?.ahead(stage, moves.root, yaw) ?? null;
      return now === null || now.who !== met.who || now.room > 0.9;
    }, you ? 30 : 54);
    this.mien({ brows: [0, 0], lids: [0, 0] }, { over: 5 });
    if (tries > 1) this.hand(side, null, { over: 7 });
  }

  /** From where he is to where he wants to go, as if nobody were there. */
  #line(place: Vector3): Vector3[] {
    const { stage, puppet: { moves: { root } } } = this;
    return [root.clone(), ...stage.around.ways?.way(stage, root.clone(), place) ?? [place]];
  }

  /** Somebody comes the other way. He makes room, looks at him, and waits until he has passed. */
  *#lets(met: Met, place: Vector3): Script {
    const { stage, puppet: { moves } } = this;
    const { ways } = stage.around;
    const { yaw } = moves;
    let nook = ways?.nook(stage, moves.root, met.at()) ?? null;
    // Between a wall and a car there is nothing beside one. Then it has to be the end of the passage.
    for (let i = 0; nook === null && i < 5; i++) {
      yield 1;
      nook = ways?.makes_room(stage, moves.root)?.at ?? null;
    }
    // And whoever has a wall behind him asks the other one.
    if (nook === null) ways?.asks(stage, met.who, this.#line(place));
    else {
      stage.walk(ways!.way(stage, moves.root.clone(), nook), yaw);
      yield 2;
      this.glance(() => met.at().setY(1.45), 16);
    }
    const side = this.free(this.right) ? this.right : this.left;
    if (this.free(side)) {
      // After you.
      this.hand(side, { from: 'waist', at: [22, 6, 24], fingers: [0.7, 0, 0.7], palm: [0, 1, 0.2], elbow: [0.9, -0.8, -0.2], grip: 'open' }, { over: 6, at: 3 });
      this.hit({ head: [-6, 0, 3] }, { long: 1.6, at: 5 });
      yield 20;
      this.hand(side, null, { over: 8 });
    }
    // Four seconds, then somebody else has to be the clever one.
    const way = ahead(yaw);
    yield* this.#until_past(met, () => {
      const from = met.at().sub(moves.root).setY(0);
      return from.dot(way) < -0.25 || from.length() > 2.2;
    }, 46);
    yield* this.until(() => this.puppet.still, 10);
  }

  /** The other one is just making room. One lets him finish. */
  *#goes_first(met: Met, place: Vector3): Script {
    const { stage, puppet: { moves } } = this;
    const { ways } = stage.around;
    const { root, yaw } = moves;
    this.hit({ head: [-5, 0, 2] }, { long: 1.5, at: 4 });
    if (met.who !== 'you') ways?.asks(stage, met.who, this.#line(place));
    yield* this.until(() => {
      const now = ways?.ahead(stage, root, yaw) ?? null;
      return now === null || now.who !== met.who || now.stands;
    }, 40);
    // He has nowhere to go to. Then it is the other way round.
    const back = ways?.makes_room(stage, root) ?? null;
    if (back === null) return;
    stage.walk(ways!.way(stage, root.clone(), back.at), yaw);
    yield* this.until(() => this.puppet.still, 60);
    yield* this.#until_past(met, () => met.at().distanceTo(root) > 2, 60);
  }

  /** Until the other one is by and goes away again, or has stood there for a second and doesn't want to go anywhere. */
  *#until_past(met: Met, is: () => boolean, most: number): Script {
    const { root } = this.puppet.moves;
    let [last, stands, least] = [met.at(), 0, Infinity];
    yield* this.until(() => {
      const now = met.at();
      stands = apart(now, last) < 0.02 ? stands + 1 : 0;
      last = now;
      least = Math.min(least, apart(now, root));
      return stands > 12 || apart(now, root) > least + 0.4 || is();
    }, most);
  }

  *turn(yaw: number): Script {
    yield* this.walk(this.puppet.moves.root.clone(), yaw);
  }

  /** Turned to it so that it lies `off` degrees to his left. Nobody shuffles for a few degrees. */
  *face(at: At | Vector3, off = 0, least = 24): Script {
    if (this.sits) return;
    const to = (typeof at === 'string' || Array.isArray(at) ? this.where(at as At) : (at as Vector3).clone()).sub(this.puppet.moves.root);
    const yaw = yawOf(to) - off;
    if (Math.abs(between(this.puppet.moves.yaw, yaw)) > least) yield* this.turn(yaw);
  }

  /** Until both feet stand, or he sits. */
  *still(): Script {
    yield 1;
    yield* this.until(() => this.puppet.still);
  }
}
