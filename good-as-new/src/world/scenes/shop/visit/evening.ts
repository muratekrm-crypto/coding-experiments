/**
 * Between two cars and between two days. Nobody has to wait: whoever can't go on with a car pulls at the chain and
 * finds the next one standing in the gate, and when nobody else comes, that was the day. Then the leaves of the
 * calendar go by, and it is morning. The tin and the calendar are where they are, and open when you go to them.
 */
import type { GameEvent } from '../../../../sim/index.ts';
import type { DateOf } from '../../../../sim/day/types.ts';
import { dateOf } from '../../../../sim/day/calendar.ts';
import type { Leaf } from '../../../../ui/papers/calendar.ts';
import { boxOf } from '../../../shop/things.ts';
import type { Shop } from '../../shop.ts';
import type { Papers } from './papers.ts';

/** What `Visiting` lays there for it: one paper at a time, whoever it belongs to. */
type Lays = <T>(is: 'tin' | 'leaves', paper: { readonly answer: Promise<T | null>; close(): void }, then?: (what: T | null) => void) => void;

/** So much of the way of the shutter is a pull and not a hand that slips. */
const PULL = 0.2;
/** Lower than that nobody sees any more what goes by out there. */
const SEES = 0.4;
/** Seconds that nineteen cars take at walking pace, or two gloves on a boot lid. */
const PARADE = 45;
/** Seconds in the dark before the calendar is there, before the next leaf goes by itself, and how long one falls. */
const [DARK, LEAF, FALLS] = [5, 7, 0.35] as const;

/** Seconds one looks at the day it is now, before the calendar is on its nail again. */
const TODAY = 3;

/** Seconds behind the last shutter in which somebody outside may still have something to say. */
const LISTENS = 30;

/** Metres from where you stood when you looked at something on the wall. */
const AWAY = 0.6;

export interface KeptEvening {
  /** What was in the tin when you last looked. */
  readonly saw: number | null;
  /** Seconds that they still take to go past. */
  readonly passing?: number;
}

export class Evening {
  readonly #shop: Shop;
  readonly #papers: Papers;
  readonly #lays: Lays;
  readonly #takeDown: (() => void)[];
  #goal = 0;
  #pulled = 0;
  #saw: number | null = null;
  #passing = 0;
  /** Seconds behind the last shutter. */
  #dark = 0;
  /** Seconds until the next leaf, in the weeks between two days. */
  #next = 0;
  /** You stand before the calendar and only look. Whoever goes on has seen it. */
  #looks: { readonly x: number; readonly z: number; close(): void } | null = null;
  /** The leaf that lies there, and how one tears it off. */
  #leaf: { readonly day: number; tear(): void } | null = null;
  /** The last one has fallen, and what is under it is today. */
  #today: { left: number; close(): void } | null = null;

  constructor(shop: Shop, papers: Papers, lays: Lays) {
    [this.#shop, this.#papers, this.#lays] = [shop, papers, lays];
    // A night at a time, and not all of them in the blink of an eye.
    shop.day.passes = false;
    const { small } = shop.room;
    this.#takeDown = [
      shop.things.add({ name: 'tin', box: boxOf(small.find('take:cash_tin')).expandByScalar(0.03), use: () => this.tin() }),
      shop.things.add({ name: 'calendar', box: boxOf(small.find('calendar')).expandByScalar(0.03), use: () => this.calendar() }),
    ];
  }

  get #days() {
    return this.#shop.game.state.days;
  }

  /** It was the last day there is, the shutter is down, and out there everything has been said. */
  get over(): boolean {
    return this.#days.stage === 'over' && this.#dark > LISTENS;
  }

  /** The story has no more to tell. */
  curtain(): void {
    this.#dark = Infinity;
  }

  #leafOf(day: number): Leaf {
    const { day: date, month, weekday }: DateOf = dateOf(this.#shop.game.content.plan!, day);
    return { day, date, month: month - 1, weekday };
  }

  /** What there is, and what there was when you last looked. */
  tin(): void {
    const { money } = this.#shop.game.state;
    const { shut, close } = this.#papers.tin({ money, ...(this.#saw !== null && { before: this.#saw }) });
    this.#saw = money;
    this.#lays('tin', { answer: shut.then(() => null), close });
  }

  calendar(): void {
    if (this.#days.stage === 'gap') return this.#leaves();
    if (this.#looks !== null) return this.#looks.close();
    const { close } = this.#papers.calendar.show(this.#leafOf(this.#shop.game.state.clock.day));
    let away!: () => void;
    const answer = new Promise<null>((done) => { away = () => done(null); });
    const { x, z } = this.#shop.player.rig.eye;
    this.#looks = { x, z, close: away };
    this.#lays('leaves', { answer: answer.then(() => (close(), null)), close: () => {
      this.#looks = null;
      close();
    } }, () => { this.#looks = null; });
  }

  /** Today, and tomorrow under it. Whoever tears it off has slept. */
  #leaves(): void {
    const { day } = this.#shop.game.state.clock;
    const { torn, tear, close } = this.#papers.calendar.show(this.#leafOf(day), this.#leafOf(day + 1));
    this.#lays('leaves', { answer: torn.then((yes) => yes || null), close: () => {
      this.#leaf = null;
      close();
    } }, (yes) => {
      this.#leaf = null;
      // The rules may have been quicker, and then the leaf has only followed.
      if (yes === true && this.#days.stage === 'gap' && this.#shop.game.state.clock.day === day) this.#shop.game.dispatch({ type: 'day.pass' });
      this.#next = yes === true ? FALLS : LEAF;
      if (yes === true && this.#days.stage !== 'gap') this.#today = { left: TODAY, close };
    });
    this.#leaf = { day, tear };
    this.#next = LEAF;
  }

  hear(event: GameEvent): void {
    const { chain } = this.#shop;
    switch (event.type) {
      // The tin is heavy. Whoever has begun it has begun it, and it comes down by itself.
      case 'day.closed':
        chain.pull(-1);
        this.#goal = chain.goal;
        this.#next = DARK;
        return;
      // It has been announced, and nobody goes by a shutter that is down.
      case 'convoy.passed':
        if (this.#days.stage !== 'open') return;
        this.#passing = PARADE;
        this.#up();
        return;
      // It is light outside, and somebody stands before it.
      case 'day.began':
        if (event.number > 1) this.#up();
        else this.#goal = chain.goal;
    }
  }

  #up(): void {
    const { chain } = this.#shop;
    chain.pull(1);
    this.#goal = chain.goal;
  }

  step(dt: number): void {
    const { goal } = this.#shop.chain;
    this.#pulled = goal < this.#goal ? this.#pulled + this.#goal - goal : goal > this.#goal ? 0 : this.#pulled;
    this.#goal = goal;
    const { stage } = this.#days;
    if (stage === 'open' && this.#pulled > PULL) this.#nobodyWaits();
    this.#passing = Math.max(0, this.#passing - dt);
    if (stage === 'open' && goal < SEES && (this.#days.convoy?.past === null || this.#passing > 0)) this.#up();
    const { eye } = this.#shop.player.rig;
    if (this.#looks !== null && Math.hypot(eye.x - this.#looks.x, eye.z - this.#looks.z) > AWAY) this.#looks.close();
    const today = this.#today;
    if (today !== null && ((today.left -= dt) <= 0 || stage === 'open')) {
      this.#today = null;
      today.close();
    }
    this.#dark = stage === 'over' ? this.#dark + dt : 0;
    if (stage === 'gap') this.#passes(dt);
    else if (this.#leaf !== null) this.#leaf.tear();
  }

  /** Whoever is expected comes now, and not at noon. With no car in the shop they do that anyway. */
  #nobodyWaits(): void {
    this.#pulled = 0;
    const { game, day } = this.#shop;
    const { callers } = game.state.days;
    const busy = callers.some((one) => one.stage === 'door' || one.stage === 'stool') || day.kept.coming.length > 0
      || game.state.jobs.some(({ stage, near }) => stage !== 'done' && near.length > 0);
    if (!busy && callers.some((one) => one.stage === 'expected')) game.dispatch({ type: 'day.rest' });
  }

  /** The weeks. Whoever doesn't lift a finger lives through them all the same. */
  #passes(dt: number): void {
    const { day } = this.#shop.game.state.clock;
    if (this.#leaf !== null && this.#leaf.day !== day) return this.#leaf.tear();
    if ((this.#next -= dt) > 0) return;
    if (this.#leaf === null) this.#leaves();
    else this.#leaf.tear();
  }

  keep(): KeptEvening {
    return { saw: this.#saw, passing: this.#passing };
  }

  stand({ saw = null, passing = 0 }: Partial<KeptEvening> = {}): void {
    this.#today?.close();
    this.#passing = passing;
    [this.#saw, this.#pulled, this.#next, this.#leaf, this.#today, this.#looks, this.#goal] = [saw, 0, FALLS, null, null, null, this.#shop.chain.goal];
  }

  stop(): void {
    for (const down of this.#takeDown) down();
  }
}
