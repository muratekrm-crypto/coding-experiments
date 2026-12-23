import { Rng } from '../../engine/rng.ts';
import type { Command } from '../commands.ts';
import type { Player, Sight } from './player.ts';

/** Seconds, unless it says otherwise. */
export interface Habits {
  /** Lets go this long after the beat, and this unevenly (standard deviation). */
  late: number;
  uneven: number;
  /** Until the next thing is done. */
  rest: number;
  /** Until the scream is heard and the cord is pulled. */
  startled: number;
  /** No need to wait for the exhale while a shove would not bring the strain higher than this. */
  easy: number;
  /** Pulls away when one more shove like the last one would bring the strain to this. At 1 the bus screams. */
  nerve: number;
}
const AVERAGE: Habits = { late: 0.1, uneven: 0.09, rest: 0.25, startled: 0.4, easy: 0.6, nerve: 0.9 };

/**
 * The example: holds while they breathe in, lets go on the long beat, leaves when it gets tight, and buys whatever it can.
 * It plays like somebody who has understood the game and does not try very hard.
 */
export class SteadyHand implements Player {
  readonly name = 'steady hand';
  private readonly dice: Rng;
  private readonly habits: Habits;
  private ready = 1;
  private letGo = 0;

  constructor(seed = 1, habits: Partial<Habits> = {}) {
    this.dice = new Rng(seed);
    this.habits = { ...AVERAGE, ...habits };
  }

  think(see: Sight): Command | null {
    const { bus, state } = see;
    const { startled, easy, nerve } = this.habits;
    if (bus.scream !== null) return bus.scream >= startled ? { type: 'pullAway' } : null;
    if (state.time < this.ready) return null;
    if (bus.hand) {
      if (!bus.hand.down || bus.phase !== 'board') return null;
      const relaxed = see.charge > 0.5 && see.risk < easy;
      return relaxed || state.time >= this.letGo ? this.then(see, { type: 'endShove' }) : null;
    }
    const bargain = this.choose(see);
    if (bargain) return this.then(see, { type: 'buy', part: bargain });
    if (bus.phase !== 'board') return null;
    const tight = see.live().crowd + (bus.trip.last?.shock ?? 0) >= nerve;
    if (see.mayPullAway && (tight || bus.queue.length === 0)) return this.then(see, { type: 'pullAway' });
    this.letGo = state.time + this.untilBeat(see);
    return { type: 'beginShove' };
  }

  /** What to buy now, or null. */
  protected choose(see: Sight): string | null {
    return see.wall.offers.find((o) => o.affordable)?.part.id ?? null;
  }

  /** Seconds until the moment this hand takes for the right one. */
  private untilBeat(see: Sight): number {
    const { phase, period, exhale } = see.breath;
    const { late, uneven } = this.habits;
    // They have to get to the door and be pressed first. A little after the beat is still good; after that it is the next bar.
    const soonest = see.bus.next + 0.3;
    const beat = (exhale - phase) * period;
    const wait = beat + this.dice.normal(late, uneven);
    if (wait >= soonest) return wait;
    return soonest < beat + 0.25 * period ? soonest : wait + period;
  }

  private then(see: Sight, c: Command): Command {
    this.ready = see.state.time + this.habits.rest * this.dice.range(0.7, 1.4);
    return c;
  }
}
