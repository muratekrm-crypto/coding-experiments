/** The radio in the shop: whether it plays, how loud, and what the dial shows. What is on the air is the business of src/audio. */
import { DONE, refuse, type SimSystem } from '../types';

export interface RadioState {
  on: boolean;
  /** The knob, 0 to 1. */
  volume: number;
  /** Where the dial stands: a station of src/data/songs.ts. */
  station: string;
}

/** Where the knob stands on the first day. At this place songs are as loud as they were made. */
export const USUAL_VOLUME = 0.7;

declare module '../types' {
  interface WorldState {
    radio: RadioState;
  }
  interface CommandMap {
    /** Somebody presses the button. */
    'radio.switch': { on: boolean };
    /** Somebody turns the knob, 0 to 1. */
    'radio.turn': { volume: number };
  }
  interface EventMap {
    'radio.switched': { on: boolean; by: number };
    'radio.turned': { volume: number; by: number };
  }
}

export const radio: SimSystem = {
  id: 'radio',
  part: 'statistics',

  init(c) {
    c.state.radio = { on: true, volume: USUAL_VOLUME, station: 'ternsea' };
  },

  commands: {
    'radio.switch'(c, { on, by = 0 }) {
      if (typeof on !== 'boolean') return refuse('bad_value');
      if (c.state.radio.on === on) return refuse('nothing_to_do');
      c.state.radio.on = on;
      c.emit('radio.switched', { on, by });
      return DONE;
    },
    'radio.turn'(c, { volume, by = 0 }) {
      if (!(volume >= 0 && volume <= 1)) return refuse('bad_value');
      if (c.state.radio.volume === volume) return refuse('nothing_to_do');
      c.state.radio.volume = volume;
      c.emit('radio.turned', { volume, by });
      return DONE;
    },
  },
};
