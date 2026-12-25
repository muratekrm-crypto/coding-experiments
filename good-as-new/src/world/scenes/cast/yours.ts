/**
 * What you do that the rules don't hear of: a hand on the chain, a step into the street, too close to
 * somebody, long enough at something with your eyes. The director hears it as `you.*`.
 */
import { Vector3 } from 'three';
import type { YouEvent } from '../../../content/story/index.ts';
import type { SpotId } from '../../../content/story/places.ts';
import type { PersonId } from '../../../sim/index.ts';
import type { Shop } from '../shop.ts';

/** One good pull at the chain, as a share of the way. */
const PULL = 0.24;
/** Over the threshold, and back over it. */
const [OUT, IN] = [5.5, 4.8];
/** Metres between two middles: too close, and far enough again. */
const [CLOSE, AWAY] = [0.72, 1.05];
/** Seconds one stands like that before it means something, and has something before one's eyes before one has looked at it. */
const [STANDS, LOOKS] = [0.7, 1.1];
/** Not at the same thing again for so long. */
const AGAIN = 9;
/** Degrees off the middle, and how far one sees what somebody is doing. */
const [STRAIGHT, FAR] = [Math.cos((7 * Math.PI) / 180), 9];
/** What one can look at that isn't somebody. */
const SIGHTS: Readonly<Partial<Record<SpotId, readonly [number, number, number]>>> = {
  tarp: [-4.3, 0.9, 1.2], calendar: [1.43, 1.85, -7.38], spanners: [2.85, 1.7, -2.5], stool: [1.95, 0.4, 0.6],
};

export interface YoursNow {
  goal: number;
  out: boolean;
  crowds: string | null;
  job: number | null;
}

export class Yours {
  now: YoursNow = { goal: 0, out: false, crowds: null, job: null };
  readonly #shop: Shop;
  #pulled = 0;
  #near = { who: '', for: 0 };
  #eyes = { at: '', for: 0 };
  readonly #looked = new Map<string, number>();
  #clock = 0;
  #said: YouEvent[] = [];

  constructor(shop: Shop) {
    this.#shop = shop;
  }

  begins(now: YoursNow | null): void {
    this.now = now ?? { goal: this.#shop.chain.goal, out: false, crowds: null, job: null };
    this.#pulled = 0;
    this.#said = [];
  }

  /** Something you have done that is seen here and not by anybody's place: a click, a knock. */
  does(event: YouEvent): void {
    this.#said.push(event);
  }

  /** The chain has been pulled, and it wasn't you. */
  others(share: number): void {
    this.now.goal += share;
  }

  step(dt: number, faces: ReadonlyMap<PersonId, Vector3>): YouEvent[] {
    const { now } = this;
    const { chain, player: { rig }, cars, game } = this.#shop;
    const said = this.#said.splice(0);
    this.#clock += dt;
    // The day begins before the shutter is right up, and whoever pulls it the last bit isn't shutting anything.
    const up = chain.goal - now.goal;
    this.#pulled += game.state.days.stage === 'open' ? Math.max(0, -up) : Math.abs(up);
    now.goal = chain.goal;
    for (; this.#pulled > PULL * 0.8; this.#pulled = Math.max(0, this.#pulled - PULL)) said.push({ type: 'you.pulls' });
    const { eye } = rig;
    if (now.out ? eye.z < IN : eye.z > OUT) {
      now.out = !now.out;
      said.push({ type: now.out ? 'you.leaves' : 'you.returns' });
    }
    const job = cars.bay === null ? null : game.state.jobs.findLast(({ car, stage }) => car === cars.bay?.id && stage !== 'done')?.id ?? null;
    if (job !== null && now.job !== null && job !== now.job) said.push({ type: 'you.turns', job });
    now.job = job ?? now.job;
    this.#crowds(dt, eye, faces, said);
    this.#looks(dt, eye, faces, said);
    return said;
  }

  #crowds(dt: number, eye: Vector3, faces: ReadonlyMap<PersonId, Vector3>, said: YouEvent[]): void {
    const { now } = this;
    const far = (at: Vector3): number => Math.hypot(at.x - eye.x, at.z - eye.z);
    if (now.crowds !== null) {
      const at = faces.get(now.crowds);
      if (at === undefined || far(at) > AWAY) now.crowds = null;
      return;
    }
    const near = [...faces].find(([, at]) => far(at) < CLOSE)?.[0] ?? '';
    this.#near = near === this.#near.who ? { who: near, for: this.#near.for + dt } : { who: near, for: 0 };
    if (near === '' || this.#near.for < STANDS) return;
    now.crowds = near;
    said.push({ type: 'you.crowds', who: near });
  }

  #looks(dt: number, eye: Vector3, faces: ReadonlyMap<PersonId, Vector3>, said: YouEvent[]): void {
    const { player: { rig } } = this.#shop;
    // Whoever leans over an engine looks at the engine.
    if (rig.dock !== null) return;
    const { yaw, pitch } = rig.look;
    const ahead = new Vector3(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
    let [best, most] = ['', STRAIGHT];
    const to = new Vector3();
    const sees = (name: string, at: Vector3): void => {
      to.copy(at).sub(eye);
      const far = to.length();
      const straight = to.dot(ahead) / Math.max(far, 0.01);
      if (far < FAR && straight > most) [best, most] = [name, straight];
    };
    for (const [who, at] of faces) sees(who, at);
    for (const [name, at] of Object.entries(SIGHTS)) sees(name, new Vector3(...at));
    this.#eyes = best === this.#eyes.at ? { at: best, for: this.#eyes.for + dt } : { at: best, for: 0 };
    if (best === '' || this.#eyes.for < LOOKS || this.#clock - (this.#looked.get(best) ?? -AGAIN) < AGAIN) return;
    this.#looked.set(best, this.#clock);
    said.push({ type: 'you.looks', at: best });
  }
}
