/**
 * How long patches last. A place breaks the way its cause breaks it, somebody patches it on an
 * ordinary day with ordinary care, and the owner drives until it lets go.
 */
import { cars } from '../../src/content/cars/index.ts';
import type { CarRun, DriverId, Game, Limit, MaterialId, PlaceKind, SlotId, Weather } from '../../src/sim/index.ts';
import { mend } from '../../src/sim/car/patch.ts';
import type { Job } from '../../src/sim/car/types.ts';
import { manage, work } from './hands.ts';
import { arrive, DRY, live, machine } from './lab.ts';

export interface Spot {
  name: string;
  cause: string;
  /** The part that broke. */
  slot: (run: CarRun) => SlotId;
  place: PlaceKind;
  /** What the patch is there for. */
  job: Job;
  tie?: MaterialId;
  /** What has to go before the patch can take its place. */
  instead?: SlotId;
}

/** The slot with the highest number of a kind among a few. */
const worst = (slots: readonly SlotId[], what: 'damage' | 'dirt' | 'adjust') => ({ car }: CarRun): SlotId =>
  slots.reduce((a, b) => (car.parts[b]![what] > car.parts[a]![what] ? b : a));

const HOSES = ['hose_top', 'hose_bottom', 'hose_heater'];
const numbered = (id: string, count: number): string[] => Array.from({ length: count }, (_, i) => `${id}_${i + 1}`);

/** One place of every kind, at least. */
export const SPOTS: readonly Spot[] = [
  { name: 'hose', cause: 'hose_split', slot: worst(HOSES, 'damage'), place: 'tube', job: 'seal' },
  { name: 'hose, wired', cause: 'hose_split', slot: worst(HOSES, 'damage'), place: 'tube', job: 'seal', tie: 'wire' },
  { name: 'cap', cause: 'cap_weak', slot: () => 'rad_cap', place: 'joint', job: 'seal' },
  { name: 'lead', cause: 'lead_cracked', slot: worst(numbered('lead', 4), 'damage'), place: 'tube', job: 'insulate' },
  { name: 'manifold', cause: 'manifold_leak', slot: () => 'manifold_gasket', place: 'joint', job: 'seal' },
  { name: 'clamp', cause: 'clamp_dirty', slot: worst(['clamp_pos', 'clamp_neg'], 'dirt'), place: 'contact', job: 'conduct' },
  { name: 'for a belt', cause: 'belt_slack', slot: () => 'belt', place: 'link', job: 'tension', instead: 'belt' },
  { name: 'on the belt', cause: 'belt_slack', slot: () => 'belt', place: 'gap', job: 'hush' },
  { name: 'bearing', cause: 'alt_bearing', slot: () => 'alternator', place: 'gap', job: 'hush' },
  { name: 'vacuum pipe', cause: 'vacuum_leak', slot: () => 'vac_pipe', place: 'tube', job: 'seal' },
  { name: 'hanger', cause: 'hanger_broken', slot: worst(numbered('hanger', 3), 'damage'), place: 'link', job: 'tension' },
  { name: 'tappet', cause: 'tappet_loose', slot: worst(numbered('tappet', 8), 'adjust'), place: 'gap', job: 'hush' },
];

export interface Life {
  /** How well it does its job once it has set: 0 not at all, 1 like the real thing. */
  works: number;
  /** How long it lasted, in kilometres and in days of this owner's ordinary driving. */
  km: number;
  days: number;
  /** What it died of, and whether it rained. Null when it was still there in the end. */
  why: Limit | null;
  rain: boolean;
}

/** Below this nobody would call it a patch. */
export const WORTH = 0.25;
/** Nobody waits longer than this for a patch to fail. */
export const LONGEST = 40;

/** Kilometres somebody drives on an ordinary day. */
const daily = (driver: DriverId): number =>
  cars.drivers[driver]!.trips.flatMap(({ legs }) => legs).reduce((sum, { minutes, speed }) => sum + (minutes / 60) * speed, 0);

export function lifeOf(spot: Spot, material: MaterialId, driver: DriverId, weather: readonly Weather[] = DRY, seed = 3): Life {
  const game = patched(spot, material, seed);
  const works = mend(machine(game), spot.slot(machine(game)), spot.job);
  const life = (km: number, why: Limit | null, rain = false): Life => ({ works, km, days: km / daily(driver), why, rain });
  if (works < WORTH) return life(0, null);
  // Day by day. A car that is left standing somewhere is driven again the next morning, if it will.
  const from = machine(game).car.odo;
  for (let day = 0; day < LONGEST; day++) {
    const since = machine(game).car.odo - from;
    const gone = live(game, driver, 1, [weather[day % weather.length]!]).find(({ what }) => what.type === 'patch.failed');
    if (gone !== undefined && gone.what.type === 'patch.failed') return life(since + gone.driven, gone.what.why, gone.rain);
  }
  return life(machine(game).car.odo - from, null);
}

/** The car with the patch on it, after a glass of tea. */
export function patched({ cause, slot, place, tie, instead }: Spot, material: MaterialId, seed: number): Game {
  const game = arrive(seed);
  game.dispatch({ type: 'car.break', car: 'car', cause });
  const at = slot(machine(game));
  if (instead !== undefined) manage(game, { type: 'part.off', slot: instead });
  const back = manage(game, { type: 'patch.put', slot: at, material, place, care: 0.8, ...(tie === undefined ? {} : { tie }) });
  work(game, ...back);
  game.dispatch({ type: 'clock.wait', minutes: 90 });
  return game;
}

export const MATERIALS: readonly MaterialId[] = Object.keys(cars.materials);
