/**
 * What somebody notices about their own car: a copy of it is started in the morning and driven the
 * way they drive, and somebody who isn't a mechanic sits in it with the window down. Nothing here
 * knows what is wrong with the car. All of it comes out of its signals and out of what happened on
 * the road.
 */
import { pullsOver } from '../car/age.ts';
import type { Trouble } from '../car/age.ts';
import { chokeFor } from '../car/driver.ts';
import { strength } from '../car/machine/crank.ts';
import { cruise, rest, signals, stop } from '../car/machine/index.ts';
import { byEar } from '../car/observe/ears.ts';
import { crank, hold, live } from '../car/observe/trials.ts';
import type { Beat, Heard } from '../car/observe/types.ts';
import { fork } from '../car/run.ts';
import type { CarRun } from '../car/run.ts';
import type { NoiseKind, Signals } from '../car/signals.ts';
import type { Driver } from '../car/types.ts';
import { glide } from '../drive/glide.ts';
import type { Shaken } from '../drive/glide.ts';

/** What a noise does over time, the way a mouth can do it. `gap`: a beat that should be there and isn't. */
export type Rhythm = 'even' | 'drifts' | 'steady' | 'gap' | 'once' | 'ragged';

/** When something is there, or there more than at other times. */
export type When =
  | 'always' | 'start' | 'cold' | 'warm' | 'lights' | 'revs' | 'hill' | 'road' | 'standing' | 'rain'
  /** On the loop: round every bend, over every bump, whenever one stops or sets off, and at one speed and no other. */
  | 'bends' | 'bumps' | 'stopping' | 'speed'
  /** When the foot comes off the gas. */
  | 'lifting'
  /** As long as the wheels go round, and not a moment longer, whatever the engine does. */
  | 'rolling';

export type Smell = 'rubber' | 'petrol' | 'sweet' | 'oil' | 'exhaust';

export type SignKind =
  | 'noise'
  /** The key was turned, and it clicked, or groaned, or took for ever. */
  | 'start'
  | 'steam'
  /** Water has to be filled up, and nobody knows where it goes. */
  | 'thirst'
  | 'smell'
  /** It shakes, and hasn't got its strength. */
  | 'limp'
  /** It runs evenly, and hasn't got its strength all the same. */
  | 'flat'
  | 'lamp'
  /** It stopped, or something in it did, and that was that. */
  | 'died';

export interface Sign {
  what: SignKind;
  /** 0 to 1: how hard it is to miss. */
  strength: number;
  /** The most striking first. */
  when: When[];
  /** Minutes from home until it goes, or comes. */
  minutes: number | null;
  noise?: { kind: NoiseKind; beat: Beat; rhythm: Rhythm; rate: number; loud: number; bright: number; from: string };
  smell?: Smell;
  /** For `start`: how it fails. */
  key?: 'clicks' | 'nothing' | 'slow' | 'long';
  /** At how many of the moments they listened it was there. */
  share: number;
  /** From the road: how often. */
  times?: number;
}

/** A moment of an ordinary day at which somebody listens. */
interface Moment {
  at: 'caught' | 'idle' | 'lights' | 'revs' | 'town' | 'hill' | 'open' | 'stand';
  minute: number;
  warm: number;
  heard: Heard[];
  rates: Map<NoiseKind, number>;
  steam: number;
  smells: Record<Smell, number>;
  uneven: number;
  lamp: number;
}

/** What somebody has been through by the time they are at work. */
interface Morning {
  key: Sign['key'] | null;
  moments: Moment[];
  loop: Round | null;
  /** How often it went out while it stood there with somebody in it. */
  out: number;
}

/** Below this nobody would take a car to a mechanic for it. */
const FAINT = 0.1;
/** The needle's half way mark, more or less. */
const WARM = 60;

const RHYTHMS: Record<Beat, Rhythm> = {
  'every mark': 'even', 'every second mark': 'even', 'many a mark': 'even', 'with the wheels': 'even', rapid: 'even',
  drifts: 'drifts', steady: 'steady', once: 'once',
};

/**
 * Minutes from home after which nobody imagines boiling any more. Whoever drives all day and has had that
 * knows it from the day on which it did it (`troubles`), and not from any morning.
 */
const HOUR = 60;

/** From this share of its strength on somebody who drives it every day finds it tired. */
const TIRED = 0.8;

/**
 * What the starter says belongs to the key, and to nothing else. Somebody who has to turn it again hears a
 * whine that they made themselves, and nobody will ever find that in the car.
 */
const STARTER: readonly string[] = ['starter', 'magnet'];
function without(out: Signals): Signals {
  out.noises = out.noises.filter(({ id }) => !STARTER.includes(id));
  return out;
}

function look(run: CarRun, at: Moment['at'], minute: number): Moment {
  const out = without(signals(run));
  // Several things may tick. The loudest is the one people tap their foot to.
  const rates = new Map([...out.noises].sort((a, b) => a.loud - b.loud).map(({ kind, hz }) => [kind, hz]));
  return {
    at, minute, warm: run.car.heat.engine, heard: byEar(run, out, 'front'), rates,
    steam: out.smoke.steam.reduce((most, { amount }) => Math.max(most, amount), 0),
    smells: { ...out.smells }, uneven: out.shake.uneven, lamp: run.live.running ? out.lamps.charge : 0,
  };
}

/** What it is like out on the loop, once it is warm. */
interface Round {
  /** What the road shook out of it. */
  shaken: Shaken[];
  /** A pop when the foot came off, once it was warm. */
  pop: Heard | null;
  /** Share of its strength it has. */
  strong: number;
}

const round = (run: CarRun, revs: number): Round => ({ shaken: glide(run, revs), strong: strength(run), pop: letsGo(fork(run)) });

/** Turns the key and stays with it, as long as somebody does who has to be somewhere. */
function start(run: CarRun): void {
  Object.assign(run.live.wheel, { wish: 'start', time: 0, tries: 0, foot: 0 });
  live(run, 28, () => run.live.wheel.wish !== 'start');
}

/**
 * One morning: the key, a minute at the kerb, and the way to work, or as far as somebody would go on. The
 * `loop` takes longer to work out than all the rest.
 */
function morning(run: CarRun, driver: Driver, loops = true): Morning {
  const copy = fork(run);
  stop(copy);
  rest(copy, 9 * 3600);
  const { starts, seconds, clicks, rpm, dims } = crank(copy);
  const key = clicks > 0 ? 'clicks' : rpm < 25 ? 'nothing' : !starts || seconds > 3.5 ? 'long' : rpm < 160 && dims > 0.5 ? 'slow' : null;
  const { live: now } = copy;
  start(copy);
  let loop: Round | null = null;
  let out = 0;
  if (!now.running) return { key: key ?? 'long', moments: [], loop, out };
  const moments: Moment[] = [];
  const see = (at: Moment['at'], minute = 0): void => {
    if (!now.boiling || minute < HOUR) moments.push(look(copy, at, minute));
  };
  /** So many seconds at the kerb. If it goes out meanwhile they turn the key again. */
  const stands = (seconds: number): void => {
    live(copy, seconds, () => !now.running);
    if (now.running) return;
    out++;
    start(copy);
  };
  see('caught');
  stands(2.5);
  see('idle');
  now.controls.lights = true;
  stands(1);
  see('lights');
  now.controls.lights = false;
  if (!now.running) return { key, moments, loop, out };
  hold(copy, 3000, 1);
  see('revs');
  now.controls.handbrake = false;
  now.wheel.wish = 'drive';
  now.controls.choke = chokeFor(copy.car.heat.engine);
  let minute = 0;
  const enough = pullsOver(driver);
  for (const leg of driver.trips[0]!.legs) {
    // A long leg is looked at more and more seldom: what hasn't come by then comes slowly.
    for (let left = leg.minutes; left > 0.01;) {
      const stretch = Math.min(left, minute < 6 ? 1 : minute < 20 ? 4 : 15);
      for (let gone = 0; gone < stretch - 0.01; gone++) {
        const dt = 60 * Math.min(1, stretch - gone);
        if (!cruise(copy, dt, leg.speed / 3.6, leg.slope, driver.revs).runs) return { key, moments, loop, out };
        // Nobody drives on until something breaks, only to be able to say afterwards what that was like.
        if (!enough(copy, dt)) continue;
        see(leg.road, minute + gone);
        return { key, moments, loop, out };
      }
      left -= stretch;
      minute += stretch;
      see(leg.road, minute);
      if (loops && copy.car.heat.engine > WARM) loop ??= round(copy, driver.revs);
    }
  }
  cruise(copy, 20, 0, 0, 0);
  see('stand', minute);
  return { key, moments, loop: loops ? loop ?? round(copy, driver.revs) : null, out };
}

/** Lets it turn, and takes the foot off. */
function letsGo(run: CarRun): Heard | null {
  hold(run, 3200, 1);
  const { live: now } = run;
  now.wheel.wish = 'idle';
  // Whatever burns to the last drop with the throttle just shut won't go off later.
  live(run, 0.25, () => now.pop > 0.3);
  if (now.unburnt >= 1) live(run, 1.75, () => now.pop > 0.3);
  return byEar(run, signals(run), 'rear').find(({ kind }) => kind === 'pop') ?? null;
}

/** Signs from the loop. What strikes has struck in a bend, over a bump or on braking; what buzzes only did it at one speed. */
function fromTheLoop({ shaken, pop, strong }: Round, shakes: boolean): Sign[] {
  const signs = shaken.filter(({ heard }) => heard.loud > FAINT).map(({ heard: { kind, beat, loud, bright, from }, by, hz }): Sign => {
    const most = Math.max(by.bends, by.bumps, by.stopping);
    const when = (['bends', 'bumps', 'stopping'] as const).filter((one) => by[one] > 0.3 * most).sort((a, b) => by[b] - by[a]);
    return {
      what: 'noise', strength: Math.min(1, 0.3 + loud), when: when.length === 0 ? ['speed'] : when, minutes: null, share: 0.5,
      noise: { kind, beat, rhythm: RHYTHMS[beat], rate: hz, loud, bright, from },
    };
  });
  if (pop !== null) {
    signs.push({
      what: 'noise', strength: 0.3 + 0.5 * pop.loud, share: 0.5, when: ['lifting'], minutes: null,
      noise: { kind: 'pop', beat: 'once', rhythm: 'once', rate: 0, loud: pop.loud, bright: pop.bright, from: pop.from },
    });
  }
  // Whoever is shaken by a dead cylinder doesn't wonder where the strength has gone.
  if (strong < TIRED && !shakes) {
    signs.push({ what: 'flat', strength: Math.min(0.8, 0.45 + 2 * (TIRED - strong)), share: 1, when: ['revs', 'hill'], minutes: null });
  }
  return signs;
}

function shareOf(moments: readonly Moment[], much: (one: Moment) => number): number {
  const most = Math.max(...moments.map(much));
  return moments.filter((one) => much(one) > 0.35 * most).length / moments.length;
}

/** How strong something is at some moments, on average. */
const mean = (all: readonly number[]): number => all.reduce((sum, one) => sum + one, 0) / Math.max(1, all.length);

/**
 * When something is there, found the way a careful person would: this against that, everything else
 * being equal. The clearest difference first.
 */
function whenOf(moments: readonly Moment[], much: (one: Moment) => number): Pick<Sign, 'when' | 'minutes'> {
  const at = (...where: Moment['at'][]) => mean(moments.filter((one) => where.includes(one.at)).map(much));
  const has = (...where: Moment['at'][]) => moments.some((one) => where.includes(one.at));
  const cold = moments.filter(({ warm }) => warm < 35);
  const warm = moments.filter((one) => one.warm > WARM);
  const found: { when: When; by: number }[] = [];
  const against = (when: When, here: number, there: number) => {
    if (here > FAINT && there < 0.62 * here) found.push({ when, by: here - there });
  };
  if (cold.length > 0 && warm.length > 0) {
    against('cold', mean(cold.map(much)), mean(warm.map(much)));
    against('warm', mean(warm.map(much)), mean(cold.map(much)));
  }
  against('start', at('caught'), at('idle'));
  against('lights', at('lights'), at('idle'));
  against('revs', at('revs'), at('idle'));
  if (has('hill') && has('town')) against('hill', at('hill'), at('town'));
  if (has('open') && has('town')) against('road', at('open'), at('town'));
  if (has('town')) against('standing', at('stand'), at('town'));
  if (isRolling(moments, much)) {
    // Most people are only warm once they roll, but it isn't the warmth.
    found.splice(0, Infinity, { when: 'rolling', by: 2 }, ...found.filter(({ when }) => when === 'hill' || when === 'road'));
  }
  const when = found.sort((a, b) => b.by - a.by).map((one) => one.when);
  return { when: when.length === 0 ? ['always'] : when, minutes: minutesOf(moments, much, when[0]) };
}

/** Moments at which it goes along the road. */
const ROLLS: readonly Moment['at'][] = ['town', 'hill', 'open'];

/** Nothing at all at the kerb, cold or warm, and there on every road, at any speed. */
function isRolling(moments: readonly Moment[], much: (one: Moment) => number): boolean {
  const [on, off] = [moments.filter(({ at }) => ROLLS.includes(at)), moments.filter(({ at }) => !ROLLS.includes(at))];
  return on.length > 0 && off.some(({ at }) => at === 'stand') && on.every((one) => much(one) > FAINT) && off.every((one) => much(one) === 0);
}

/** The minute after which it is gone, or before which it isn't there. */
function minutesOf(moments: readonly Moment[], much: (one: Moment) => number, when: When | undefined): number | null {
  if (when !== 'cold' && when !== 'warm') return null;
  const most = Math.max(...moments.map(much));
  const there = moments.filter((one) => much(one) > 0.35 * most);
  return when === 'cold' ? there.at(-1)?.minute ?? null : there[0]?.minute ?? null;
}

/** A beat that isn't there is only missed by somebody who is shaken by it. */
const loudness = (kind: NoiseKind, beat: Beat) => (one: Moment): number =>
  (kind === 'miss' && one.uneven < 0.4 ? 0 : Math.max(0, ...one.heard.filter((sound) => sound.kind === kind && sound.beat === beat).map(({ loud }) => loud)));

function noises(moments: readonly Moment[]): Sign[] {
  const kinds = new Map<string, Heard>();
  for (const { heard } of moments) for (const one of heard) kinds.set(`${one.kind}/${one.beat}`, one);
  return [...kinds.values()].map(({ kind, beat, from, bright }): Sign => {
    const much = loudness(kind, beat);
    const best = moments.reduce((a, b) => (much(b) > much(a) ? b : a));
    // Whoever imitates it does it at the kerb, if it can be heard there.
    const kerb = moments.find((one) => (one.at === 'idle' || one.at === 'stand') && much(one) > 0.4 * much(best)) ?? best;
    // A beat that isn't there is never loud, and nobody can help hearing it.
    const strength = kind === 'miss' ? 0.75 : Math.min(1, 0.25 + much(best));
    return {
      what: 'noise', strength, share: shareOf(moments, much), ...whenOf(moments, much),
      noise: { kind, beat, rhythm: kind === 'miss' ? 'gap' : RHYTHMS[beat], rate: kerb.rates.get(kind) ?? 0, loud: much(best), bright, from },
    };
  }).filter(({ noise }) => noise!.loud > FAINT);
}

const STEAM = ({ steam }: Moment): number => steam;
const LIMP = ({ uneven }: Moment): number => uneven;
/** Every charge lamp glows for a moment in the morning. */
const LAMP = ({ lamp, minute }: Moment): number => (minute < 2 ? 0 : lamp);
const SMELLS: readonly Smell[] = ['rubber', 'petrol', 'sweet', 'oil', 'exhaust'];

function others(moments: readonly Moment[]): Sign[] {
  const most = (much: (one: Moment) => number) => Math.max(0, ...moments.map(much));
  const signs: Sign[] = [];
  const add = (what: SignKind, much: (one: Moment) => number, from: number, strength: number, more: Partial<Sign> = {}) => {
    const top = most(much);
    if (top > from) signs.push({ what, strength: strength * Math.min(1, 0.4 + top), share: shareOf(moments, much), ...whenOf(moments, much), ...more });
  };
  add('steam', STEAM, 0.12, 0.95);
  add('limp', LIMP, 0.45, 0.6);
  add('lamp', LAMP, 0.35, 0.5);
  for (const smell of SMELLS) add('smell', ({ smells }) => smells[smell], 0.3, 0.45, { smell });
  return signs;
}

/** What the road had to say, from the diary of the days since they last came. */
function fromTheRoad(troubles: readonly Trouble[]): Sign[] {
  const signs: Sign[] = [];
  for (const { what, km, rain, times, then } of troubles) {
    const when: When[] = rain ? ['rain'] : ['always'];
    const bad = { 'drove on': 0, stopped: 0.05, 'got help': 0.1, stranded: 0.15 }[then];
    const add = (kind: SignKind, strength: number, more: Partial<Sign> = {}) =>
      signs.push({ what: kind, strength: Math.min(1, strength + bad), share: 1, when, minutes: null, times, ...more });
    switch (what.type) {
      case 'engine.boiled': add('steam', 0.85, { when: km > 1 ? ['warm'] : when }); break;
      case 'hose.burst': add('steam', 0.9); break;
      case 'start.failed': add('start', 0.8, { key: what.cranks ? 'long' : 'clicks' }); break;
      case 'engine.died': case 'gasket.blown': case 'belt.thrown': add('died', 0.8); break;
      case 'cylinder.dead': add('limp', 0.6); break;
      // A splash now and then is nobody's worry, a litre a week is.
      case 'fluid.topped': if (what.fluid === 'coolant' && (times > 1 || what.litres > 0.8)) add('thirst', 0.55); break;
      case 'patch.failed': case 'engine.started': break;
    }
  }
  return signs;
}

/** Everything there is to notice, what is hardest to miss first. */
export const notice = (run: CarRun, driver: Driver, troubles: readonly Trouble[]): Sign[] => signsOf(morning(run, driver), troubles);

/** A sign, and between which minutes it was there. */
export interface Timed {
  sign: Sign;
  /** Null: now and then, wherever the road asked for it. */
  from: number | null;
  /** Null: to the end. */
  to: number | null;
}

/** Only the loop brings these out. */
const LOOP: readonly When[] = ['bends', 'bumps', 'stopping', 'speed', 'lifting'];
const isFromTheLoop = ({ what, when }: Sign): boolean => what === 'flat' || when.some((one) => LOOP.includes(one));

/** What becomes of these signs on one morning, by somebody with a watch. */
export function timed(run: CarRun, driver: Driver, troubles: readonly Trouble[], about: readonly Sign[]): Timed[] {
  const way = morning(run, driver, about.some(isFromTheLoop));
  // On an ordinary morning nobody switches the lights on and off, or revs it at the kerb.
  const moments = way.moments.filter(({ at }) => at !== 'lights' && at !== 'revs');
  return signsOf(way, troubles).map((sign) => {
    if (sign.what === 'start') return { sign, from: 0, to: null };
    const all = moments.map(muchOf(sign));
    const there = all.map((one) => one > FAINT && one > 0.35 * Math.max(...all));
    const first = there.indexOf(true);
    if (first < 0) return { sign, from: null, to: null };
    // Many a noise comes back at the kerb. By then they have written that it was gone.
    const from = moments[first]!.minute;
    return { sign, from, to: moments.find(({ at, minute }, i) => minute > from && at !== 'stand' && !there[i])?.minute ?? null };
  });
}

function muchOf({ what, noise, smell }: Sign): (one: Moment) => number {
  switch (what) {
    case 'noise': return loudness(noise!.kind, noise!.beat);
    case 'steam': return STEAM;
    case 'limp': return LIMP;
    case 'lamp': return LAMP;
    case 'smell': return ({ smells }) => smells[smell!];
    default: return () => 0;
  }
}

function signsOf({ key, moments, loop, out }: Morning, troubles: readonly Trouble[]): Sign[] {
  const there = [...noises(moments), ...others(moments), ...fromTheRoad(troubles)];
  const round = loop === null ? [] : fromTheLoop(loop, there.some(({ what }) => what === 'limp'));
  // What the loop has an answer for isn't asked of the way to work: there it is only sometimes there.
  const known = new Set(round.map(({ noise }) => `${noise?.kind}/${noise?.beat}`));
  const signs = [...there.filter(({ noise }) => noise === undefined || !known.has(`${noise.kind}/${noise.beat}`)), ...round];
  if (out > 0) signs.push({ what: 'died', strength: 0.85, share: 1, when: ['standing'], minutes: null, times: out });
  if (key !== null) signs.push({ what: 'start', strength: 0.9, share: 1, when: ['start'], minutes: null, key });
  // The same thing seen in the shop and remembered from the road is one thing.
  const one = new Map<string, Sign>();
  for (const sign of signs) {
    const id = `${sign.what}/${sign.noise?.kind ?? ''}/${sign.noise?.beat ?? ''}/${sign.smell ?? ''}`;
    const same = one.get(id);
    if (same === undefined) one.set(id, sign);
    else one.set(id, { ...(sign.strength > same.strength ? { ...same, ...sign } : { ...sign, ...same }) });
  }
  return [...one.values()].sort((a, b) => b.strength - a.strength);
}

/** What somebody standing beside it hears right after it has been started. */
export function together(run: CarRun): { runs: boolean; heard: Heard[] } {
  const copy = fork(run);
  if (!copy.live.running) {
    Object.assign(copy.live.wheel, { wish: 'start', time: 0, tries: 0, foot: 0 });
    live(copy, 28, () => copy.live.wheel.wish !== 'start');
  }
  live(copy, 2);
  if (!copy.live.running) return { runs: false, heard: [] };
  const idle = byEar(copy, signals(copy), 'front');
  hold(copy, 2500, 0.8);
  return { runs: true, heard: [...idle, ...byEar(copy, signals(copy), 'front')] };
}

/** Whether what they came for is still there. */
export function still(before: Sign, now: readonly Sign[]): boolean {
  return now.some((sign) => sign.what === before.what && sign.smell === before.smell
    && sign.noise?.kind === before.noise?.kind && sign.noise?.beat === before.noise?.beat
    && sign.strength > 0.6 * before.strength && sign.share > 0.5 * before.share);
}
