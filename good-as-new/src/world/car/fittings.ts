/**
 * What moves inside a car besides its needles: whatever somebody pushes along or turns round, the
 * hand of the wireless, the counter of its kilometres, a thread of mercury. A node says in its model
 * how it moves. Here it only learns how far.
 */
import { Quaternion, Vector3 } from 'three';
import type { Object3D } from 'three';
import type { CarState } from '../../sim/index.ts';
import { clamp, ease, mix, ramp, wrap } from './sums.ts';

type Three = readonly [number, number, number];
type Ends = readonly [number, number];

/** What a node of a model can say about itself. */
interface Says {
  /** The door this hangs on. It is modelled where that is when it is shut. */
  on?: string;
  /** Turns round this, between `ends` in degrees. A letter stands for an axis of the node itself. */
  axis?: Three | string;
  /** Or slides along this, between `ends` in metres. */
  slides?: Three;
  ends?: Ends;
  /** Where it stands in the car of somebody, 0 to 1, by what that car wears. */
  stands?: Readonly<Record<string, number>>;
  /** A drum of a counter: kilometres from one of its numbers to the next, and degrees from one to the next. */
  counts?: number;
  step?: number;
  /** Grows along `axis` with this, between `ends` in shares of its length, while that goes over `reads`. */
  shows?: string;
  reads?: Ends;
}

/** What a thing on the dashboard may show. */
const SHOWS: Readonly<Record<string, (car: CarState) => number>> = {
  /** °C of the air. */
  ambient: ({ heat }) => heat.ambient,
};
/** Seconds a hand takes to a third of the way: the wireless is tuned by a string, mercury creeps. */
const PACE = { tune: 0.09, thread: 6 };

interface Moving {
  node: Object3D;
  at: Vector3;
  rest: Quaternion;
  /** In the space of what it hangs on. */
  along: Vector3 | null;
  axis: Vector3 | null;
  ends: Ends;
}

const says = (node: Object3D): Says => node.userData as Says;

/** Door cards are made in the pack of the cabin and belong to the doors of the body. Everything has to stand in its first pose, the doors shut. */
export function hang(root: Object3D): void {
  const cards: Object3D[] = [];
  root.traverse((node) => { if (says(node).on !== undefined) cards.push(node); });
  root.updateWorldMatrix(true, true);
  for (const card of cards) root.getObjectByName(says(card).on as string)?.attach(card);
}

/** Whether something hangs on the inner side of a door: the dirt of the street doesn't get there. */
export function indoors(node: Object3D | null): boolean {
  for (let one = node; one !== null; one = one.parent) if (says(one).on !== undefined) return true;
  return false;
}

export class Fittings {
  readonly #moving = new Map<string, Moving>();
  /** Lowest first. */
  readonly #drums: readonly { node: Object3D; rest: Quaternion; axis: Vector3; counts: number; step: number }[];
  readonly #threads: readonly { node: Object3D; axis: Vector3; ends: Ends; reads: Ends; value: (car: CarState) => number; now: number }[];
  readonly #dial = { now: 0.5, goal: 0.5 };

  constructor(nodes: Iterable<Object3D>, wears: readonly string[]) {
    const drums = [];
    const threads = [];
    for (const node of nodes) {
      const { axis, slides, ends, stands = {}, counts, step = 36, shows, reads } = says(node);
      // Flaps that go by the letter of an axis are the engine's.
      if (typeof axis === 'string') continue;
      const round = new Vector3(...(axis ?? [0, 0, 1]));
      const [at, rest] = [node.position.clone(), node.quaternion.clone()];
      if (counts !== undefined) drums.push({ node, rest, axis: round, counts, step });
      else if (shows !== undefined && reads !== undefined && ends !== undefined) {
        const value = SHOWS[shows];
        if (value === undefined) throw new Error(`${node.name} shows '${shows}', and nobody knows what that is. There is ${Object.keys(SHOWS).join(', ')}`);
        threads.push({ node, axis: round, ends, reads, value, now: NaN });
      } else if (ends !== undefined && (axis ?? slides) !== undefined) {
        this.#moving.set(node.name, {
          node, at, rest, ends,
          along: slides === undefined ? null : new Vector3(...slides).applyQuaternion(rest), axis: axis === undefined ? null : round,
        });
        const whose = wears.find((one) => one in stands);
        if (whose !== undefined) this.move(node.name, stands[whose] as number);
      }
    }
    this.#drums = drums.sort((a, b) => a.counts - b.counts);
    this.#threads = threads;
    this.#tuned();
  }

  /** Something with two ends: a lever, a winder, the wheel. False if this car has none. */
  move(name: string, share: number): boolean {
    const one = this.#moving.get(name);
    if (one === undefined) return false;
    const much = mix(one.ends[0], one.ends[1], share);
    if (one.along !== null) one.node.position.copy(one.at).addScaledVector(one.along, much);
    else if (one.axis !== null) one.node.quaternion.copy(one.rest).multiply(turn.setFromAxisAngle(one.axis, (much * Math.PI) / 180));
    return true;
  }

  /** Where on its scale the wireless is, 0 to 1. */
  tune(dial: number): void {
    this.#dial.goal = clamp(dial);
  }

  #tuned(): void {
    this.move('needle:radio', this.#dial.now);
  }

  update(car: CarState, dt: number, fresh: boolean): void {
    const dial = this.#dial;
    if (dial.now !== dial.goal) {
      dial.now = fresh || Math.abs(dial.now - dial.goal) < 0.0005 ? dial.goal : ease(dial.now, dial.goal, dt, PACE.tune);
      this.#tuned();
    }
    // The last drum creeps. Any other is taken along while the one below it goes from nine to nought.
    let below = 0;
    for (const { node, rest, axis, counts, step } of this.#drums) {
      const all = car.odo / counts;
      below = node === this.#drums[0]?.node ? wrap(all, 10) : wrap(Math.floor(all), 10) + Math.max(0, below - 9);
      node.quaternion.copy(rest).multiply(turn.setFromAxisAngle(axis, (below * step * Math.PI) / 180));
    }
    for (const one of this.#threads) {
      const goal = one.value(car);
      if (one.now === goal) continue;
      one.now = fresh || Number.isNaN(one.now) || Math.abs(one.now - goal) < 0.01 ? goal : ease(one.now, goal, dt, PACE.thread);
      const much = mix(one.ends[0], one.ends[1], ramp(one.reads[0], one.reads[1], one.now));
      one.node.scale.set(1, 1, 1).addScaledVector(one.axis, much - 1);
    }
  }
}
const turn = new Quaternion();
