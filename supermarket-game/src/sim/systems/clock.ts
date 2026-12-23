/** Day, hour and phase of the day. Time passes only while the shop is open or closing. */
import { HOUR, weekdayOf } from '../../shared/calendar';
import { DONE, refuse, type Nothing, type SimContext, type SimSystem } from '../types';

/** `morning` and `evening` last as long as the player likes. In `closing` nobody comes in and those inside finish. */
export type Phase = 'morning' | 'open' | 'closing' | 'evening';

export interface ClockState {
  /** From 1. Weekday, season and year follow from it: src/shared/calendar.ts. */
  day: number;
  /** Seconds since midnight. */
  time: number;
  phase: Phase;
  /** Game seconds per tick. At the normal pace an hour takes 40 s. */
  pace: number;
  /** Today's hours, in seconds since midnight. */
  opens: number;
  closes: number;
}

export const NORMAL_PACE = 9;

declare module '../types' {
  interface WorldState {
    clock: ClockState;
  }
  interface NewGame {
    /** The day it begins with; 1 unless given. */
    day?: number;
  }
  interface CommandMap {
    /** Turns the sign on the door in the morning. */
    'shop.open': Nothing;
    /** Turns it back. At closing time that happens by itself. */
    'shop.close': Nothing;
    /** From the evening to the next morning. */
    'day.end': Nothing;
    /** Longer or shorter days: game seconds per tick, 1 to 60. */
    'clock.pace': { pace: number };
    /** Jumps to a day, time or phase. Only for tests and pictures. */
    'clock.set': { day?: number; time?: number; phase?: Phase };
  }
  interface ReasonMap {
    /** Not possible at this time of day. */
    wrong_phase: true;
  }
  interface EventMap {
    'phase.changed': { from: Phase; to: Phase };
    'hour.struck': { hour: number };
    'day.began': { day: number };
  }
}

/** Sundays are short. */
function hoursOf(day: number): Pick<ClockState, 'opens' | 'closes'> {
  return weekdayOf(day) === 'sun' ? { opens: 9 * HOUR, closes: 13 * HOUR } : { opens: 8 * HOUR, closes: 19 * HOUR };
}

function setPhase(c: SimContext, to: Phase): void {
  const from = c.state.clock.phase;
  if (from === to) return;
  c.state.clock.phase = to;
  c.emit('phase.changed', { from, to });
}

function beginDay(c: SimContext, day: number): void {
  const { opens, closes } = hoursOf(day);
  Object.assign(c.state.clock, { day, time: opens, opens, closes });
  c.emit('day.began', { day });
  setPhase(c, 'morning');
}

export const clock: SimSystem = {
  id: 'clock',
  part: 'clock',

  init(c, { day = 1 }) {
    const { opens, closes } = hoursOf(day);
    c.state.clock = { day, time: opens, phase: 'morning', pace: NORMAL_PACE, opens, closes };
  },

  tick(c) {
    const { clock: now, bodies } = c.state;
    if (now.phase !== 'open' && now.phase !== 'closing') return;

    const before = now.time;
    now.time += now.pace;
    for (let hour = Math.floor(before / HOUR) + 1; hour * HOUR <= now.time; hour++) c.emit('hour.struck', { hour: hour % 24 });

    if (now.phase === 'open') {
      if (now.time >= now.closes) setPhase(c, 'closing');
    } else if (!Object.values(bodies).some((body) => body.role === 'shopper')) {
      setPhase(c, 'evening');
    }
  },

  commands: {
    'shop.open'(c) {
      if (c.state.clock.phase !== 'morning') return refuse('wrong_phase');
      setPhase(c, 'open');
      return DONE;
    },
    'shop.close'(c) {
      if (c.state.clock.phase !== 'open') return refuse('wrong_phase');
      setPhase(c, 'closing');
      return DONE;
    },
    'day.end'(c) {
      if (c.state.clock.phase !== 'evening') return refuse('wrong_phase');
      beginDay(c, c.state.clock.day + 1);
      return DONE;
    },
    'clock.pace'(c, { pace }) {
      if (!(pace >= 1 && pace <= 60)) return refuse('bad_value');
      c.state.clock.pace = pace;
      return DONE;
    },
    'clock.set'(c, { day, time, phase }) {
      if (day !== undefined && !(Number.isInteger(day) && day >= 1)) return refuse('bad_value');
      if (time !== undefined && !(time >= 0 && time < 24 * HOUR)) return refuse('bad_value');
      if (day !== undefined) beginDay(c, day);
      if (time !== undefined) c.state.clock.time = time;
      if (phase !== undefined) setPhase(c, phase);
      return DONE;
    },
  },
};
