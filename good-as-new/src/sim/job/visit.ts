/** Somebody comes in, says what is wrong, and answers what you ask. */
import { needFor } from '../people/needs.ts';
import { notice } from '../people/notice.ts';
import { answer, tell, workBefore } from '../people/tell.ts';
import type { Saying } from '../people/tell.ts';
import { TUNE } from '../people/tune.ts';
import type { PersonId } from '../people/types.ts';
import { complain, grumble, owe } from './amends.ts';
import { costOf, lineFor } from './bill.ts';
import { agree } from './deal.ts';
import { leftAt } from './harm.ts';
import { carOf, driverOf, isOwner, isShop, jobOf, kindOf, said, trustOf, who } from './inside.ts';
import type { Here, JobCommand } from './inside.ts';
import type { CarRun } from '../car/run.ts';
import { onsetOf } from './onset.ts';
import { asItCame, open as unsettled } from './truth.ts';
import type { Job } from './types.ts';
import { whose } from './whose.ts';
import { fairPrice } from './worth.ts';

type On<T extends JobCommand['type']> = Extract<JobCommand, { type: T }>;

const QUESTIONS = 3;

const speak = (game: Here, id: PersonId, { line, facts }: Saying, job: number): void => said(game, id, line, facts, job);

export function open(game: Here, { car, who: id = game.state.cars[car]?.owner ?? '', since, how, agreed }: On<'job.open'>): void {
  const { state } = game;
  if (state.jobs.some((one) => one.car === car && one.stage !== 'done')) throw new Error(`The car '${car}' is already in the shop`);
  const run = carOf(game, { car });
  if (run === null) throw new Error(`There is no car '${car}'`);
  const person = who(game, id);
  const roll = game.rng('visits');
  const troubles = state.desk.roads[car] ?? [];
  const signs = notice(run, driverOf(game, person), troubles);
  const due = state.desk.due.find((one) => one.car === car && one.who === id) ?? null;
  const visits = state.jobs.filter((one) => one.who === id);
  const last = visits.at(-1);
  const { day, minute } = state.clock;
  const { word } = trustOf(game, id);
  // Nobody leaves what they have to go somewhere in tonight.
  const leaves = word >= TUNE.street.overnight && !person.lonely && person.hurry >= 0.3 && needFor(state, game.content, id, day).until !== 0;
  const job: Job = {
    id: (state.jobs.at(-1)?.id ?? 0) + 1, car, who: id, opened: { day, minute }, stage: 'talk', back: due?.job ?? null, owed: false,
    signs, since: since ?? sinceWhen(troubles.map((one) => one.day), last?.said?.day, day),
    today: { guess: roll.wobble(), means: roll.wobble(), nerves: roll.wobble(), bluff: roll.next() },
    asked: [], near: leaves ? [] : [id], watched: [], stayed: false, tea: false,
    before: asItCame(run), tests: 0, looked: {}, removed: {}, patched: {},
    claim: null, doubt: 0, shown: [], shake: null, price: null,
    said: null, paid: 0, truth: [], rest: null, outcome: 'running', sorry: false, promised: 0,
  };
  const comes = how ?? due?.how ?? 'wheels';
  if (comes !== 'wheels') job.how = comes;
  state.jobs.push(job);
  state.desk.due = state.desk.due.filter((one) => one !== due);
  game.emit({ type: 'job.opened', job: job.id, car, who: id, back: job.back, minutes: TUNE.minutes.open });

  // You have asked them to come, so there is nothing to talk about.
  if (due?.asked) owe(game, job);
  else if (due !== null) complain(game, job, { ...due, how: how ?? due.how });
  else if (last === undefined) said(game, id, 'arrive.first', {}, job.id);
  else if (!grumble(game, job, last)) said(game, id, 'arrive.again', { visits: visits.length, days: day - last.opened.day, well: last.outcome === 'held' || last.outcome === 'running' }, job.id);

  // Whoever is back about the tape talks about the tape, unless the car has something to say as well.
  if (due === null || (!due.asked && signs.length > 0)) {
    if (person.winks) said(game, id, 'arrive.quiet', {}, job.id);
    const worked = workBefore(run.car.log, isShop(game, job), job.opened) !== undefined;
    for (const one of tell(person, signs, job.since, worked, roll)) speak(game, id, one, job.id);
  }
  if (leaves) said(game, id, 'arrive.leaves', {}, job.id);
  else if (word < TUNE.street.watches) said(game, id, 'arrive.watches', {}, job.id);
  if (agreed === undefined) return;
  const part = kindOf(run, agreed.slot);
  job.claim = { ...agreed, part, fair: fairPrice(game.content.prices, part, agreed.action, agreed.grade), cost: costOf(game.content.prices, { part, action: agreed.action }) };
  agree(game, job, agreed.price);
}

/** Days since the first time, as far as the road remembers. Otherwise since about a week, or since they had it from you. */
function sinceWhen(days: readonly number[], had: number | undefined, today: number): number {
  const most = had === undefined ? 7 : Math.max(1, today - had);
  return days.length === 0 ? Math.min(7, most) : Math.max(1, Math.min(most, Math.max(...days) - Math.min(...days) + 1));
}

export function ask(game: Here, command: On<'job.ask'>): void {
  if (command.ask === 'whose') return whose(game, command.job, command.thing);
  const { job: id, ask: what } = command;
  const job = jobOf(game, id);
  if (job.stage === 'done') throw new Error(`Job ${id} is over`);
  // What it does they say as often as you like.
  if (what !== 'what' && job.asked.filter((one) => one !== 'what').length >= QUESTIONS) throw new Error('They have answered enough');
  const run = carOf(game, job)!;
  job.asked.push(what);
  game.emit({ type: 'job.asked', job: id, ask: what, minutes: TUNE.minutes.ask });
  const about = what === 'what' ? cameAbout(game, job, run) : null;
  if (about !== null) speak(game, job.who, about, id);
  speak(game, job.who, answer(who(game, job.who), what, {
    signs: job.signs, since: job.since, what: () => onsetOf(game, job, run), roll: game.rng('asked'), car: run.car, spec: run.spec, opened: job.opened,
    word: trustOf(game, job.who).word, owner: isOwner(game, job),
    need: needFor(game.state, game.content, job.who, job.opened.day),
  }), id);
}

/** What has brought them back, or what they would still like to have a word about. Never only in how they say the rest. */
function cameAbout(game: Here, job: Job, run: CarRun): Saying | null {
  const { state } = game;
  const old = job.back !== null ? jobOf(game, job.back)
    : state.jobs.findLast((one) => one.who === job.who && one.id !== job.id && unsettled(one).some(({ what }) => what === 'dear'));
  if (old === undefined) return null;
  const { about, slot } = job.came ?? { about: job.back === null ? 'dear' as const : 'asked' as const, slot: old.claim?.slot ?? null };
  return { line: 'answer.about', facts: {
    about, part: kindOf(run, slot), action: (lineFor(old, slot) ?? old.claim)?.action ?? null, say: old.said?.say ?? null,
    days: Math.max(1, state.clock.day - leftAt(old)!.day), denied: old.denied === true,
  } };
}

export function tea(game: Here, { job: id }: On<'job.tea'>): void {
  const job = jobOf(game, id);
  if (job.tea) return;
  job.tea = true;
  game.emit({ type: 'job.tea', job: id, who: job.who, minutes: TUNE.minutes.tea });
  said(game, job.who, 'tea.takes', {}, id);
}

/** Tea, talk and errands move people away. Not those who have learned to stay. */
export function near(game: Here, { job: id, who: person, here }: On<'job.near'>): void {
  const job = jobOf(game, id);
  who(game, person);
  if (here) job.near = [...new Set([...job.near, person])];
  else if (person === job.who && trustOf(game, person).word < TUNE.street.watches) said(game, person, 'watch.stays', {}, id);
  else {
    job.near = job.near.filter((one) => one !== person);
    if (person === job.who) job.stayed = false;
  }
}
