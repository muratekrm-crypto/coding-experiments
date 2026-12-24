import type { CityGlance, NightGlance } from '../../../core/index.ts';
import { DISTRICTS } from '../../../core/data/act4.ts';
import { TRIP_SECONDS } from '../trip.ts';

/** Districts in the order of the map, and how many live there. */
export type DistrictId = (typeof DISTRICTS)[number]['id'];
export const DISTRICT_IDS = DISTRICTS.map((d) => d.id) as readonly DistrictId[];
/** One window is a thousand people: so many has each district in the skyline, 950 together. */
export const WINDOWS = Object.fromEntries(DISTRICTS.map((d) => [d.id, Math.round(d.giants.reduce((n, g) => n + g.people, 0) / 1000)])) as Readonly<Record<DistrictId, number>>;

/** `last` is the stop after all of them: the empty street of the ending. */
export type PlaceId = DistrictId | 'last';

/** What the street of Act IV has to know in each frame. Plain data, so that a lab or the ending can write it by hand. */
export interface CityLight {
  /** The district round the stop where the bus is, or which it leaves. undefined = as before. */
  here?: PlaceId;
  /** That of the stop it rides to; undefined = nobody knows yet, and none comes into sight. */
  ahead?: PlaceId;
  /** Share of the million that is aboard, 0 .. 1. Sky, street and town follow it: 0 tomato dusk, 1 paper dawn. */
  aboard: number;
  /** By district: share of its people who are aboard. So many of its windows are dark. */
  dark: Readonly<Partial<Record<DistrictId, number>>>;
  /** Where one might go next: they are painted ahead of time. */
  soon?: readonly DistrictId[];
  /** Night Shift: 0 midnight .. 1 six o'clock. Then the inks of the night are used, and `aboard` is not. */
  night?: number;
}

/** The state of the rules as the street wants it. ATTACH (T54): `street.update(dt, { …, city: cityLight(game.city, bus.phase) })`. */
export function cityLight(city: CityGlance | null, phase: string): CityLight | null {
  if (!city) return null;
  const at = (city.stage === 'work' ? city.district : 'last') as PlaceId | null;
  const ride = phase === 'ride';
  const dark: Partial<Record<DistrictId, number>> = {};
  let nearly = false;
  for (const p of city.map) {
    dark[p.id as DistrictId] = p.aboard / p.people;
    if (p.state === 'here') nearly = p.aboard > p.people * 0.4;
  }
  const next = (at ?? city.next ?? undefined) as PlaceId | undefined;
  return {
    here: ride ? undefined : (at ?? undefined), ahead: ride ? next : (at ?? undefined), aboard: 1 - city.outside / 1e6, dark,
    soon: nearly || !at ? city.map.filter((p) => p.state === 'open' && (!city.next || p.id === city.next)).map((p) => p.id as DistrictId) : [],
  };
}

/** At midnight so much of the town is dark. When as many have been brought home as a good night can bring, nearly nothing is. */
const EMPTY_BEDS = 0.8;
const FULL_HOUSE = 190_000;

/** The same in a night: whoever has been brought home turns the light on. */
export function nightLight(city: CityGlance, night: NightGlance, phase: string): CityLight {
  const ride = phase === 'ride';
  const dark: Partial<Record<DistrictId, number>> = {};
  const home = Math.min(1, night.home / FULL_HOUSE);
  // Not all quarters go to bed at the same time.
  DISTRICT_IDS.forEach((id, i) => (dark[id] = Math.max(0.04, EMPTY_BEDS * (1 - home) - 0.03 * (i % 4))));
  const at = (city.district ?? undefined) as DistrictId | undefined;
  const next = at ?? (city.next as DistrictId | null) ?? undefined;
  return { here: ride ? undefined : at, ahead: ride ? next : at, aboard: 0, dark, soon: next && ride ? [next] : night.offers.map((o) => o.district as DistrictId), night: night.clock / 6 };
}

/**
 * `drive` and `cruise` for the street, from the phase of the bus. Out of an empty district the core makes two rides: one that lasts until
 * somebody has said where to go, and one of the usual length. In the picture they are a single one with a long middle.
 *
 *   Object.assign(state, ride.at(bus.phase, bus.since, game.city?.choosing ?? null));      // once a frame: `drive`, `cruise`, `lead`
 */
export class CityRide {
  private waited = false;
  private readonly out = { drive: 0, cruise: false, lead: 0 };
  at(phase: string, since: number, choosing: number | null): Readonly<{ drive: number; cruise: boolean; lead: number }> {
    const { out } = this;
    const t = Math.min(1, since / TRIP_SECONDS);
    if (phase !== 'ride') this.waited = false;
    else if (choosing !== null) this.waited = true;
    out.cruise = phase === 'ride' && this.waited && (choosing !== null ? t >= 0.5 : t < 0.5);
    out.drive = phase !== 'ride' ? 0 : !this.waited ? t : choosing !== null ? Math.min(0.5, t) : Math.max(0.5, t);
    out.lead = !this.waited || phase !== 'ride' ? 0 : choosing !== null ? 0.5 : Math.max(0, 0.5 - t);
    return out;
  }
}
