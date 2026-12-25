/**
 * Who is coming today. What you did comes first, then what the road did, then the plan, and a hole is
 * filled by somebody nobody knows. Whoever the plan had meant for this morning and who finds no place
 * comes on another one of the same week, or has never happened.
 */
import type { CarId, CauseId } from '../car/types.ts';
import { blowsOver } from '../job/back.ts';
import type { Due } from '../job/types.ts';
import { clamp, line } from '../num.ts';
import { characterOf, comes, regard, trust } from '../people/opinion.ts';
import type { PersonId } from '../people/types.ts';
import { dateOf, leftOf, skyOf, today, weekOf } from './calendar.ts';
import { breaks, bringIn, COMES, dueOf, garageOf, goAcross, isOpen, whoDrives } from './garage.ts';
import * as rent from './rent.ts';
import { DAYS } from './tune.ts';
import type { Caller, Comes, Here, Passer, PartOfDay, PlannedVisit, Why } from './types.ts';

type Wish = Pick<Caller, 'who' | 'car' | 'why'> & Partial<Pick<Caller, 'how' | 'since' | 'at' | 'plan' | 'from' | 'put' | 'job' | 'stage' | 'corner'>>;

const PARTS: readonly PartOfDay[] = ['morning', 'noon', 'afternoon', 'evening'];

/** What people think of you, all of them together. */
export function meanRegard({ state, content }: Here): number {
  const all = Object.keys(state.people);
  return all.reduce((sum, id) => sum + regard(trust(state, content, id)), 0) / Math.max(1, all.length);
}

/** Some time in the morning, at noon … give or take. */
const about = (game: Here, part: PartOfDay): number => Math.round(DAYS.at[part] + DAYS.off * game.rng('times').wobble());

export function open(game: Here): void {
  const { state, content: { plan } } = game;
  const { days, clock, desk } = state;
  if (days.stage !== 'shut') throw new Error(`The shutter can't go up: ${days.stage}`);
  if (days.number === 0) game.send({ type: 'money.move', amount: plan.tin, what: 'tin' });
  days.number++;
  Object.assign(days, { stage: 'open', callers: [], quiet: false, took: 0, gave: 0 });
  const day = today(game);
  if (days.night !== null && days.convoy?.past?.bouquet === 'morning') days.night.bouquet = true;
  delete days.convoy;
  const badly = Object.entries(state.people).filter(([, { mood }]) => mood <= DAYS.badly).map(([id]) => id);
  if (days.night !== null) days.night.badly = badly;
  game.emit({
    type: 'day.began', number: days.number, date: dateOf(plan, clock.day), weather: skyOf(plan, clock.day),
    night: days.night === null ? null : { ...days.night }, scenes: day.scenes,
  });
  rent.collect(game);
  rent.comesDue(game);

  // Whoever is there anyway takes nobody's place.
  const free = (): number => day.room - days.callers.filter(({ why, how }) => why !== 'unfinished' && how !== 'here').length;
  const busy = (who: PersonId, car: CarId): boolean => days.callers.some((one) => one.who === who || one.car === car) || isOpen(game, car);
  const add = (wish: Wish): void => {
    days.callers.push({
      id: days.next++, how: 'wheels', since: 0, at: 0, stage: 'expected', until: 0, job: null, plan: null, from: null, put: false, ...wish,
    });
  };

  for (const { job, who, car, asked } of days.unfinished) {
    const { here } = garageOf(game, car);
    add({ who, car, job, why: 'unfinished', at: about(game, 'morning') - 20, put: asked === true, ...(here ? { stage: 'in', how: 'here' } : {}) });
  }
  days.unfinished = [];

  // Of the stories that have waited for weeks, one is there on Monday and the other on Tuesday.
  const most = weekOf(plan, days.number)[0] === days.number && days.number > 1 ? 1 : day.room;
  const stories = (): number => days.callers.filter(({ why }) => why === 'back' || why === 'again').length;
  const dues = desk.due.filter((one) => one.day <= clock.day).sort((a, b) => a.mood - b.mood);
  for (const due of dues) {
    if (blowsOver(game as unknown as Parameters<typeof blowsOver>[0], due)) continue;
    if (wasSentAway(game, due)) {
      goAcross(game, due.car, 'no');
      continue;
    }
    if (free() <= 0 || stories() >= most || busy(due.who, due.car)) continue;
    // Something else has gone wrong with it since, but what they have come about they can say without a car.
    const walks = due.how === 'wheels' && garageOf(game, due.car).stands;
    const how = onTheHook(game, due) ? 'towed' : walks ? 'foot' : due.how;
    add({ who: due.who, car: due.car, why: due.asked ? 'asked' : 'back', how, at: how === 'wheels' ? about(game, 'morning') : DAYS.at.morning - 20 });
  }
  const { tomorrow } = days;
  days.tomorrow = [];
  for (const { who, car, why, plan: visit, from, late } of tomorrow) {
    if (busy(who, car) || (why === 'back' && dueOf(game, car) === undefined)) continue;
    if (free() <= 0) days.tomorrow.push({ who, car, why, plan: visit, from, ...(late && { late }) });
    else add({ who, car, why: why === 'back' ? 'back' : 'asked', how: howOf(game, car), at: about(game, 'morning'), plan: visit, from, put: true, ...(late && { late }) });
  }
  for (const [car, { ill, across }] of Object.entries(days.cars)) {
    if (ill === null || across !== null || dueOf(game, car) !== undefined) continue;
    const who = whoDrives(game, car);
    if (busy(who, car)) continue;
    if (!comes(state, game.content, who)) goAcross(game, car, 'trust');
    else if (free() > 0 && stories() < most) add({ who, car, why: 'again', how: howOf(game, car), since: clock.day - ill.day + 1, at: about(game, 'morning') });
  }

  for (const { on, visits } of weekOf(plan, days.number).filter((n) => n <= days.number).reverse().map((n) => plan.days[n - 1]!)) {
    for (const visit of visits) if (!days.done.includes(visit.id)) asPlanned(game, visit, clock.day - on, { free, busy, add });
  }

  for (const { visit, days: [first, last] } of plan.once ?? []) {
    const from = (days.once ??= {})[visit.id] ??= first + game.rng('once').int(last - first + 1);
    if (days.number >= from && days.number <= last && !days.done.includes(visit.id)) asPlanned(game, visit, 0, { free, busy, add });
  }

  if (days.rent.oil > 0 && free() > 0) {
    days.rent.oil--;
    unknown(game, 'rent', add);
  }
  while (free() > 0 && days.callers.filter(({ why }) => why !== 'unfinished').length < DAYS.least) {
    unknown(game, meanRegard(game) < DAYS.street.sent ? 'sent' : 'lost', add);
  }
  const word = clamp(DAYS.heard * line(meanRegard(game), DAYS.street.heard, DAYS.street.famous));
  if (free() > 0 && game.rng('heard').chance(word)) unknown(game, 'heard', add);
  if (free() > 0 && game.rng('road').chance(DAYS.past)) unknown(game, 'lost', add);

  // Nobody stands on somebody else's feet.
  const order = days.callers.filter(({ stage }) => stage === 'expected').sort((a, b) => a.at - b.at || a.id - b.id);
  order.forEach((one, i) => { one.at = Math.max(one.at, i === 0 ? 0 : order[i - 1]!.at + DAYS.apart); });

  days.queue = day.inspector === undefined ? []
    : Object.keys(state.cars).filter((car) => game.content.town.cars[car] !== undefined && state.jobs.some((job) => job.car === car && job.said !== null));
}

/** They have stood here about this before and got nothing. Nobody does that twice on their own wheels. */
const wasSentAway = ({ state: { jobs } }: Here, { job, how }: Due): boolean =>
  how !== 'towed' && jobs.some(({ back, outcome }) => back === job && outcome === 'left') && jobs.find(({ id }) => id === job)!.outcome !== 'settled';

/** They could have driven. They wanted you to see the truck. Whoever has had it mended since comes in it, to show you that it runs. */
function onTheHook(game: Here, { who, car, how, mood, day }: Due): boolean {
  const { state, content } = game;
  const { hook } = DAYS;
  const { over } = garageOf(game, car);
  return how === 'wheels' && (over === null || over < day) && mood <= hook.mood
    && characterOf(state, content, who).drama >= hook.drama && skyOf(content.plan, state.clock.day).rain >= hook.rain;
}

function howOf(game: Here, car: CarId): Comes {
  const { ill } = garageOf(game, car);
  return ill === null ? dueOf(game, car)?.how ?? 'wheels' : COMES[ill.then];
}

interface List {
  free: () => number;
  busy: (who: PersonId, car: CarId) => boolean;
  add: (wish: Wish) => void;
}

/** `late`: how many days after they had meant to. */
function asPlanned(game: Here, visit: PlannedVisit, late: number, { free, busy, add }: List): void {
  const { state, content } = game;
  const { days } = state;
  const { id, who, car, causes, just = [], corner, how, only, sure } = visit;
  const since = visit.since + late;
  const at = visit.clock ?? about(game, visit.at);
  if (only === 'ill' || (only === 'calm' && days.callers.some(({ why }) => why === 'back' || why === 'again'))) return void days.done.push(id);
  if (who === null || car === null) {
    if (free() > 0) {
      days.done.push(id);
      unknown(game, 'lost', (wish) => add({ ...wish, plan: id, at }), causes, since);
    }
    return;
  }
  if (sure === undefined && how !== 'here' && leftOf(content.plan, days.number) > 0 && game.rng('dawdling').chance(DAYS.dawdles)) return;
  if (busy(who, car) || (state.cars[car] !== undefined && dueOf(game, car) !== undefined)) return;
  if (state.people[who] === undefined) game.send({ type: 'people.meet', id: who });
  // His own car he sees to himself, and what stands at the back of your shop is nobody else's business.
  if (how !== 'here' && !comes(state, content, who)) {
    days.done.push(id);
    if (who === content.plan.rival) return;
    if (state.cars[car] !== undefined) goAcross(game, car, 'trust');
    else game.emit({ type: 'day.across', who, car, why: 'trust' });
    return;
  }
  if (how !== 'here' && free() <= 0) return;
  days.done.push(id);
  if (state.cars[car] === undefined) bringIn(game, car, content.town.cars[car]!, causes, since);
  else if (!days.begun.includes(id)) breaks(game, car, causes);
  if (!days.begun.includes(id)) days.begun.push(id);
  if (just.length > 0) breaks(game, car, just);
  add({ who, car, why: 'plan', how: how ?? howOf(game, car), since, at, plan: id, ...(corner && { corner }) });
}

/** Somebody comes in whom nobody knows. */
function unknown(game: Here, why: Extract<Why, 'heard' | 'lost' | 'sent' | 'rent'>, add: (wish: Wish) => void, causes?: readonly CauseId[], since?: number): void {
  const { state, content: { town, plan } } = game;
  const { days } = state;
  const roll = game.rng('passers');
  const new_ = town.passers.filter(({ name }) => state.people[name] === undefined);
  const could = new_.length > 0 ? new_ : town.passers.filter(({ name }) => state.cars[carOf(name)] === undefined);
  const { name, colour, plate, odo }: Passer = roll.pick(could);
  const errand = why === 'sent' || why === 'rent';
  const from = why === 'heard' ? teller(game) : null;
  if (state.people[name] === undefined) game.send({ type: 'people.meet', id: name });
  const some = causes ?? (errand ? [plan.errand.cause] : [roll.pick(plan.passing.filter((one) => !days.lately.includes(one)))]);
  if (causes === undefined && !errand) days.lately = [...days.lately, ...some].slice(-4);
  const days_ = since ?? (errand ? 0 : 1 + roll.int(5));
  bringIn(game, carOf(name), { model: town.model, owner: name, colour, plate, odo }, some, days_);
  const used = days.callers.map(({ at }) => at);
  const part = PARTS.filter((one) => one !== 'evening').reduce((a, b) => (distance(b, used) > distance(a, used) ? b : a));
  add({ who: name, car: carOf(name), why: why === 'heard' && from === null ? 'lost' : why, how: howOf(game, carOf(name)), since: days_, at: about(game, part), from });
}

const carOf = (name: PersonId): CarId => `car of ${name}`;

const distance = (part: PartOfDay, used: readonly number[]): number => Math.min(...used.map((at) => Math.abs(at - DAYS.at[part])), 24 * 60);

/** Whoever has something good to say about you, from their own car. */
function teller(game: Here): PersonId | null {
  const { state, content } = game;
  const glad = new Set(state.jobs.filter(({ outcome, said, unfound }) => outcome === 'held' || outcome === 'settled' || (said?.say === 'free' && unfound !== true)).map(({ who }) => who));
  const all = [...glad].filter((id) => content.people[id] !== undefined && regard(trust(state, content, id)) >= DAYS.likes);
  return all.length === 0 ? null : game.rng('heard').pick(all);
}
