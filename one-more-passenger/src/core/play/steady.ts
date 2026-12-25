import { Rng } from '../../engine/rng.ts';
import type { Command } from '../commands.ts';
import { cityHint, type CityHint } from './city.ts';
import { behind, towards, worst, type Spot } from './dough.ts';
import { comesOut, goesIn, here, knack } from './inside.ts';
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
/** Strain of the bus around at which one does not finish what one has begun in there. */
const DREAD = 0.94;
const AVERAGE: Habits = { late: 0.1, uneven: 0.09, rest: 0.25, startled: 0.4, easy: 0.6, nerve: 0.9 };

/**
 * The example: holds while they breathe in, lets go on the long beat, leaves when it gets tight, goes inside when it is
 * tighter still out here, and buys whatever it can.
 * It plays like somebody who has understood the game and does not try very hard.
 */
export class SteadyHand implements Player {
  readonly name = 'steady hand';
  private readonly dice: Rng;
  private readonly habits: Habits;
  private ready = 1;
  private letGo = 0;
  /** Lets go there, and so many seconds later. */
  private place: number | null = null;
  private stroke: { pocket: number; hand: Spot; since: number; at: number } | null = null;

  constructor(seed = 1, habits: Partial<Habits> = {}) {
    this.dice = new Rng(seed);
    this.habits = { ...AVERAGE, ...habits };
  }

  think(see: Sight): Command | null {
    const { bus, state } = see;
    const { startled, easy, nerve } = this.habits;
    if (bus.scream !== null) return bus.scream >= startled ? { type: 'pullAway' } : null;
    const depth = see.inside?.depth ?? 0;
    // The bus around is about to go off: whatever is in here is folded now, or somebody has to go and see.
    if (depth > 0 && !this.stroke && here(see)!.sky >= DREAD && state.time >= this.ready) {
      if (see.mayPullAway) return this.then(see, { type: 'pullAway' });
      if (here(see)!.sky >= 1 && here(see)!.folding === null) return this.then(see, { type: 'dive', to: depth - 1 });
    }
    if (this.stroke) return this.knead(see);
    if (state.time < this.ready) return null;
    if (bus.hand) {
      if (!bus.hand.down || bus.phase !== 'board') return null;
      // Where one lets go at a certain place there is nothing to be had for less.
      if (this.place !== null) return see.breath.bar + see.breath.phase - this.letGo / see.breath.period >= this.place ? this.then(see, { type: 'endShove' }) : null;
      const relaxed = see.charge > 0.5 && see.risk < easy;
      return relaxed || state.time >= this.letGo ? this.then(see, { type: 'endShove' }) : null;
    }
    const { lift, short, late, up, taut, both, pack } = knack(see);
    if (lift !== undefined) return this.then(see, { type: 'hoist', parcel: lift });
    if (late && see.mayPullAway) return this.then(see, { type: 'pullAway' });
    if (short && depth > 0 && bus.trip.last === null) return this.then(see, { type: 'dive', to: depth - 1 });
    if (pack || (!short && goesIn(see))) return this.then(see, { type: 'dive', to: depth + 1 });
    if (comesOut(see)) return this.then(see, { type: 'dive', to: depth - 1 });
    const bargain = this.choose(see);
    if (bargain) return this.then(see, { type: 'buy', part: bargain });
    if (see.city && see.city.choosing !== null) return this.then(see, { type: 'go', district: this.dice.pick(see.city.map.filter((p) => p.state === 'open')).id });
    if (bus.phase !== 'board') return null;
    // While they breathe in there is time to press some air out.
    const pocket = see.belly && depth === 0 && see.belly.gives > 0.9 && (see.breath.exhale - see.breath.phase) * see.breath.period > 1 ? worst(see.belly, 0.012) : undefined;
    if (pocket) {
      this.stroke = { pocket: pocket.id, hand: behind(pocket, see.belly!.vents), since: state.time, at: state.time };
      return this.knead(see);
    }
    const hint = depth === 0 ? cityHint(see) : {};
    if (hint.first) return this.then(see, hint.first, 0.4);
    if (hint.stay) return hint.off ? null : this.take(see, hint);
    const tight = see.live().crowd + (bus.trip.last?.shock ?? 0) >= nerve;
    if (see.mayPullAway && (tight || both || hint.full || bus.queue.length === 0)) {
      if (up) return this.then(see, { type: 'dive', to: depth - 1 });
      return taut && see.moment.quality < 0.5 ? null : this.then(see, { type: 'pullAway' });
    }
    if (hint.off) return null;
    return this.take(see, hint);
  }

  private take(see: Sight, { tap, place }: CityHint): Command {
    this.place = place ?? null;
    this.letGo = place !== undefined ? this.dice.normal(this.habits.late, this.habits.uneven) : see.state.time + (tap !== undefined ? see.bus.next + tap + Math.abs(this.dice.normal(0, 0.03)) : this.untilBeat(see));
    return { type: 'beginShove' };
  }

  private knead(see: Sight): Command | null {
    const s = this.stroke!;
    const now = see.state.time;
    const p = see.belly?.pockets.find((q) => q.id === s.pocket);
    if (see.bus.phase === 'board' && now - s.since < 0.8 && p) {
      [s.hand, s.at] = [towards(s.hand, behind(p, see.belly!.vents), 1.8 * (now - s.at)), now];
      return { type: 'knead', ...s.hand };
    }
    this.stroke = null;
    return see.belly?.hand ? this.then(see, { type: 'lift' }) : null;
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

  private then(see: Sight, c: Command, share = 1): Command {
    this.ready = see.state.time + share * this.habits.rest * this.dice.range(0.7, 1.4);
    return c;
  }
}
