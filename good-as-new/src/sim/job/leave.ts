/**
 * The car goes, with a deal or without one. Nobody drives off in half a car, nobody drives off
 * without having used their ears, and what they didn't hear beside you they hear on the way home.
 */
import { fork } from '../car/run.ts';
import type { CarRun } from '../car/run.ts';
import type { How } from '../people/lines.ts';
import { notice, still } from '../people/notice.ts';
import type { Sign } from '../people/notice.ts';
import { square } from './ahead.ts';
import { failed, reveal } from './back.ts';
import { alike, beside, comesFrom, compare, ear, isTold, leavesHow, listens, minds } from './ears.ts';
import type { Beside } from './ears.ts';
import { pieces, worked } from './harm.ts';
import { carOf, driverOf, drivesOff, isShop, jobOf, kindOf, said, who } from './inside.ts';
import type { Here } from './inside.ts';
import { truthOf } from './truth.ts';
import { DOOR } from './tune.ts';
import type { Felt, Finding, Job } from './types.ts';

/** Whether half of it still lies on your cloth. They see that, and stay where they are. */
export function isApart(game: Here, job: Job, run: CarRun): boolean {
  const found = pieces(run, job);
  const slots = [...found.missing, ...found.loose.map((id) => run.spec.bolts[id]!.slot)];
  if (slots.length === 0) return false;
  const different = new Set(slots);
  said(game, job.who, 'leave.whole', { part: kindOf(run, slots[0]!)!, more: different.size - 1 }, job.id);
  game.emit({ type: 'job.whole', job: job.id, who: job.who, ...found });
  return true;
}

/** What there is now and wasn't when it came, and plain enough for this person to ask about. */
export function asks(game: Here, job: Job, run: CarRun, { worse }: Felt, known?: Beside): Sign[] {
  if (worse.length === 0) return [];
  const at = known ?? beside(run);
  return worse.filter((sign) => minds(who(game, job.who), at, sign));
}

/** "And that?" Once, about whatever is plainest. False if there is nothing they haven't asked about already. */
export function askedNow(game: Here, job: Job, signs: readonly Sign[]): boolean {
  const [next, ...more] = signs.filter((sign) => !(job.wondered ?? []).some((one) => alike(one, sign)));
  if (next === undefined) return false;
  job.wondered = [...(job.wondered ?? []), next, ...more];
  said(game, job.who, 'hand.new', { what: next.what }, job.id);
  return true;
}

/** They asked, and you have given them no answer that holds: neither whose fault it is, nor that there is more to come. */
export function wavedOff(game: Here, job: Job, run: CarRun, signs: readonly Sign[]): Finding[] {
  if (signs.length === 0 || job.said?.say === 'more') return [];
  const kept = signs.filter((sign) => !isTold(game, job, run, sign));
  return kept.slice(0, 1).map((sign) => ({ what: 'waved off', slot: comesFrom(game, job, run, sign), sign: sign.what, known: [] }));
}

/**
 * On the way home there is nobody beside them who talks. What is new comes out, whether you had your
 * hands on it or not, and somebody who drives home with a roar turns round.
 */
export function onTheWayHome(game: Here, job: Job, run: CarRun, { worse }: Felt, how: How): void {
  const waved = job.truth.filter(({ what }) => what === 'waved off');
  const settled = job.said?.say === 'more' ? job.wondered ?? [] : [];
  const person = who(game, job.who);
  const sign = worse
    .filter((one) => !settled.some((asked) => alike(asked, one)) && hears(ear(person), one))
    .find((one) => !isTold(game, job, run, one) && !isYours(game, job, run, one));
  if (sign === undefined) return;
  const { day } = game.state.clock;
  const strong = sign.strength >= DOOR.sameDay;
  job.fresh = sign.what;
  if (waved.length > 0) return reveal(game, job, job.who, waved, 'road');
  failed(game, job, 'worse', comesFrom(game, job, run, sign), how, day + (strong ? 0 : 1));
}

/** Alone in the car, with the window down, somebody hears twice as much as beside you. */
const hears = (good: number, { what, noise }: Sign): boolean =>
  (what === 'noise' ? good >= DOOR.takes[noise!.kind] * DOOR.alone * (1 - Math.min(1, noise!.loud)) : what !== 'thirst');

/** A spanner that clanks in every bend is looked for, and found, and that is another visit. */
function isYours(game: Here, job: Job, run: CarRun, sign: Sign): boolean {
  if (!job.truth.some(({ what }) => what === 'tool')) return false;
  const copy = fork(run);
  copy.car.strangers = copy.car.strangers.filter(({ whose }) => whose === null || !isShop(game, job)(whose));
  return !still(sign, notice(copy, driverOf(game, who(game, job.who)), []));
}

/** They take the car as it is, if it is one. `towed`: somebody fetches it, and doesn't ask. */
export function leave(game: Here, job: Job, towed = false): void {
  const run = carOf(game, job);
  if (run === null || towed) return goes(game, job, leavesHow(run, job.how, run === null || pieces(run, job).missing.length === 0));
  if (isApart(game, job, run)) return stays(job, 'apart');
  const felt = compare(job.signs, listens(game, job, run));
  const signs = asks(game, job, run, felt);
  if (askedNow(game, job, signs)) return stays(job, 'asks');
  const { day, minute } = game.state.clock;
  const truth = [...truthOf(run, { ...job, claim: null }, game.content.prices, isShop(game, job)), ...wavedOff(game, job, run, signs)];
  Object.assign(job, { gone: { day, minute }, truth });
  const how = leavesHow(run, job.how);
  goes(game, job, how, () => {
    game.emit({ type: 'job.felt', job: job.id, who: job.who, ...felt });
    onTheWayHome(game, job, run, felt, how);
  });
}

/**
 * They have to be somewhere else now. What you have done they pay for on their way out, whether you have said a
 * word about it or not, and what lies in pieces keeps them until it doesn't. A question they still ask, and don't
 * wait for the answer.
 */
export function mustGo(game: Here, { job: id }: { job: number }): void {
  const job = jobOf(game, id);
  if (job.stage !== 'talk' && job.stage !== 'work') throw new Error(`Job ${id} can't end like that: ${job.stage}`);
  const run = carOf(game, job);
  if (run !== null && job.stage === 'work' && (worked(run, job, isShop(game, job)) || job.things !== undefined || job.price === 0) && !isApart(game, job, run)) {
    job.homeIn = 0;
    return;
  }
  leave(game, job);
  if (job.going === 'asks') leave(game, job);
}

/** Whoever has shaken hands on it has. They wait, and then they want to hear how it went. */
function stays(job: Job, going: NonNullable<Job['going']>): void {
  Object.assign(job, { stage: job.price === null ? 'talk' : 'work', going });
}

/** Without thanks. `home`: what happens on the way there, before anybody else hears that they have left. */
function goes(game: Here, job: Job, how: How, home?: () => void): void {
  delete job.going;
  Object.assign(job, { stage: 'done', outcome: 'left', near: [] });
  square(game, job, 0, 'back');
  home?.();
  drivesOff(game, job);
  game.emit({ type: 'job.left', job: job.id, who: job.who, how });
}

/** Whoever is waiting for it to be together again is off as soon as it is, unless you still owe them a word about what was agreed. */
export function watchTheDoor(game: Here): void {
  for (const job of game.state.jobs) {
    if (job.going !== 'apart') continue;
    const { missing, loose } = pieces(carOf(game, job)!, job);
    if (missing.length > 0 || loose.length > 0) continue;
    if (job.price === null) {
      leave(game, job);
      continue;
    }
    delete job.going;
    if (hearsNothing(game, job)) job.homeIn = DOOR.homeIn;
  }
}

/**
 * Whether there is nothing left for them to stand there for: nothing is wrong with it, they believe it, and it
 * isn't last time's work they have come about.
 */
export function hearsNothing(game: Here, { claim, doubt, back, owed }: Job): boolean {
  return claim?.action === 'nothing' && doubt < 0.5 && !owed
    && (back === null || jobOf(game, back).outcome === 'settled');
}

