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
    'phase.changed'({ to }) {
      if (to === 'morning') return [{ sound: 'key_turn', at: DOOR }, { sound: 'lights_on', delay: 1.1 }];
      if (to === 'open') return { sound: 'sign_flip', at: DOOR, caption: 'The sign says: open', weight: 1 };
      if (to === 'closing') return { sound: 'sign_flip', at: DOOR, pitch: -1.5, caption: 'The sign says: closed', weight: 1 };
      // The lamps stay on for whoever counts the money: src/game/day puts them out at bedtime.
      return { sound: 'key_turn', at: DOOR, delay: 0.7 };
    },
    'hour.struck'({ hour }, { sim }) {
      const at = clockSpot(sim.state.shop);
      return at && { sound: 'clock_strike', at, bell: 72, caption: `The clock strikes ${hour % 12 || 12}`, weight: 0 };
    },
  },

  silent: {
    'day.began': 'the key is heard: phase.changed',
    'day.closed': 'the key is heard: phase.changed',
  },
};
