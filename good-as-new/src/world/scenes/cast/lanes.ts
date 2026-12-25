/**
 * Where cars drive, and where one is about to. A car stops for you and for nobody else, so everybody else
 * keeps out of its way: nobody chooses a place there, and whoever stands there goes aside in time.
 */
import type { CarId } from '../../../sim/index.ts';
import type { Tow } from '../shop/tow.ts';
import type { Rolling } from '../shop/traffic.ts';
import { wayIn, waysOut, waysRound, wayTowed } from '../shop/way.ts';
import type { Pose, Way } from '../shop/way.ts';

export interface Lane {
  /** Whose car it is knows when it is going to roll. */
  readonly car: CarId | null;
  /** It is on its way, and hasn't only that before it. */
  readonly rolls: boolean;
  readonly ways: readonly Way[];
  /** On which of them it is, and how many metres it has got on there. */
  readonly leg: number;
  readonly at: number;
}

/** Half a car, and half of somebody with his hands on his back. */
const [WIDE, LONG] = [0.8 + 0.36, 2.03 + 0.36] as const;
const EVERY = 0.4;

/** Is that beneath a car which stands there, or as near to it as an elbow? */
export function under({ x, z, turn }: Pose, at: { readonly x: number; readonly z: number }, wide = WIDE, long = LONG): boolean {
  const [dx, dz] = [at.x - x, at.z - z];
  return Math.abs(dx * Math.cos(turn) - dz * Math.sin(turn)) < wide && Math.abs(dx * Math.sin(turn) + dz * Math.cos(turn)) < long;
}

/** Does one of them drive over this place, on its next so many metres? `own` only counts once it rolls. */
export function crossed(lanes: readonly Lane[], place: { readonly x: number; readonly z: number }, own: CarId | null, soon = Infinity): boolean {
  return lanes.some(({ car, rolls, ways, leg, at }) => {
    if (car !== null && car === own && !rolls) return false;
    let left = soon;
    for (let i = leg; i < ways.length && left > 0; i++) {
      const way = ways[i]!;
      const from = i === leg ? at : 0;
      const end = Math.min(way.long, from + left);
      for (let far = Math.min(from, end); ; far = Math.min(end, far + EVERY)) {
        if (under(way.at(far), place)) return true;
        if (far === end) break;
      }
      left -= way.long - from;
    }
    return false;
  });
}

/** Nobody sets off while somebody is still in the first metre before him. */
const FIRST = 1;

/** Is somebody right before this car, and not beside it? */
export function before(lane: Lane, place: { readonly x: number; readonly z: number }): boolean {
  return crossed([lane], place, null, FIRST) && !under(lane.ways[lane.leg]!.at(lane.at), place, WIDE, 2.03);
}

/** Of all cars that are here. Those that only stand have the same way before them for a long time, so it is kept. */
export class Lanes {
  readonly #known = new Map<string, readonly Way[]>();

  #kept(name: string, makes: () => readonly Way[]): readonly Way[] {
    let ways = this.#known.get(name);
    if (ways === undefined) this.#known.set(name, ways = makes());
    return ways;
  }

  /** `leaving`: whose owners are on their way to them. */
  of(cars: readonly Rolling[], tow: Tow | null, leaving: ReadonlySet<CarId>): Lane[] {
    const taken = cars.some(({ spot, going }) => spot === 'bay' || going?.to === 'bay');
    const lanes = cars.flatMap(({ id, spot, pose, going, goes, waits }): Lane[] => {
      if (going !== null) return [{ car: id, rolls: true, ways: going.ways, leg: going.leg, at: going.at }];
      const stands = (ways: readonly Way[], at = 0): Lane[] => [{ car: id, rolls: false, ways, leg: 0, at }];
      if (spot === 'way') return [];
      if (goes || leaving.has(id)) return stands(this.#kept(`${spot} out`, () => waysOut(pose)));
      if (taken) return [];
      if (spot === 'apron') {
        const [way] = this.#kept('apron in', () => [wayIn()]) as [Way];
        return stands([way], way.where(({ z }) => z <= pose.z));
      }
      return spot === 'kerb' || (spot === 'wall' && waits) ? stands(this.#kept(`${spot} in`, () => waysRound(pose))) : [];
    });
    if (tow?.comes === true) {
      const [way] = this.#kept('tow', () => [wayTowed()]) as [Way];
      lanes.push({ car: tow.car, rolls: true, ways: [way], leg: 0, at: way.where(({ x }) => x <= tow.pose.x) });
    }
    return lanes;
  }
}
