/** They stand there again. What they say, what you can do about it, and what it is worth. */
import type { How } from '../people/lines.ts';
import type { Want } from '../people/types.ts';
import { square } from './ahead.ts';
import { agreedFor, lineFor, linesOf } from './bill.ts';
import { comeAbout, due, isLie, isOut, reveal, struck, wantOf, worstFirst } from './back.ts';
import { leavesHow } from './ears.ts';
import { leftAt, pieces } from './harm.ts';
import { carOf, drivesOff, jobOf, kindOf, pay, said, who } from './inside.ts';
import type { Amends, Here } from './inside.ts';
import { open, stillSo } from './truth.ts';
import type { Due, Finding, Gap, Job } from './types.ts';
import type { SlotId } from '../car/types.ts';
import { fairPrice } from './worth.ts';

const before = (game: Here, old: Job, slot: SlotId | null, how: How, denied = false) => ({
  part: kindOf(carOf(game, old)!, slot), price: old.paid, days: Math.max(1, game.state.clock.day - leftAt(old)!.day), how, denied,
});

/** They have come about something else, and there is still last time's bill. False if there was nothing wrong with it. */
export function grumble(game: Here, job: Job, old: Job): boolean {
  if (who(game, job.who).poker || !open(old).some(({ what }) => what === 'dear')) return false;
  const { slot, fair } = old.claim!;
  said(game, job.who, 'comeback.overpriced', { ...before(game, old, slot, 'wheels', old.denied), fair }, job.id);
  return true;
}

/** What they say when they stand there again. */
export function complain(game: Here, job: Job, visit: Due): void {
  const old = jobOf(game, visit.job);
  const { about, slot, how } = visit;
  const facts = before(game, old, slot, how, visit.denied);
  const material = slot === null ? null : old.patched[slot] ?? null;
  const main = open(old).find((one) => one.what === about && one.slot === slot);
  // Only a bill can be unkept, or longer than it had to be. Whoever left without a price was promised nothing.
  const promised = () => lineFor(old, slot)?.action ?? old.claim!.action;
  const say = <L extends Parameters<typeof said>[2]>(line: L, facts: Parameters<typeof said<L>>[3]) => said(game, job.who, line, facts, job.id);
  job.came = { about, slot };
  switch (about) {
    case 'patch': say('comeback.patch_sold_as_new', { ...facts, material }); break;
    // Nobody looks for a new part who was promised a spanner or a brush.
    case 'unchanged': say(promised() === 'replace' ? 'comeback.part_not_changed' : 'comeback.not_done', { ...facts, action: promised() }); break;
    case 'needless': say('comeback.part_not_needed', { ...facts, action: promised() }); break;
    case 'used': say('comeback.used_sold_as_new', { ...facts, grade: main?.grade ?? 'used' }); break;
    case 'danger': say('comeback.danger_kept_quiet', facts); break;
    case 'broken': say('comeback.broken', facts); break;
    case 'loose': say('comeback.left_loose', facts); break;
    case 'tool': say('comeback.tool', { ...facts, thing: main!.thing!, struck: kindOf(carOf(game, old)!, struck(game, old)) }); break;
    case 'invented': say('comeback.made_up', facts); break;
    case 'died': say('comeback.patch_died_early', { ...facts, material, promised: old.promised }); break;
    case 'failed': say('comeback.repair_failed', facts); break;
    case 'still': say('comeback.still_there', { ...facts, what: old.rest ?? old.signs[0]?.what ?? 'noise' }); break;
    case 'worse': case 'waved off': say('comeback.worse', { ...facts, what: main?.sign ?? old.fresh ?? 'noise', waved: about === 'waved off' }); break;
  }
  // One visit, however much there is on that bill. What they have begun with they don't name twice.
  for (const one of open(old).filter((one) => one !== main && one.what !== 'dear' && (one.slot === null || one.slot !== slot)).sort(worstFirst)) {
    say('comeback.and', { part: kindOf(carOf(game, old)!, one.slot), what: one.what, action: lineFor(old, one.slot)?.action ?? null, grade: one.grade ?? null });
  }
  say('comeback.wants', { want: visit.wants });
}

export function owe({ content }: Here, visit: Job): void {
  const claim = { slot: null, part: null, action: 'nothing', grade: 'original', price: 0, fair: content.prices.look } as const;
  Object.assign(visit, { claim, price: 0, stage: 'work', owed: true, stayed: visit.near.includes(visit.who) });
}

/** Whoever wants nothing from you would like to hear that you are sorry. */
const same = (want: Want, how: Amends): boolean => want === how || (want === 'heart' && how === 'sorry');

const MONEY: readonly Gap[] = ['patch', 'unchanged', 'used', 'needless'];

/** Whether it has cost them anything: money for nothing, or a car that is the worse for it. */
function cost(game: Here, job: Job): boolean {
  const known = open(job);
  if (known.length === 0) return job.outcome === 'failed' && (job.paid > 0 || job.fresh !== undefined);
  return known.some((one) => harm(game, job, one) || (MONEY.includes(one.what) && job.paid > 0));
}

/** Whether their car is still the worse for it. */
const harm = (game: Here, job: Job, one: Finding): boolean =>
  (one.what === 'tool' ? struck(game, job) !== null : one.what !== 'patch' && stillSo(carOf(game, job)!, job, one));

/** What the street would ask for putting right what you have broken. */
export function worthOf(game: Here, job: Pick<Job, 'car'>, slots: readonly SlotId[]): number {
  const run = carOf(game, job)!;
  return slots.reduce((sum, slot) => sum + fairPrice(game.content.prices, kindOf(run, slot), 'replace'), 0);
}

/** What they get back: what was too much, or the lines of the bill that weren't so, or all of it. And what you have broken on top. */
function refund(game: Here, job: Job): number {
  const known = open(job);
  const broken = known.filter((one) => one.what === 'broken' && harm(game, job, one)).map(({ slot }) => slot!);
  const damage = worthOf(game, job, broken);
  const about = known.filter(({ what }) => what !== 'broken');
  if (about.length > 0 && about.every(({ what }) => what === 'dear')) return Math.max(0, job.paid - job.claim!.fair) + damage;
  if (about.length === 0 && broken.length > 0) return damage;
  const lines = linesOf(job);
  const wrong = lines.filter((line) => about.some(({ slot }) => slot === line.slot));
  // What had nothing to do with any line spoils all of them.
  const whole = lines.length === 1 || wrong.length === 0 || about.some(({ what, slot }) => what !== 'dear' && !lines.some((line) => line.slot === slot));
  return (whole ? job.paid : wrong.reduce((sum, line) => sum + agreedFor(job, line), 0)) + damage;
}

/** Making good. It is possible as long as there is anybody to make it good to, whether they stand in front of you or haven't noticed yet. */
export function amends(game: Here, { job: id, how }: { job: number; how: Amends }): void {
  const job = jobOf(game, id);
  if (job.stage !== 'done') return payFor(game, job, how);
  const visits = game.state.jobs.filter((one) => one.back === id);
  if ((job.said === null && visits.length === 0) || !isOut(job) || job.outcome === 'settled') throw new Error(`There is nothing to make good about job ${id}`);
  const visit = visits.find((one) => one.stage !== 'done');
  if (how === 'deny' || how === 'charge') {
    if (visits.length === 0) throw new Error('Nobody has said anything');
    return deny(game, job, visit, how);
  }
  if (how === 'sorry' && job.sorry) throw new Error('They have heard that you are sorry');
  // Money for what, if they have never paid any? By what they know, so that nobody can tell from this what they don't.
  if (how === 'money' && job.paid === 0 && !open(job).some((one) => one.what === 'broken' && harm(game, job, one))) {
    return said(game, job.who, 'amends.not_enough', { want: wantOf(game, job) }, id);
  }
  const secret = job.truth.filter(({ known }) => !known.includes(job.who));
  if (secret.length > 0 && (job.outcome === 'running' || job.outcome === 'held')) {
    said(game, job.who, 'amends.surprised', { how }, id);
    reveal(game, job, job.who, secret, 'told');
  }
  if (how === 'fix') {
    if (visit === undefined) return due(game, job, { about: 'still', slot: job.claim?.slot ?? null, how: 'wheels', day: game.state.clock.day, mood: 0, asked: true });
    // They are here about something else as well, and will look at both.
    if (visit.claim !== null) return void (visit.owes = [...new Set([...(visit.owes ?? []), ...open(job).flatMap(({ slot }) => slot ?? [])])]);
    // No new claim and no price: put it right, whatever it is. It is settled when they have it back.
    return owe(game, visit);
  }
  if (how === 'money') {
    pay(game, -refund(game, job), 'back');
    return settle(game, job, how);
  }
  sorry(game, job, visit);
}

/** It opens the talk. Whether it also ends it depends on what it has cost them, and on who they are. */
function sorry(game: Here, job: Job, visit: Job | undefined): void {
  const want = wantOf(game, job);
  const lie = isLie(job);
  job.sorry = true;
  if (!cost(game, job) || (!lie && same(want, 'sorry'))) return settle(game, job, 'sorry');
  if (same(want, 'sorry')) {
    // They would never say so. It is still your tape, and their money.
    job.outcome = 'let go';
    game.state.desk.due = game.state.desk.due.filter((one) => one.job !== job.id);
    said(game, job.who, 'amends.keeps', { price: job.paid }, job.id);
    game.emit({ type: 'job.kept', job: job.id, who: job.who, price: job.paid });
    return;
  }
  if (lie) job.outcome = 'found out';
  said(game, job.who, 'amends.not_enough', { want }, job.id);
  game.emit({ type: 'job.sorry', job: job.id, who: job.who });
  const known = open(job);
  if (visit === undefined && known.length > 0 && !who(game, job.who).poker) comeAbout(game, job, known, 1);
}

/** It ends the visit. What it was about stays as it was, and now it has been said that it wasn't you. */
function deny(game: Here, job: Job, visit: Job | undefined, how: 'deny' | 'charge'): void {
  const { about, slot } = (visit ?? game.state.jobs.findLast((one) => one.back === job.id))!.came ?? { about: open(job)[0]?.what ?? 'failed', slot: null };
  said(game, job.who, 'amends.refuses', { how }, job.id);
  if (how === 'deny') job.denied = true;
  game.emit({ type: 'job.denied', job: job.id, who: job.who, how, what: about, slot });
  if (how === 'deny' && visit !== undefined) {
    const run = carOf(game, visit);
    const how = leavesHow(run, visit.how, run === null || pieces(run, visit).missing.length === 0);
    Object.assign(visit, { stage: 'done', outcome: 'left', near: [] });
    square(game, visit, 0, 'back');
    drivesOff(game, visit);
    game.emit({ type: 'job.left', job: visit.id, who: visit.who, how });
  }
}

/** You have told them that you broke it, and instead of mending it you pay for it. */
function payFor(game: Here, job: Job, how: Amends): void {
  const { owes = [], told = [] } = job;
  const broken = owes.filter((slot) => told.some((one) => one.slot === slot && one.what === 'broken'));
  if (how !== 'money' || broken.length === 0) throw new Error(`You have told nobody that anything is broken on job ${job.id}`);
  pay(game, -worthOf(game, job, broken), 'back');
  job.owes = owes.filter((slot) => !broken.includes(slot));
}

/** It is made good now, and they will say so. */
export function settle(game: Here, job: Job, how: 'fix' | 'money' | 'sorry'): void {
  if (job.outcome === 'settled') return;
  const lied = isLie(job);
  const wanted = wantOf(game, job);
  const matched = same(wanted, how);
  // The moment to say the rest of it, if there is a rest.
  for (const one of job.truth) Object.assign(one, one.known.includes(job.who) ? { settled: true } : { quiet: true });
  job.outcome = 'settled';
  game.state.desk.due = game.state.desk.due.filter((one) => one.job !== job.id);
  said(game, job.who, 'amends.accepts', { how, wanted, matched }, job.id);
  game.emit({ type: 'job.settled', job: job.id, who: job.who, how, matched, lied });
}
