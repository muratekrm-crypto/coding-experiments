/** The day itself: keys, lights, the sign on the door, the clock. */
import type { SoundMap } from '../rules';
import type { Spot } from '../space';

const DOOR: Spot = { x: 6.5, y: 1.4, z: 0.2 };
/** The clock hangs over the door to the back room. */
const CLOCK: Spot = { x: 7, y: 2.6, z: -5.9 };

export const day: SoundMap = {
  events: {
    'phase.changed'({ to }) {
      if (to === 'morning') return [{ sound: 'key_turn', at: DOOR }, { sound: 'lights_on', delay: 1.1 }];
      if (to === 'open') return { sound: 'sign_flip', at: DOOR, caption: 'The sign says: open', weight: 1 };
      if (to === 'closing') return { sound: 'sign_flip', at: DOOR, pitch: -1.5, caption: 'The sign says: closed', weight: 1 };
      return [{ sound: 'key_turn', at: DOOR }, { sound: 'switch_off', delay: 0.9 }];
    },
    'hour.struck': ({ hour }) => ({ sound: 'clock_strike', at: CLOCK, bell: 72, caption: `The clock strikes ${hour % 12 || 12}`, weight: 0 }),
  },

  silent: {
    'day.began': 'the key is heard: phase.changed',
    'day.closed': 'the key is heard: phase.changed',
  },

  loops({ sim }) {
    // The room itself, wherever one stands in it. Outdoors there is enough else.
    const { x, z } = sim.state.player;
    return z < 0.25 && x < 21.5 ? [{ key: 'room', sound: 'room_tone' }] : [];
  },
};
