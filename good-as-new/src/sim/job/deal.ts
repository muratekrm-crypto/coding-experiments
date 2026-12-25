/** You say what it is and what it costs, and hold out your hand. */
import { TUNE } from '../people/tune.ts';
import { regard } from '../people/opinion.ts';
import type { Proof } from '../people/types.ts';
import { clamp } from '../num.ts';
import { asksAgain, lastOne, wonders } from './again.ts';
import { doneAlready, leaves, usesIt } from './already.ts';
import { agreedFor, costOf, lineFor, linesOf, MOST, outlay, share } from './bill.ts';
import { carOf, jobOf, kindOf, said, trustOf, who } from './inside.ts';
import type { Hands, Here, JobCommand } from './inside.ts';
import { touches } from './glove.ts';
import { hearsNothing, leave } from './leave.ts';
import { strengthOf } from './proof.ts';
import { insults, pump, showThem, takeHand } from './shake.ts';
import type { Move, Stance } from './shake.ts';
import { DOOR } from './tune.ts';
import type { Claim, Job } from './types.ts';
import { KNOWS } from './whose.ts';
import { fairPrice, stanceOf } from './worth.ts';

type On<T extends JobCommand['type']> = Extract<JobCommand, { type: T }>;

const { shake: S, proof: P, street } = TUNE;

/** How little they believe it. Nobody knows what is true; they go by what they have seen you do, and by your face. */
function doubtOf(game: Here, job: Job, { slot, action }: Claim): number {
  const { nose, cars } = who(game, job.who);
  const { word } = trustOf(game, job.who);
  // "Nothing wrong with it", to somebody who has heard it himself.
  if (slot === null) return action === 'nothing' && job.signs.length > 0 && job.explained !== true ? 0.6 * (1.2 - word) : 0;
  const looked = job.looked[slot];
  if (job.explained === true && looked !== true) return KNOWS;
  const doubt = looked === true ? 0
    : looked === false ? P.lie * nose.you
    : job.tests === 0 ? P.blind * (0.3 + 0.7 * cars) : P.guess;
  return clamp(doubt * (1.3 - word));
}

/** What you have your hand out for: something on top, once hands have been shaken on the rest, or all of it. */
const asking = (job: Job): Claim[] => (job.extra ? [job.extra] : linesOf(job));

function stance(game: Here, job: Job): Stance {
  const { clock: { day }, desk: { siftah } } = game.state;
  const lines = asking(job);
  const about = (slot: Claim['slot'] | undefined) => slot === undefined || lines.some((line) => line.slot === slot);
  const proof = Math.max(0, ...job.shown.filter(({ slot }) => about(slot)).map(({ strength }) => strength));
  const person = who(game, job.who);
  // What they have shaken on already is as good as spent.
  const spent = job.extra ? restOf(job) : 0;
  const at = stanceOf({ ...person, purse: Math.max(0, person.purse - spent) }, lines.reduce((sum, { fair }) => sum + fair, 0), job.today, {
    ...trustOf(game, job.who), mood: game.state.people[job.who]!.mood, doubt: job.doubt, proof, tea: job.tea,
    siftah: siftah !== null && siftah.day === day && siftah.kind,
  });
  const cards = job.already === true && !job.extra && usesIt(person) ? { limit: at.limit * leaves(person), before: at.limit } : {};
  return { ...at, ...cards, cost: outlay(lines), patience: at.patience * (job.extra ? DOOR.again.patience : 1) };
}

/** The line this one takes the place of: the same part, or "nothing wrong with it" after all. */
function replaced(job: Job): Claim | null {
  const { extra, claim: first } = job;
  if (!extra || first === null) return null;
  return lineFor(job, extra.slot) ?? (first.slot === null ? first : null);
}

/** What the bill comes to without that line. */
function restOf(job: Job): number {
  const instead = replaced(job);
  return job.price! - (instead === null ? 0 : agreedFor(job, instead));
}

export function claim(game: Here, { job: id, slot, action, price, grade = 'original' }: On<'job.claim'>): void {
  const job = jobOf(game, id);
  // Until you have shaken once, it can still all be one sum.
  const early = job.stage === 'haggle' && job.shake!.count === 1 && job.shake!.end === 'none' && !job.extra && job.shown.length === 0;
  if (job.stage !== 'talk' && job.stage !== 'work' && !early) throw new Error(`Job ${id} is past that`);
  const needs = action !== 'nothing' && action !== 'later';
  if (needs !== (slot !== null)) throw new Error(`'${action}' ${needs ? 'needs a part' : 'is about no part'}`);
  delete job.homeIn;
  const person = who(game, job.who);
  const part = kindOf(carOf(game, job)!, slot);
  if (needs && part === null) throw new Error(`There is no slot '${slot}'`);
  const { word } = trustOf(game, job.who);

  if (action === 'later') {
    const stays = job.going === undefined && (word >= 0.5 || person.lonely === true);
    if (stays) job.near = [];
    job.later = true;
    return said(game, job.who, 'claim.waits', { stays }, id);
  }
  // They only want their car now. Whoever has shaken your hand on something pays for that, and for nothing else.
  if (job.going !== undefined) {
    if (job.price !== null && part !== null) return said(game, job.who, 'also.declines', { part, price }, id);
    return said(game, job.who, 'claim.only_car', { apart: job.going === 'apart' }, id);
  }
  const { prices } = game.content;
  const line: Claim = { slot, part, action, grade, price, fair: fairPrice(prices, part, action, grade), cost: costOf(prices, { part, action }) };
  const also = put(job, line, early);
  const had = action === 'replace' ? lastOne(game, job, slot!) : null;
  const asks = had !== null && wonders(person);
  const doubt = Math.max(doubtOf(game, job, line), asks ? clamp(DOOR.another.doubt * (1.3 - word)) : 0);
  if (!also) job.shown = [];
  // "And while I'm in there." Everybody has heard that one before.
  job.doubt = also ? Math.max(job.doubt, doubt, job.extra ? clamp(DOOR.again.doubt * (1.3 - word)) : 0) : doubt;
  game.emit({ type: 'job.claimed', job: id, who: job.who, part, action, price, cost: line.cost ?? null, also });
  if (needs && price > 0 && job.already !== true && doneAlready(game, job, carOf(game, job)!)) {
    // "Fine, do it" is not what anybody says about something that is done.
    job.already = true;
    said(game, job.who, 'deal.done_already', { part: part!, action, gone: job.signs[0]?.what ?? null, uses: usesIt(person), manner: person.manner }, id);
  } else if (action === 'nothing' && job.doubt < 0.5) said(game, job.who, 'claim.relieved', { price, shown: job.explained === true }, id);
  else if (job.already !== true || job.extra) {
    if (job.doubt < 0.35 || person.poker) said(game, job.who, 'claim.believes', { part, action }, id);
    else said(game, job.who, 'claim.doubts', { part, action, why: person.cars >= P.knows ? 'knows' : 'feels' }, id);
  }
  if (had !== null) asksAgain(game, job, had, line, asks);
  if (action === 'replace' && (asks || word < street.oldPart) && job.old === undefined) {
    job.old = { slot: slot!, how: 'asked', ...(asks ? { again: had.id } : {}) };
    said(game, job.who, 'claim.old_part', { part: part! }, id);
  }
  putOut(game, job, asking(job).reduce((sum, one) => sum + one.price, 0));
}

/** Where a line goes on the bill. True if it comes on top of something. */
function put(job: Job, line: Claim, early: boolean): boolean {
  const { also = [] } = job;
  job.shake = null;
  // "There's nothing wrong with it" takes back everything you have said so far.
  if (job.claim === null || job.stage === 'talk' || line.slot === null) {
    Object.assign(job, { claim: line, also: [], extra: null, price: null });
    delete job.old;
    return false;
  }
  if (early && job.claim.slot === line.slot) {
    job.claim = line;
    return false;
  }
  const same = also.findIndex(({ slot }) => slot === line.slot);
  if (same < 0 && line.slot !== job.claim.slot && job.claim.slot !== null && also.length >= MOST) throw new Error('They have heard enough for one day');
  if (!early) job.extra = line;
  else if (same < 0) job.also = [...also, line];
  else also[same] = line;
  return true;
}

/** A price, and a hand put out with it. */
function putOut(game: Here, job: Job, price: number): void {
  const { id } = job;
  const person = who(game, job.who);
  const at = stance(game, job);
  if (price <= 0) return agree(game, job, 0);
  const usual = person.manner !== 'sport' && regard(trustOf(game, job.who)) >= S.usual.trust && job.doubt < 0.35;
  if (usual && price <= Math.min(at.limit, at.worth * S.usual.upTo)) {
    said(game, job.who, 'shake.usual', { price }, id);
    return agree(game, job, price);
  }
  if (insults(person, price, at)) {
    game.emit({ type: 'job.insulted', job: id, who: job.who, price });
    said(game, job.who, 'shake.insulted', { price }, id);
    at.limit *= S.insulted.limit;
    if (at.before !== undefined) at.before *= S.insulted.limit;
    at.patience *= S.insulted.patience;
    if (game.state.desk.siftah?.day !== game.state.clock.day) game.state.desk.siftah = { day: game.state.clock.day, kind: false };
  }
  job.shake = takeHand(person, price, at);
  job.stage = 'haggle';
  touches(game, id);
  after(game, job, null);
}

export function show(game: Here, { job: id, what }: { job: number; what: Proof }): void {
  const job = jobOf(game, id);
  if (job.shake === null || job.stage !== 'haggle') throw new Error('Nobody is looking at your hands');
  const lines = asking(job);
  const slot = lines[0]!.slot;
  if (job.shown.some((one) => one.what === what && (one.slot === undefined || one.slot === slot))) throw new Error(`They have seen the ${what}`);
  const person = who(game, job.who);
  const run = carOf(game, job)!;
  const strength = Math.max(...lines.map((line) => strengthOf(what, person, job, line, run)));
  job.shown.push({ what, strength, slot });
  job.doubt = strength < 0 ? 1 : job.doubt * (1 - (1 - P.settles) * strength);
  const facts = { what, part: kindOf(run, slot) };
  said(game, job.who, strength < 0 ? 'proof.backfires' : strength > 0.35 ? 'proof.convinces' : 'proof.shrugs', facts, id);
  showThem(person, job.shake, strength);
  after(game, job, null);
}

export function shake(game: Here, { job: id, type: _, ...move }: On<'job.shake'>): void {
  const job = jobOf(game, id);
  if (job.shake === null || job.stage !== 'haggle') throw new Error('Nobody is holding your hand');
  const { theirs } = job.shake;
  pump(who(game, job.who), job.shake, move as Move);
  after(game, job, move as Move, theirs);
}

/** What everybody sees and hears of the last shake. `before` is the number they had said before it. */
function after(game: Here, job: Job, act: Move | null, before?: number): void {
  const { hidden: _, ...hands } = job.shake!;
  const { yours, theirs, count, middle, end, price, opened } = hands;
  game.emit({ type: 'job.shaken', job: job.id, who: job.who, hands: structuredClone(hands) as Hands });
  if (end === 'deal') {
    // Whoever comes down to a number that has already been said takes the other one's.
    const whose = middle !== null && price === middle ? 'middle' : before !== undefined && price <= before ? 'theirs' : 'yours';
    said(game, job.who, 'shake.deal', { price, opened, whose, done: job.already === true && !job.extra }, job.id);
    return agree(game, job, price);
  }
  if (end === 'off') {
    if (job.extra) return declines(game, job);
    if (act?.move !== 'let go') said(game, job.who, 'shake.leaves', { yours, theirs }, job.id);
    return leave(game, job);
  }
  if (act?.move === 'clap') said(game, job.who, 'shake.not_yet', { yours, theirs }, job.id);
  else said(game, job.who, 'shake.offers', { count, yours, theirs }, job.id);
  if (middle !== null && game.state.people['seref'] !== undefined) said(game, 'seref', 'shake.middle', { price: middle }, job.id);
}

/** Not that as well, or not for that. The rest stays as it was agreed. */
function declines(game: Here, job: Job): void {
  const { part, price } = job.extra!;
  Object.assign(job, { extra: null, stage: 'work' });
  if (job.old !== undefined && lineFor(job, job.old.slot) === undefined) delete job.old;
  said(game, job.who, 'also.declines', { part: part!, price }, job.id);
}

export function agree(game: Here, job: Job, price: number): void {
  const { desk, clock: { day } } = game.state;
  const { extra } = job;
  if (extra) {
    const instead = replaced(job);
    const rest = restOf(job);
    share([extra], price);
    if (instead !== null && instead === job.claim) job.claim = extra;
    else job.also = [...(job.also ?? []).filter((one) => one !== instead), extra];
    Object.assign(job, { extra: null, price: rest + price });
  } else {
    share(linesOf(job), price);
    job.price = price;
    job.stayed = job.near.includes(job.who);
  }
  job.stage = 'work';
  if (hearsNothing(game, job)) job.homeIn = DOOR.homeIn;
  if (desk.siftah?.day !== day) desk.siftah = { day, kind: price <= 1.1 * linesOf(job).reduce((sum, { fair }) => sum + fair, 0) };
  game.emit({ type: 'job.agreed', job: job.id, who: job.who, price: job.price! });
}
