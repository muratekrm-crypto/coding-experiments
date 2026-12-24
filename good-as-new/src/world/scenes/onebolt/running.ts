/** What an engine does that one can see: everything that turns, the belt, and how it all shakes. From `Signals` alone. */
import { Vector3 } from 'three';
import type { Bay } from '../../../hands/bay.ts';
import type { Belt } from '../../../hands/belt.ts';
import type { Model } from '../../../hands/model.ts';
import type { Signals } from '../../../sim/index.ts';

const FULL = Math.PI * 2;
/** Metres and radians an engine moves at a shake of 1. */
const SHAKES = 0.0075;
const ROLLS = 0.034;
/** Metres a slack belt whips about in the middle, and one that is right. */
const WHIPS = [0.0085, 0.0007] as const;
/** The least and most its pulley is ahead of or behind where the rubber is. */
const wrapped = (by: number, round: number): number => ((by % round) + round * 1.5) % round - round / 2;

export class Running {
  readonly #bay: Bay;
  readonly #belt: Belt;
  readonly #radius: Readonly<Record<string, number>>;
  #time = 0;
  #turns = NaN;
  #rpm = 0;
  /** What still swings after it has caught or died, 0 to 1. */
  #kick = 0;

  constructor(bay: Bay, belt: Belt, pack: Model) {
    this.#bay = bay;
    this.#belt = belt;
    const { pulleys } = pack.props('slot:belt') as { pulleys: readonly { slot: string; r: number }[] };
    this.#radius = Object.fromEntries(pulleys.map(({ slot, r }) => [slot, r]));
  }

  step(dt: number, { rpm, belt, shake }: Signals): void {
    this.#time += dt;
    const { turning, mounts: { engine } } = this.#bay;
    const crank = (rpm / 60) * dt;
    // The rubber is counted in turns of the crank, up to a thousand and then from the beginning.
    const ran = Number.isNaN(this.#turns) ? 0 : wrapped(belt.turns - this.#turns, 1000);
    this.#turns = belt.turns;
    const { crank_pulley: r = 1, water_pump: pump = 1, alternator = 1 } = this.#radius;
    const turn = (name: string, turns: number) => turning.get(name)?.rotateZ(-turns * FULL);
    turn('crank_pulley', crank);
    turn('pump_pulley', (ran * r) / pump);
    turn('slot:fan', (ran * r) / pump);
    turn('alternator_pulley', (ran * r) / alternator);
    if (ran !== 0) this.#belt.run(ran * FULL * r);
    const pace = Math.min(1, rpm / 900);
    this.#belt.whip = pace * (WHIPS[1] + (WHIPS[0] - WHIPS[1]) * Math.max(0, 1 - belt.tension) ** 1.6);

    // It lurches on its rubber when it catches, and once more when it stops.
    const [was, now] = [this.#rpm > 420, rpm > 420];
    if (was !== now) {
      this.#kick = 1;
      engine.knock(new Vector3(now ? 0.05 : -0.07, 0, 0));
    }
    this.#rpm = rpm;
    this.#kick *= Math.exp(-dt / 0.35);
    // Four cylinders push thirty times a second, too fast for a screen. What an eye keeps of it is this.
    const t = this.#time * FULL;
    const much = shake.amp * (1 + shake.uneven * 4) * (rpm > 60 ? 1 : 0);
    const beat = Math.sin(t * 7.7) * 0.6 + Math.sin(t * 12.9 + 1) * 0.4;
    engine.roll = much * ROLLS * beat * 0.5;
    engine.shake.set(Math.sin(t * 9.3) * 0.6, Math.sin(t * 13.7 + 2) * 0.35, 0).multiplyScalar(much * SHAKES * 0.5);
  }
}
