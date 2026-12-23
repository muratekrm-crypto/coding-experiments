/** `window.__sc`: everything a script needs to play and to look, under ?test=1. Time stands still until it is told to move. */
import { TICK, type App } from '../app';
import { HOUR } from '../shared/calendar';
import type { Command, CommandResult, NewGame, SimEvent, WorldState } from '../sim/types';
import { EYE_CROUCHED, EYE_STANDING } from '../sim/systems/player';
import { getPreset } from './presets';

/** Modules add their own functions by declaration merging and set them in init(): `ctx.test.camera = …`. */
export interface TestApi {
  /** Resolves when all modules are set up. */
  ready: Promise<void>;
  /** `preset` is one of src/test/presets.ts, 'day1' unless given; the rest replaces parts of it. */
  newGame(options?: Partial<NewGame> & { preset?: string }): void;
  load(json: string): void;
  save(): string;
  /**
   * Lets real time pass in fixed steps: `fps` pictures per second, 30 unless given. With 0 only the last one is
   * drawn, which is much faster. advance(0) draws without letting time pass.
   */
  advance(seconds: number, options?: { fps?: number }): Promise<void>;
  /** Real time on or off. */
  live(on: boolean): void;
  do(command: Command): CommandResult;
  state(): WorldState;
  /** The last few thousand events of this game, or only those from this tick on. */
  events(fromTick?: number): SimEvent[];
  /** Mistakes in the game. Empty, or something is wrong. */
  errors(): string[];
  /** Sets the clock, in hours: 17.5 is half past five. */
  hour(hour: number): void;
  player: PlayerTestApi;
}

export interface PlayerTestApi {
  /** Heading 0 looks to the street, π into the shop, π/2 to the right side of the plan. Pitch is positive upwards. */
  place(x: number, z: number, heading: number, pitch?: number): void;
  lookAt(x: number, y: number, z: number): void;
}

declare global {
  interface Window {
    __sc?: TestApi;
  }
}

export function createTestApi({ ctx, tick, frame, live }: App): TestApi {
  return {
    ready: Promise.resolve(),
    newGame({ preset = 'day1', ...game } = {}) {
      const { game: usual, play } = getPreset(preset);
      ctx.newGame({ seed: 1, ...usual, ...game }, play);
      frame(0);
    },
    load(json) {
      ctx.load(JSON.parse(json));
      frame(0);
    },
    save: () => JSON.stringify(ctx.sim.state),
    async advance(seconds, { fps = 30 } = {}) {
      const perStep = fps > 0 ? 1 / fps : TICK;
      const steps = Math.round(seconds / perStep);
      for (let i = 1; i <= steps; i++) {
        if (fps > 0) frame(perStep);
        else tick();
        // Lets workers, pictures being loaded and the page itself have their turn.
        if (i % 50 === 0) await new Promise((resolve) => setTimeout(resolve));
      }
      if (fps === 0 || steps === 0) frame(0);
    },
    live,
    do: (command) => ctx.do(command),
    state: () => ctx.sim.state,
    events: (fromTick = 0) => ctx.log.events().filter((event) => event.tick >= fromTick),
    errors: () => ctx.log.errors(),
    hour(hour) {
      ctx.do({ type: 'clock.set', time: hour * HOUR });
      frame(0);
    },
    player: {
      place(x, z, heading, pitch = 0) {
        ctx.do({ type: 'player.pose', x, z, heading, pitch, crouched: ctx.sim.state.player.crouched });
        frame(0);
      },
      lookAt(x, y, z) {
        const { player } = ctx.sim.state;
        const eye = player.crouched ? EYE_CROUCHED : EYE_STANDING;
        const flat = Math.hypot(x - player.x, z - player.z);
        const heading = Math.atan2(x - player.x, z - player.z);
        ctx.do({ type: 'player.pose', x: player.x, z: player.z, heading, pitch: Math.atan2(y - eye, flat), crouched: player.crouched });
        frame(0);
      },
    },
    // The rest comes from the modules, each in its init().
  } as TestApi;
}
