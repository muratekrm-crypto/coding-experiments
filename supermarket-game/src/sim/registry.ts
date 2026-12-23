/** Puts the systems in order and finds clashes between them. */
import { TICK_ORDER, type Command, type CommandResult, type Derived, type SimContext, type SimEvent, type SimSystem, type WorldState } from './types';

type Perform = (c: SimContext, command: Command) => CommandResult;
type Hear = (c: SimContext, event: SimEvent) => void;
type Make = (state: WorldState, derived: Derived) => unknown;

export interface Registry {
  /** In the order of a tick. */
  systems: SimSystem[];
  /** Who performs a command. */
  commands: Map<string, { system: SimSystem; perform: Perform }>;
  /** Who listens to an event, in the order of a tick. */
  listeners: Map<string, { system: SimSystem; hear: Hear }[]>;
  /** What makes an entry of `derived`. A fixed one is kept when only cartons are moved. */
  makers: Map<string, { make: Make; isFixed: boolean }>;
}

export function createRegistry(list: readonly SimSystem[]): Registry {
  const systems = TICK_ORDER.flatMap((part) => list.filter((system) => system.part === part));
  const registry: Registry = { systems, commands: new Map(), listeners: new Map(), makers: new Map() };
  const ids = new Set<string>();
  for (const system of systems) {
    if (ids.has(system.id)) throw new Error(`Two systems are called "${system.id}"`);
    ids.add(system.id);
    for (const [type, perform] of Object.entries(system.commands ?? {})) {
      const other = registry.commands.get(type);
      if (other) throw new Error(`"${type}" belongs to both ${other.system.id} and ${system.id}`);
      registry.commands.set(type, { system, perform: perform as Perform });
    }
    for (const [type, hear] of Object.entries(system.on ?? {})) {
      const listeners = registry.listeners.get(type) ?? [];
      registry.listeners.set(type, [...listeners, { system, hear: hear as Hear }]);
    }
    for (const isFixed of [false, true]) {
      for (const [name, make] of Object.entries((isFixed ? system.deriveFixed : system.derive) ?? {})) {
        if (registry.makers.has(name)) throw new Error(`Two systems make "${name}"`);
        registry.makers.set(name, { make: make as Make, isFixed });
      }
    }
  }
  return registry;
}
