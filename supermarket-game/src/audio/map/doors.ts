/**
 * Doors that people walk through. The one to the street has a bell on its inner side: glad when somebody comes in, calm
 * when they go. The player's own way through the front is still seen in walking.ts.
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
  return { sound: isIn ? 'bell_glad' : 'bell_calm', at: { ...at, y: 2.4 }, bell: isIn ? 89 : 84, gap: 0.8, caption: isIn ? 'The shop bell' : 'The shop bell, softly', weight: 1 };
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
    'walk.rescued': 'the furniture that lands there is heard',
    'queue.joined': 'the steps come to rest',
    'queue.reached': 'the first thing on the belt is heard: till.laid',
    'queue.left': 'the steps are heard',
  },
};
