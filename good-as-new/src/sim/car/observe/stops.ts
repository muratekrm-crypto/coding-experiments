/**
 * Letting an engine run by itself, as somebody does who stands beside it: at the first thing nobody
 * would sit through, they stop and look. Whoever goes on after that has seen it, and only something
 * worse will stop them again.
 */
import { signals, wait } from '../machine/index.ts';
import { part } from '../run.ts';
import type { CarRun } from '../run.ts';

/** From what one would sit through once more to the end. `thump`: something has given way deep inside. `died`: it went quiet by itself. */
const SIGNS = ['charge', 'needle', 'steam', 'oil', 'iron', 'knock', 'labours', 'thump', 'died'] as const;
export type Stop = (typeof SIGNS)[number];

/** Why somebody stopped, and after how many minutes. */
export interface Stopped {
  by: Stop;
  after: number;
}

/** Where the hand of the gauge stands in the red. */
export const RED = 0.9;
/** A wisp makes nobody jump. This is a jet of it. */
const JET = 0.6;
/** How bright a charge lamp is that means it. At idle it may glimmer in the best of families. */
const LIT = 0.85;
/** Seconds between two looks at everything. A lamp has to stay on for as long: after a blip of the throttle it may flicker. */
const LOOKS = 15;

/** The worst that a car shows right now which nobody would sit through. */
export function worst(run: CarRun): Stop | null {
  const { live } = run;
  if (!live.running) return 'died';
  const { lamps, needles, smoke, noises } = signals(run);
  if (live.bakes === 2 || part(run, run.spec.engine.block).damage > 0.5) return 'labours';
  if (noises.some(({ kind, loud }) => kind === 'knock' && loud > 0.12)) return 'knock';
  if (live.bakes === 1) return 'iron';
  if (lamps.oil > 0.5) return 'oil';
  if (smoke.steam.some(({ amount }) => amount > JET)) return 'steam';
  if (needles.temp > RED) return 'needle';
  return lamps.charge > LIT ? 'charge' : null;
}

const blown = (run: CarRun): boolean => part(run, run.spec.engine.headGasket).damage >= 0.5;

const rank = (sign: Stop | null): number => (sign === null ? -1 : SIGNS.indexOf(sign));

/**
 * How much whoever stands there puts up with. `fresh`: nothing, except a lamp that was glowing when they
 * came, because that is how this car is. `seen`: what is there already. `on`: that, or else the first
 * thing that comes.
 */
export type Patience = 'fresh' | 'seen' | 'on';

/** Somebody beside an engine that runs. Counts the seconds, and knows when it is enough. */
export class Beside {
  seconds = 0;
  private by: Stop | null = null;
  private bears: number;
  private first: boolean;
  /** When the charge lamp came on, in seconds. */
  private lit: number | null = null;
  /** Whether the head gasket was whole when they came. */
  private readonly whole: boolean;
  private readonly run: CarRun;

  constructor(run: CarRun, patience: Patience) {
    this.run = run;
    this.whole = !blown(run);
    const now = rank(worst(run));
    this.bears = patience !== 'fresh' || now === rank('charge') ? now : -1;
    this.first = patience === 'on' && now < 0;
    // One that never ran hasn't gone quiet either.
    if (run.live.running) this.look();
  }

  /** Minutes to a tenth. Null as long as there was nothing one couldn't sit through. */
  get stopped(): Stopped | null {
    return this.by === null ? null : { by: this.by, after: Math.round(this.seconds / 6) / 10 };
  }

  /** Looks at everything there is. False when it is enough. */
  look(): boolean {
    if (this.by !== null) return false;
    const sign = this.whole && blown(this.run) ? 'thump' : worst(this.run);
    this.lit = sign === 'charge' ? this.lit ?? this.seconds : null;
    if (rank(sign) <= this.bears || (this.lit !== null && this.seconds < this.lit + LOOKS)) return true;
    if (this.first && rank(sign) < rank('thump')) {
      this.first = false;
      this.bears = rank(sign);
      return true;
    }
    this.by = sign;
    return false;
  }

  /** Time goes by, until it is enough. False if it is, or if nothing runs any more. */
  wait(seconds: number): boolean {
    for (let left = seconds; left > 0 && this.by === null && this.run.live.running; left -= LOOKS) {
      const dt = Math.min(left, LOOKS);
      wait(this.run, dt);
      this.seconds += dt;
      this.look();
    }
    return this.by === null && this.run.live.running;
  }
}
