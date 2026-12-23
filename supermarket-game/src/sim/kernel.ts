/** Runs the systems: commands at once, ticks in a fixed order, events to everyone who listens. */
import { hash } from '../shared/hash';
import { createRng } from '../shared/rng';
import { createRegistry } from './registry';
import { systems as systemsOfTheGame } from './systems/index';
import {
  refuse, type Command, type CommandResult, type Derived, type NewGame, type Recording, type Sim, type SimContext, type SimEvent,
  type SimSystem, type WorldState,
} from './types';

/** Goes up when a stored field changes its meaning, together with a migration in src/save. */
export const STATE_VERSION = 1;

/** One tick can only cause so many events; more than this means that two systems keep answering each other. */
const MOST_EVENTS = 10_000;

export interface SimOptions {
  /** Keeps every command, so that the game can be lived through again. */
  record?: boolean;
  /** Told about a mistake in a system, which then misses this turn. Without it the error is thrown. */
  onError?: (error: unknown, system: string) => void;
  /** Other systems than those of the game, for tests. */
  systems?: readonly SimSystem[];
}

export function createSim(game: NewGame, options: SimOptions = {}): Sim {
  const state = { version: STATE_VERSION, seed: game.seed, tick: 0, nextId: 1, rng: {}, systems: [] } as unknown as WorldState;
  return run(state, game, { game }, options);
}

/** Goes on with a saved state. The state belongs to the simulation from now on. */
export function loadSim(state: WorldState, options: SimOptions = {}): Sim {
  if (state.version !== STATE_VERSION) throw new Error(`The state has version ${state.version}, not ${STATE_VERSION}`);
  return run(state, { seed: state.seed }, { state: options.record ? copy(state) : state }, options);
}

/** Lives through a recorded game again, up to the same tick. */
export function replay({ from, commands, end }: Recording, options: SimOptions = {}): Sim {
  const sim = 'game' in from ? createSim(from.game, options) : loadSim(copy(from.state), options);
  for (const [tick, command] of commands) {
    while (sim.state.tick < tick) sim.tick();
    sim.do(command);
  }
  while (sim.state.tick < end) sim.tick();
  return sim;
}

/** The same for two worlds that are the same in every detail. */
export function hashState(state: WorldState): string {
  return hash(state);
}

function run(state: WorldState, game: NewGame, from: Recording['from'], options: SimOptions): Sim {
  const { record = false, onError, systems: list = systemsOfTheGame } = options;
  const registry = createRegistry(list);
  const recording: Recording | null = record ? { from, commands: [], end: state.tick } : null;
  let layout = 1;
  /** The layout at which rooms or furniture were changed last. */
  let fixedLayout = 1;
  const derived = createDerived();
  const contexts = new Map(list.map((system) => [system, createContext(system)]));
  /** Not yet heard by the systems, and not yet fetched by whoever runs the simulation. */
  const unheard: SimEvent[] = [];
  let unread: SimEvent[] = [];

  function createContext(system: SimSystem): SimContext {
    return {
      state,
      derived,
      rng(name) {
        const stream = name ? `${system.id}.${name}` : system.id;
        return (state.rng[stream] ??= createRng(state.seed, stream));
      },
      emit(type, fields) {
        const event = { type, tick: state.tick, ...fields } as unknown as SimEvent;
        unheard.push(event);
        unread.push(event);
      },
      do: (command) => perform(command as Command) as never,
      newId: () => state.nextId++,
      layoutChanged(only) {
        layout++;
        if (only !== 'cartons') fixedLayout = layout;
      },
    };
  }

  function createDerived(): Derived {
    const entries = Object.defineProperty({}, 'layout', { get: () => layout }) as Derived;
    for (const [name, { make, isFixed }] of registry.makers) {
      let value: unknown;
      let madeFor = 0;
      Object.defineProperty(entries, name, {
        enumerable: true,
        get() {
          if (madeFor < (isFixed ? fixedLayout : layout)) {
            value = make(state, entries);
            madeFor = layout;
          }
          return value;
        },
      });
    }
    return entries;
  }

  /** Lets a system act. What it caused is heard by the others only after the outermost action is over. */
  function act<T>(system: SimSystem, action: (c: SimContext) => T): T | undefined {
    try {
      return action(contexts.get(system) as SimContext);
    } catch (error) {
      if (!onError) throw error;
      onError(error, system.id);
      return undefined;
    }
  }

  function perform(command: Command): CommandResult {
    const entry = registry.commands.get(command.type);
    if (!entry) return refuse('unknown_command');
    return act(entry.system, (c) => entry.perform(c, command)) ?? refuse('internal_error');
  }

  function tellSystems(): void {
    for (let i = 0; i < unheard.length; i++) {
      const event = unheard[i] as SimEvent;
      if (i > MOST_EVENTS) {
        unheard.length = 0;
        throw new Error(`Events without end; the last one is ${event.type}`);
      }
      for (const { system, hear } of registry.listeners.get(event.type) ?? []) act(system, (c) => hear(c, event));
    }
    unheard.length = 0;
  }

  for (const system of list) {
    if (state.systems.includes(system.id)) continue;
    act(system, (c) => system.init?.(c, game));
    state.systems.push(system.id);
  }
  tellSystems();

  return {
    state,
    derived,
    recording,
    tick() {
      state.tick++;
      if (recording) recording.end = state.tick;
      for (const system of registry.systems) {
        if (!system.tick) continue;
        act(system, (c) => system.tick?.(c));
        tellSystems();
      }
    },
    do(command) {
      recording?.commands.push([state.tick, copy(command as Command)]);
      const result = perform(command as Command);
      tellSystems();
      return result as never;
    },
    drain() {
      const events = unread;
      unread = [];
      return events;
    },
  };
}

function copy<T>(plain: T): T {
  return JSON.parse(JSON.stringify(plain)) as T;
}
