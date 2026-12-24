/** The one board of the floor that has something to say. */
import type { WorldState } from '../sim/types';
import { groundAt } from './places';
import type { Hit } from './rules';

/**
 * One board between door and counter creaks, always the same one: whoever comes to the till steps on it sooner or
 * later. Its nail came loose in Dot's time. On another floor it is silent.
 */
export const BOARD = { x: 6.35, z: -1.55, reach: 0.38 };

/** What the floor itself says to a step, whoever makes it; to those of others not every time, or one would tear it out. */
export function boardUnder(state: WorldState, x: number, z: number, weight: number, delay: number, db: number, gap: number): Hit[] {
  if (Math.hypot(x - BOARD.x, z - BOARD.z) > BOARD.reach || groundAt(state, x, z) !== 'wood') return [];
  return [{ sound: 'board_creak', at: { x: BOARD.x, y: 0, z: BOARD.z }, db: db + 5 * Math.log2(weight), pitch: (1 - weight) * 2, delay: delay + 0.03, gap, weight: 0, caption: 'The board by the counter creaks' }];
}
