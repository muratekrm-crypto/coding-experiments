/** A short calendar to try one rule on, and somebody who does nothing unless told to. */
import { demirkuyu } from '../../src/content/people/index.ts';
import { createGame, loadGame } from '../../src/sim/index.ts';
import type { Action, Caller, Content, GameEvent, Plan, PlannedDay, PlannedVisit, SlotId, Visit } from '../../src/sim/index.ts';
import { reader } from '../people/haggle.ts';
import { FAULTS, at, jobOn, shop } from '../people/shop.ts';
import type { Shop } from '../people/shop.ts';
import { characterOf } from '../../src/sim/people/opinion.ts';

const plan = demirkuyu.plan;

export const visit = (who: string | null, car: string | null, more: Partial<PlannedVisit> = {}): PlannedVisit =>
  ({ id: `${who} in ${car} ${more.at ?? ''}`, who, car, at: 'morning', causes: ['plug_fouled'], since: 0, sure: true, ...more });

/** A week of days from Monday on. */
export const week = (...days: (readonly PlannedVisit[] | Partial<PlannedDay>)[]): PlannedDay[] =>
  days.map((one, i) => ({ on: i + 1, room: 3, scenes: [], visits: [], ...('length' in one ? { visits: one } : one) }));

export const calendar = (days: readonly PlannedDay[], more: Partial<Plan> = {}): Content => ({ ...demirkuyu, plan: { ...plan, days, ...more } });

export class Yard {
  own: Shop;

  constructor(days: readonly PlannedDay[], more: Partial<Plan> = {}, seed = 1) {
    this.own = shop(seed, createGame(calendar(days, more), seed));
  }

  /** Closes the game and opens it again. */
  reopen(): void {
    const { game } = this.own;
    this.own = shop(1, loadGame(game.content, game.save()));
  }

  get state() { return this.own.game.state; }
  get days() { return this.state.days; }
  get callers(): Caller[] { return this.days.callers; }
  do: Shop['do'] = (command) => this.own.do(command);

  /** Lets a moment go by. */
  look(): this {
    this.own.game.tick(1 / 60);
    this.own.game.drain();
    return this;
  }

  begin(): this {
    this.do({ type: 'day.begin' });
    return this.look();
  }

  /** Whoever stands there. */
  at(stage: Caller['stage']): Caller | undefined { return this.callers.find((one) => one.stage === stage); }

  greet(): Visit {
    const { id } = this.at('door') ?? this.at('stool')!;
    this.do({ type: 'day.greet', visit: id });
    return this.state.jobs.find((job) => job.id === this.callers.find((one) => one.id === id)!.job)!;
  }

  /** What it costs is settled. If nothing else is said it is a clean plug. */
  agree(job: Visit, price = 60, what: { slot: SlotId; action: Action } = { slot: 'plug_1', action: 'clean' }): void {
    this.do({ type: 'job.claim', job: job.id, ...what, price });
    for (let n = 0; job.stage === 'haggle'; n++) {
      const { hidden: _, ...hands } = job.shake!;
      this.do({ type: 'job.shake', job: job.id, ...reader(hands, n, characterOf(this.state, this.own.game.content, job.who)) });
    }
  }

  /** And they have it back. */
  serve(job: Visit): void {
    if (job.stage === 'talk') this.agree(job);
    if (job.stage !== 'work') return;
    const hands = at(this.own, job.car);
    const { slot, mend } = FAULTS['plug_fouled']!;
    mend(hands, slot(hands));
    this.do({ type: 'job.hand', job: job.id, say: 'new' });
    if (jobOn(this.own.game, job.car).stage === 'work') this.do({ type: 'job.hand', job: job.id, say: 'free' });
  }

  /** The whole day, decently. */
  day(): this {
    this.begin();
    for (let turns = 0; !this.days.quiet; turns++) {
      if (turns > 50) throw new Error('This day never ends');
      if (this.at('door') !== undefined) this.serve(this.greet());
      this.look();
    }
    this.do({ type: 'day.end' });
    return this;
  }

  heard<T extends GameEvent['type']>(type: T): Extract<GameEvent, { type: T }>[] {
    return this.own.heard.filter((event) => event.type === type) as Extract<GameEvent, { type: T }>[];
  }
}

/** Two cars in the shop and a third in the doorway. */
export function full(third: string, car: string): Yard {
  const yard = new Yard(week([visit('hayri', 'cream'), visit('perihan', 'deluxe', { at: 'noon' }), visit(third, car, { at: 'afternoon' })], [])).begin();
  for (let i = 0; i < 2; i++) {
    yard.agree(yard.greet());
    yard.do({ type: 'day.rest' });
    yard.look();
  }
  if (yard.callers.filter(({ stage }) => stage === 'in').length !== 2 || yard.at('door')?.who !== third) throw new Error('The shop isn’t full');
  return yard;
}
