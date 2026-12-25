/** You give it back: the engine is started, you say one sentence, they pay. */
import type { CarRun } from '../car/run.ts';
import type { SlotId } from '../car/types.ts';
import type { Sentence } from '../people/lines.ts';
import { notice, still } from '../people/notice.ts';
import type { Sign } from '../people/notice.ts';
import { workBefore } from '../people/tell.ts';
import { TUNE } from '../people/tune.ts';
import type { PersonId } from '../people/types.ts';
import { again } from './again.ts';
import { square } from './ahead.ts';
import { needed } from './already.ts';
import { owe, settle } from './amends.ts';
import { comeAbout, reveal } from './back.ts';
import { lineFor, linesOf, paidFor } from './bill.ts';
import { beside, compare, leavesHow, listens, stillPlain } from './ears.ts';
import type { Beside } from './ears.ts';
import { broken, worked } from './harm.ts';
import { carOf, driverOf, drivesOff, isOwner, isShop, jobOf, kindOf, said, who } from './inside.ts';
import type { Here } from './inside.ts';
import { touches } from './glove.ts';
import { askedNow, asks, isApart, onTheWayHome, wavedOff } from './leave.ts';
import { asksForOld, toldByOld } from './old-part.ts';
import { open, owing, truthOf, workOn } from './truth.ts';
import type { Felt, Finding, Gap, Job } from './types.ts';

/** What you know to be untrue while you say it. That you have broken something you may not know yourself. */
const LIES: readonly Gap[] = ['patch', 'unchanged', 'used', 'invented', 'waved off'];
/** What nobody can call as good as new who has had it in their hand. */
const NOT_NEW: readonly Gap[] = ['patch', 'unchanged', 'used', 'danger'];

/**
 * What stands on the slip of a car that is given back for nothing as it is now: "No charge.", or "I couldn't find it."
 * It is that if nothing was agreed on, nothing was touched, and they had come with something to find. Whoever got
 * their money back a moment ago and wants nothing but the key hadn't.
 */
export function notFound(game: { state: Here['state']; content: Partial<Here['content']> }, id: number): boolean {
  const here = game as unknown as Here;
  const job = jobOf(here, id);
  const run = carOf(here, job);
  if (run === null || job.stage !== 'talk' || job.claim !== null || worked(run, job, isShop(here, job))) return false;
  if (job.later === true) return true;
  if (job.back !== null && jobOf(here, job.back).outcome === 'settled') return false;
  return job.signs.length > 0 || job.back !== null || who(here, job.who).lonely === true;
}

export function hand(game: Here, { job: id, say, slot = null }: { job: number; say: Sentence; slot?: SlotId | null }): void {
  const job = jobOf(game, id);
  if (say === 'more' && slot === null) throw new Error('Something else is coming. What?');
  if (job.claim === null && say === 'free' && job.stage === 'talk') {
    // Two turns of a spanner, and no price was ever named. Or not even that: "I couldn't find it."
    if (notFound(game, id)) job.unfound = true;
    owe(game, job);
    job.owed = false;
  }
  if (job.stage !== 'work' || job.claim === null) throw new Error(`Job ${id} has not been agreed`);
  takes(game, job, say, slot, false);
}

/** "Then I suppose I'll go home." Whoever has heard that nothing is wrong, and has nothing to say to that, goes. */
export function goHome(game: Here, dt: number): void {
  for (const job of game.state.jobs) {
    if (job.homeIn === undefined || job.stage !== 'work') continue;
    job.homeIn -= dt;
    // Without a word of yours it comes to what you have already said: it is fine, and this is what it costs.
    if (job.homeIn <= 0) takes(game, job, job.price === 0 ? 'free' : 'new', null, true);
  }
}

/** They take it, unless there is something they can name. `alone`: you haven't said a word. */
function takes(game: Here, job: Job, say: Sentence, slot: SlotId | null, alone: boolean): void {
  const { id } = job;
  delete job.homeIn;
  const run = carOf(game, job)!;
  const refuses = (): void => game.emit({ type: 'job.refused', job: id, who: job.who });
  if (isApart(game, job, run)) return refuses();

  const [sign] = job.signs;
  const at = beside(run);
  const there = sign !== undefined && stillPlain(at, sign);
  if (there && (alone || (say !== 'free' && (job.claim!.action !== 'nothing' || job.owed)))) {
    said(game, job.who, 'hand.still', { what: sign.what }, id);
    return refuses();
  }
  const now = listens(game, job, run);
  const felt = compare(job.signs, now);
  const signs = asks(game, job, run, felt, at);
  // Nobody can be talked into driving off in a car that doesn't start.
  const stands = signs.some(({ what }) => what === 'start') && say !== 'free';
  if (askedNow(game, job, signs)) return refuses();
  if (stands) {
    said(game, job.who, 'hand.new', { what: 'start' }, id);
    return refuses();
  }

  const old = job.back === null ? null : jobOf(game, job.back);
  const waits = notYet(game, job, old, run);
  if (waits !== undefined) {
    said(game, job.who, 'amends.waits', { part: kindOf(run, waits)! }, id);
    return refuses();
  }
  if (asksForOld(game, job)) return refuses();
  handOver(game, job, run, { say, slot, at, there, now, felt, signs, old, alone });
}

/** What you have promised to put right, about this car or the last time, and haven't. */
function notYet(game: Here, job: Job, old: Job | null, run: CarRun): SlotId | undefined {
  const shop = isShop(game, job);
  const owed = old === null || old.outcome === 'settled' ? [] : owing(run, old, job, shop);
  const [first] = job.owed ? owed : owed.filter(({ slot }) => (job.owes ?? []).includes(slot!));
  if (first !== undefined) return first.slot!;
  const hurt = broken(run, job, shop);
  return (job.owes ?? []).find((slot) => hurt.get(slot) === false);
}

interface Handing {
  say: Sentence;
  slot: SlotId | null;
  /** What there was while you stood beside it. */
  at: Beside;
  there: boolean;
  now: readonly Sign[];
  felt: Felt;
  signs: readonly Sign[];
  old: Job | null;
  alone: boolean;
}

function handOver(game: Here, job: Job, run: CarRun, { say, slot, at, there, now, felt, signs, old, alone }: Handing): void {
  const { id } = job;
  const person = who(game, job.who);
  const shop = isShop(game, job);
  const { prices } = game.content;
  const agreed = job.price!;
  const lines = linesOf(job);
  const pays = lines.map((line) => paidFor(run, job, line, say, prices));
  job.said = { say, slot, ...moment(game) };
  lines.forEach((line, i) => { line.agreed = pays[i]!; });
  job.paid = pays.reduce((sum, one) => sum + one, 0);
  for (const line of workOn(run, job, shop)) {
    const patch = line.act === 'patch.put' ? run.car.parts[line.on!]!.patch : null;
    if (patch !== null) job.patched[line.on!] = patch.material;
  }
  job.truth = [...needed(game, job, run, truthOf(run, job, prices, shop), () => now), ...wavedOff(game, job, run, signs)];
  const lied = say === 'new' && !alone ? NOT_NEW.filter((gap) => job.truth.some(({ what }) => what === gap)) : [];
  if (lied.length > 0) job.lied = lied;
  const told = lines.some(({ action }) => action === 'mend') || say === 'holds';
  job.promised = told ? TUNE.promise.patch : TUNE.promise.repair;
  // An old car smells of petrol a little on every hill. That brings nobody back.
  const [sign] = job.signs;
  const strong = sign !== undefined && sign.strength > TUNE.faint;
  const done = worked(run, job, shop);
  const heard = done || (game.state.desk.roads[job.car] ?? []).length === 0 ? now : notice(run, driverOf(game, person), []);
  // Whoever has been told that you don't know what it is isn't surprised when it goes on.
  const unfound = job.unfound === true && say === 'free' && !done;
  if (!unfound) delete job.unfound;
  // Nor is anybody who has seen what it was, and leaves it where it is.
  job.rest = !unfound && strong && job.explained !== true && (there || still(sign, heard)) ? sign.what : null;
  job.outcome = unfound ? 'left' : 'running';
  const here = job.near;
  const seen = here.includes(job.who) && done;
  const how = leavesHow(run, job.how, true, at);
  drivesOff(game, job);
  Object.assign(job, { stage: 'done', near: [] });
  delete job.going;
  delete game.state.desk.roads[job.car];

  if (!alone) said(game, job.who, 'hand.takes', { say, price: job.paid, found: !unfound, minds: unfound && minded(game, job), seen }, id);
  if (agreed > 0) {
    const { with: kind, share } = person.pays ?? { with: null, share: 0 };
    said(game, job.who, 'hand.pays', { price: job.paid, agreed, with: job.paid > 0 ? kind : null, less: job.paid > 0 && job.paid < agreed }, id);
    square(game, job, Math.round(job.paid * (1 - share)), 'job');
  } else square(game, job, 0, 'back');
  if (!unfound) touches(game, id);
  game.emit({ type: 'job.handed', job: id, who: job.who, say, paid: job.paid, told, how, minutes: TUNE.minutes.hand, ...(alone && { alone }) });
  game.emit({ type: 'job.felt', job: id, who: job.who, ...felt });
  if (old !== null && old.outcome !== 'settled') madeGood(game, job, old);

  comesOut(game, job, here);
  onTheWayHome(game, job, run, felt, how);
}

/** It has cost them days, or a day they hadn't got. */
const minded = (game: Here, job: Job): boolean =>
  who(game, job.who).hurry + TUNE.unfound * (game.state.clock.day - job.opened.day) >= 0.5;

const moment = ({ state: { clock: { day, minute } } }: Here) => ({ day, minute });

/** What brought them, or what you told them about it, is put right. Or it has only been talked about. */
function madeGood(game: Here, job: Job, old: Job): void {
  const money = open(old).some(({ what }) => what === 'needless' || what === 'dear');
  if (job.owed || (job.owes !== undefined && !money)) return settle(game, old, 'fix');
  if (job.owes !== undefined && old.outcome === 'found out' && !who(game, job.who).poker) comeAbout(game, old, open(old), 1);
}

/** Some of it comes out while they still stand there. */
function comesOut(game: Here, job: Job, here: readonly PersonId[]): void {
  const person = who(game, job.who);
  const saw = (id: PersonId, { what, slot }: Finding) =>
    (what === 'patch' && job.watched.some((one) => one.who === id && one.slot === slot))
    // To see that nothing is being changed you have to know which end is the engine.
    || (what === 'unchanged' && id === job.who && job.stayed && person.cars >= 0.1)
    || (id === job.who && toldByOld(game, job, what, slot));
  for (const id of new Set([job.who, ...here, ...job.watched.map((one) => one.who)])) {
    reveal(game, job, id, job.truth.filter((finding) => saw(id, finding)), 'seen');
  }
  again(game, job);
  // Whoever undid it knows what should have been done up.
  const run = carOf(game, job)!;
  const own = workBefore(run.car.log, isOwner(game, job), job.opened)?.on;
  const theirs = own === undefined ? null : run.spec.bolts[own]?.slot ?? (run.spec.slots[own] === undefined ? null : own);
  const { claim } = job;
  if (theirs !== null && claim?.slot != null && lineFor(job, theirs) === undefined && !(run.plan.bolts.get(claim.slot) ?? []).includes(own!)) {
    reveal(game, job, job.who, job.truth.filter(({ what }) => (LIES.includes(what) && what !== 'waved off') || what === 'needless'), 'own hand');
  }
  if (person.cars >= 0.75) reveal(game, job, job.who, job.truth.filter(({ what }) => what === 'dear'), 'price');

  const lied = job.truth.some(({ what, slot, known }) => !known.includes(job.who)
    && (LIES.includes(what) || (what === 'needless' && job.looked[slot!] === false)));
  if (lied && person.nose.you >= 0.7 && !person.winks) {
    job.doubt = 1;
    if (!person.poker) said(game, job.who, 'hand.senses', { say: job.said!.say }, job.id);
    game.emit({ type: 'job.sensed', job: job.id, who: job.who });
  }
}
