/**
 * Setting an engine by ear: the distributor by its body, and the choke by its cable. It hears every bit of it while
 * the hand still moves, and so does whoever does it. What is written down is only where it was left.
 */
import { Vector3 } from 'three';
import type { PullReport } from '../../input/gestures/types.ts';
import type { BoltId, SlotId } from '../../sim/index.ts';
import type { Goal, Hint } from '../job.ts';
import type { Ask } from './feel/ask.ts';
import { OnCable, TRAVELS, outOf } from './feel/cable.ts';
import type { Head } from './feel/head.ts';
import type { Held } from './feel/held.ts';
import type { Kit } from './feel/kit.ts';
import type { Lines } from './feel/lines.ts';
import type { OnTop } from './feel/on-top.ts';
import { placeOn } from './feel/place.ts';
import { OnBody, roundBy } from './feel/twist.ts';
import type { Doing, Under, Verb } from './verb.ts';
import type { Verbs } from './verbs.ts';

/** Degrees that are no more than a tremble: nobody has set anything. */
const MOVED = 0.4;
/** Metres the pointer may stray before a waiting hand thinks about it anew. */
const STRAYS = 0.016;

export type Sets = Held & { waits(into: Goal): void; stays(report: PullReport): boolean };

export interface TuningOptions {
  readonly verbs: Verbs;
  readonly ask: Ask;
  readonly kit: Kit;
  readonly top: OnTop;
  readonly head: Head;
  readonly lines: Lines;
}

/** A hand that holds what the engine listens to. The driver keeps out of it for as long as that takes. */
export abstract class Setting implements Verb {
  abstract readonly id: string;
  /** Before a flat hand gets it. And whoever pulls it off instead of drawing at it can. */
  readonly feels = true;
  protected readonly verbs: Verbs;
  protected readonly ask: Ask;
  protected readonly kit: Kit;
  protected readonly top: OnTop;
  protected readonly lines: Lines;
  readonly #head: Head;
  readonly #at = new Vector3();
  #held: Sets | null = null;
  #ready: { readonly slot: SlotId; readonly at: Vector3; readonly hint: Hint } | null = null;

  constructor({ verbs, ask, kit, top, head, lines }: TuningOptions) {
    [this.verbs, this.ask, this.kit, this.top, this.#head, this.lines] = [verbs, ask, kit, top, head, lines];
  }

  /** The hand for that part, or null if it is nothing one sets like this. */
  protected abstract job(slot: SlotId, at: Vector3): Sets | null;

  grab({ slot, lies, at }: Under): Doing | null {
    const job = slot === null || lies ? null : this.job(slot, at);
    if (job === null) return null;
    this.#held = job;
    this.#at.copy(at);
    this.verbs.work.start(job);
    return {
      pull: { spec: { at }, move: (report: PullReport) => job.pulled(report), cancel: () => { this.#held = null; } },
      stays: (report) => job.stays(report),
    };
  }

  hover({ slot, lies, at }: Under): Hint | null {
    const ready = this.#ready;
    if (ready !== null && ready.slot === slot && ready.at.distanceTo(at) < STRAYS) return ready.hint;
    const job = slot === null || lies ? null : this.job(slot, at);
    if (job === null) return (this.#ready = null);
    const hint = Object.assign((into: Goal) => job.waits(into), { side: job.side });
    this.#ready = { slot: slot!, at: at.clone(), hint };
    return hint;
  }

  frame(): void {
    if (this.#held === null) return;
    if (this.verbs.player.gestures.busy) return this.#head.wish(this.#head.closer(this.#at));
    this.#held.down = false;
    this.#held = null;
  }

  putDown(): boolean {
    this.#held = null;
    return false;
  }

  leaves(): void {
    // Once a save has been opened the car that goes is nobody's any more.
    if (this.ask.ours) this.recall();
  }

  recall(): void {
    this.#held = this.#ready = null;
  }
}

/** A press on the distributor that goes this far past the head of a bolt that holds it means the distributor. In metres. */
const BESIDE = 0.02;

export class Tuning extends Setting {
  readonly id = 'tune';

  constructor(setting: TuningOptions) {
    super(setting);
    const { ways } = this.verbs;
    const under = ways.under.bind(ways);
    // So little of it is to be seen between the leads that the bolts beside it would get every press. Not in the middle
    // of a row of bolts, though: there one goes from one to the next.
    ways.under = (ray, near, like = null) => {
      const bolt = under(ray, near, like);
      return bolt !== null && like === null && this.#own.includes(bolt.spot.id) && this.#beside(this.verbs.under(ray), bolt.ring(0)) ? null : bolt;
    };
  }

  /** What clamps the distributor, and the clips of its cap. */
  get #own(): readonly BoltId[] {
    const { rules, run: { spec: { engine: { timing } } } } = this.ask;
    return [...rules.spec.slots[timing]!.frees ?? [], ...rules.boltsOf('dist_cap')];
  }

  #beside({ slot, ray, lies }: Under, bolt: Vector3): boolean {
    return slot !== null && !lies && this.#turns(slot) && ray.distanceToPoint(bolt) > BESIDE;
  }

  /** `turn:dist` is where one can take hold of the distributor and gets no bolt instead. */
  point(name: string): Vector3 | null {
    if (name !== 'turn:dist') return null;
    const { timing } = this.ask.run.spec.engine;
    const own = this.verbs.work.bolts.filter(({ spot }) => this.#own.includes(spot.id));
    // Not on the very line between one and the other: a head never keeps quite still.
    const free = (under: Under): boolean => {
      const meant = this.verbs.ways.under(under.ray);
      return this.kit.under(under.ray) === null && (meant === null || own.includes(meant)) && own.every((bolt) => under.ray.distanceToPoint(bolt.ring(0)) > BESIDE * 1.2);
    };
    return placeOn(this.verbs, 'dist_cap', free) ?? placeOn(this.verbs, timing, free);
  }

  /** Whoever turns a distributor has the cap in the hand as well, as long as that is held to it. */
  #turns(slot: SlotId): boolean {
    return slot === this.ask.run.spec.engine.timing || (slot === 'dist_cap' && this.ask.rules.stops(slot) !== null);
  }

  /** The axis of the distributor in the world: up through the rotor. */
  #axis(): { through: Vector3; axis: Vector3 } | null {
    const [body, rotor] = [this.ask.run.spec.engine.timing, 'rotor'].map((slot) => this.verbs.view.part(slot)?.getWorldPosition(new Vector3()));
    return body === undefined || rotor === undefined ? null : { through: body, axis: rotor.clone().sub(body).normalize() };
  }

  protected job(slot: SlotId, at: Vector3): Sets | null {
    const { work, rules } = this.verbs;
    const { timing, choke } = this.ask.run.spec.engine;
    if (slot === choke) {
      return new OnCable(work, this.lines.of(slot), at, {
        slot, from: rules.car.live.controls.choke, springs: false, set: (share) => this.ask.controls({ choke: share }), done: () => work.note('choked', slot),
      });
    }
    if (!this.#turns(slot)) return null;
    const line = this.#axis();
    if (line === null) return null;
    const from = rules.part(timing).adjust;
    return new OnBody(work, at, {
      ...line, from, sits: () => rules.stops(slot) !== null,
      to: (degrees) => {
        rules.lean(timing, degrees, true);
        return rules.part(timing).adjust;
      },
      done: () => {
        if (!this.ask.ours) return;
        const { adjust } = rules.part(timing);
        rules.lean(timing, adjust, false);
        if (Math.abs(adjust - from) < MOVED) return;
        rules.adjust(timing, adjust);
        work.note('timed', timing);
      },
    });
  }

  /** What is set stands as it was set, whoever did it and whenever. Before anything is laid on the picture. */
  show(): void {
    const { rules } = this.verbs;
    const { engine } = this.ask.run.spec;
    const line = this.#axis();
    if (line !== null) {
      const round = { ...line, angle: roundBy(rules.part(engine.timing).adjust) };
      for (const slot of [engine.timing, 'dist_cap']) this.top.move(slot, null, rules.part(slot).fitted ? round : null);
    }
    const { controls } = rules.car.live;
    for (const [slot, share] of [[engine.choke, controls.choke], [engine.throttle, controls.throttle]] as const) {
      const way = outOf(this.lines.of(slot), this.verbs.view.at(slot, new Vector3()));
      this.top.move(slot, rules.part(slot).fitted && share > 0.001 ? way.multiplyScalar(TRAVELS * share) : null);
    }
  }

  override recall(): void {
    super.recall();
    const { rules } = this.verbs;
    const { timing } = this.ask.run.spec.engine;
    // Whoever saved with the hand on it has let go of it.
    if (rules.car.live.hand === timing) rules.lean(timing, rules.part(timing).adjust, false);
  }
}
