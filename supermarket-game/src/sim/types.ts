/**
 * The contract of the simulation. WorldState, NewGame, CommandMap, ResultMap, ReasonMap, EventMap and Derived
 * grow by declaration merging: each system adds its part in its own file, see systems/clock.ts.
 */
import type { Rng } from '../shared/rng';

/* ------------------------------------------------------------------ state */

/** The whole game as plain JSON: no undefined, no NaN, no class instances. Only src/sim writes to it. */
export interface WorldState {
  /** Version of this format. A change of meaning raises it and comes with a migration in src/save. */
  version: number;
  seed: number;
  /** Ticks since the game began, including those in which the clock stands still. */
  tick: number;
  /** Next free number for things created in play. Numbers never repeat; 0 is the player. */
  nextId: number;
  /** Random streams by name. */
  rng: Record<string, Rng>;
  /** Systems that have set up their part. One that is new to an old save is set up when it is loaded. */
  systems: string[];
}

/** What a new game is made from. Everything but the seed has a default. */
export interface NewGame {
  seed: number;
}

/**
 * What can be worked out again from the state at any time and is therefore not saved: walk grid, slot index, …
 * An entry is made when it is first read, and thrown away when the layout changes. It may depend on nothing
 * but the state, or a loaded game would go on differently from one that was never left.
 */
export interface Derived {
  /** Grows by one whenever something that stands in the shop is built, moved or removed. */
  readonly layout: number;
}

/* ------------------------------------------------------------------ commands */

/** Commands by name (`noun.verb`), with their fields. Use Nothing if there are none. */
export interface CommandMap {}
/** What a successful command gives back besides `ok`, for those that do. */
export interface ResultMap {}
/** Why a command can be refused: a short code that the interface turns into words. */
export interface ReasonMap {
  unknown_command: true;
  /** A field is missing, of the wrong type, or out of its range. */
  bad_value: true;
  /** A mistake in the game, not in the command. The log has the details. */
  internal_error: true;
}

export type Nothing = Record<never, never>;
export type CommandType = keyof CommandMap;
export type ReasonCode = keyof ReasonMap;

/** `by` is the body that acts, for staff. Without it the player does. */
export type CommandOf<K extends CommandType> = { type: K; by?: number } & CommandMap[K];
export type Command = { [K in CommandType]: CommandOf<K> }[CommandType];

export type Refusal = { ok: false; reason: ReasonCode };
export type CommandResult<K extends CommandType = CommandType> =
  | Refusal
  | ({ ok: true } & (K extends keyof ResultMap ? ResultMap[K] : Nothing));

export const DONE: { ok: true } = Object.freeze({ ok: true });

export function refuse(reason: ReasonCode): Refusal {
  return { ok: false, reason };
}

/* ------------------------------------------------------------------ events */

/** Events by name (`noun.past`), with their fields: everything worth seeing, hearing or counting. */
export interface EventMap {}

export type EventType = keyof EventMap;
export type EventOf<K extends EventType> = Readonly<{ type: K; tick: number } & EventMap[K]>;
export type SimEvent = { [K in EventType]: EventOf<K> }[EventType];

/* ------------------------------------------------------------------ the simulation, seen from outside */

export interface Sim {
  /** Read only outside src/sim. */
  readonly state: WorldState;
  readonly derived: Derived;
  /** Exactly 0.1 s of real time. */
  tick(): void;
  /** Acts at once. A refused command changes nothing. */
  do<K extends CommandType>(command: CommandOf<K>): CommandResult<K>;
  /** The events since the last call, in order. They pile up until somebody asks. */
  drain(): SimEvent[];
  /** What was done so far, for replay(). Null unless recording was asked for. */
  readonly recording: Recording | null;
}

/** Enough to live through the same game again. */
export interface Recording {
  from: { game: NewGame } | { state: WorldState };
  /** Each command with the tick after which it was given. */
  commands: [tick: number, command: Command][];
  /** Tick at which the recording ends. */
  end: number;
}

/* ------------------------------------------------------------------ systems, the simulation from inside */

/** The parts of a tick, in their order. */
export const TICK_ORDER = [
  'clock', 'weather', 'street', 'arrivals', 'minds', 'movement', 'attention', 'tills', 'staff', 'goods', 'money', 'story',
  'statistics',
] as const;
export type TickPart = (typeof TICK_ORDER)[number];

/**
 * One part of the world with its rules. It owns its branch of the state and is the only one to write there;
 * others call the functions it exports, or listen to its events.
 */
export interface SimSystem {
  /** Also the name of its random stream. */
  id: string;
  /** The part of a tick it belongs to. Systems of the same part act in the order of the list. */
  part: TickPart;
  /** Adds its branch to the state. The systems above it in the list have done so already. */
  init?(c: SimContext, game: NewGame): void;
  tick?(c: SimContext): void;
  commands?: { [K in CommandType]?: (c: SimContext, command: CommandOf<K>) => CommandResult<K> };
  /** Hears events of every system, as soon as the command or the `tick` that caused them is over. */
  on?: { [K in EventType]?: (c: SimContext, event: EventOf<K>) => void };
  /** Makes entries of `derived`. */
  derive?: { [K in Exclude<keyof Derived, 'layout'>]?: (state: WorldState, derived: Derived) => Derived[K] };
  /**
   * The same for entries that follow from rooms and furniture alone. They are kept when only cartons are moved, so
   * they may not read any entry of `derive`.
   */
  deriveFixed?: SimSystem['derive'];
}

/** What a system works with. Every system gets its own. */
export interface SimContext {
  readonly state: WorldState;
  readonly derived: Derived;
  /** The random stream of this system, or a further one of its own with this name. */
  rng(name?: string): Rng;
  emit<K extends EventType>(type: K, fields: EventMap[K]): void;
  /** Gives a command from within, for staff and story. It is not recorded: a replay gives it again by itself. */
  do<K extends CommandType>(command: CommandOf<K>): CommandResult<K>;
  newId(): number;
  /** To be called after building, moving or removing something that stands in the shop. Say so if it was only cartons. */
  layoutChanged(only?: 'cartons'): void;
}
