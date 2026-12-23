import { Rng } from '../../src/engine/rng.ts';
import { pressure } from '../../src/core/strain.ts';
import { respond, type Command, type Hint, type Player, type Sight } from '../../src/core/index.ts';
import { favourite, taste } from './taste.ts';

type Span = readonly [least: number, most: number];

/** What makes one player different from another. Seconds and strain (1 = the scream), unless it says otherwise. */
export interface Habits {
  /** Lets go on the beat, or whenever. */
  ear: 'music' | 'none';
  /** Lets go this long after the moment that was meant, and this unevenly (standard deviation). */
  late: number;
  uneven: number;
  /** How often they try for the second beat of an exhale after hitting the first, 0..1. */
  double: number;
  /** Does not listen while the bus is emptier than this strain. */
  hasty: number;
  /** How long they press if they do not listen. */
  press: Span;
  /** From one shove until the hand is on the next one. */
  rest: Span;
  /** From the first shriek to the cord: mean and standard deviation. */
  startled: readonly [number, number];
  /** Leaves when it seems that the next shove brings the strain to this: mean, and how much it differs from trip to trip. */
  nerve: readonly [number, number];
  /** How wrong they are about the strain (standard deviation). */
  eye: number;
  /** Watches the strain while pressing, and thinks better of it if the shove would burst the bus. */
  careful: boolean;
  /** Whom to take: the first in line, now and then somebody who looks interesting, or whoever is best now. */
  picks: 'first' | 'fancy' | 'best';
  /** How often they use another opening while the door is crowded, 0..1. */
  roam: number;
  /** Notices what is going on at a stop, and does the simple thing about it. */
  minds: boolean;
  /** Looks around at every new stop, and at everything that is new. */
  look: Span;
  awe: Span;
  shops: 'first' | 'fancy' | 'value' | 'never' | 'late';
  /** To read the tags. */
  think: Span;
  /** The mind wanders about this often, for so long. */
  wander: { every: number; long: Span };
}

/** Places in the bar, counted from the long beat, that a musical hand aims at. */
const BEAT = 0.03;
const SECOND = 2 / 9;
/** Later than this it is no longer good. */
const LAST = 0.36;

export class Human implements Player {
  private readonly dice: Rng;
  private ready = 1.5;
  private nerve = 1;
  private trip = -1;
  private seen = 0;
  private cord: number | null = null;
  /** Lets go at this place (bars, with the phase after the point) and so many seconds later, or at this time. */
  private goal: { place: number; off: number } | { at: number } | null = null;
  private basket: { part: string; at: number } | null = null;
  private browsed = false;
  private hint: Hint = {};
  private megaphone = 0;
  private dream: number;

  constructor(readonly name: string, private readonly habits: Habits, seed: number) {
    this.dice = new Rng(`${name} ${seed}`);
    this.dream = this.between(0.5, 1.5) * habits.wander.every;
  }

  think(see: Sight): Command | null {
    const { state, bus } = see;
    const { habits: h, dice } = this;
    const now = state.time;
    if (bus.scream !== null) {
      this.cord ??= now + Math.max(0.18, dice.normal(...h.startled));
      return now >= this.cord ? this.done(now, { type: 'pullAway' }) : null;
    }
    this.cord = null;
    if (state.news.length > this.seen) {
      this.seen = state.news.length;
      this.pause(now, h.awe);
    }
    const trip = state.stats.trips + state.stats.bursts;
    if (trip !== this.trip) {
      this.trip = trip;
      this.browsed = false;
      this.nerve = dice.normal(...h.nerve);
      this.goal = null;
      this.pause(now, h.look);
    }
    this.hint = h.minds ? respond(see) : {};
    if (bus.hand) return this.press(see);
    if (now < this.ready) return null;
    if (now > this.dream) {
      this.dream = now + this.between(0.5, 1.5) * h.wander.every;
      this.pause(now, h.wander.long);
      return null;
    }
    const buy = this.shop(see);
    if (buy !== undefined) return buy;
    if (bus.phase !== 'board' || this.hint.off) return null;
    if (this.hint.first) return this.done(now, this.hint.first);
    if (!this.goal) {
      if (see.mayPullAway && (this.hint.leave || this.enough(see) || bus.queue.length === 0)) return this.done(now, { type: 'pullAway' });
      this.goal = this.plan(see);
    }
    // Nobody leans on a crowded door for the whole of a breath.
    return (h.ear === 'music' || this.hint.most) && this.left(see) > (this.hint.most ?? 0.8 + (this.hint.least ?? 0)) ? null : this.reach(see);
  }

  // The door

  /** One more? */
  private enough(see: Sight): boolean {
    const { crowd, sheet, load, fill } = see.live();
    const { last } = see.bus.trip;
    const seems = this.dice.normal(0, this.habits.eye);
    // The best ones feel how heavy the next one is; the others remember how the last one went.
    const next = this.habits.careful ? pressure((load + sheet.hands * sheet.bundle) / sheet.room) + 0.06 * fill * sheet.shock : crowd + 0.7 * (last?.shock ?? 0);
    return next + seems >= this.nerve && !this.daring(see);
  }

  /** A milestone is worth a burst, if it can be reached on this trip at all. */
  private daring(see: Sight): boolean {
    const { load, people, sheet } = see.live();
    const missing = (see.goal?.milestone.at ?? Infinity) - people;
    return this.habits.careful && missing > 0 && pressure((load + missing) / sheet.room) < 0.97;
  }

  private reach(see: Sight): Command {
    const { bus } = see;
    const { habits: h, dice } = this;
    const liked = h.picks === 'first' ? undefined : h.picks === 'best' ? favourite(see) : dice.chance(0.4) ? dice.pick(bus.queue.slice(0, see.live().sheet.reach)).id : undefined;
    const person = this.hint.person ?? (liked === this.hint.not ? undefined : liked);
    let opening: string | undefined;
    if (dice.chance(h.roam)) {
      const { openings } = see.live();
      opening = openings.reduce((a, b) => (see.tight(b) < see.tight(a) - 0.05 ? b : a));
      if (opening === openings[0]) opening = undefined;
    }
    return { type: 'beginShove', ...(person !== undefined && { person }), ...(opening && { opening }) };
  }

  private press(see: Sight): Command | null {
    const { bus, state, breath } = see;
    const { habits: h, dice } = this;
    const hand = bus.hand!;
    if (!hand.down) return null;
    const now = state.time;
    this.goal ??= this.plan(see);
    const shout = this.shout(see);
    if (shout) return shout;
    if (this.left(see) > 0 || bus.phase !== 'board') return null;
    if (h.careful && !this.daring(see) && see.risk + dice.normal(0, h.eye) >= 0.985) {
      // Too tight for now. Is it ever going to be better?
      if (hand.held > 2 * breath.period || this.enough(see)) return see.mayPullAway ? this.done(now, { type: 'pullAway' }) : { type: 'endShove' };
      this.goal = { place: breath.bar + 1 + breath.exhale + BEAT, off: dice.normal(h.late, h.uneven) };
      return null;
    }
    if (this.hint.hold) {
      // Somebody is looking. On the other beat, or in the next breath.
      const beat = breath.bar + breath.exhale;
      this.goal = { place: breath.phase < breath.exhale + 0.15 ? beat + SECOND : beat + 1 + BEAT, off: dice.normal(h.late, h.uneven) };
      return null;
    }
    this.goal = null;
    return this.done(now, { type: 'endShove' });
  }

  /** Seconds until the hand lets go. */
  private left({ state, breath }: Sight): number {
    const goal = this.goal!;
    return 'at' in goal ? goal.at - state.time : (goal.place - breath.bar - breath.phase) * breath.period + goal.off;
  }

  /** When to let go. */
  private plan(see: Sight): NonNullable<Human['goal']> {
    const { breath, bus, state } = see;
    const { habits: h, dice } = this;
    const { least = 0.2, single } = this.hint;
    const soonest = Math.max(bus.hand?.reach ?? 0, bus.next) + least;
    if (single) return { place: breath.bar + (breath.phase < 0.4 ? 0.5 : 1.5), off: 0 };
    if (h.ear === 'none' || see.live().crowd < h.hasty) return { at: state.time + soonest - 0.2 + this.between(...h.press) };
    const off = dice.normal(h.late, h.uneven);
    const place = breath.bar + breath.phase;
    const { last } = bus.trip;
    for (let bar = breath.bar - 1; ; bar++) {
      const beat = bar + breath.exhale;
      const inTime = (at: number): boolean => (beat + at - place) * breath.period + off >= soonest;
      if (inTime(BEAT)) return { place: beat + BEAT, off };
      const fresh = last && last.phase >= breath.exhale - 0.05 && place - beat < 0.4;
      if (fresh && !dice.chance(h.double)) continue;
      if (inTime(SECOND)) return { place: beat + SECOND, off };
      // Not on a beat any more, but still in the exhale.
      const at = place + soonest / breath.period;
      if (at < beat + LAST) return { place: at, off: 0 };
    }
  }

  /** The megaphone: when it is tight and they are still breathing in. */
  private shout(see: Sight): Command | null {
    const { bus, breath, live } = see as Sight & { live: Sight['live'] };
    if (this.habits.ear === 'none' || this.hint.single || this.megaphone === this.trip || live.call(see).crowd < 0.45) return null;
    if (bus.hand!.held < 0.25 || breath.phase > 0.45 || breath.phase < 0.05) return null;
    const tool = live.call(see).effects.find((x) => x.effect.type === 'shout');
    if (!tool) return null;
    this.megaphone = this.trip;
    this.goal = { place: breath.bar + breath.exhale + BEAT, off: this.dice.normal(this.habits.late, this.habits.uneven) };
    return { type: 'use', part: tool.from };
  }

  // The garage

  /** undefined = nothing to do there. */
  private shop(see: Sight): Command | null | undefined {
    const { habits: h } = this;
    const now = see.state.time;
    if (this.basket) {
      if (now < this.basket.at) return null;
      const { part } = this.basket;
      this.basket = null;
      return see.wall.offers.some((o) => o.part.id === part && o.affordable) ? this.done(now, { type: 'buy', part }) : undefined;
    }
    if (this.browsed || h.shops === 'never') return undefined;
    const part = taste[h.shops](see, this.dice);
    if (part === null) {
      this.browsed = true;
      return undefined;
    }
    this.basket = { part, at: now + this.between(...h.think) };
    return null;
  }

  private between(least: number, most: number): number {
    return this.dice.range(least, most);
  }
  private pause(now: number, span: Span): void {
    this.ready = Math.max(this.ready, now + this.between(...span));
  }
  private done(now: number, c: Command): Command {
    this.ready = now + this.between(...this.habits.rest);
    return c;
  }
}
