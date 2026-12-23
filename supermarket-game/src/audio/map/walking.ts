/**
 * The player's own feet, and their way through the shop door. Steps are no events. The first person (src/game) says
 * itself when a foot comes down, so that it is heard and seen in the same picture; for scripts that play without it,
 * steps and door are made from the way covered in the state.
 */
import type { WorldState } from '../../sim/types';
import { groundAt } from '../places';
import type { Hit, SoundMap } from '../rules';
import { bell } from './doors';

/** Metres from one step to the next: a little longer the faster one walks. */
const STRIDE = 0.68;
/** A jump and not a walk: a new place in a test, or a load. */
const JUMP = 1.5;
/** Metres in a tick that are no more than a sway. */
const STILL = 0.006;
/** One foot of the player comes down now. `count` tells left from right. */
export function footfall(state: WorldState, x: number, z: number, count: number, isCrouched: boolean): Hit[] {
  const db = isCrouched ? -7 : 0;
  const side = count % 2 === 0 ? 1 : -1;
  return [{ sound: `step_${groundAt(state, x, z)}`, db: db + 0.4 * side, pitch: 0.2 * side }, ...boardUnder(state, x, z, 1, 0, db - 2, 1.6)];
}

/** The bell hangs over this opening of the front. */
const DOOR = { from: 5.9, to: 7.1, line: 0.25 };
/**
 * One board between door and counter creaks, always the same one: whoever comes to the till steps on it sooner or
 * later. Its nail came loose in Dot's time. On another floor it is silent.
 */
export const BOARD = { x: 6.35, z: -1.55, reach: 0.38 };

/** Where the player was, metres since the last step, and how many there were. */
let feet: { x: number; z: number; way: number; steps: number } | null = null;

/** What the floor itself says to a step, whoever makes it; to those of others not every time, or one would tear it out. */
export function boardUnder(state: WorldState, x: number, z: number, weight: number, delay: number, db: number, gap: number): Hit[] {
  if (Math.hypot(x - BOARD.x, z - BOARD.z) > BOARD.reach || groundAt(state, x, z) !== 'wood') return [];
  return [{ sound: 'board_creak', at: { x: BOARD.x, y: 0, z: BOARD.z }, db: db + 5 * Math.log2(weight), pitch: (1 - weight) * 2, delay: delay + 0.03, gap, weight: 0, caption: 'The board by the counter creaks' }];
}

export const walking: SoundMap = {
  reset: () => {
    feet = null;
  },

  tick({ sim: { state }, player }) {
    if (player as unknown) return [];
    const { x, z, crouched } = state.player;
    const moved = feet ? Math.hypot(x - feet.x, z - feet.z) : 0;
    if (!feet || moved > JUMP) {
      feet = { x, z, way: 0, steps: 0 };
      return [];
    }
    const hits: Hit[] = [];
    const isIn = z < DOOR.line;
    if (isIn !== feet.z < DOOR.line && x > DOOR.from - 0.3 && x < DOOR.to + 0.3) {
      // On the inner side of the door, where the bell hangs. Other people: doors.ts.
      const at = { x: 6.5, y: 1.2, z: 0 };
      hits.push({ sound: 'door_open', at, gap: 1.2, db: -2 }, { ...bell(at, isIn ? 'in' : 'out'), delay: 0.09 }, { sound: 'door_close', at, delay: 1.1, gap: 1.2, db: -3 });
    }
    [feet.x, feet.z] = [x, z];
    if (moved < STILL) return hits;
    feet.way += moved;
    const length = STRIDE * (0.85 + 1.2 * moved);
    if (feet.way < length) return hits;
    // The picture is one tick behind and shows this way during the next tenth of a second; the foot comes down in it.
    const over = Math.min(moved, feet.way - length);
    const delay = 0.1 * (1 - over / moved);
    feet.way = over;
    feet.steps++;
    hits.push(...footfall(state, x, z, feet.steps, crouched).map((hit) => ({ ...hit, delay: delay + (hit.delay ?? 0) })));
    return hits;
  },
};
