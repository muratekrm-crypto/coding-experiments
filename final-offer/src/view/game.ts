import type { Action, GameEvent, RunState } from '../core/index.ts'

/** A line, and where it belongs. */
export interface Said {
  /** The event it hangs on: its place in the list of events of this action. */
  at: number
  who: 'keeper' | 'customer' | 'regular' | 'landlord' | 'street'
  /** Which stool, for a regular; −1 for everybody else. */
  stool: number
  /** `trick:special`, `shout`, `cust:looker`, `landlord`, `street`. */
  speaker: string
  occasion: string
  text: string
  /** Seconds it wants to stay. */
  stay: number
}

/** What one action did, as facts in order. */
export interface Told {
  /** Its number in the run, from 1. */
  n: number
  action: Action
  events: readonly GameEvent[]
  /** Who says what about it, in the order in which it is heard. */
  said: readonly Said[]
}

/** The same, fresh from the table. Neither state changes any more. */
export interface Turn extends Told {
  before: RunState
  after: RunState
}

/** What the player can read off the screen. Test tools compare it with the core. */
export interface Shown {
  /** The number on the price tag; null while nobody stands at the table. */
  price: number | null
  tile: number | null
  /** The tricks in the hand, by uid, from left to right. */
  hand: number[]
}

/**
 * What a scene that shows the table gives to the game (`docs/app-howto.md` has an example).
 * The game never waits for it: the next `play` may come while the last one still runs, after a `hurry`.
 */
export interface Hud {
  /** The table as it is, without a story: a new run, a loaded one, or the scene has just begun. */
  show(run: RunState): void
  /** Plays what happened. Returns at once. */
  play(turn: Turn): void
  /** Everything that still plays jumps to its end, without leaving anything out. */
  hurry(): void
  /** Nothing is left to play, and the picture is the state. */
  readonly idle: boolean
  /** Read from what is drawn, not from the state: that is the point of it. */
  shown(): Shown
}

/** What a scene sees of the game. */
export interface Game {
  /** Replaced by every action, never changed in place. */
  readonly run: RunState
  legal(): Action[]
  /** Does it, saves it, tells everybody. Returns false, and changes nothing, if it is not legal now. */
  dispatch(action: Action): boolean
  /** A new run; without a seed nobody knows it. */
  again(seed?: number): void
  /** Everything that happened in this run, also before it was loaded; a receipt is written from it. */
  told(): readonly Told[]
  /** Shows the table and tells every turn from now on. Returns the way out: call it in `leave`. */
  attach(hud: Hud): () => void
}
