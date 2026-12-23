/** The main loop: simulation in fixed ticks, presentation in frames, and a list of modules that show, sound and steer the game. */
import { createLog, type Log } from './log';
import type { Settings } from './settings';
import { createSim, loadSim, type SimOptions } from './sim/kernel';
import type { CommandOf, CommandResult, CommandType, NewGame, Sim, SimEvent, WorldState } from './sim/types';
import type { TestApi } from './test/api';

/** Seconds of real time per tick of the simulation. */
export const TICK = 0.1;
/** Seconds a single frame may make up for. After a longer one the game goes on where it was instead of jumping. */
const LONGEST_FRAME = 0.5;

/**
 * What every module works with. A module that offers something to others adds it here by declaration merging
 * and sets it in init(): `ctx.view`, `ctx.audio`, …
 */
export interface Ctx {
  /** Always read it from here: a new game or a load puts another one in its place. */
  sim: Sim;
  /**
   * Gives a command to the simulation. Its events reach all modules before this returns, so that sound and
   * movement begin in the same frame. Only a command given from within event() is answered a moment later.
   */
  do<K extends CommandType>(command: CommandOf<K>): CommandResult<K>;
  /** `prepare` can play on before anybody sees the new shop. */
  newGame(game: NewGame, prepare?: (sim: Sim) => void): void;
  load(state: WorldState): void;
  /** The game stands still as long as there is a reason: 'menu', 'hidden', … */
  pause(reason: string): void;
  resume(reason: string): void;
  readonly paused: boolean;
  readonly settings: Settings;
  readonly log: Log;
  /** Everything one sees goes in here, in the order of the modules. */
  readonly root: HTMLElement;
  /** Under ?test=1 only, otherwise null. Modules add functions for their own tests in init(). */
  test: TestApi | null;
}

export interface Module {
  /** Lower snake case, also its name in the log. */
  id: string;
  /** Works with `ctx.view`. Left out under ?blind=1, for scripts that need no picture and shall not wait for one. */
  needsView?: true;
  /** Once, one module after the other. */
  init?(ctx: Ctx): void | Promise<void>;
  /** Another world: after init, a new game and a load. */
  reset?(ctx: Ctx): void;
  /** After every tick of the simulation, once its events are delivered. */
  tick?(ctx: Ctx): void;
  /** Once per picture. `dt` is in seconds, 0 while paused; `alpha` from 0 to 1 is the way from this tick to the next. */
  frame?(ctx: Ctx, dt: number, alpha: number): void;
  event?(ctx: Ctx, event: SimEvent): void;
  /** The game stops, or goes on. */
  pause?(ctx: Ctx, paused: boolean): void;
}

/** A page to look at one kind of thing, opened with ?stage=<file name in src/stages>. */
export interface Stage {
  /** The situation it begins with, from src/test/presets.ts. */
  preset?: string;
  /** Instead of those of the game. */
  modules: Module[];
}

export interface App {
  readonly ctx: Ctx;
  /** Sets the modules up. */
  start(): Promise<void>;
  /** One tick without a picture. */
  tick(): void;
  /** One picture; `dt` seconds of real time have passed. */
  frame(dt: number): void;
  /** Real time on or off. */
  live(on: boolean): void;
}

export interface AppOptions {
  modules: readonly Module[];
  game: NewGame;
  settings: Settings;
  root: HTMLElement;
}

export function createApp({ modules, game, settings, root }: AppOptions): App {
  const log = createLog();
  const options: SimOptions = { onError: (error, system) => log.error(`sim.${system}`, error) };
  const reasons = new Set<string>();
  const events: SimEvent[] = [];
  let telling = false;
  let started = false;
  /** Real time that has not become a tick yet. */
  let rest = 0;
  let picture = 0;

  const ctx: Ctx = {
    sim: createSim(game, options),
    do(command) {
      const result = ctx.sim.do(command);
      tellEvents();
      return result;
    },
    newGame(next, prepare) {
      const sim = createSim(next, options);
      prepare?.(sim);
      show(sim);
    },
    load(state) {
      show(loadSim(state, options));
    },
    pause(reason) {
      const before = ctx.paused;
      reasons.add(reason);
      if (!before) each('pause', (module) => module.pause?.(ctx, true));
    },
    resume(reason) {
      if (reasons.delete(reason) && !ctx.paused) each('pause', (module) => module.pause?.(ctx, false));
    },
    get paused() {
      return reasons.size > 0;
    },
    settings,
    log,
    root,
    test: null,
    // The rest comes from the modules, each in its init().
  } as Ctx;

  /** A mistake in one module is written down and does not stop the others. */
  function each(hook: string, call: (module: Module) => void): void {
    for (const module of modules) {
      try {
        call(module);
      } catch (error) {
        log.error(`${module.id}.${hook}`, error);
      }
    }
  }

  function show(sim: Sim): void {
    ctx.sim = sim;
    sim.drain();
    events.length = 0;
    log.clear();
    rest = 0;
    if (started) each('reset', (module) => module.reset?.(ctx));
  }

  /** All modules hear the first event before any of them hears the second, also when one answers with a command. */
  function tellEvents(): void {
    events.push(...ctx.sim.drain());
    if (telling) return;
    telling = true;
    for (let i = 0; i < events.length; i++) {
      const event = events[i] as SimEvent;
      log.event(event);
      each('event', (module) => module.event?.(ctx, event));
    }
    events.length = 0;
    telling = false;
  }

  function tick(): void {
    try {
      ctx.sim.tick();
    } catch (error) {
      log.error('sim', error);
    }
    tellEvents();
    each('tick', (module) => module.tick?.(ctx));
  }

  function frame(realTime: number): void {
    const dt = ctx.paused ? 0 : Math.min(realTime, LONGEST_FRAME);
    rest += dt;
    // For a computer, three thirtieths of a second are a little less than a tenth.
    while (rest > TICK - 1e-9) {
      rest = Math.max(0, rest - TICK);
      tick();
    }
    each('frame', (module) => module.frame?.(ctx, dt, rest / TICK));
  }

  return {
    ctx,
    async start() {
      for (const module of modules) {
        try {
          await module.init?.(ctx);
        } catch (error) {
          log.error(`${module.id}.init`, error);
        }
      }
      started = true;
      each('reset', (module) => module.reset?.(ctx));
    },
    tick,
    frame,
    live(on) {
      cancelAnimationFrame(picture);
      if (!on) return;
      let last = performance.now();
      const next = (now: number) => {
        picture = requestAnimationFrame(next);
        const dt = Math.max(0, now - last) / 1000;
        last = now;
        frame(dt);
      };
      picture = requestAnimationFrame(next);
    },
  };
}
