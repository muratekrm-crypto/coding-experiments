/**
 * Once in a hundred a bolt misses the dish. It falls into the engine, from one thing to the next, and one
 * hears at every hop what it has hit and where. Where a hand gets at it, it is picked up again; from
 * everywhere else nobody gets it back today, and the next one comes out of the tin.
 *
 * To the rules it is a bolt that is out, like every other: a save has it in the dish.
 */
import { Quaternion, Vector3 } from 'three';
import { alongAt } from '../bay.ts';
import type { Bolt } from '../bolts.ts';
import { clamp } from '../ease.ts';
import { GRAVITY } from '../feel.ts';
import type { Side } from '../limb.ts';
import { stuffOf } from '../touch.ts';
import type { Stuff } from '../touch.ts';
import { FETCHING } from '../work.ts';
import type { Verb } from './verb.ts';
import type { Verbs } from './verbs.ts';

const [UP, DOWN] = [new Vector3(0, 1, 0), new Vector3(0, -1, 0)];
/** One in so many, and never one of the first so many: whoever has not yet seen how it goes would take it for a rule. */
const [RARE, FIRST] = [100, 12];
/** What is left of its speed after a hop, straight up and along what it has hit. */
const [HOPS, SLIDES] = [0.38, 0.72];
/** Metres a second below which it stays, and below which nobody hears it. */
const [STAYS, HEARD] = [0.22, 0.12];
/** As flat as that it has to be where it stays. */
const FLAT = 0.72;
/** Metres in which the lie of a surface shows, and seconds after which it lies wherever it is. */
const [SPAN, LONGEST] = [0.002, 3];
/** Metres of air a hand and a handle need above it, half as wide as an arm is, and how far above it the arm begins. */
const [ROOM, ARM, WRIST] = [0.24, 0.035, 0.05];
const HANDLE = [0, 0.04, 0.09, 0.14, 0.18];
/** Degrees by which it may stand aside for that, the best first. */
const ASIDE = [0, 20, -20, 40, -40, 60, -60];

interface Falling {
  readonly bolt: Bolt;
  readonly at: Vector3;
  readonly velocity: Vector3;
  /** Half as thick as its head. */
  readonly thick: number;
  time: number;
  hops: number;
}

export class Slipping implements Verb {
  readonly id = 'slip';
  /** The next one slips, whatever chance says. For whoever wants to see it. */
  next = false;
  readonly #verbs: Verbs;
  readonly #falling: Falling[] = [];
  /** Where those lie that have come to rest, in the world. */
  readonly #lying = new Map<Bolt, Vector3>();

  constructor(verbs: Verbs) {
    this.#verbs = verbs;
    verbs.work.slips = (bolt) => {
      if (verbs.rules.is(bolt.spot.id) !== null || (!this.next && !this.#chance())) return false;
      this.next = false;
      this.#fall(bolt);
      return true;
    };
  }

  grab(): null {
    return null;
  }

  /** Evenly spread, and in another place for every game: exactly once in every hundred. */
  #chance(): boolean {
    const { work: { done }, rules: { game: { state: { seed } } } } = this.#verbs;
    return done >= FIRST && ((((seed % 9973) * 0.618034 + done) % RARE) + RARE) % RARE < 1;
  }

  #fall(bolt: Bolt): void {
    const n = this.#verbs.work.done;
    // Off the edge of a finger, back towards where it came from.
    const back = bolt.rim(0).sub(bolt.at).setY(0);
    const velocity = back.multiplyScalar(2.2).add(new Vector3(Math.cos(n * 2.4), 0, Math.sin(n * 2.4)).multiplyScalar(0.18)).setY(0.35);
    bolt.astray = true;
    bolt.loose.spin.set(Math.sin(n) * 14, 5, Math.cos(n) * 14);
    this.#falling.push({ bolt, at: bolt.at.clone(), velocity, thick: bolt.part.wide * 0.4, time: 0, hops: 0 });
  }

  step(dt: number): void {
    for (const one of [...this.#falling]) if (!this.#falls(one, dt)) this.#falling.splice(this.#falling.indexOf(one), 1);
    for (const [bolt, at] of this.#lying) {
      if (bolt.astray) this.#put(bolt, at);
      else this.#lying.delete(bolt);
    }
  }

  #put(bolt: Bolt, at: Vector3): void {
    bolt.loose.put(at.clone().sub(this.#verbs.bench.dish.position), bolt.loose.turned);
  }

  /** One step of its way. False when it lies. */
  #falls(one: Falling, dt: number): boolean {
    const { bolt, at, velocity, thick } = one;
    if (!bolt.astray) return false;
    const { work } = this.#verbs;
    one.time += dt;
    velocity.y -= GRAVITY * dt;
    const way = velocity.clone().normalize();
    const far = velocity.length() * dt;
    const floor = way.y < 0 ? (thick - at.y) / way.y : Infinity;
    const hit = work.bay.tris.meets(at, way, far + thick);
    const { turned, spin } = bolt.loose;
    const turns = spin.length() * dt;
    if (turns > 1e-6) turned.premultiply(new Quaternion().setFromAxisAngle(spin.clone().normalize(), turns)).normalize();
    if (hit === null && floor > far) {
      at.addScaledVector(way, far);
      this.#put(bolt, at);
      return true;
    }
    const down = hit === null || floor < hit.far - thick;
    const normal = down ? UP.clone() : this.#faces(at, way, hit!.far);
    at.addScaledVector(way, Math.max(0, down ? floor : hit!.far - thick));
    const speed = -velocity.dot(normal);
    const stuff: Stuff = down ? 'concrete' : stuffOf(hit!.craft);
    if (speed > HEARD) {
      work.foley.knock(stuff, clamp(speed * 0.16, 0.05, 0.42), at.toArray());
      work.foley.knock('steel', clamp(speed * 0.1, 0.03, 0.22), at.toArray());
      if (one.hops++ === 0) work.note('hits', stuff);
    }
    velocity.addScaledVector(normal, speed).multiplyScalar(SLIDES).addScaledVector(normal, speed * HOPS);
    spin.multiplyScalar(0.7).add(new Vector3().crossVectors(normal, velocity).multiplyScalar(18));
    this.#put(bolt, at);
    if ((velocity.length() > STAYS || normal.y < FLAT) && one.time < LONGEST) return true;
    this.#rests(bolt, at, normal, down);
    return false;
  }

  /** The way a surface faces that is met there, from two more looks right beside it. */
  #faces(at: Vector3, way: Vector3, far: number): Vector3 {
    const { tris } = this.#verbs.bench;
    const side = new Vector3().crossVectors(way, Math.abs(way.y) < 0.9 ? UP : new Vector3(1, 0, 0)).normalize();
    const up = new Vector3().crossVectors(side, way);
    const [a, b] = [side, up].map((off) => {
      const from = at.clone().addScaledVector(off, SPAN);
      const there = tris.cast(from, way, far + 4 * SPAN);
      return there === null ? null : off.clone().multiplyScalar(SPAN).addScaledVector(way, there - far);
    });
    if (a == null || b == null) return way.clone().negate();
    const normal = a.cross(b).normalize();
    return normal.dot(way) > 0 ? normal.negate() : normal;
  }

  #rests(bolt: Bolt, at: Vector3, normal: Vector3, down: boolean): void {
    const { loose } = bolt;
    // On its side, with its shank along the surface.
    const shank = UP.clone().applyQuaternion(loose.turned);
    const flat = shank.clone().addScaledVector(normal, -shank.dot(normal));
    if (flat.lengthSq() < 1e-4) flat.set(1, 0, 0).addScaledVector(normal, -normal.x);
    loose.turned.premultiply(new Quaternion().setFromUnitVectors(shank, flat.normalize()));
    this.#lying.set(bolt, at);
    this.#put(bolt, at);
    if (down || !this.#fetches(bolt, at)) bolt.lost = true;
    this.#verbs.work.note(bolt.lost ? 'gone' : 'lies', bolt.spot.id);
  }

  /** Whether a hand gets down to it, first of all the one that is at work. The bolt keeps which one, and how. */
  #fetches(bolt: Bolt, at: Vector3): boolean {
    const first = this.#verbs.work.sideOf(bolt);
    for (const side of [first, first === 'left' ? 'right' : 'left'] as const) {
      const aside = bolt.spot.grips[side] === undefined ? undefined : ASIDE.find((much) => this.#reaches(at, side, much));
      if (aside === undefined) continue;
      Object.assign(bolt, { aside, fetches: side });
      return true;
    }
    return false;
  }

  /** Whether a hand with a handle gets down to it like that. */
  #reaches(at: Vector3, side: Side, aside: number): boolean {
    const { bench: { tris } } = this.#verbs;
    const along = alongAt(UP, FETCHING[side].angle + aside);
    const across = new Vector3().crossVectors(UP, along).setLength(ARM);
    const low = at.clone().addScaledVector(UP, 0.012);
    // Between the blades of a fan there is room for a ray, and none for an arm.
    const free = (far: number, side: number) => tris.cast(low.clone().addScaledVector(along, far).addScaledVector(across, side).addScaledVector(UP, ROOM), DOWN, ROOM - (side === 0 ? 0.004 : WRIST)) === null;
    return !tris.crosses(low, low.clone().addScaledVector(along, HANDLE.at(-1)!)) && HANDLE.every((far) => [0, -1, 1].every((side) => free(far, side)));
  }

  leaves(): void {
    this.recall();
  }

  recall(): void {
    this.#falling.length = 0;
    this.#lying.clear();
  }

  /** `slipped`: where the last one lies. */
  point(name: string): Vector3 | null {
    return name === 'slipped' ? [...this.#lying.values()].at(-1)?.clone() ?? null : null;
  }
}
