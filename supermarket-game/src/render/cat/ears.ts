/** What an ear turns to: things of the simulation that make a noise somewhere, and how loud it is from two metres. */
import type { Ctx } from '../../app';
import { spotOfBody } from '../../audio/places';
import type { SimEvent } from '../../sim/types';

export interface Heard {
  at: { x: number; y: number; z: number };
  loud: number;
}

/** The bell hangs over the door. */
const BELL = 2.4;

export function heardIn({ sim: { state, derived } }: Pick<Ctx, 'sim'>, event: SimEvent): Heard | null {
  /** At somebody's hands. */
  const by = (id: number, loud: number): Heard | null => {
    const at = spotOfBody(state, id);
    return at && { at, loud };
  };
  switch (event.type) {
    case 'door.opened':
    case 'door.passed': {
      const door = derived.walkFloor.grid.doors.find(({ id }) => id === event.door);
      return door ? { at: { x: door.x, y: BELL, z: door.z }, loud: event.type === 'door.passed' ? 1 : 0.6 } : null;
    }
    case 'till.rung': {
      const [first] = event.units;
      return first ? { at: first.point, loud: 0.6 } : null;
    }
    case 'till.paid': return by(event.by, 0.7);
    // What falls or is put down.
    case 'carton.put': return event.at.where === 'floor' || event.at.where === 'pavement' ? { at: event.at, loud: 0.9 } : null;
    case 'cards.dropped': return by(event.by, 0.7);
    case 'carton.opened': return by(event.by, 0.6);
    case 'carton.flattened': return by(event.by, 0.8);
    default: return null;
  }
}
