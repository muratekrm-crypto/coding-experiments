/** The doors to the street: where people come in and go out, and whether there is room for one more behind them. */
import { walls } from '../../data/index';
import { arrivals } from '../../data/minds';
import * as exact from '../../shared/exact';
import type { World } from '../look/heights';
import type { Body } from '../state/people';
import { keep, needOf } from '../nav/floor';
import { GROUND, nodeAt, STEP, type Door } from '../nav/grid';

const streetDoors = new Set<string>(
  walls.all.flatMap(({ openings }) => openings.filter(({ kind, joins }) => kind === 'door' && joins.some((side) => side === 'street' || side === 'side_street')).map(({ id }) => id)),
);

export type Place = { x: number; z: number };

export const metresTo = (door: Place, { x, z }: Place) => exact.length(door.x - x, door.z - z);

function bestDoor({ derived }: World, costOf: (door: Door) => number): Door | null {
  let best: Door | null = null;
  let least = Infinity;
  for (const door of derived.walkGrid.doors) {
    if (!streetDoors.has(door.id)) continue;
    const cost = costOf(door);
    if (cost < least) [best, least] = [door, cost];
  }
  return best;
}

/** The door to the street that is nearest to a place. */
export function nearestDoor(world: World, place: Place): Door | null {
  return bestDoor(world, (door) => metresTo(door, place));
}

/**
 * The door to the street through which somebody will be soonest, as far as one can see: how far it is, and how many want
 * through it before. `keeps`: the door they stand at or walk to, which they do not give up for a second or two. `not`: the
 * one where there was no getting through.
 */
export function quickestDoor(world: World, body: Body, { keeps, not }: { keeps?: string | undefined; not?: string } = {}): Door | null {
  const { state } = world;
  const others = Object.values(state.shoppers).flatMap(({ id, doing }) => {
    const other = (doing === 'comes' || doing === 'leaves') && id !== body.id ? state.bodies[id] : undefined;
    return other ? [other] : [];
  });
  const { minds, each, inertia } = arrivals.letsOut;
  return bestDoor(world, (door) => {
    if (door.id === not) return Number.MAX_VALUE;
    const metres = metresTo(door, body);
    const before = others.filter((other) => metresTo(door, other) < Math.min(metres, minds)).length;
    return metres / body.pace + before * each - (door.id === keeps ? inertia : 0);
  });
}

export function doorNamed({ derived }: World, id: string): Door | null {
  return derived.walkGrid.doors.find((door) => door.id === id) ?? null;
}

export function isStreetDoor(id: string): boolean {
  return streetDoors.has(id);
}

export function isInTheStreet({ derived }: World, { x, z }: { x: number; z: number }): boolean {
  const ground = derived.walkGrid.ground[nodeAt(x, z)];
  return ground === GROUND.pavement || ground === GROUND.road;
}

/**
 * Whether somebody who wants to a shelf is on the way out of the shop. If all places before a shelf are taken, people
 * wait a few steps beside it, and beside a shelf at the front wall that can be on the pavement.
 */
export function isLedOut(world: World, id: number): boolean {
  const post = world.state.walking.walks[id]?.post;
  return !!post && isInTheStreet(world, post);
}

/** Somebody on foot. */
const SLIM = 0.25;

/** Whether so many people are in the shop that nobody wants to squeeze in as well, once those who are `ahead` are in. */
export function isPacked({ state, derived }: World, ahead: number): boolean {
  const metres = keep(derived.walkGrid, 'floor for people', () => {
    const { ground, clear } = derived.walkGrid;
    return ground.reduce((sum, kind, node) => sum + (kind === GROUND.sales && (clear[node] as number) >= needOf(SLIM) ? STEP * STEP : 0), 0);
  });
  const inside = Object.values(state.bodies).filter(({ role }) => role === 'shopper').length;
  return inside + ahead >= metres / arrivals.full.metres;
}
