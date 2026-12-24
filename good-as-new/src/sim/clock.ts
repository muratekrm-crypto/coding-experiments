/**
 * The clock on the wall. It doesn't run while you think: it moves when somebody finishes something
 * (design section 4). Whoever reports an event says how many minutes it took; this module adds them
 * up and tells everybody that time has passed.
 *
 * It is also the smallest complete example of a module.
 */
import type { Happening, Module } from './game.ts';

export interface Clock {
  /** 1 is the first working day. */
  day: number;
  /** Since midnight. */
  minute: number;
  /** Only while somebody works on their own time. */
  aside?: true;
}

export interface ClockState {
  clock: Clock;
}

export type ClockCommand =
  /** Sit down with a tea until so much time has passed. */
  | { type: 'clock.wait'; minutes: number }
  /** Close the shutter. The next thing that happens is the morning, or a morning some days later. */
  | { type: 'clock.sleep'; days?: number }
  /**
   * Doktor Cengiz on the other side of the street, or you on a Sunday: until this is over, whatever is
   * done takes nobody's working day. Whoever begins it ends it before they let go of the game.
   */
  | { type: 'clock.aside'; on: boolean };

export type ClockEvent =
  /** `passed` minutes went by, in the shop and for everything standing in it. */
  | { type: 'clock.moved'; day: number; minute: number; passed: number };

export interface ClockShape {
  state: ClockState;
  command: ClockCommand;
  event: ClockEvent;
  content: object;
}

export const OPENS = 8 * 60;
const DAY = 24 * 60;

function pass(clock: Clock, minutes: number): ClockEvent {
  const total = clock.minute + minutes;
  clock.day += Math.floor(total / DAY);
  clock.minute = total % DAY;
  return { type: 'clock.moved', day: clock.day, minute: clock.minute, passed: minutes };
}

export const clock: Module<ClockShape> = {
  name: 'clock',
  init: () => ({ clock: { day: 1, minute: OPENS } }),
  commands: {
    'clock.wait': (game, { minutes }) => {
      if (minutes > 0) game.emit(pass(game.state.clock, minutes));
    },
    'clock.sleep': (game, { days = 1 }) => {
      const { minute } = game.state.clock;
      game.emit(pass(game.state.clock, Math.max(1, Math.round(days)) * DAY + OPENS - minute));
    },
    'clock.aside': ({ state: { clock } }, { on }) => {
      if (on) clock.aside = true;
      else delete clock.aside;
    },
  },
  hear(game, event: Happening) {
    if (event.minutes !== undefined && event.minutes > 0 && game.state.clock.aside !== true) game.emit(pass(game.state.clock, event.minutes));
  },
};
