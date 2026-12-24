/** The day itself: keys, lights, the sign on the door, the clock. */
import { furniture } from '../../data/index';
import type { ShopState } from '../../sim/state/shop';
import type { SoundMap } from '../rules';
import type { Spot } from '../space';

const DOOR: Spot = { x: 6.5, y: 1.4, z: 0.2 };

/** The first clock that hangs in the shop, or null. */
export function clockSpot({ furniture: pieces }: ShopState): Spot | null {
  const clock = Object.values(pieces).find(({ kind }) => kind === 'wall_clock');
  return clock ? { x: clock.x, y: (furniture.get(clock.kind).bottom ?? 2) + 0.2, z: clock.z } : null;
}

export const day: SoundMap = {
  events: {
    'phase.changed'({ to }, { sim }) {
      // The lamps are on by then, and in the evening nobody turns the key before the round to bed: src/game/day.
      if (to === 'morning') return { sound: 'key_turn', at: DOOR };
      if (to === 'open') return { sound: 'sign_flip', at: DOOR, caption: 'The sign says: open', weight: 1 };
      // At seven it turns with the clock, and that strikes in the same moment: the card waits for the first stroke.
      if (to === 'closing') return { sound: 'sign_flip', at: DOOR, pitch: -1.5, delay: sim.state.clock.time < sim.state.clock.closes ? 0 : 0.9, caption: 'The sign says: closed', weight: 1 };
      // The door has fallen shut behind the last one. Now it is quiet, and that is what is to be heard.
      return null;
    },
    'hour.struck'({ hour }, { sim }) {
      const at = clockSpot(sim.state.shop);
      return at && { sound: 'clock_strike', at, bell: 72, caption: `The clock strikes ${hour % 12 || 12}`, weight: 0 };
    },
  },

  silent: {
    'day.began': 'the key is heard: phase.changed',
    'day.closed': 'the door falls shut behind the last one, and then nothing',
  },
};
