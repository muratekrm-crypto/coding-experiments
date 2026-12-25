/**
 * What the day asks of the set. The rules say who comes, when, and how; here they get a car that drives
 * in, somebody who speaks to them, and a way home. There is one owner for the day, and
 * that is this.
 *
 * As long as nobody has a face, whoever has come is greeted as soon as their car stands in the bay,
 * and has it back when somebody gives it to them (`give`). Whoever builds the people takes `greets`
 * away and does both by word of mouth.
 */
import { loadGame } from '../../../sim/index.ts';
import type { CarId, Comes, Game, GameEvent } from '../../../sim/index.ts';
import type { Cars } from './cars.ts';
import type { Stand } from './traffic.ts';

/** Seconds from the news that somebody comes until they turn into the street, and from a handshake until they drive off. */
const COMES = 2.5;
const LEAVES = 2.2;
/** The shutter has to be so far up before a day begins. */
const OPEN = 0.6;
/** Nobody shuts before six by mistake, or before five if somebody's car stays the night. */
const [EVENING, LATE] = [18 * 60, 17 * 60] as const;

interface Soon {
  readonly car: CarId;
  readonly how: Comes;
  left: number;
}

export interface DayKit {
  readonly cars: Cars;
  game(): Game;
  /** The shutter: how far up it is, 0 to 1. */
  open(): number;
}

/** What a save says about it. */
export interface KeptDay {
  readonly coming: readonly Soon[];
  readonly leaving: readonly Soon[];
}

/** Whose cars come today, or tomorrow if today is over, in their order. One begins the day on a copy and has a look. */
export function coming(game: Game): CarId[] {
  const copy = loadGame(game.content, game.save());
  if (copy.state.days.stage === 'gap') copy.dispatch({ type: 'day.pass' });
  if (copy.state.days.stage === 'shut') copy.dispatch({ type: 'day.begin' });
  return copy.state.days.callers.filter(({ stage, how }) => stage === 'expected' && how !== 'foot').sort((a, b) => a.at - b.at).map(({ car }) => car);
}

export class Day {
  /** Whoever stands in the bay is spoken to at once. */
  greets = true;
  /** The weeks between two days go by in one night. Whoever has a calendar for them takes that away. */
  passes = true;
  readonly #kit: DayKit;
  #coming: Soon[] = [];
  #leaving: Soon[] = [];

  constructor(kit: DayKit) {
    this.#kit = kit;
  }

  get kept(): KeptDay {
    return { coming: this.#coming, leaving: this.#leaving };
  }

  set kept({ coming, leaving }: KeptDay) {
    [this.#coming, this.#leaving] = [coming, leaving].map((all) => all.map((one) => ({ ...one }))) as [Soon[], Soon[]];
  }

  /** The visit that has to do with this car, if there is one. */
  #visit(car: CarId) {
    return this.#kit.game().state.days.callers.findLast((one) => one.car === car && one.stage !== 'gone' && one.stage !== 'expected');
  }

  hear(event: GameEvent): void {
    switch (event.type) {
      case 'day.arrives':
        if (event.how === 'foot') return this.#greet(event.car);
        if (event.how !== 'here') this.comes(event.car, event.how, COMES);
        return;
      case 'day.gone': return this.#goes(event.car);
      case 'day.stays': if (!event.here) this.#goes(event.car); return;
      case 'job.handed': case 'job.left': {
        const { car } = this.#kit.game().state.jobs.find(({ id }) => id === event.job)!;
        return this.#goes(car);
      }
    }
  }

  /** Turns in by the arch in so many seconds, or as soon as there is room and their car looks like theirs. */
  comes(car: CarId, how: Comes, left = 0): void {
    if (!this.#coming.some((one) => one.car === car)) this.#coming.push({ car, how, left });
  }

  #goes(car: CarId): void {
    this.#coming = this.#coming.filter((one) => one.car !== car);
    if (this.#kit.cars.get(car) !== null) this.#leaving.push({ car, how: 'wheels', left: LEAVES });
  }

  /** A car has come to stand. */
  stands(car: CarId, spot: Stand): void {
    const visit = this.#visit(car);
    if (visit === undefined) return;
    if (spot === 'bay') this.#greet(car);
    else if (visit.stage === 'door') this.#kit.game().dispatch({ type: 'day.wait', visit: visit.id });
  }

  #greet(car: CarId): void {
    const visit = this.#visit(car);
    if (this.greets && visit !== undefined && visit.stage !== 'in') this.#kit.game().dispatch({ type: 'day.greet', visit: visit.id });
  }

  /** "It's done." They pay what they owe, take the key, and go. False if they don't: something is still off, or still asked. */
  give(car: CarId): boolean {
    const game = this.#kit.game();
    const job = game.state.jobs.findLast((one) => one.car === car && one.stage !== 'done');
    if (job === undefined) {
      this.#goes(car);
      return true;
    }
    game.dispatch({ type: 'job.hand', job: job.id, say: 'free' });
    return job.stage === 'done';
  }

  step(dt: number): void {
    const { cars, open } = this.#kit;
    const game = this.#kit.game();
    const { days } = game.state;
    if (this.passes && days.stage === 'gap') game.dispatch({ type: 'day.pass' });
    if (days.stage === 'shut' && open() > OPEN) game.dispatch({ type: 'day.begin' });
    for (const one of this.#leaving) one.left -= dt;
    for (const { car, left } of this.#leaving) if (left <= 0) cars.leave(car);
    this.#leaving = this.#leaving.filter(({ left }) => left > 0);
    for (const one of this.#coming) one.left -= dt;
    const [next] = this.#coming;
    // From the first news on: until they turn into the street, their car has time to become theirs.
    const ready = next !== undefined && cars.ready(next.car);
    if (ready && next.left <= 0 && cars.open) {
      this.#coming.shift();
      cars.arrive(next.car, next.how);
    }
    if (open() === 0) this.#ends(game);
  }

  /** Whoever is still in here has left you the key, and nobody else is waited for. */
  #onlyStays({ state: { days, jobs } }: Game): boolean {
    return days.callers.every(({ stage, stays, job }) => stage === 'gone' || (stage === 'in' && (stays === true || jobs.find(({ id }) => id === job)?.stage === 'done')));
  }

  /** The shutter is down. If nobody else is coming, or it is six, that was the day. */
  #ends(game: Game): void {
    const { days, clock, jobs } = game.state;
    const { cars } = this.#kit;
    if (days.stage !== 'open' || !(days.quiet || clock.minute >= (this.#onlyStays(game) ? LATE : EVENING))) return;
    if (jobs.some(({ stage }) => stage === 'haggle') || cars.all.some(({ spot }) => spot === 'way')) return;
    game.dispatch({ type: 'day.end' });
    this.#coming = [];
    this.#leaving = [];
    // What doesn't stay the night has gone while it was dark.
    for (const { id } of cars.all) if (days.cars[id]?.here !== true) cars.take(id);
    cars.expect(coming(game));
  }
}
