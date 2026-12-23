import type { GameEvent, RunState } from '../../core/index.ts'
import type { Command, Motions } from '../engine/index.ts'
import type { Turn } from '../game.ts'

/** What takes place in the shop, from the knock at the door to the tricks afterwards. One follows the other on the same stage; nobody waits for a curtain. */
export type ActName = 'door' | 'talk' | 'shake' | 'last' | 'sale' | 'seat' | 'offer' | 'ribbon'

type EventOf<E extends GameEvent['e']> = Extract<GameEvent, { e: E }>

/** How one event is told. The next one begins when this is over; what may go on beside it is started and not awaited. */
export type Beat<E extends GameEvent['e']> = (m: Motions, event: EventOf<E>, turn: Turn) => Promise<void> | void
export type Beats = { readonly [E in GameEvent['e']]?: Beat<E> }

export interface Act {
  /** Its own way of telling some events. `beats.ts` tells all the others. */
  readonly beats?: Beats
  /** Its things as the run says, at once, whatever was going on: when everything has been told, and after a reload. */
  show(run: RunState): void
  /** It begins and its things come. This turn is told afterwards, so nothing may show what the events have still to tell. */
  enter(m: Motions, turn: Turn): Promise<void> | void
  /** It is over. Afterwards nothing of it is left on the stage, whatever it was doing. */
  leave(m: Motions, turn: Turn): Promise<void> | void
  /** Answers at once, whatever is moving. */
  command?(command: Command): boolean
  update?(ms: number): void
}

/** The act in which a run stands; nothing if it stands in another scene. */
export function actOf({ phase, haggle }: RunState): ActName | undefined {
  switch (phase) {
    case 'door': case 'offer': case 'ribbon': case 'seat': return phase
    case 'haggle': return haggle ? ({ talk: 'talk', look: 'talk', shake: 'shake', last: 'last', done: 'sale' } as const)[haggle.phase] : undefined
    default: return undefined
  }
}

/** Some events begin another act. Everything before them is still told by the old one. */
export const begins: { readonly [E in GameEvent['e']]?: ActName } = {
  door: 'door', enter: 'talk', reach: 'shake', last: 'last', sold: 'sale', lost: 'sale', offer: 'offer', ribbons: 'ribbon',
}
