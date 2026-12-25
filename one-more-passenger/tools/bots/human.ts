import { Rng } from '../../src/engine/rng.ts';
import { pressure } from '../../src/core/strain.ts';
import { behind, below, cityHint, comesOut, goesIn, here, knack, respond, towards, worst, type CityHint, type Command, type Compass, type Hint, type Knack, type Player, type Sight, type Spot } from '../../src/core/index.ts';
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
  /** Act II: how the other half of the breath is spent. null = has never found out that one can press the belly. */
  dough: Kneading | null;
  /** Act III: when they go in, and when they come out. null = nobody has ever told them that one can. */
  dive: Diving | null;
  /** Act III: how often they do something about a trick that would help now, 0..1. null = they never get what it is all about. */
  tricks: number | null;
  /** Act IV: seconds at the door of a new district until they have understood its rule. null = they never do. */
  learns: Span | null;
  /** Leaves the shoving to the conductors, once there are any. */
  idle?: boolean;
}

/** Two places, and one can look after one of them at a time. */
export interface Diving extends Compass {
  /** How much `tight` differs from trip to trip (standard deviation). */
  sure: number;
  /** Seconds from one look at the bus around to the next: whatever they know of it is as old as that. */
  looks: Span;
  /** Pulls the cord in there with whoever is in, as soon as the bus around looks like this. */
  fear: number;
  /** Seconds to find one's feet after going in or out. */
  turns: Span;
  /** Never comes out again unless thrown out. */
  stays?: boolean;
}

/** One hand: whoever kneads does not shove, and gets back to the door in time or not. */
export interface Kneading {
  /** How often they do something about a pocket when there is time for it, 0..1. */
  often: number;
  /** Air that is not worth the trouble, as a share of the room. */
  bother: number;
  /** From seeing it to the hand being there: mean and standard deviation. */
  sees: readonly [number, number];
  /** Belly heights per second, and how far beside the right place the hand comes down (standard deviation, belly heights). */
  speed: Span;
  aim: number;
  /** Waits for the breath in; the others press whenever they think of it. */
  breath: boolean;
  /** Presses once more, or leaves, when it is tight and there is still so much air aboard. */
  last: number;
}

/** Places in the bar, counted from the long beat, that a musical hand aims at. */
const BEAT = 0.03;
const SECOND = 2 / 9;
/** Later than this it is no longer good. */
const LAST = 0.36;
const clip = (x: number): number => Math.min(1, Math.max(0, x));

export class Human implements Player {
  private readonly dice: Rng;
  private ready = 1.5;
  private nerve = 1;
  private trip = -1;
  /** The load that they are working on, in whichever bus. */
  private load: unknown = null;
  /** Which bus they are at, and how the one around it looked at the last glance. */
  private deep = 0;
  private sky = 0;
  private up = 0;
  private alarm: number | null = null;
  private tight = 1;
  /** The last load left in a hurry: up there it is too tight for another one. */
  private forced = false;
  private seen = 0;
  private cord: number | null = null;
  /** Lets go at this place (bars, with the phase after the point) and so many seconds later, or at this time. */
  private goal: { place: number; off: number } | { at: number } | null = null;
  private basket: { part: string; at: number } | null = null;
  private browsed = false;
  private hint: Hint = {};
  private knack: Knack = {};
  /** The last thing about which they have asked themselves whether to bother, and the answer. */
  private bother: { what: string; yes: boolean } = { what: '', yes: false };
  /** Pulls the cord at this place in the bar, and so many seconds later. */
  private pull: { place: number; off: number } | null = null;
  /** The district that they are in, how long they have been trying there, and how long it takes them. */
  private place: { id: string | null; tried: number; takes: number; at: number } = { id: null, tried: 0, takes: 0, at: 0 };
  private rule: CityHint = {};
  /** How big a bite they dare: less after one that was too big. */
  private bold = 1;
  /** When they look around again: nobody reads the sign sixty times a second. */
  private glance = 0;
  private megaphone: unknown = null;
  /** `pocket` = null: it is about a place. `hand` is where the hand was told to go, `off` how far beside the mark it is all the time. */
  private stroke: { pocket: number | null; hand: Spot | null; off: Spot; at: number; until: number; speed: number; told: number } | null = null;
  /** What the eye has seen of the pocket: it takes a moment to get to the hand. */
  private seenAt: (Spot & { r: number; time: number })[] = [];
  /** Strokes since the last shove. */
  private strokes = 0;
  /** Bars since the conductors had something to do. */
  private quiet = 0;
  private dream: number;

  constructor(readonly name: string, private readonly habits: Habits, seed: number) {
    this.dice = new Rng(`${name} ${seed}`);
    this.dream = this.between(0.5, 1.5) * habits.wander.every;
  }

  think(see: Sight): Command | null {
    const { state, bus } = see;
    const { habits: h, dice } = this;
    const now = state.time;
    const deep = see.inside?.depth ?? 0;
    if (deep !== this.deep) {
      [this.deep, this.goal, this.stroke, this.cord, this.alarm, this.up, this.forced, this.pull] = [deep, null, null, null, null, 0, false, null];
      this.pause(now, h.dive?.turns ?? h.look);
    }
    if (bus.scream !== null) {
      // A parcel is on its way: in a moment there will be room.
      if (h.minds && (see.city ? see.city.folding : (below(see)?.folding ?? null) !== null)) return null;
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
      this.pause(now, h.look);
    }
    if (bus.trip !== this.load) {
      this.load = bus.trip;
      // Where whole houses go in, whoever is careful leaves a little earlier.
      this.nerve = dice.normal(...h.nerve) - (see.city && h.careful ? 0.07 : 0);
      this.bold = h.careful ? 1.15 : 1;
      this.tight = h.dive ? dice.normal(h.dive.tight, h.dive.sure) : 9;
      this.goal = this.pull = null;
      if (deep > 0) this.ready = Math.max(this.ready, now + 0.3 * this.between(...h.look));
    }
    const heard = this.listen(see);
    if (heard !== undefined) return heard;
    if (h.minds && (now >= this.glance || this.hint.hold !== undefined)) {
      this.glance = now + 0.05;
      this.hint = respond(see);
    }
    this.knack = h.tricks === null ? {} : knack(see);
    this.rule = deep === 0 ? this.study(see) : {};
    if (this.stroke) return this.knead(see);
    if (bus.hand) return this.press(see);
    // Somebody else has got the last one in.
    if (see.city && bus.queue.length === 0) this.goal = null;
    if (now < this.ready) return null;
    if (now > this.dream) {
      this.dream = now + this.between(0.5, 1.5) * h.wander.every;
      this.pause(now, h.wander.long);
      return null;
    }
    const buy = deep > 0 ? undefined : this.shop(see);
    if (buy !== undefined) return buy;
    const trick = this.goal ? undefined : this.tricks(see);
    if (trick !== undefined) return trick;
    if (h.dive && !this.goal && !(this.knack.short && deep === 0) && (!see.city || h.learns)) {
      const compass = { ...h.dive, tight: this.tight };
      if (goesIn(see, compass, this.sky)) return this.done(now, { type: 'dive', to: deep + 1 });
      if (!h.dive.stays && (comesOut(see, compass, this.sky) || (this.forced && bus.phase !== 'board'))) return this.done(now, { type: 'dive', to: deep - 1 });
    }
    if (see.city && see.city.choosing !== null) {
      // Points at whatever looks nice; or clicks the map away.
      const open = see.city.map.filter((p) => p.state === 'open');
      return this.done(now, h.minds ? { type: 'go', district: dice.pick(open).id } : { type: 'rush' });
    }
    if (bus.phase !== 'board' || this.hint.off) return null;
    if (this.hint.first) return this.done(now, this.hint.first);
    if (this.rule.first && !this.goal) {
      this.ready = now + 0.3 * this.between(...h.rest);
      return this.rule.first;
    }
    if (h.idle && see.belly && deep === 0) return this.watchOthers(see);
    if (!this.goal) {
      if (!this.rule.stay && see.mayPullAway && (this.hint.leave || this.rule.full || this.enough(see) || this.knack.both || bus.queue.length === 0)) {
        // It is not the people, it is the air: then rather once more into the dough.
        const air = see.belly?.air ?? 0;
        const more = h.dough && this.strokes < 4 && air > (this.hint.flat ? 0.006 : this.hint.leave ? 1 : h.dough.last);
        if (!more) return this.leave(see);
        return this.reachIn(see, 3) ?? null;
      }
      if (this.rule.off || bus.queue.length === 0) return h.dough ? (this.reachIn(see, 1.5) ?? null) : null;
      this.goal = this.plan(see);
    }
    if (this.rule.place !== undefined || this.rule.tap !== undefined) {
      // Air first, if there is much of it: once the hand is on the giant it stays there.
      const first = h.dough && see.belly!.air > 2 * h.dough.last ? this.reachIn(see, 2) : undefined;
      if (first === undefined) return this.reach(see);
      this.goal = null;
      return first;
    }
    const free = this.left(see) - (h.ear === 'music' ? 0.75 : 0);
    if (h.dough && (free > 0.5 || h.ear === 'none')) {
      const c = this.reachIn(see, h.ear === 'none' ? 1 : free);
      if (c !== undefined) return c;
    }
    // Nobody leans on a crowded door for the whole of a breath.
    return (h.ear === 'music' || this.hint.most) && this.left(see) > (this.hint.most ?? 0.8 + (this.hint.least ?? 0)) ? null : this.reach(see);
  }

  // The bus around the one that they are at

  /** One hears it scream, and now and then one looks up. undefined = nothing to be done about it. */
  private listen(see: Sight): Command | null | undefined {
    const { habits: h, dice } = this;
    const around = here(see);
    if (!around || !h.dive) return undefined;
    const now = see.state.time;
    // Two levels down it is the street outside that they worry about.
    const { sky } = see.inside!.buses.slice(0, this.deep).reduce((a, b) => (b.sky > a.sky ? b : a));
    if (sky >= 1) this.alarm ??= now + Math.max(0.3, 1.4 * dice.normal(...h.startled));
    else this.alarm = null;
    if (now >= this.up) [this.up, this.sky] = [now + this.between(...h.dive.looks), sky + dice.normal(0, h.eye)];
    if ((this.alarm === null || now < this.alarm) && this.sky < h.dive.fear) return undefined;
    // From down there one cannot do much for it.
    if (this.deep > 1 && around.sky < sky) return { type: 'dive', to: 1 };
    // Whatever is in goes now: that makes room. If nobody is, it has to be done out there.
    if (see.mayPullAway) {
      this.forced = true;
      return this.done(now, { type: 'pullAway' });
    }
    if (this.alarm === null || now < this.alarm || around.folding !== null || h.dive.stays) return undefined;
    return { type: 'dive', to: this.deep - 1 };
  }

  // The tricks

  /** Is it worth the trouble? Asked once for each. */
  private would(what: string): boolean {
    if (this.bother.what !== what) this.bother = { what, yes: this.dice.chance(this.habits.tricks ?? 0) };
    return this.bother.yes;
  }

  /** undefined = nothing to be done with them now. */
  private tricks(see: Sight): Command | null | undefined {
    const { lift, short, late, pack } = this.knack;
    const now = see.state.time;
    if (pack && this.sky < 0.62 && this.would(`rope ${see.bus.place}`)) return this.done(now, { type: 'dive', to: 2 });
    if (lift !== undefined && this.would(`lift ${lift}`)) return this.done(now, { type: 'hoist', parcel: lift });
    if (!short || !this.would(`clock ${see.inside!.clock!.parcel}`)) return undefined;
    if (late && see.mayPullAway) return this.done(now, { type: 'pullAway' });
    if (this.deep > 0 && (see.bus.phase !== 'board' || see.bus.trip.last === null) && see.inside!.guide === null) return this.done(now, { type: 'dive', to: this.deep - 1 });
    return undefined;
  }

  /** It is full enough. In there that may be a matter of two cords. */
  private leave(see: Sight): Command | null {
    const { up, taut } = this.knack;
    const { breath, state } = see;
    const { habits: h, dice } = this;
    if (up && this.would(`rope ${see.bus.place}`)) return this.done(state.time, { type: 'dive', to: 1 });
    if (!taut) return this.done(state.time, { type: 'pullAway' });
    // Whoever has no ear pulls it whenever.
    this.pull ??= { place: h.ear === 'none' ? 0 : breath.bar + (breath.phase < breath.exhale ? 0 : 1) + breath.exhale + BEAT, off: h.ear === 'none' ? 0 : 0.05 + dice.normal(h.late, h.uneven) };
    return breath.bar + breath.phase >= this.pull.place + this.pull.off / breath.period ? this.done(state.time, { type: 'pullAway' }) : null;
  }

  // The door

  /** One more? */
  private enough(see: Sight): boolean {
    const { crowd, sheet, load, fill, unit, effects } = see.live();
    const { last } = see.bus.trip;
    const seems = this.dice.normal(0, this.habits.eye);
    // One hears them: always on the same beat.
    const hic = this.habits.minds && effects.some((x) => x.effect.type === 'hiccup') ? 0.05 : 0;
    // And one feels it when the bus around presses in.
    const walls = this.habits.minds ? (here(see)?.press ?? 0) : 0;
    // A whole team is heavier than one with a bag, and everybody can see that.
    const next = see.city?.giant ? (see.city.rule.stacked ?? 0) : see.bus.queue.slice(0, sheet.hands).reduce((n, p) => n + p.load, 0);
    const heavy = Math.max(unit, this.habits.minds ? next : 0);
    // The best ones feel how heavy it is; the others remember how the last one went.
    const full = pressure((load + heavy) / sheet.room);
    // In a small bus each one counts, and everybody can see that, too.
    const strain = hic + walls + (this.habits.careful ? full + 0.06 * fill * sheet.shock : (this.deep > 0 && this.habits.minds ? full : crowd) + (0.7 * (last?.shock ?? 0) * heavy) / unit);
    return strain + seems >= this.nerve && !this.daring(see);
  }

  /** A milestone is worth a burst, if it can be reached on this trip at all. */
  private daring(see: Sight): boolean {
    const { load, people, sheet } = see.live();
    const missing = (see.goal?.milestone.at ?? Infinity) - people;
    // As much as can be folded in one go is worth it, too: then there is room again.
    const more = see.city?.giant?.more ?? Infinity;
    return this.habits.careful && this.deep === 0 && missing > 0 && pressure((load + Math.min(missing, more)) / sheet.room) < 0.97;
  }

  // The districts

  /** What they make of the rule here. It takes a while, and only trying helps. */
  private study(see: Sight): CityHint {
    const { city, state } = see;
    const { learns } = this.habits;
    if (!city || !learns) return {};
    if (city.district !== this.place.id) this.place = { id: city.district, tried: 0, takes: this.between(...learns), at: state.time };
    if (see.bus.phase === 'board') this.place.tried += Math.min(0.1, state.time - this.place.at);
    this.place.at = state.time;
    return this.place.tried >= this.place.takes ? cityHint(see, this.bold) : {};
  }

  // The dough

  /** Something to press, and so many seconds to do it in? undefined = no. */
  private reachIn(see: Sight, time: number): Command | null | undefined {
    const { habits: h, dice } = this;
    const { dough } = h;
    const { breath, state } = see;
    if (!dough || state.act === 'stop' || this.deep > 0 || this.strokes >= 4) return undefined;
    const belly = see.belly!;
    const target = this.hint.press;
    if (dough.breath && belly.gives < 0.9 && !target) return time > 2 ? null : undefined;
    const p = worst(belly, time > 2.5 ? 0.004 : dough.bother);
    if (!target && (!p || !dice.chance(dough.often))) {
      // Looked, and let it be. Not asked again before the next shove.
      this.strokes = 9;
      return undefined;
    }
    const sees = Math.max(0.12, dice.normal(...dough.sees));
    // Whoever feels the breath is out of the dough before they let go again.
    const good = dough.breath ? Math.max(0, (breath.exhale - breath.phase) * breath.period) : 1.2;
    const until = state.time + Math.min(time, good, 1.6);
    if (until - state.time - sees < 0.25) return time > 2 ? null : undefined;
    const off = { x: dice.normal(0, dough.aim) / 2.4, y: dice.normal(0, dough.aim) };
    this.stroke = { pocket: target ? null : p!.id, hand: null, off, at: state.time + sees, until, speed: this.between(...dough.speed), told: 0 };
    this.seenAt = [];
    this.strokes++;
    return null;
  }

  private knead(see: Sight): Command | null {
    const s = this.stroke!;
    const { belly, state: { time: now } } = see;
    const p = belly?.pockets.find((q) => q.id === s.pocket);
    const { press } = this.hint;
    if (p) this.seenAt.push({ x: p.x, y: p.y, r: p.r, time: now });
    if (now < s.at) return null;
    // It is out, or has flown on.
    if (s.pocket === null ? !press : !p) s.until = Math.min(s.until, now + 0.13);
    if (now >= s.until || see.bus.phase !== 'board') {
      this.stroke = null;
      if (!see.belly?.hand) return null;
      this.ready = now + this.between(...this.habits.rest) * 0.5;
      return { type: 'lift' };
    }
    while (this.seenAt.length > 1 && this.seenAt[1]!.time <= now - 0.14) this.seenAt.shift();
    const [seen] = this.seenAt;
    const mark = s.pocket === null ? press : seen && behind(seen, belly!.vents);
    const to = mark ? { x: clip(mark.x + s.off.x), y: clip(mark.y + s.off.y) } : s.hand;
    if (!to) return null;
    s.hand = s.hand ? towards(s.hand, to, s.speed * (now - s.told)) : to;
    s.told = now;
    return { type: 'knead', ...s.hand };
  }

  /** Lets the conductors shove, looks after the air, and leaves when they have nothing left to do. */
  private watchOthers(see: Sight): Command | null {
    const { belly, state } = see;
    if (belly!.crew.some((c) => c.inBars !== null)) this.quiet = state.time;
    const c = this.reachIn(see, 3);
    if (c !== undefined) return c;
    this.strokes = 0;
    const nothing = state.time - this.quiet > 1.5;
    if (see.mayPullAway && (nothing || this.enough(see))) return this.done(state.time, { type: 'pullAway' });
    // The driver does not leave before somebody was shoved in, and the conductors have been told to wait. Then it has to be done.
    if (!nothing || see.bus.phase !== 'board') return null;
    this.goal = this.plan(see);
    return this.reach(see);
  }

  private reach(see: Sight): Command {
    this.strokes = 0;
    const { bus } = see;
    const { habits: h, dice } = this;
    const liked = h.picks === 'first' ? undefined : h.picks === 'best' ? favourite(see) : dice.chance(0.4) ? dice.pick(bus.queue.slice(0, see.live().sheet.reach)).id : undefined;
    const person = this.hint.person ?? (liked === this.hint.not ? undefined : liked);
    let opening: string | undefined;
    const { avoid } = this.hint;
    if (avoid !== undefined || dice.chance(h.roam)) {
      const { openings } = see.live();
      const free = openings.filter((o) => o !== avoid);
      opening = free.reduce((a, b) => (see.tight(b) < see.tight(a) - 0.05 ? b : a), free[0]);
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
    // Not that much of it. Once more, with less.
    if (hand.opening === null) return this.done(now, { type: 'endShove' });
    this.goal ??= this.plan(see);
    const shout = this.shout(see);
    if (shout) return shout;
    if (this.left(see) > 0 || bus.phase !== 'board') return null;
    if (h.careful && !this.daring(see) && see.risk + dice.normal(0, h.eye) >= 0.985) {
      // The next one here would be too big. With three quarters of the room taken it is time to go rather than to wait for a small one.
      if (this.rule.place !== undefined && see.mayPullAway && see.live().fill > 0.7) return this.done(now, { type: 'pullAway' });
      if (this.rule.place !== undefined && this.bold >= 1 && !this.enough(see)) {
        [this.bold, this.goal] = [0.7, null];
        return { type: 'aim', opening: null };
      }
      // Too tight for now. Is it ever going to be better?
      if (hand.held > 2 * breath.period || this.enough(see)) return see.mayPullAway ? this.done(now, { type: 'pullAway' }) : { type: 'endShove' };
      this.goal = { place: this.rule.place ?? breath.bar + 1 + breath.exhale + BEAT, off: dice.normal(h.late, h.uneven) };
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
    if (h.ear === 'none' && this.rule.place === undefined && this.rule.tap === undefined || (!see.city && see.live().crowd < h.hasty)) return { at: state.time + soonest - 0.2 + this.between(...h.press) };
    if (this.rule.tap !== undefined) return { at: state.time + soonest - least + this.rule.tap + this.between(0, 0.06) };
    const off = dice.normal(h.late, h.uneven);
    if (this.rule.place !== undefined) return { place: this.rule.place, off };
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
    if (this.habits.ear === 'none' || this.hint.single || this.megaphone === bus.trip || live.call(see).crowd < 0.45) return null;
    if (bus.hand!.held < 0.25 || breath.phase > 0.45 || breath.phase < 0.05) return null;
    const tool = live.call(see).effects.find((x) => x.effect.type === 'shout');
    if (!tool) return null;
    this.megaphone = bus.trip;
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
