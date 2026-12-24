/**
 * What somebody has written down who writes everything down: seven mornings, each with its date and its
 * weather, when it began and what they were passing. Nobody has made it up. The same machine that you
 * have on the ramp was driven their way in the weather of each day, and what it did is what it says here.
 */
import { ageCar } from '../car/age.ts';
import type { Trouble } from '../car/age.ts';
import { runOf } from '../car/module.ts';
import { fork } from '../car/run.ts';
import type { CarRun } from '../car/run.ts';
import type { Driver, Weather } from '../car/types.ts';
import { dateOf, skyOf } from '../day/calendar.ts';
import type { DateOf, Look, Plan } from '../day/types.ts';
import type { Inside } from '../game.ts';
import { mix } from '../num.ts';
import type { PeopleShape } from './module.ts';
import { still, timed } from './notice.ts';
import type { Sign } from './notice.ts';
import { characterOf } from './opinion.ts';
import type { Character, PeopleState } from './types.ts';

/** One line of the page. */
export type Row = Morning | Aside;

export interface Morning {
  date: DateOf;
  sky: Look;
  /** °C when they set out. */
  degrees: number;
  /** What it did. Null: nothing, and that they have written down as well. */
  sign: Pick<Sign, 'what' | 'noise' | 'smell' | 'key' | 'when'> | null;
  /** The minute it began. 0: with the key. Null: now and then, whenever the road or the foot asked for it. */
  began: number | null;
  /** The minute it was gone. Null: it stayed. */
  gone: number | null;
  /** What they were passing when it came, or when it went. */
  place: string | null;
  /** Litres they had to fill up afterwards. */
  water: number;
}

/** Has nothing to do with the car. What it says is for the words to choose. */
export interface Aside {
  date: DateOf;
  aside: number;
}

export interface Page {
  job: number;
  rows: Row[];
}

type Here = Inside<PeopleShape>;

const MORNINGS = 7;
/** How cold it is when people set out: nearer to the night than to the day, as on the road (`car/age.ts`). */
const EARLY = 0.35;
/** What a careful person fills it up to, and from how many litres on they write it down. */
const FULL = 0.97;
const DROP = 0.1;

/** Of what the road can do, what somebody calls it. */
const CALLED: Partial<Record<Trouble['what']['type'], Sign['what']>> = {
  'engine.boiled': 'steam', 'hose.burst': 'steam', 'engine.died': 'died', 'gasket.blown': 'died', 'belt.thrown': 'died', 'cylinder.dead': 'limp',
};

/** After how many minutes of their way they had come so far. */
function minuteAt(km: number, { trips }: Driver): number {
  let gone = 0;
  let minutes = 0;
  for (const leg of trips[0]!.legs) {
    const long = (leg.speed / 60) * leg.minutes;
    if (gone + long >= km && leg.speed > 0) return Math.round(minutes + ((km - gone) * 60) / leg.speed);
    gone += long;
    minutes += leg.minutes;
  }
  return Math.round(minutes);
}

/** What they were passing just then. The minute stands beside it, and the school doesn't move: it may be out by one in five. */
function placeAt(way: Character['way'], minute: number | null): string | null {
  if (minute === null || minute <= 0) return null;
  const off = ([at]: Character['way'][number]): number => Math.abs(at - minute);
  return way.filter((one) => off(one) <= minute / 5).sort((a, b) => off(a) - off(b))[0]?.[1] ?? null;
}

/** What the car does on such a day. `about`: what they'll come for, the most striking first. */
export function live(run: CarRun, driver: Driver, way: Character['way'], weather: Weather, about: readonly Sign[]): Omit<Morning, 'date' | 'sky' | 'degrees'> {
  // They live through that day with a full radiator, and look what is left in it.
  const lived = fork(run);
  const { coolant } = lived.car.fluids;
  coolant.level = Math.max(coolant.level, FULL);
  const before = coolant.level;
  const troubles = ageCar(lived.car, run.kit, 1, { ...driver, tops: false }, [weather]);
  const litres = (before - coolant.level) * run.spec.fluids.coolant.litres;
  const water = driver.tops && litres > DROP ? Math.round(litres * 10) / 10 : 0;
  const quiet = { sign: null, began: null, gone: null, place: null, water };
  if (about.length === 0) return quiet;

  const copy = fork(run);
  copy.car.heat.ambient = mix(weather.night, weather.day, EARLY);
  copy.live.world.rain = weather.rain;
  const all = timed(copy, driver, troubles, about);
  const found = about.map((one) => all.find(({ sign }) => still({ ...one, strength: 0, share: 0 }, [sign]))).find((one) => one !== undefined);
  if (found === undefined) return quiet;
  const { sign: { what, when, noise, smell, key }, from, to } = found;
  const met = troubles.find((one) => one.km > 0 && CALLED[one.what.type] === what);
  const began = from ?? (met === undefined ? null : minuteAt(met.km, driver));
  return {
    sign: { what, when: what === 'start' ? ['start'] : when, ...(noise && { noise }), ...(smell && { smell }), ...(key && { key }) },
    began, gone: to, place: placeAt(way, began === null || began === 0 ? to : began), water,
  };
}

/** The sky over a day. Of those before the first nobody has a record, so they were as the first ones will be, backwards. */
const over = (plan: Plan, night: number) => skyOf(plan, night >= 1 ? night : 2 - night);

function on(plan: Plan, night: number): DateOf {
  const date = dateOf(plan, night);
  return { ...date, weekday: (date.weekday + 7) % 7 };
}

/** Somebody comes in who has it all written down. The car is still as it has been all week, so now is the time to look. */
export function write(game: Here, id: number): void {
  const { state, content } = game;
  const { echo, jobs, clock } = state;
  echo.pages = echo.pages.filter(({ job }) => jobs.some((one) => one.id === job && one.stage !== 'done'));
  const { plan, drivers } = content;
  const job = jobs.find((one) => one.id === id)!;
  const { witness, driver, way } = characterOf(state, content, job.who);
  if (witness.when < 1 || plan === undefined || drivers === undefined || driver === null) return;
  const run = runOf(game as unknown as Parameters<typeof runOf>[0], job.car);
  // What was before your last work they don't show you again.
  const had = jobs.findLast((one) => one.car === job.car && one.said !== null)?.said?.day ?? -Infinity;
  const seen = new Map<string, ReturnType<typeof live>>();
  const rows: Row[] = [];
  for (let ago = MORNINGS; ago >= 1; ago--) {
    const night = clock.day - ago;
    if (night <= had) continue;
    const { look, day, night: cold, rain } = over(plan, night);
    const weather = { day, night: cold, rain };
    // The same weather, the same car, the same morning.
    const same = `${day} ${cold} ${rain}`;
    let what: ReturnType<typeof live> = { sign: null, began: null, gone: null, place: null, water: 0 };
    if (ago <= job.since) {
      what = seen.get(same) ?? live(run, drivers[driver]!, way, weather, job.signs);
      seen.set(same, what);
    }
    rows.push({ date: on(plan, night), sky: look, degrees: Math.round(mix(cold, day, EARLY)), ...what });
  }
  if (rows.length === 0) return;
  const roll = game.rng('notes');
  const at = roll.int(rows.length);
  rows.splice(at + 1, 0, { date: rows[at]!.date, aside: roll.int(1000) });
  echo.pages.push({ job: id, rows });
}

/** The page of whoever stands there, if they keep one: their mornings, the oldest first. */
export const notes = ({ echo }: PeopleState, job: number): readonly Row[] => echo.pages.find((one) => one.job === job)?.rows ?? [];
