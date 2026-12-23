/**
 * The frame every rule of the game hangs in. A game is a list of modules. Each owns some keys of one
 * plain JSON state, understands some commands, may do something 120 times a second, and may listen to
 * what the others report. Nothing changes the state except `dispatch` and `tick`.
 */
import { sow, stream } from './rng.ts';
import type { Rng } from './rng.ts';

/** Raise it when old saves need changing, and say how in `resume`. */
export const VERSION = 1;

/** Every module's `tick` is called with exactly this many seconds. */
export const STEP = 1 / 120;

/** The part of the state that belongs to no module. */
export interface Base {
  v: number;
  seed: number;
  /** The memory of each stream of chance, by purpose. */
  rng: Record<string, number>;
  /** Seconds that have passed but don't fill a step yet. */
  rest: number;
}

export interface Named {
  type: string;
}

export interface Happening extends Named {
  /** Working time this took. It moves the clock on the wall, and with it everything that cools. */
  minutes?: number;
}

/** What a module is made of. `state` lists its own keys and those of others it reads. */
export interface Shape {
  state: object;
  command: Named;
  event: Happening;
  content: object;
}

/** What a module's functions get to work with. */
export interface Inside<S extends Shape> {
  readonly state: S['state'];
  readonly content: S['content'];
  /** The stream of chance for one purpose. */
  rng(purpose: string): Rng;
  /** Tells the views, through `drain`, and at once every module that has `hear`. */
  emit(event: S['event']): void;
  /** Does something through the same door as everybody else. */
  send(command: S['command']): void;
}

export interface Module<S extends Shape, Own extends object = S['state']> {
  readonly name: string;
  /** What a new game starts with. These keys belong to this module, nobody else writes them. */
  init(content: S['content'], rng: (purpose: string) => Rng): Own;
  readonly commands: {
    readonly [T in S['command']['type']]?: (game: Inside<S>, command: Extract<S['command'], { type: T }>) => void;
  };
  tick?(game: Inside<S>, dt: number): void;
  hear?(game: Inside<S>, event: Happening): void;
}

export interface Game<State, Command, Event, Content> {
  readonly state: State;
  readonly content: Content;
  dispatch(command: Command): void;
  /** Lets time pass. Any number of seconds; it is lived through in steps of `STEP`. */
  tick(seconds: number): void;
  /** Everything that happened since the last call, in order. */
  drain(): Event[];
  save(): string;
}

/** A module in a list with others, where its own shape no longer matters. */
export type AnyModule = Module<any, any>;

type Plain = Base & Record<string, unknown>;

function run<State, Command extends Named, Event extends Happening, Content extends object>(
  modules: readonly AnyModule[], content: Content, state: Plain, loaded: boolean,
): Game<State, Command, Event, Content> {
  let events: Event[] = [];

  const chance = (memory: Record<string, number>) => (purpose: string): Rng => {
    memory[purpose] ??= sow(state.seed, purpose);
    return stream(memory, purpose);
  };
  const rng = chance(state.rng);

  const inside: Inside<Shape> = {
    state,
    content,
    rng,
    emit(event) {
      events.push(event as Event);
      for (const module of modules) module.hear?.(inside, event);
    },
    send: (command) => dispatch(command),
  };

  const handlers = new Map<string, (game: Inside<Shape>, command: Named) => void>();
  for (const module of modules) {
    for (const [type, handler] of Object.entries(module.commands)) {
      if (handlers.has(type)) throw new Error(`Two modules answer to '${type}'`);
      if (handler !== undefined) handlers.set(type, handler);
    }
    // A save from before this module existed gets what a new game would have. For all others this
    // must leave no trace, so a loaded game asks with a copy of its chances.
    const own = module.init(content, loaded ? chance({ ...state.rng }) : rng) as Record<string, unknown>;
    for (const [key, value] of Object.entries(own)) state[key] ??= value;
  }

  function dispatch(command: Named): void {
    const handler = handlers.get(command.type);
    if (handler === undefined) throw new Error(`Nobody answers to the command '${command.type}'`);
    handler(inside, command);
  }

  return {
    state: state as State,
    content,
    dispatch,
    tick(seconds) {
      if (!(seconds >= 0 && seconds < Infinity)) throw new RangeError(`Can't let ${seconds} seconds pass`);
      state.rest += seconds;
      while (state.rest >= STEP) {
        state.rest -= STEP;
        for (const module of modules) module.tick?.(inside, STEP);
      }
    },
    drain() {
      const drained = events;
      events = [];
      return drained;
    },
    save: () => JSON.stringify(state),
  };
}

export function start<State, Command extends Named, Event extends Happening, Content extends object>(
  modules: readonly AnyModule[], content: Content, seed: number,
): Game<State, Command, Event, Content> {
  return run(modules, content, { v: VERSION, seed: seed | 0, rng: {}, rest: 0 }, false);
}

export function resume<State, Command extends Named, Event extends Happening, Content extends object>(
  modules: readonly AnyModule[], content: Content, json: string,
): Game<State, Command, Event, Content> {
  const state = JSON.parse(json) as Plain;
  if (state?.v !== VERSION) throw new Error(`This save has version ${state?.v}, this game reads ${VERSION}`);
  return run(modules, content, state, true);
}
