import type { GameEvent, Haggle, RunState } from '../../core/index.ts'
import type { Heard } from './memory.ts'

export type EventOf<E extends GameEvent['e']> = Extract<GameEvent, { e: E }>

/** One action of the player, with everything that came of it. */
export interface Scene {
  events: readonly GameEvent[]
  /** The run after the action. */
  run: RunState
  s: Haggle
  /** Who stands at the table: `cust:looker`. */
  me: string
  heard: Heard
}

/** Something that could be said now. */
export interface Cue {
  /** The event it hangs on: its place in the list. */
  at: number
  speaker: string
  occasion: string
  /** How much it matters. The one that matters most is said. */
  weight: number
  /** How likely it is said at all. */
  chance: number
}

export const findEvent = <E extends GameEvent['e']>(events: readonly GameEvent[], e: E, fits: (event: EventOf<E>) => boolean = () => true): number =>
  events.findIndex((event) => event.e === e && fits(event as EventOf<E>))

export const findLast = <E extends GameEvent['e']>(events: readonly GameEvent[], e: E, fits: (event: EventOf<E>) => boolean = () => true): number =>
  events.findLastIndex((event) => event.e === e && fits(event as EventOf<E>))

export const byOf = (event: GameEvent): string => ('by' in event && event.by) || ''
