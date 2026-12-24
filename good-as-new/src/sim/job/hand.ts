/** You give it back: the engine is started, you say one sentence, they pay. */
import { observe } from '../car/observe/index.ts';
import type { SlotId } from '../car/types.ts';
import type { CarRun } from '../car/run.ts';
import type { Sentence } from '../people/lines.ts';
import { notice, still, together } from '../people/notice.ts';
import type { Sign } from '../people/notice.ts';
import { workBefore } from '../people/tell.ts';
import { TUNE } from '../people/tune.ts';
import type { PersonId } from '../people/types.ts';
import { owe, reveal, settle } from './back.ts';
import { carOf, driverOf, isOwner, isShop, jobOf, kindOf, pay, said, who } from './inside.ts';
import type { Here } from './inside.ts';
import { owing, truthOf, workOn } from './truth.ts';
import type { Finding, Gap, Job } from './types.ts';

/** What you know to be untrue while you say it. */
const LIES: readonly Gap[] = ['patch', 'unchanged', 'used', 'invented'];

/** Whether what they came for can be heard, or the key says it, while you both stand there. */
function plain(run: CarRun, sign: Sign): boolean {
  if (sign.what === 'start') {
    const seen = observe(run, { kind: 'key' });
    return seen.test === 'key' && !run.live.running && (!seen.key.starts || seen.key.clicks > 0);
  }
  if (sign.noise === undefined) return false;
  const { kind, beat, loud } = sign.noise;
  return together(run).heard.some((one) => one.kind === kind && one.beat === beat && one.loud > 0.6 * loud);
}

export function hand(game: Here, { job: id, say, slot = null }: { job: number; say: Sentence; slot?: SlotId | null }): void {
  const job = jobOf(game, id);
  if (say === 'more' && slot === null) throw new Error('Something else is coming. What?');
  if (job.claim === null && say === 'free' && job.stage === 'talk') {
    // Two turns of a spanner, and no price was ever named.
    owe(game, job);
    job.owed = false;
  }
  if (job.stage !== 'work' || job.claim === null) throw new Error(`Job ${id} has not been agreed`);
  const { claim } = job;
  const person = who(game, job.who);
  const run = carOf(game, job)!;
  const [sign] = job.signs;
  const { day, minute } = game.state.clock;

  const there = sign !== undefined && plain(run, sign);
  if (there && say !== 'free' && (claim.action !== 'nothing' || job.owed)) {
    said(game, job.who, 'hand.still', { what: sign.what }, id);
    game.emit({ type: 'job.refused', job: id, who: job.who });
    return;
  }

  const old = job.owed ? jobOf(game, job.back!) : null;
  const [undone] = old === null || old.outcome === 'settled' ? [] : owing(run, old, job, isShop(game, job));
  if (undone !== undefined) {
    said(game, job.who, 'amends.waits', { part: kindOf(run, undone.slot)! }, id);
    game.emit({ type: 'job.refused', job: id, who: job.who });
    return;
  }

  const agreed = job.price!;
  const { mend } = game.content.prices;
  job.said = { say, slot, day, minute };
  // Whoever admits that it is only a patch gets paid for a patch. That is what the truth costs.
  job.paid = say === 'free' ? 0 : say === 'holds' && claim.action !== 'mend' ? Math.min(agreed, mend) : agreed;
  const work = workOn(run, job, isShop(game, job));
  for (const line of work) {
    const patch = line.act === 'patch.put' ? run.car.parts[line.on!]!.patch : null;
    if (patch !== null) job.patched[line.on!] = patch.material;
  }
  job.truth = truthOf(run, job, game.content.prices, isShop(game, job));
  const told = claim.action === 'mend' || say === 'holds';
  job.promised = told ? TUNE.promise.patch : TUNE.promise.repair;
  // An old car smells of petrol a little on every hill. That brings nobody back.
  const felt = sign !== undefined && sign.strength > TUNE.faint;
  job.rest = felt && (there || still(sign, notice(run, driverOf(game, person), []))) ? sign.what : null;
  job.outcome = 'running';
  const here = job.near;
  Object.assign(job, { stage: 'done', near: [] });
  delete game.state.desk.roads[job.car];

  said(game, job.who, 'hand.takes', { say, price: job.paid }, id);
  if (agreed > 0) {
    const { with: kind, share } = person.pays ?? { with: null, share: 0 };
    said(game, job.who, 'hand.pays', { price: job.paid, agreed, with: job.paid > 0 ? kind : null }, id);
    pay(game, Math.round(job.paid * (1 - share)), 'job');
  }
  game.emit({ type: 'job.handed', job: id, who: job.who, say, paid: job.paid, told, minutes: TUNE.minutes.hand });
  if (old !== null) settle(game, old, 'fix');

  comesOut(game, job, here);
}

/** Some of it comes out while they still stand there. */
function comesOut(game: Here, job: Job, here: readonly PersonId[]): void {
  const person = who(game, job.who);
  const saw = (id: PersonId, { what, slot }: Finding) =>
    (what === 'patch' && job.watched.some((one) => one.who === id && one.slot === slot))
    // To see that nothing is being changed you have to know which end is the engine.
    || (what === 'unchanged' && id === job.who && job.stayed && person.cars >= 0.1);
  for (const id of new Set([job.who, ...here, ...job.watched.map((one) => one.who)])) {
    reveal(game, job, id, job.truth.filter((finding) => saw(id, finding)), 'seen');
  }
  // Whoever undid it knows what should have been done up.
  const run = carOf(game, job)!;
  const own = workBefore(run.car.log, isOwner(game, job), job.opened)?.on;
  const theirs = own === undefined ? null : run.spec.bolts[own]?.slot ?? (run.spec.slots[own] === undefined ? null : own);
  const { claim } = job;
  if (theirs !== null && claim?.slot != null && claim.slot !== theirs && !(run.plan.bolts.get(claim.slot) ?? []).includes(own!)) {
    reveal(game, job, job.who, job.truth.filter(({ what }) => LIES.includes(what) || what === 'needless'), 'own hand');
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
