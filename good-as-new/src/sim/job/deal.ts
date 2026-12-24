/** You say what it is and what it costs, and hold out your hand. */
import { TUNE } from '../people/tune.ts';
import { regard } from '../people/opinion.ts';
import type { Proof } from '../people/types.ts';
import { clamp } from '../num.ts';
import { carOf, jobOf, kindOf, said, trustOf, who } from './inside.ts';
import type { Hands, Here, JobCommand } from './inside.ts';
import { strengthOf } from './proof.ts';
import { insults, pump, showThem, takeHand } from './shake.ts';
import type { Move, Stance } from './shake.ts';
import type { Job } from './types.ts';
import { fairPrice, stanceOf } from './worth.ts';

type On<T extends JobCommand['type']> = Extract<JobCommand, { type: T }>;

const { shake: S, proof: P, street } = TUNE;

/** How little they believe it. Nobody knows what is true; they go by what they have seen you do, and by your face. */
function doubtOf(game: Here, job: Job): number {
  const { nose, cars } = who(game, job.who);
  const { slot, action } = job.claim!;
  const { word } = trustOf(game, job.who);
  // "Nothing wrong with it", to somebody who has heard it himself.
  if (slot === null) return action === 'nothing' && job.signs.length > 0 ? 0.6 * (1.2 - word) : 0;
  const looked = job.looked[slot];
  const doubt = looked === true ? 0
    : looked === false ? P.lie * nose.you
    : job.tests === 0 ? P.blind * (0.3 + 0.7 * cars) : P.guess;
  return clamp(doubt * (1.3 - word));
}

function stance(game: Here, job: Job): Stance {
  const { clock: { day }, desk: { siftah } } = game.state;
  const proof = Math.max(0, ...job.shown.map(({ strength }) => strength));
  return stanceOf(who(game, job.who), job.claim!.fair, job.today, {
    ...trustOf(game, job.who), mood: game.state.people[job.who]!.mood, doubt: job.doubt, proof, tea: job.tea,
    siftah: siftah !== null && siftah.day === day && siftah.kind,
  });
}

export function claim(game: Here, { job: id, slot, action, price, grade = 'original' }: On<'job.claim'>): void {
  const job = jobOf(game, id);
  if (job.stage !== 'talk' && job.stage !== 'work') throw new Error(`Job ${id} is past that`);
  const needs = action !== 'nothing' && action !== 'later';
  if (needs !== (slot !== null)) throw new Error(`'${action}' ${needs ? 'needs a part' : 'is about no part'}`);
  const person = who(game, job.who);
  const part = kindOf(carOf(game, job)!, slot);
  if (needs && part === null) throw new Error(`There is no slot '${slot}'`);
  const { word } = trustOf(game, job.who);

  if (action === 'later') {
    const stays = word >= 0.5 || person.lonely === true;
    if (stays) job.near = [];
    return said(game, job.who, 'claim.waits', { stays }, id);
  }
  job.claim = { slot, part, action, grade, price, fair: fairPrice(game.content.prices, part, action, grade) };
  job.shake = null;
  job.shown = [];
  job.doubt = doubtOf(game, job);
  game.emit({ type: 'job.claimed', job: id, who: job.who, part, action, price });
  if (action === 'nothing' && job.doubt < 0.5) said(game, job.who, 'claim.relieved', { price }, id);
  else if (job.doubt < 0.35 || person.poker) said(game, job.who, 'claim.believes', { part, action }, id);
  else said(game, job.who, 'claim.doubts', { part, action, why: person.cars >= P.knows ? 'knows' : 'feels' }, id);
  if (action === 'replace' && word < street.oldPart) said(game, job.who, 'claim.old_part', { part: part! }, id);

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
    at.patience *= S.insulted.patience;
    if (game.state.desk.siftah?.day !== game.state.clock.day) game.state.desk.siftah = { day: game.state.clock.day, kind: false };
  }
  job.shake = takeHand(person, price, at);
  job.stage = 'haggle';
  after(game, job, null);
}

export function show(game: Here, { job: id, what }: { job: number; what: Proof }): void {
  const job = jobOf(game, id);
  if (job.shake === null || job.stage !== 'haggle') throw new Error('Nobody is looking at your hands');
  if (job.shown.some((one) => one.what === what)) throw new Error(`They have seen the ${what}`);
  const person = who(game, job.who);
  const run = carOf(game, job)!;
  const strength = strengthOf(what, person, job, run);
  job.shown.push({ what, strength });
  job.doubt = strength < 0 ? 1 : job.doubt * (1 - (1 - P.settles) * strength);
  const facts = { what, part: kindOf(run, job.claim!.slot) };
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
    said(game, job.who, 'shake.deal', { price, opened, whose }, job.id);
    return agree(game, job, price);
  }
  if (end === 'off') {
    if (act?.move !== 'let go') said(game, job.who, 'shake.leaves', { yours, theirs }, job.id);
    return leave(game, job);
  }
  if (act?.move === 'clap') said(game, job.who, 'shake.not_yet', { yours, theirs }, job.id);
  else said(game, job.who, 'shake.offers', { count, yours, theirs }, job.id);
  if (middle !== null && game.state.people['seref'] !== undefined) said(game, 'seref', 'shake.middle', { price: middle }, job.id);
}

export function agree(game: Here, job: Job, price: number): void {
  const { desk, clock: { day } } = game.state;
  job.price = price;
  job.stage = 'work';
  job.stayed = job.near.includes(job.who);
  if (desk.siftah?.day !== day) desk.siftah = { day, kind: price <= 1.1 * job.claim!.fair };
  game.emit({ type: 'job.agreed', job: job.id, who: job.who, price });
}

/** They take the car as it is. */
export function leave(game: Here, job: Job): void {
  job.stage = 'done';
  job.outcome = 'left';
  job.near = [];
  game.emit({ type: 'job.left', job: job.id, who: job.who });
}
