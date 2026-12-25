/**
 * Waking an engine and making it work: two fingers on the accelerator cable, right beside what one listens to, and
 * from the seat the key, the horn and the switch of the lights.
 *
 * A key has three places and a spring between the last two: it is turned, it is held, it comes back by itself.
 */
import { Vector3 } from 'three';
import type { Ray } from 'three';
import type { PullReport } from '../../input/gestures/types.ts';
import type { SlotId } from '../../sim/index.ts';
import { clamp } from '../ease.ts';
import type { Work } from '../work.ts';
import type { Ask } from './feel/ask.ts';
import { OnCable } from './feel/cable.ts';
import { Setting } from './tune.ts';
import type { Sets } from './tune.ts';
import type { Doing, Under, Verb } from './verb.ts';
import type { Verbs } from './verbs.ts';

/** How much of the pedal two fingers give at most: nobody lets an engine scream beside their own ear. */
const FINGERS = 0.45;
/** Radians from one place of the key to the next. */
const PLACE = 0.75;
/** Metres of mouse for that. */
const TURNS = 0.012;
/** Metres round a knob where it is meant. */
const NEAR = 0.022;

export class Revving extends Setting {
  readonly id = 'rev';

  protected job(slot: SlotId, at: Vector3): Sets | null {
    const { work, rules } = this.verbs;
    if (slot !== this.ask.run.spec.engine.throttle) return null;
    const { wheel } = rules.car.live;
    let was: typeof wheel.wish | null = null;
    return new OnCable(work, this.lines.of(slot), at, {
      slot, from: 0, springs: true,
      set: (share) => {
        was ??= wheel.wish;
        // The foot in the car goes off the pedal: now it is the hand's turn.
        this.ask.controls({ throttle: FINGERS * share ** 1.4 });
      },
      done: () => {
        this.ask.controls({ throttle: 0 });
        if (was === 'idle') this.ask.wish('idle');
        work.note('revved', slot);
      },
    });
  }

  override recall(): void {
    super.recall();
    const { wheel, controls, road } = this.verbs.rules.car.live;
    if (road === null && wheel.wish === 'nothing' && controls.throttle > 0) this.ask.controls({ throttle: 0 });
  }
}

/** Something on the dashboard, wherever that is. */
export interface Knob {
  readonly at: Vector3;
  /** Out of the dashboard, towards whoever sits there. */
  readonly axis: Vector3;
}

export interface Dash {
  readonly key: Knob;
  readonly horn: Knob;
  readonly lights: Knob;
}

export interface Cabin {
  /** Of the car that is there now. */
  readonly dash: () => Dash;
  /** The street has the voice of a horn (`Street.toot`). */
  readonly toot: (at: Vector3) => void;
}

/** 0 off, 1 on, 2 starts it. Between them it is where the hand is. */
export class Key {
  angle = 0;
  readonly #work: Work;
  readonly #ask: Ask;
  readonly #at: () => Vector3;
  #place: 0 | 1 | 2 = 0;

  constructor(work: Work, ask: Ask, at: () => Vector3) {
    [this.#work, this.#ask, this.#at] = [work, ask, at];
  }

  /** As the car has it. */
  settle(): void {
    const { key } = this.#ask.run.live.controls;
    this.#place = key === 'off' ? 0 : key === 'on' ? 1 : 2;
    this.angle = this.#place * PLACE;
  }

  turn(angle: number): void {
    this.angle = clamp(angle, 0, 2 * PLACE);
    // Every place has a notch, and one is in it before one is quite there.
    const place = Math.min(2, Math.floor(this.angle / PLACE + 0.25)) as 0 | 1 | 2;
    if (place === this.#place) return;
    this.#work.foley.knock('steel', place === 2 ? 0.2 : 0.14, this.#at().toArray());
    this.#place = place;
    this.#ask.controls({ key: (['off', 'on', 'start'] as const)[place] });
  }

  /** Nobody holds it: from the last place a spring turns it back. */
  let(): void {
    if (this.#place === 2) this.turn(PLACE);
    else this.angle = this.#place * PLACE;
  }
}

/**
 * What one can do from the seat. Whoever builds the inside of a car says where the three things are, asks for
 * `key.angle` to draw the key, and adds this to the verbs.
 */
export class Sitting implements Verb {
  readonly id = 'sit';
  /** Before a flat hand gets it that lies on whatever is behind it. */
  readonly feels = true;
  readonly key: Key;
  readonly #verbs: Verbs;
  readonly #ask: Ask;
  readonly #dash: Cabin['dash'];
  readonly #toot: Cabin['toot'];
  #turning = false;

  constructor(verbs: Verbs, ask: Ask, { dash, toot }: Cabin) {
    [this.#verbs, this.#ask, this.#dash, this.#toot] = [verbs, ask, dash, toot];
    this.key = new Key(verbs.work, ask, () => dash().key.at);
  }

  #on(ray: Ray): keyof Dash | null {
    const near = Object.entries(this.#dash()).map(([name, { at }]: [string, Knob]) => ({ name: name as keyof Dash, far: ray.distanceToPoint(at) }));
    near.sort((a, b) => a.far - b.far);
    return near[0]!.far < NEAR ? near[0]!.name : null;
  }

  grab({ ray }: Under): Doing | null {
    const { work } = this.#verbs;
    const on = this.#on(ray);
    if (on === null) return null;
    const { at, axis } = this.#dash()[on];
    if (on === 'lights') {
      const { lights } = this.#ask.run.live.controls;
      work.foley.light.switch(at.toArray());
      this.#ask.controls({ lights: !lights });
      return { click: { spec: { within: Infinity, slop: Infinity } } };
    }
    if (on === 'horn') {
      this.#toot(at);
      return { click: { spec: { within: Infinity, slop: Infinity } } };
    }
    this.#turning = true;
    const from = this.key.angle;
    const right = axis.clone().cross(new Vector3(0, 1, 0)).normalize();
    return {
      pull: { spec: { at }, move: ({ moved }: PullReport) => {
        // Over the top and to the right, as every key goes.
        if (moved !== null) this.key.turn(from - (moved.dot(right) / TURNS) * PLACE);
      } },
      stays: () => true,
    };
  }

  frame(): void {
    if (!this.#turning || this.#verbs.player.gestures.busy) return;
    this.#turning = false;
    this.key.let();
  }

  point(name: string): Vector3 | null {
    return name.startsWith('dash:') ? this.#dash()[name.slice(5) as keyof Dash]?.at.clone() ?? null : null;
  }

  leaves(): void {
    this.#turning = false;
  }

  recall(): void {
    this.#turning = false;
    if (this.#ask.run.live.controls.key === 'start') this.#ask.controls({ key: 'on' });
    this.key.settle();
  }
}
