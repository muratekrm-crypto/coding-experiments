/**
 * Doors that people walk through. The one to the street has a bell on its inner side: glad when somebody comes in, calm
 * when they go. For the player the leaf itself says when: src/game/door.ts.
 */
import type { SimContext } from '../../sim/types';
import type { Hit, SoundMap } from '../rules';
import type { Spot } from '../space';

/** The doors with a bell. */
const BELLS = new Set(['shop_door', 'corner_side_door']);
/** Those that stood open at the last tick. */
let open = new Set<string>();

/** At the height of the handle. */
function placeOf({ derived }: Pick<SimContext, 'derived'>, id: string): Spot | null {
  const door = derived.walkFloor.grid.doors.find((each) => each.id === id);
  return door ? { x: door.x, y: 1.2, z: door.z } : null;
}

/** How the bell over a door answers to somebody who goes through. */
export function bell(at: Spot, way: 'in' | 'out'): Hit {
  const isIn = way === 'in';
  return { sound: isIn ? 'bell_glad' : 'bell_calm', at: { ...at, y: 2.4 }, bell: isIn ? 89 : 84, gap: 0.8, caption: isIn ? 'The shop bell: somebody comes in' : 'Somebody goes out', weight: 1 };
}

/** The same door when the player walks through it, for whoever moves its leaf: it begins to open, meets the bell, falls shut, or is wedged. Nobody needs to be told that. */
export function doorSounds(id: string, what: 'opens' | 'rings' | 'shuts' | 'wedged' | 'freed', way: 'in' | 'out'): Hit[] {
  const at = { x: 6.5, y: 1.2, z: 0 };
  if (what === 'rings') return BELLS.has(id) ? [{ ...bell(at, way), caption: '' }] : [];
  // Wood under wood: pushed in with the foot, and knocked out again.
  if (what === 'wedged' || what === 'freed') {
    const foot = { x: 6.12, y: 0.03, z: -0.74 };
    return [{ sound: 'carton_slide', at: foot, pitch: 7, db: -11 }, { sound: 'furniture_put', at: foot, delay: what === 'wedged' ? 0.2 : 0, pitch: what === 'wedged' ? 7 : 10, db: what === 'wedged' ? -7 : -11 }];
  }
  return [what === 'opens' ? { sound: 'door_open', at, gap: 0.4, db: -2 } : { sound: 'door_close', at, gap: 0.4, db: -3 }];
}

export const doors: SoundMap = {
  reset: () => {
    open = new Set();
  },

  events: {
    'door.opened': ({ door }, { sim }) => ({ sound: 'door_open', at: placeOf(sim, door), gap: 0.4, db: BELLS.has(door) ? -2 : -5 }),
    'door.passed'({ door, way }, { sim }) {
      const at = placeOf(sim, door);
      return at && BELLS.has(door) ? bell(at, way) : null;
    },
  },

  /** A door that has swung back is no longer in the state. */
  tick({ sim }) {
    const now = new Set(Object.keys(sim.state.walking.doors));
    const shut = [...open].filter((id) => !now.has(id));
    open = now;
    return shut.map((id): Hit => ({ sound: 'door_close', at: placeOf(sim, id), gap: 0.4, db: BELLS.has(id) ? -3 : -6 }));
  },

  silent: {
    'walk.arrived': 'the steps come to rest',
    'walk.blocked': 'the mind says what it thinks of that',
    'walk.failed': 'the mind says what it thinks of that',
    'walk.excused': 'waits for the voices',
    'walk.helped': 'it tells of a mistake, not of the shop',
    'walk.rescued': 'the furniture that lands there is heard',
    'queue.joined': 'the steps come to rest',
    'queue.reached': 'the first thing on the belt is heard: till.laid',
    'queue.left': 'the steps are heard',
  },
};
