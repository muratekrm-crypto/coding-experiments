/**
 * Prams and wheelchairs need more room than isAllInReach() in systems/ways.ts asks for, and an open door takes some of it
 * away. A shop may be too narrow for them, but the player should hear of it before the parents do.
 */
import { furniture } from '../../data/index';
import type { Turn } from '../../shared/grid';
import type { Goal } from '../state/walking';
import type { Wish } from '../systems/placing';
import type { Derived, WorldState } from '../types';
import { keep, layFloor, type Floor, type Walker } from './floor';
import { buildGrid } from './grid';
import { findPlace } from './places';

interface World {
  state: WorldState;
  derived: Derived;
}

/** Whoever pushes a pram or sits in a wheelchair. */
const WHEELS: Walker = { radius: 0.5, role: 'shopper' };

/** A side with boards, or the place where one pays: then `side` is null. */
export interface Spot {
  piece: number;
  side: Turn | null;
}

/**
 * Where wheels get to now, and would not get to any more with this piece there: nothing in the best case. It lays out
 * the whole floor once more, which takes some milliseconds: ask when the wish has changed, not in every frame.
 */
export function shutOffFromWheels({ state, derived }: World, wish: Wish): Spot[] {
  const { kind, x, z, rot, piece = -1 } = wish;
  const before = keep(derived.walkGrid, 'for wheels', () => layFloor(withoutCartons(state), derived));
  const known = state.shop.furniture[piece];
  const moved = { ...(known ?? { id: piece, kind, colours: [], on: true, slots: [] }), x, z, rot };
  const later = { ...state, shop: { ...state.shop, furniture: { ...state.shop.furniture, [piece]: moved } } };
  const after = layFloor(withoutCartons(later), { walkGrid: buildGrid(later, derived) });
  return spotsOf(state).filter((spot) => isInReach(state, before, spot) && !isInReach(later, after, spot));
}

/** They are gone again tomorrow. */
const withoutCartons = (state: WorldState): WorldState => ({ ...state, shop: { ...state.shop, cartons: {} } });

function spotsOf({ shop }: WorldState): Spot[] {
  return Object.values(shop.furniture).flatMap(({ id, kind }) => {
    const { levels = [], points = {} } = furniture.get(kind);
    const sides = [...new Set(levels.map(({ side }) => side))];
    return [...sides.map((side) => ({ piece: id, side })), ...('customer' in points ? [{ piece: id, side: null }] : [])];
  });
}

function isInReach(state: WorldState, floor: Floor, { piece, side }: Spot): boolean {
  const goal: Goal = side === null ? { to: 'stand', piece, point: 'customer' } : { to: 'side', piece, side };
  return typeof findPlace(state, floor, WHEELS, state.player, goal, () => false) === 'object';
}
