/**
 * What you did comes back to you, out of somebody's mouth and never from the game: thanks, what is
 * said about you, and somebody who wants the same. Here is when. Who thanks you and how is in
 * `thanks.ts`, and that knows no more than the owner does. What is being said is in `hearsay.ts`.
 *
 * A street isn't a mailbox. Two things a day at most, whatever they are. Nobody interrupts a handshake,
 * and whoever crosses the street does so while you have your arms in another car.
 */
import type { KindId, SlotId } from '../car/types.ts';
import type { Job } from '../job/types.ts';
import { heaviest, isGood, knowsOf, mention, news, overTea, wants, worst } from './hearsay.ts';
import type { Action } from './lines.ts';
import { needFor } from './needs.ts';
import type { SignKind } from './notice.ts';
import { characterOf } from './opinion.ts';
import { begin } from './talk.ts';
import { drives, forgetFor, full, isMute, isOpen, jobOf, leftOf, note, numberOf, said, spokenToday, today } from './tally.ts';
import type { Here } from './tally.ts';
import { alike, asSaid, fresh, pick, SPOKEN, whyOf } from './thanks.ts';
import type { Left, Street } from './thanks.ts';
import { TUNE } from './tune.ts';
import type { Echo, PersonId, StoryKind, Way } from './types.ts';

export type EchoCommand =
  /**
   * While they stand there and have thanked you: you nod, or you say what you really did (`job.own`).
   * `slot`: about which part, if it isn't the one they thank you for. Saying nothing is no answer, and no lie.
   */
  { type: 'echo.answer'; how: 'nod' | 'own'; slot?: SlotId };

export type EchoEvent =
  /**
   * They let you know that it went well. What they thank you for is what you said, not what is so.
   * `by`: who tells you. `car`: the real one, if it is still about: when it `passes` or `hoots`, let it
   * drive by as it is now. `with`: what lies at the door.
   */
  | {
    type: 'echo.thanks'; job: number; who: PersonId; by: PersonId; how: Way;
    part: KindId | null; action: Action; say: Left['say']; days: number; car: string | null; with: string | null;
  }
  | { type: 'echo.answered'; job: number; who: PersonId; how: 'nod' | 'own' }
  /** Somebody has told you what is being said. `job`: the one it is about, `whom`: its owner, if they still know. The words go with it as `arrive.heard` or `street.seref`. */
  | { type: 'echo.heard'; job: number; by: PersonId; at: 'door' | 'tea'; story: StoryKind; whom: PersonId | null }
  /** Somebody wants what you said you did there. `from`: whose car that was. */
  | { type: 'echo.wants'; job: number; who: PersonId; from: PersonId; part: KindId; action: Action };

// ——— What they take home ———

/** A car leaves. From now on somebody has something to tell. */
export function remember(game: Here, id: number): void {
  const { state, content } = game;
  const { echo } = state;
  const job = jobOf(game, id);
  // That this one was put right at last they have said when they took it.
  // And nobody thanks you for not knowing.
  if (job.owed || job.claim === null || job.unfound === true) return;
  const { felt } = echo;
  const mine = felt?.job === id ? felt : null;
  echo.felt = null;
  if (mine?.worse) return;
  const who = characterOf(state, content, job.who);
  const left = asSaid(job, numberOf(state), needFor(state, content, job.who, job.opened.day), game.rng('echo'));
  echo.out.push(mine === null ? left : { ...left, gone: mine.gone });
  const told = state.talk.stories.some((one) => one.job === id && one.kind === 'free');
  if (Object.keys(who.talks).length > 0 && !who.poker && !told) begin(state, 'praise', job.who, { whom: job.who, job: id });
}

/** What the owner noticed when they drove off. It may be said before the car has left or after. */
export function felt(game: Here, { job, better, worse }: { job: number; better: readonly { what: SignKind }[]; worse: readonly unknown[] }): void {
  const left = leftOf(game, job);
  if (left === undefined) game.state.echo.felt = { job, gone: better[0]?.what ?? null, worse: worse.length > 0 };
  else if (worse.length > 0) forget(game, job);
  else left.gone = better[0]?.what ?? null;
}

/** They heard it in your voice, and said so. They won't thank you for that. */
export function hush(game: Here, job: number): void {
  const left = leftOf(game, job);
  if (left !== undefined) left.quiet = true;
  unsay(game, job);
}

/** They know better now. Nor do they thank you for the other thing, on the day on which they have found out the one. */
export function forget(game: Here, job: number): void {
  unsay(game, job);
  const { who } = jobOf(game, job);
  for (const left of game.state.echo.out) if (left.who === who) forgetFor(game, left.job);
}

/** Nobody goes on praising what has just let them down. */
function unsay({ state: { talk, people } }: Here, id: number): void {
  const praise = talk.stories.find(({ job, kind }) => job === id && kind === 'praise');
  if (praise === undefined) return;
  talk.stories = talk.stories.filter((one) => one !== praise);
  // The next story may get its number, and nobody has heard that one yet.
  for (const person of Object.values(people)) person.heard = person.heard.filter(({ story }) => story !== praise.id);
}

// ——— The day ———

/** Looks 120 times a second, and nearly always there is nothing to see. */
export function look(game: Here): void {
  const { echo, clock: { minute }, jobs } = game.state;
  if (!isOpen(game.state)) return;
  if (echo.number !== numberOf(game.state)) dawn(game);
  if (echo.door !== null) come(game);
  const { here } = echo;
  if (here !== null && (here.until === null ? !jobs.some(({ who, stage }) => who === here.who && stage !== 'done') : minute >= here.until)) echo.here = null;
  if (echo.next.length === 0 || jobs.some(({ stage }) => stage === 'haggle')) return;
  // Whoever wants to say something waits until you have your arms in another car. The road waits for nobody.
  const busy = isBusy(game);
  const next = echo.next.find(({ way, at }) => minute >= at && (busy || !SPOKEN.includes(way)) && !waits(echo, way));
  if (next !== undefined) now(game, next);
}

const isBusy = ({ state: { days, jobs } }: Here): boolean => days?.quiet === true || jobs.some(({ stage }) => stage === 'work');

/** Two silent cars one after the other tell you nothing. Whoever has something to say today says it in between. */
const waits = (echo: Echo, way: Way): boolean => way === 'passes' && isMute(echo) && echo.next.some((one) => SPOKEN.includes(one.way));

function now(game: Here, next: Echo['next'][number]): void {
  const { echo } = game.state;
  echo.next = echo.next.filter((one) => one !== next);
  const left = leftOf(game, next.job);
  // Since this morning it may have been pushed past here. Then nobody says today how well it runs.
  if (left !== undefined && next.way !== 'leaves' && !drives(game, left.car)) return;
  // Somebody else has thanked you since this morning. There is tomorrow.
  if (SPOKEN.includes(next.way) && spokenToday(echo)) return;
  if (next.way === 'passes' && isMute(echo) && !full(echo) && instead(game)) {
    if (left !== undefined && leftOf(game, next.job) !== undefined) echo.next.push({ ...next, at: game.state.clock.minute + TUNE.echo.stands });
    return;
  }
  // One car more on the road is traffic, and no news.
  if (left !== undefined && (!full(echo) || (next.way === 'passes' && isLast(left, echo) && today(echo) === TUNE.echo.day))) thank(game, left, next.way, next.by);
}

/** Somebody with a mouth or a horn goes first, if there is one: about their own car, or about the one that would have been silent. */
function instead(game: Here): boolean {
  const { echo } = game.state;
  const free = echo.out.filter(({ job, who }) => !comes(game, who) && !echo.next.some((other) => other.job === job));
  const one = (isBusy(game) && !spokenToday(echo) ? pick(free, streetOf(game), true) : null) ?? pick(free, streetOf(game), false);
  if (one === null || one.way === 'passes') return false;
  thank(game, one.left, one.way, one.way === 'friend' ? streetOf(game).friendOf(one.left)! : one.left.who);
  return true;
}

/** Nobody else is coming today. You sit there with your tea, and whoever still wanted to look in does it now. */
export function quiet(game: Here): void {
  const { echo } = game.state;
  for (let next = echo.next[0]; next !== undefined; next = echo.next[0]) now(game, echo.next.find(({ way }) => !waits(echo, way)) ?? next);
  if (full(echo)) return;
  const speaks = (): boolean => !spokenToday(echo) && plan(game, true, 0);
  if (isMute(echo) ? speaks() || plan(game, false, 0) : plan(game, false, 0) || speaks()) quiet(game);
}

/** The shutter goes up: Şeref brings the first tea, something may lie at the door, and somebody has made up their mind. */
function dawn(game: Here): void {
  const { state } = game;
  const { echo } = state;
  const { from, to, within, day: most } = TUNE.echo;
  const number = numberOf(state);
  Object.assign(echo, { number, next: [], here: null });
  echo.out = echo.out.filter((one) => number - one.number <= within);
  overTea(game);
  const roll = game.rng('echo');
  const middle = (from + to) / 2;
  // Whoever comes today with something on their mind goes first.
  const free = (): boolean => today(echo) + echo.next.length + burdened(game) < most;
  if (free()) plan(game, true, Math.round(roll.range(from, middle)));
  while (free() && plan(game, false, Math.round(roll.range(middle, to))));
  // Whoever would have forgotten it by tomorrow has to go past here anyway.
  for (const left of echo.out) {
    if (!isLast(left, echo) || echo.next.some(({ job }) => job === left.job) || comes(game, left.who) || !streetOf(game).drives(left)) continue;
    echo.next.push({ job: left.job, way: 'passes', by: left.who, at: Math.round(roll.range(from, to)) });
  }
}

const isLast = (left: Left, { number }: Echo): boolean => number - left.number >= TUNE.echo.within;

/** Whoever has something to be done today will say it then. */
const comes = ({ state: { days } }: Here, who: PersonId): boolean => days?.callers.some((one) => one.who === who && one.stage === 'expected') ?? false;

/** Somebody makes up their mind to let you know, if there is anybody who would. */
function plan(game: Here, spoken: boolean, at: number): boolean {
  const { echo } = game.state;
  const street = streetOf(game);
  const one = pick(echo.out.filter(({ job, who }) => !comes(game, who) && !echo.next.some((other) => other.job === job)), street, spoken);
  if (one === null) return false;
  const { left, way } = one;
  if (way === 'leaves') thank(game, left, way, left.who);
  else echo.next.push({ job: left.job, way, by: way === 'friend' ? street.friendOf(left)! : left.who, at });
  return true;
}

/** How many of those who are expected have heard something about you that they won't keep to themselves, and that nobody has told you yet. */
function burdened(game: Here): number {
  return (game.state.days?.callers ?? []).filter(({ who, stage }) => {
    const heard = stage === 'expected' ? worst(game, who) : null;
    return heard !== null && heard.story.yours === undefined;
  }).length;
}

function streetOf(game: Here): Street {
  const { state, content } = game;
  const { cars, echo } = state;
  return {
    number: echo.number, lately: echo.lately, isMute: isMute(echo),
    isAway: ({ car }) => cars !== undefined && cars[car] === undefined,
    characterOf: (who) => characterOf(state, content, who),
    drives: ({ car }) => drives(game, car),
    friendOf: ({ job }) => Object.keys(content.people).find((id) => content.people[id]!.drops === true && knowsOf(game, id, job)) ?? null,
  };
}

/** `ails`: they have come because of something else that it does. */
function thank(game: Here, left: Left, how: Way, by: PersonId, ails = false): void {
  const { state, content } = game;
  const { job, who, part, action, say, day, gone, need, until } = left;
  const { clock, cars, echo } = state;
  const days = clock.day - day;
  const why = whyOf(left);
  const away = cars !== undefined && cars[left.car] === undefined;
  const leaves = away ? TUNE.echo.away : characterOf(state, content, who).leaves ?? null;
  forgetFor(game, job);
  note(game, alike(how, left));
  game.emit({
    type: 'echo.thanks', job, who, by, how, part, action, say, days, car: away ? null : left.car, with: how === 'leaves' ? leaves : null,
  });
  if (how === 'friend') said(game, by, 'thanks.through', { why, part, action, say, days, from: who }, job);
  if (how !== 'crosses' && how !== 'visit') return;
  said(game, who, 'thanks.says', { why, part, action, say, days, need: until !== null && clock.day > until ? need : null, gone, ails }, job);
  echo.here = { job, who, until: how === 'visit' ? null : clock.minute + TUNE.echo.stands };
}

export function answer(game: Here, { how, slot }: EchoCommand): void {
  const { echo, jobs } = game.state;
  if (echo.here === null) throw new Error('Nobody stands there');
  const { job, who } = echo.here;
  game.emit({ type: 'echo.answered', job, who, how });
  const about = slot ?? jobOf(game, job).claim?.slot ?? null;
  if (how === 'nod') echo.nodded = [...echo.nodded, job];
  // Where you have found nothing there is no part to speak of, unless you name one.
  else if (about !== null) game.send({ type: 'job.own', job: jobs.find((one) => one.who === who && one.stage !== 'done')?.id ?? job, slot: about });
  echo.here = null;
}

// ——— At the door ———

/** Nobody thanks you for what they have just come to complain about, or for there being nothing while there is something. */
const isBackAgain = (left: Left, { signs }: Job): boolean =>
  signs.length > 0 && (whyOf(left) === 'nothing' || signs.some(({ what }) => what === left.gone));

/** They have said what the car does. If there is something else, it comes now, and it is one thing. */
export function come(game: Here): void {
  const { state, content } = game;
  const { echo } = state;
  const job = jobOf(game, echo.door!);
  echo.door = null;
  if (job.stage === 'done') return;
  const { who } = job;
  const { poker, from, drops } = characterOf(state, content, who);
  if (job.back !== null) {
    if (echo.nodded.includes(job.back)) said(game, who, 'comeback.thanked', { days: state.clock.day - jobOf(game, job.back).said!.day }, job.id);
    return;
  }
  // The street has other places to talk to you.
  if (poker || (from === 'street' && !drops) || full(echo)) return;
  const bad = worst(game, who);
  if (bad !== null) return mention(game, who, bad, job.id);
  const mine = echo.out.filter((one) => one.who === who && one.number < echo.number);
  // They have asked how you are, and that was that. Unless it's more than that.
  for (const { job: old } of mine) forgetFor(game, old);
  if (!spokenToday(echo)) {
    const own = mine.findLast((one) => !one.quiet && one.car === job.car && !isBackAgain(one, job) && fresh('visit', one, echo));
    if (own !== undefined && game.rng('echo').chance(own.price / TUNE.echo.dear)) return thank(game, own, 'visit', who, job.signs.length > 0);
    const other = echo.out.find((one) => one.number < echo.number && drives(game, one.car) && fresh('friend', one, echo) && knowsOf(game, who, one.job));
    if (other !== undefined) return thank(game, other, 'friend', who);
  }
  if (wants(game, job)) return;
  const good = heaviest(game, news(game, who).filter(({ story }) => isGood(story)), TUNE.echo.weighs.good);
  if (good !== null && game.rng('echo').chance(TUNE.echo.weighs.says)) mention(game, who, good, job.id);
}
