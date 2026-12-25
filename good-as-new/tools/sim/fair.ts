/**
 * Is it fair? For every two causes there has to be a test that tells them apart, and clearly enough
 * for somebody who only has ears, hands and a lamp. An observation is taken to pieces: numbers are
 * measured in steps nobody could miss, words are the same or they aren't. Two causes are apart when
 * one of these is different between every car with the one and every car with the other. The same is
 * asked of the sentences `describe` makes of it, for those who have nothing else to go by.
 */
import { cars } from '../../src/content/cars/index.ts';
import { observe } from '../../src/sim/index.ts';
import type { CarRun, CauseId, DriverId, Heard, Lying, Observation, Test } from '../../src/sim/index.ts';
import { bring, coldIdle, filled, hotIdle, without } from './lab.ts';

export interface Trial {
  name: string;
  /** The same thing done in several places counts as one trial. The most striking answer wins. */
  tests: readonly Test[];
  /** The other way round: what counts is how much more the first place says than the second. */
  against?: boolean;
  /** Just started, warmed up, or off, but with its water looked after. Otherwise it is as it came. */
  engine?: 'cold' | 'hot' | 'filled';
  /** What lies on the cloth. */
  off?: readonly string[];
}

const trial = (name: string, test: Test | readonly Test[], more: Partial<Trial> = {}): Trial =>
  ({ name, tests: 'kind' in test ? [test] : test, ...more });
const lamp = (what: string, slots: readonly string[], more: Partial<Trial> = {}): Trial =>
  trial(`lamp on the ${what}`, slots.map((slot) => ({ kind: 'look', slot })), more);
const rod = (what: string, at: string): Trial => trial(`rod on the ${what}`, { kind: 'rod', at }, { engine: 'cold' });
const four = (id: string): string[] => [1, 2, 3, 4].map((n) => `${id}_${n}`);

const CLAMPS = ['clamp_pos', 'clamp_neg'];
const HOSES = ['hose_top', 'hose_bottom', 'hose_heater'];
const TINS = ['heat_shield', 'plate_front', 'plate_rear', 'trim_fl', 'trim_fr', 'trim_rl', 'trim_rr'];

/** The ways of testing of docs/design/faults.md that say something about these causes. */
export const TRIALS: readonly Trial[] = [
  trial('just standing there', { kind: 'stand', from: 'front' }),
  trial('listen, cold', { kind: 'listen', from: 'front' }, { engine: 'cold' }),
  trial('stand there, hot', { kind: 'stand', from: 'front' }, { engine: 'hot' }),
  trial('nose, hot', { kind: 'smell' }, { engine: 'hot' }),
  trial('dash, hot', { kind: 'dash' }, { engine: 'hot' }),
  rod('pump', 'pump'), rod('alternator', 'alternator'), rod('rocker cover', 'rocker'), rod('manifold', 'manifold'),
  trial('rod on pump and alternator', ['pump', 'alternator'].map((at) => ({ kind: 'rod', at })), { engine: 'cold', against: true }),
  trial('Scribbler on the cover', { kind: 'strip', at: 'rocker' }, { engine: 'cold' }),
  trial('tea on the engine', { kind: 'tea' }, { engine: 'cold' }),
  trial('palm at the manifold', { kind: 'heat', slot: 'manifold_gasket' }, { engine: 'cold' }),
  trial('hand on the alternator', { kind: 'buzz', slot: 'alternator' }, { engine: 'cold' }),
  trial('hand for wet, pump', { kind: 'wet', slot: 'water_pump' }, { engine: 'hot' }),
  trial('rock the fan', { kind: 'play', slot: 'water_pump' }),
  trial('rock the clamps', CLAMPS.map((slot) => ({ kind: 'play', slot }))),
  lamp('belt', ['belt']), lamp('alternator', ['alternator']), lamp('clamps', CLAMPS), lamp('radiator cap', ['rad_cap']),
  lamp('hoses', HOSES), lamp('manifold gasket', ['manifold_gasket'], { off: ['heat_shield'] }),
  lamp('plugs', four('plug'), { off: four('lead') }),
  trial('wipe and run', { kind: 'wipe' }, { engine: 'filled' }),
  trial('water on the belt', { kind: 'splash' }),
  trial('mist in the dark', { kind: 'mist' }),
  trial('pull the leads', { kind: 'pull' }),
  trial('swap a plug', { kind: 'swap', what: 'plug' }),
  trial('swap a lead, wet', { kind: 'swap', what: 'lead', mist: true }),
  trial('press the belt', { kind: 'press' }),
  trial('belt off', { kind: 'beltoff' }),
  trial('spin the alternator', { kind: 'spin', slot: 'alternator' }),
  trial('spin the pump', { kind: 'spin', slot: 'water_pump' }),
  trial('squeeze the hoses, hot', HOSES.map((slot) => ({ kind: 'squeeze', slot, hot: true })), { engine: 'filled' }),
  trial('twist the clamps', CLAMPS.map((slot) => ({ kind: 'twist', slot }))),
  trial('jump the clamps', { kind: 'jump', over: 'clamps' }),
  trial('rev', { kind: 'rev' }),
  trial('overnight', { kind: 'overnight' }),
  trial('dipstick and caps', { kind: 'dip' }),
  trial('load on the clutch', { kind: 'clutch' }),
  trial('key', { kind: 'key' }),
  trial('lights on', { kind: 'lights' }),
  trial('feeler gauge', { kind: 'feeler' }),
  lamp('points', ['points'], { off: ['dist_cap', 'rotor'] }),
  // A slot of each corner of the engine bay where something can lie.
  lamp('corners of the engine bay', ['fuse_box', 'battery', 'fuel_pump', 'belt']),
  lamp('hangers', ['hanger_1', 'hanger_2', 'hanger_3']),
  trial('once round the loop', { kind: 'drive' }, { engine: 'hot' }),
  trial('over the grating', { kind: 'drive', place: 'grating' }, { engine: 'hot' }),
  trial('round the quince', { kind: 'drive', place: 'quince' }, { engine: 'hot' }),
  trial('shake the tail pipe', { kind: 'shake', slot: 'tailpipe' }),
  trial('shake shields, plates and trims', TINS.map((slot) => ({ kind: 'shake', slot }))),
  trial('finger on the tin', TINS.map((slot) => ({ kind: 'finger', slot })), { engine: 'hot' }),
  trial('open the boot', { kind: 'boot' }),
  trial('soapy water on the joints', ['vac_pipe', 'intake', 'manifold_gasket'].map((slot) => ({ kind: 'soap', slot })), { engine: 'hot' }),
  trial('pinch the pipe', { kind: 'pinch', slot: 'vac_pipe' }, { engine: 'hot' }),
  trial('turn the distributor', { kind: 'dist' }, { engine: 'hot' }),
  trial('let go of the gas, hot', { kind: 'rev' }, { engine: 'hot' }),
  trial('wait until warm', { kind: 'warm' }, { engine: 'filled' }),
];

/** The smallest step in each thing that nobody could miss. A test's own entry wins over the general one. */
const STEPS: Record<string, number> = {
  // Loudness counts as it is felt, see `felt`.
  loud: 0.16, change: 0.12, bright: 0.3, rough: 0.3,
  rpm: 200, uneven: 0.25, ripples: 0.2,
  water: 0.25, crust: 0.2, oil: 0.25, soot: 0.2, dust: 0.4, much: 0.25,
  white: 0.25, blue: 0.2, black: 0.25, charge: 0.25, needle: 0.12, temp: 0.12,
  rubber: 0.15, petrol: 0.2, sweet: 0.15, exhaust: 0.15,
  degrees: 15, puffs: 0.15, buzz: 0.15, gritty: 0.15, minutes: 4,
  hard: 0.25, perished: 0.3, coasts: 1.5, drops: 40, gaps: 0.15, quieter: 0.15, pops: 0.3, dead: 0.5,
  pulls: 0.15, gives: 4, knocks: 0.15, sinks: 50, evener: 0.12, bubbles: 0.15, early: 30, late: 60,
  seconds: 1.5, clicks: 2, dims: 0.3, idle: 0.2, high: 0.2, lamp: 0.25,
  'press.mm': 5, 'play.mm': 0.7, 'cranking.rpm': 60, 'lamps.charge': 0.12,
  'dip.water': 0.15, 'dip.oil': 0.3, 'dip.petrol': 0.1, 'dip.ring': 0.4,
};
/** Yes and no, or two different words, are this many steps apart. */
const WORD = 2;
/** For numbers nobody has thought about yet. */
const PLAIN = 0.5;

/** Twice the sound isn't twice as loud. */
const felt = (loud: number): number => loud ** 0.6;

const PAIRS = [['before', 'after'], ['cold', 'hot'], ['idle', 'high']] as const;

/** Facts about what a noise is like rather than how loud it is. */
const LIKE = /, (rough|bright|from .*)$/;

const number = (value: number | string | undefined): number => (typeof value === 'number' ? value : 0);

/** A noise against the same noise a moment ago, or a hand's breadth away: that takes a finer ear than two cars a week apart. */
const louder = (here: number | string | undefined, there: number | string | undefined): number =>
  (number(here) - number(there)) * (STEPS['loud']! / STEPS['change']!);

const isHeard = (value: unknown): value is Heard => typeof value === 'object' && value !== null && 'beat' in value;

/** What was perceived: so many steps of something, or a word. */
type Facts = Map<string, number | string>;

/** Everything in an observation, one fact at a time. Names of parts say nothing. */
export function facts(seen: Observation): Facts {
  const all: Facts = new Map();
  const step = (of: string, key: string) => STEPS[`${of}.${key}`] ?? STEPS[key] ?? PLAIN;
  const walk = (value: unknown, path: string, key: string, of: string): void => {
    const at = path === '' ? key : `${path}.${key}`;
    if (typeof value === 'number') all.set(at, value / step(of, key));
    else if (typeof value === 'boolean') all.set(at, value ? WORD : 0);
    else if (typeof value === 'string') all.set(at, value);
    else if (Array.isArray(value)) list(value, at, key);
    else if (typeof value === 'object' && value !== null) {
      for (const [inner, one] of Object.entries(value)) if (inner !== 'name' && inner !== 'region') walk(one, at, inner, 'dims' in value ? 'cranking' : key);
    }
  };
  const list = (values: unknown[], at: string, key: string): void => {
    if (values.every((one) => typeof one === 'number')) {
      // Which cylinder it is differs from car to car. That one of them is different is what counts.
      [...values as number[]].sort((a, b) => a - b).forEach((one, i) => all.set(`${at}[${i}]`, one / step(key, key)));
      return;
    }
    values.forEach((one, i) => {
      if (isHeard(one)) {
        const noise = `${at}: ${one.kind}, ${one.beat}`;
        all.set(noise, felt(one.loud) / STEPS['loud']!);
        // What it is like, and where it comes from, can only be told of a noise that is clearly there.
        const clear = Math.min(1, one.loud / 0.15);
        all.set(`${noise}, rough`, (clear * one.rough) / STEPS['rough']!);
        all.set(`${noise}, bright`, (clear * one.bright) / STEPS['bright']!);
        if (seen.test !== 'rod' && seen.test !== 'strip') all.set(`${noise}, from ${one.from}`, clear * WORD);
      } else if (typeof one === 'object' && one !== null && 'of' in one) {
        const { of, where, much, minutes } = one as { of: string; where: string; much?: number; minutes?: number };
        // What shows up first is what a wipe is done for.
        if (minutes !== undefined && i === 0) all.set(`${at} first`, `${of}, ${where}`);
        all.set(`${at}: ${of}, ${where}`, much === undefined ? WORD : much / step(of, of));
        if (minutes !== undefined) all.set(`${at}: ${of}, minutes`, minutes / STEPS['minutes']!);
      } else if (typeof one === 'object' && one !== null && 'whose' in one) {
        const { what, where } = one as Lying;
        all.set(at, WORD);
        all.set(`${at}: ${what}, ${where}`, WORD);
      } else if (typeof one === 'object' && one !== null && 'sign' in one) {
        const { sign, much } = one as { sign: string; much: number };
        all.set(`${at}: ${sign}`, much / STEPS['much']!);
      } else if (typeof one === 'object' && one !== null && 'much' in one) {
        const { much } = one as { much: number };
        all.set(at, Math.max(number(all.get(at)), much / STEPS['much']!));
      }
    });
  };
  for (const [key, value] of Object.entries(seen)) if (key !== 'test' && key !== 'name' && key !== 'slot') walk(value, seen.test, key, seen.test);
  // On a drive one waits for a noise, wherever on the way it comes and whatever it keeps time with.
  if (seen.test === 'drive') {
    for (const one of Object.values(seen.places).flat()) {
      const key = `drive.anywhere: ${one.kind}`;
      all.set(key, Math.max(number(all.get(key)), felt(one.loud) / STEPS['loud']!));
    }
  }
  // People notice what changes, more than what is.
  if ('then' in seen) all.set(`${seen.test}: evener`, (seen.mood.uneven - seen.then.uneven) / STEPS['evener']!);
  for (const [was, is] of PAIRS) {
    for (const [key, value] of [...all]) {
      const [head, tail] = [`${seen.test}.${was}: `, `${seen.test}.${is}: `];
      const noise = key.startsWith(head) ? key.slice(head.length) : key.startsWith(tail) ? key.slice(tail.length) : null;
      if (noise === null || LIKE.test(noise) || value === 0) continue;
      all.set(`${seen.test}: change of ${noise}`, louder(all.get(tail + noise), all.get(head + noise)));
    }
  }
  return all;
}

/** What one trial shows on one car. */
interface Shown {
  facts: Facts;
  /** Everything `describe` says about it, bit by bit. */
  words: ReadonlySet<string>;
}

/** What each trial shows on each of a few cars that have the same cause. */
export type Evidence = Map<string, Shown[]>;

/** Takes sentences to pieces: 'a clear, sharp tick from the top of the engine' and 'unchanged' are two of them. */
const bits = (seen: readonly Observation[]): Set<string> =>
  new Set(seen.flatMap((one) => cars.describe(one).toLowerCase().split(/[;:.,]+ |\.$/)).filter((bit) => bit !== ''));

/** Does every trial on one car. */
export function examine(run: CarRun, trials: readonly Trial[] = TRIALS): Map<string, Observation[]> {
  const ready = { cold: coldIdle(run), hot: hotIdle(run), filled: filled(run) };
  return new Map(trials.map(({ name, tests, engine, off }) => {
    const car = engine === undefined ? run : ready[engine];
    const there = off === undefined ? car : without(car, off);
    return [name, tests.map((test) => observe(there, test))];
  }));
}

/** The facts of a whole trial. */
function together({ against }: Trial, seen: readonly Observation[]): Facts {
  const each = seen.map(facts);
  const all: Facts = new Map();
  if (against === true) {
    const [here, there] = [each[0]!, each[1]!];
    for (const fact of new Set([...here.keys(), ...there.keys()])) {
      if (fact.includes('heard: ') && !LIKE.test(fact)) all.set(`${fact}, more on the first`, louder(here.get(fact), there.get(fact)));
    }
    return all;
  }
  for (const one of each) {
    for (const [fact, value] of one) {
      if (typeof value === 'string' || Math.abs(value) >= Math.abs(number(all.get(fact)))) all.set(fact, value);
    }
  }
  return all;
}

export interface Variant {
  seed: number;
  driver: DriverId;
  days: number;
}

/** Cars that differ in age, owner and chance. What tells two causes apart has to do so for all of them. */
export const VARIANTS: readonly Variant[] = [
  { seed: 1, driver: 'hayri', days: 14 },
  { seed: 2, driver: 'fikret', days: 2 },
  { seed: 3, driver: 'bayram', days: 3 },
  { seed: 4, driver: 'hayri', days: 14 },
  { seed: 5, driver: 'fikret', days: 2 },
];

export function gather(cause: CauseId | null, variants = VARIANTS, trials = TRIALS): Evidence {
  const evidence: Evidence = new Map(trials.map(({ name }) => [name, []]));
  for (const { seed, driver, days } of variants) {
    const seen = examine(bring(cause, seed, driver, days), trials);
    for (const trial of trials) {
      const all = seen.get(trial.name)!;
      evidence.get(trial.name)!.push({ facts: together(trial, all), words: bits(all) });
    }
  }
  return evidence;
}

export interface Difference {
  trial: string;
  /** What is different. */
  fact: string;
  /** By how many steps that nobody could miss, at the very least. */
  steps: number;
}

/** How far apart two groups are where they come closest. */
function gap(these: readonly (number | string | undefined)[], those: readonly (number | string | undefined)[]): number {
  if ([...these, ...those].some((value) => typeof value === 'string')) return these.some((value) => those.includes(value)) ? 0 : WORD;
  const [a, b] = [these.map(number), those.map(number)];
  return Math.max(Math.min(...a) - Math.max(...b), Math.min(...b) - Math.max(...a));
}

/** What one trial says about the difference between two causes: the one fact that parts them best. */
export function apart(a: Evidence, b: Evidence, trial: string): Difference {
  const [these, those] = [a, b].map((evidence) => evidence.get(trial)!.map(({ facts }) => facts)) as [Facts[], Facts[]];
  const best: Difference = { trial, fact: '', steps: 0 };
  for (const fact of new Set([...these, ...those].flatMap((one) => [...one.keys()]))) {
    const steps = gap(these.map((one) => one.get(fact)), those.map((one) => one.get(fact)));
    if (steps > best.steps) Object.assign(best, { fact, steps });
  }
  return best;
}

/** A bit of a sentence that every car of one group brings, and no car of the other. The longest there is. */
export function clue(a: Evidence, b: Evidence, trial: string): string | undefined {
  const [these, those] = [a, b].map((evidence) => evidence.get(trial)!.map(({ words }) => words)) as [ReadonlySet<string>[], ReadonlySet<string>[]];
  const only = (yes: ReadonlySet<string>[], no: ReadonlySet<string>[]) =>
    [...yes[0]!].filter((bit) => yes.every((one) => one.has(bit)) && !no.some((one) => one.has(bit)));
  return [...only(these, those), ...only(those, these)].sort((x, y) => y.length - x.length)[0];
}

/** All trials, the clearest first. */
export function differences(a: Evidence, b: Evidence): Difference[] {
  return [...a.keys()].map((trial) => apart(a, b, trial)).sort((x, y) => y.steps - x.steps);
}

export const CAUSES: readonly CauseId[] = Object.keys(cars.causes);

export const HEALTHY = 'healthy';

/** The evidence for every cause, and for a car that has none of them. */
export function gatherAll(): Map<CauseId, Evidence> {
  return new Map([[HEALTHY, gather(null)], ...CAUSES.map((cause) => [cause, gather(cause)] as const)]);
}

/** The honest look-alikes among these causes, and the tests docs/design/faults.md names to split them. */
export const SPLITS: readonly (readonly [CauseId, CauseId, readonly string[]])[] = [
  ['belt_slack', 'pump_bearing', ['water on the belt', 'spin the pump']],
  ['belt_slack', 'alt_bearing', ['water on the belt', 'spin the alternator']],
  ['alt_bearing', 'pump_bearing', ['rod on pump and alternator', 'spin the pump', 'spin the alternator', 'rock the fan']],
  ['plug_fouled', 'lead_cracked', ['swap a plug']],
  ['lead_cracked', 'tappet_loose', ['mist in the dark', 'swap a lead, wet']],
  ['hose_split', 'pump_bearing', ['wipe and run', 'rock the fan']],
  ['hose_split', 'cap_weak', ['wipe and run']],
  ['hose_begun', 'cap_weak', ['wipe and run']],
  ['points_worn', 'plug_fouled', ['turn the distributor', 'pull the leads', 'lamp on the plugs']],
  ['points_worn', 'vacuum_leak', ['pinch the pipe', 'turn the distributor', 'soapy water on the joints']],
  ['tins_tied', 'hanger_broken', ['shake the tail pipe', 'over the grating']],
  ['hanger_broken', 'boot_roller', ['shake the tail pipe', 'open the boot', 'over the grating']],
  ['hanger_broken', 'tool_left', ['shake the tail pipe', 'lamp on the corners of the engine bay']],
  ['boot_roller', 'tool_left', ['open the boot', 'lamp on the corners of the engine bay']],
  ['loose_tin', 'tappet_loose', ['finger on the tin', 'feeler gauge']],
  ['tappet_loose', 'manifold_leak', ['wait until warm', 'feeler gauge', 'lamp on the manifold gasket']],
];
