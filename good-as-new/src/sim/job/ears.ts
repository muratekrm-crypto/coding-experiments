/**
 * The owner's ears. They have listened to the car when it came, and they listen again when it goes.
 * What is better and what is worse is the difference between the two, and nobody in here asks why:
 * that is for whoever has to answer for it.
 */
import { signals } from '../car/machine/index.ts';
import { byEar } from '../car/observe/ears.ts';
import { hold, running } from '../car/observe/trials.ts';
import type { Heard, Smells } from '../car/observe/types.ts';
import { fork } from '../car/run.ts';
import type { CarRun } from '../car/run.ts';
import type { SlotId } from '../car/types.ts';
import { line } from '../num.ts';
import { notice, still } from '../people/notice.ts';
import type { Sign } from '../people/notice.ts';
import type { How } from '../people/lines.ts';
import { TUNE } from '../people/tune.ts';
import type { Character } from '../people/types.ts';
import { lineFor } from './bill.ts';
import { carOf, driverOf, isShop, who } from './inside.ts';
import type { Here } from './inside.ts';
import { suspects, without, worked } from './harm.ts';
import { DOOR } from './tune.ts';
import type { Felt, Job } from './types.ts';

/** How many of your parts somebody would think of before they shrug. */
const GUESSES = 6;

/** Whether two signs are the same thing, however strong. */
export const alike = (a: Sign, b: Sign): boolean =>
  a.what === b.what && a.smell === b.smell && a.noise?.kind === b.noise?.kind && a.noise?.beat === b.noise?.beat;

/** How much there was of it in a whole morning. */
const much = ({ strength, share }: Sign): number => strength * share;

/**
 * The same car, twice. What has got rarer is better, but what they have met a little more often is no
 * news: one morning is too short to count. Nor is what a worse one had hidden: with a cylinder dead it
 * had no strength either, and they have driven it like that for days.
 */
export function compare(came: readonly Sign[], goes: readonly Sign[]): Felt {
  const clear = (sign: Sign) => sign.strength > TUNE.faint && much(sign) > DOOR.passing;
  const known = (sign: Sign) => (sign.what === 'flat' && came.some(({ what }) => what === 'limp'))
    || came.some((one) => alike(one, sign) && one.strength > DOOR.louder * sign.strength && much(sign) - much(one) < DOOR.oftener);
  return {
    better: came.filter((sign) => clear(sign) && !still(sign, goes)),
    worse: goes.filter((sign) => clear(sign) && !known(sign)),
  };
}

/** What somebody has noticed on their way to you. */
export function noticed(game: Here, about: Pick<Job, 'car' | 'who'>): Sign[] {
  return notice(carOf(game, about)!, driverOf(game, who(game, about.who)), game.state.desk.roads[about.car] ?? []);
}

/** What they notice about it now. */
export function listens(game: Here, job: Job, run: CarRun): Sign[] {
  // What the road has said is out of date as soon as somebody has worked on it.
  const troubles = worked(run, job, isShop(game, job)) ? [] : game.state.desk.roads[job.car] ?? [];
  return notice(run, driverOf(game, who(game, job.who)), troubles);
}

/** What there is while you both stand beside it and it has just been started. */
export interface Beside {
  runs: boolean;
  heard: Heard[];
  steam: number;
  lamp: number;
  uneven: number;
  smells: Smells;
}

export function beside(run: CarRun): Beside {
  const copy = running(run);
  const { lamps, smoke, smells, shake } = signals(copy);
  const heard = byEar(copy, signals(copy), 'front');
  hold(copy, 2500, 0.8);
  return {
    runs: copy.live.running, lamp: lamps.charge, uneven: shake.uneven, smells: { ...smells },
    steam: Math.max(0, ...smoke.steam.map(({ amount }) => amount)),
    heard: copy.live.running ? [...heard, ...byEar(copy, signals(copy), 'front')] : [],
  };
}

/**
 * How it gets out of here. One that doesn't start goes the way it came; one that came on its own wheels and
 * doesn't start any more goes on the hook, and so does one that isn't all there. `at`: if it has been started already.
 */
export function leavesHow(run: CarRun | null, came: How | undefined, whole = true, at?: Beside): How {
  if (run === null || (whole && (at ?? beside(run)).runs)) return 'wheels';
  return whole && came === 'pushed' ? 'pushed' : 'towed';
}

const loudness = ({ heard }: Beside, { noise }: Sign): number =>
  Math.max(0, ...heard.filter((one) => one.kind === noise?.kind && one.beat === noise.beat).map(({ loud }) => loud));

/** Whether what they came for can be heard, or the key says it. Nobody misses that: they know what to listen for. */
export function stillPlain(at: Beside, sign: Sign): boolean {
  if (sign.what === 'start' || sign.what === 'died') return !at.runs;
  return sign.noise !== undefined && loudness(at, sign) > 0.6 * sign.noise.loud;
}

/** How good an ear somebody has: whoever knows cars, and whoever can tell you exactly how it went. */
export const ear = ({ cars, witness }: Character): number => Math.max(cars, DOOR.listens * witness.kind);

/** Whether this person would say "And that?" about something that wasn't there before. */
export function minds(who: Character, at: Beside, sign: Sign): boolean {
  switch (sign.what) {
    case 'start': case 'died': return !at.runs;
    case 'steam': return at.steam > 0.12;
    case 'lamp': return at.lamp > 0.35;
    case 'limp': return at.uneven > DOOR.uneven;
    case 'smell': return at.smells[sign.smell!] > 0.3 && who.nose.car >= DOOR.smells;
    case 'noise': {
      const loud = loudness(at, sign);
      const { faint, roars } = DOOR.loud;
      return loud > faint && ear(who) >= DOOR.takes[sign.noise!.kind] * (1 - line(loud, faint, roars));
    }
    default: return false;
  }
}

/** Which of your parts it comes from: the one without which it wouldn't be there. Null if it is none of them. */
export function comesFrom(game: Here, job: Job, run: CarRun, sign: Sign): SlotId | null {
  const driver = driverOf(game, who(game, job.who));
  return suspects(run, job, isShop(game, job)).slice(0, GUESSES)
    .find((slot) => !still(sign, notice(without(fork(run), slot), driver, []))) ?? null;
}

/** Whether what you have told them is all there is to it: what you have owned up to, and tape they know to be tape. */
export function isTold(game: Here, job: Job, run: CarRun, sign: Sign): boolean {
  const patched = Object.keys(run.car.parts).filter((slot) => run.car.parts[slot]!.patch !== null);
  const known = patched.filter((slot) => job.said?.say === 'holds' || lineFor(job, slot)?.action === 'mend');
  const slots = new Set([...(job.told ?? []).flatMap(({ slot }) => slot ?? []), ...known]);
  if (slots.size === 0) return false;
  const copy = fork(run);
  for (const slot of slots) without(copy, slot);
  return !still(sign, notice(copy, driverOf(game, who(game, job.who)), []));
}

