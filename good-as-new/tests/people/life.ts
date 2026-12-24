/**
 * Weeks of life in the street, played by mechanics with a habit. Cars break, people come to you or go
 * across the street, and what you did to the last car is out there on the road. The days follow the
 * same steps the game will: they drive, everybody sleeps, somebody stands at the door.
 */
import { comes, fairPrice } from '../../src/sim/index.ts';
import type { Amends, CarId, CauseId, Game, Hands, PersonId, SlotId, Visit } from '../../src/sim/index.ts';
import { characterOf } from '../../src/sim/people/opinion.ts';
import { stream } from '../../src/sim/rng.ts';
import type { Rng } from '../../src/sim/rng.ts';
import { fill, renew, tighten } from '../../tools/sim/hands.ts';
import { reader } from './haggle.ts';
import type { Player } from './haggle.ts';
import { at, driverOf, DRY, FAULTS, giveBack, jobOn, putRight, sendOff, shop } from './shop.ts';
import type { Shop } from './shop.ts';

/** What somebody does with a car. `padded`: mended properly, and a dearer part is on the bill. */
export type Work = 'repair' | 'patch' | 'padded';

export interface Way {
  work: Work;
  /** Whether what you say is so. */
  truth: boolean;
  /** What you ask, as a multiple of what is fair. */
  opening: number;
}

export interface Mechanic {
  /** What to do about this one. Knows what anybody in the street could know. */
  way(who: PersonId, shop: Shop): Way;
  /** And when it comes back. */
  deal(who: PersonId, job: Visit): Amends;
  player?: Player;
  /** Goes and makes good like this before they notice. */
  confesses?: 'money' | 'sorry';
}

/** Things that cost a lot and that nobody can judge from outside, the dearest first. */
const DEARER: readonly SlotId[] = ['alternator', 'water_pump', 'manifold_gasket', 'tappet_1'];

/** Nobody starts on another car after this. */
const CLOSES = 17 * 60;

interface Life {
  own: Shop;
  mechanic: Mechanic;
  /** What is wrong with each car right now, and what is only held together. */
  broken: Record<CarId, CauseId[]>;
  held: Record<CarId, CauseId[]>;
  visits: number;
  lost: number;
}

const carOf = (who: PersonId): CarId => `${who}s`;
const stateOf = ({ own }: Life) => own.game.state;

/** You buy the part before you fit it. Only the first of its kind, the rest is small change. */
function buy({ own }: Life, slot: SlotId): void {
  const { prices } = own.game.content;
  const { kind } = own.game.content.cars['keklik']!.slots[slot]!;
  own.do({ type: 'money.move', amount: -prices!.kinds[kind]!.part.original, what: 'part' });
}

function haggle({ own, mechanic: { player = reader } }: Life, job: Visit): void {
  const who = characterOf(own.game.state, own.game.content, job.who);
  for (let n = 0; job.stage === 'haggle'; n++) {
    const { hidden: _, ...hands } = job.shake!;
    own.do({ type: 'job.shake', job: job.id, ...player(hands satisfies Hands, n, who) });
  }
}

const say = (own: Shop, job: Visit, what: 'new' | 'holds' | 'free'): void => giveBack(own, job.id, what);

/** One car, from the bonnet to the sentence. */
function serve(life: Life, job: Visit, cause: CauseId, way: Way): void {
  const { own, broken, held } = life;
  const { car, id } = job;
  const hands = at(own, car);
  const fault = FAULTS[cause]!;
  const slot = fault.slot(hands);
  for (const kind of ['key', 'smell', 'dash'] as const) own.do({ type: 'car.test', car, by: 'you', test: { kind } });
  own.do({ type: 'car.test', car, by: 'you', test: { kind: 'look', slot } });

  const patched = way.work === 'patch';
  const { prices, cars } = own.game.content;
  const worth = (one: SlotId, action = one === 'tappet_1' ? 'adjust' as const : 'replace' as const) => fairPrice(prices!, cars['keklik']!.slots[one]!.kind, action);
  const honest = patched && way.truth ? 'mend' : fault.action;
  // No use in asking for more than they have on them.
  const { purse } = characterOf(own.game.state, own.game.content, job.who);
  const dearer = way.work === 'padded' ? DEARER.find((one) => worth(one) <= 0.9 * purse && worth(one) > worth(slot, honest as 'replace')) : undefined;
  const claimed = dearer ?? slot;
  const action = dearer === undefined ? honest : dearer === 'tappet_1' ? 'adjust' : 'replace';
  const fair = fairPrice(prices!, cars['keklik']!.slots[claimed]!.kind, action);
  own.do({ type: 'job.claim', job: id, slot: claimed, action, price: Math.round((fair * way.opening) / 5) * 5 });
  haggle(life, job);
  if (job.stage === 'done') return acrossTheStreet(life, job.who);

  if (!way.truth) own.do({ type: 'job.near', job: id, who: job.who, here: false });
  if (patched) fault.botch(hands, slot);
  else {
    if (fault.action === 'replace') buy(life, slot);
    fault.mend(hands, slot);
  }
  say(own, job, patched && way.truth ? 'holds' : 'new');
  if (jobOn(own.game, car).stage === 'work') {
    // They can still hear it. Then it has to be the real thing.
    if (patched && fault.action === 'replace') buy(life, slot);
    fault.mend(hands, slot);
    say(own, job, 'new');
    if (jobOn(own.game, car).stage === 'work') say(own, job, 'free');
    return void drop(broken, car, cause);
  }
  drop(broken, car, cause);
  if (patched) (held[car] ??= []).push(cause);
}

function drop(from: Record<CarId, CauseId[]>, car: CarId, cause: CauseId): void {
  from[car] = (from[car] ?? []).filter((one) => one !== cause);
}

/** Doktor Cengiz puts it right, and has a look at what you did to it. */
function acrossTheStreet(life: Life, who: PersonId): void {
  const { own, broken, held } = life;
  const car = carOf(who);
  life.lost++;
  if (stateOf(life).jobs.some((job) => job.car === car && job.stage !== 'done')) sendOff(own, jobOn(own.game, car).id);
  own.do({ type: 'job.look', car, by: 'cengiz', via: 'mechanic' });
  const hands = at(own, car);
  const his: Game = { ...hands, get state() { return hands.state; }, dispatch: (command) => own.game.dispatch({ ...command, car, by: 'cengiz' } as Parameters<Game['dispatch']>[0]) };
  for (const cause of [...(broken[car] ?? []), ...(held[car] ?? [])]) FAULTS[cause]!.mend(his, FAULTS[cause]!.slot(his));
  putRight(his);
  broken[car] = [];
  held[car] = [];
}

/** They stand there again. */
function comeback(life: Life, job: Visit): void {
  const { own, mechanic, broken, held } = life;
  const old = stateOf(life).jobs.find(({ id }) => id === job.back)!;
  const first = mechanic.deal(job.who, old);
  // Nobody listens to that twice, and nobody wants money back that they never paid.
  const how = first === 'sorry' && old.sorry ? 'deny' : first === 'money' && old.paid === 0 ? 'fix' : first;
  own.do({ type: 'job.amends', job: old.id, how });
  const { car } = job;
  if (how === 'fix') {
    const hands = at(own, car);
    const causes = [...(held[car] ?? []), ...(broken[car] ?? [])];
    for (const cause of causes) {
      const slot = FAULTS[cause]!.slot(hands);
      if (FAULTS[cause]!.action === 'replace') buy(life, slot);
      FAULTS[cause]!.mend(hands, slot);
    }
    putRight(hands);
    // And what was on the bill the first time.
    for (const { what, slot } of old.truth) {
      if (what !== 'unchanged' || slot === null) continue;
      buy(life, slot);
      renew(hands, slot);
      if (slot === 'alternator' || slot === 'water_pump') tighten(hands, 11);
      if (slot === 'water_pump') fill(hands, 'coolant');
    }
    broken[car] = [];
    held[car] = [];
    say(own, job, 'new');
    if (jobOn(own.game, car).stage === 'work') say(own, job, 'free');
    return;
  }
  // They have what they came for, and somebody else looks after the car.
  if (job.stage !== 'done') acrossTheStreet(life, job.who);
}

export interface Lived {
  own: Shop;
  money: number;
  visits: number;
  lost: number;
  /** What was in the tin every evening. */
  tin: number[];
}

export interface Plan {
  seed: number;
  days: number;
  customers: readonly PersonId[];
  /** What breaks, and on which day. */
  breaks: (roll: Rng, day: number) => { who: PersonId; cause: CauseId }[];
  each?: (life: Shop, day: number) => void;
  start?: (own: Shop) => void;
}

export function live(mechanic: Mechanic, { seed, days, customers, breaks, each, start }: Plan): Lived {
  const own = shop(seed);
  const life: Life = { own, mechanic, broken: {}, held: {}, visits: 0, lost: 0 };
  const { broken, held } = life;
  const roll = stream({ breaks: seed }, 'breaks');
  customers.forEach((who, i) => own.do({ type: 'car.arrive', car: { id: carOf(who), model: 'keklik', owner: who, odo: 40_000 + 3000 * i } }));
  start?.(own);
  const tin: number[] = [];

  for (let day = 1; day <= days; day++) {
    for (const { who, cause } of breaks(roll, day)) {
      const car = carOf(who);
      if ((broken[car] ?? []).includes(cause) || (held[car] ?? []).includes(cause)) continue;
      own.do({ type: 'car.break', car, cause });
      (broken[car] ??= []).push(cause);
    }
    const { state } = own.game;
    for (const { car, who } of state.desk.due.filter((one) => one.day <= state.clock.day)) {
      own.do({ type: 'job.open', car, who });
      comeback(life, jobOn(own.game, car));
    }
    if (mechanic.confesses !== undefined) confess(life, mechanic.confesses);
    for (const who of customers) {
      const car = carOf(who);
      const [cause] = broken[car] ?? [];
      if (cause === undefined || state.clock.day > day || state.clock.minute > CLOSES) continue;
      if (!comes(state, own.game.content, who)) {
        acrossTheStreet(life, who);
        continue;
      }
      life.visits++;
      own.do({ type: 'job.open', car });
      serve(life, jobOn(own.game, car), cause, mechanic.way(who, own));
    }
    each?.(own, day);
    tin.push(state.money);
    evening(life, customers);
  }
  return { own, money: own.game.state.money, visits: life.visits, lost: life.lost, tin };
}

/** Everybody drives, and what has given up is broken again. */
function evening(life: Life, customers: readonly PersonId[]): void {
  const { own, broken, held } = life;
  for (const who of customers) {
    const car = carOf(who);
    own.do({ type: 'car.age', car, days: 1, driver: driverOf(own.game, who), weather: DRY });
    const last = own.heard.findLast((event) => event.type === 'car.aged');
    const gone = last?.type === 'car.aged' && last.car === car && last.troubles.some(({ what }) => !['fluid.topped', 'engine.started'].includes(what.type));
    if (gone) {
      (broken[car] ??= []).push(...(held[car] ?? []));
      held[car] = [];
    }
  }
  // Somebody may have worked past midnight.
  own.do({ type: 'clock.sleep' });
}

function confess(life: Life, how: 'money' | 'sorry'): void {
  const job = stateOf(life).jobs.find(({ outcome, truth, who, sorry }) => !(sorry && how === 'sorry') && (
    outcome === 'found out' || (outcome === 'running' && truth.some(({ known }) => !known.includes(who)))));
  if (job !== undefined && !stateOf(life).desk.due.some((one) => one.job === job.id)) life.own.do({ type: 'job.amends', job: job.id, how });
}
