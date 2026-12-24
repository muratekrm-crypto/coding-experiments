/** One tick, as the parts of walking see it. */
import type { WalkingState } from '../state/walking';
import type { SimContext, WorldState } from '../types';
import type { Floor } from './floor';
import type { Mover } from './mover';

export interface Scene {
  c: SimContext;
  state: WorldState;
  walking: WalkingState;
  floor: Floor;
  /** Furniture or cartons were moved since the last tick. */
  isNew: boolean;
  /** The player first, unless a script plays that has no body; then by number. */
  movers: Mover[];
  byId: Map<number, Mover>;
  tick: number;
}
