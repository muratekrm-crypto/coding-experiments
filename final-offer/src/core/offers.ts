import type { Emit } from './events.ts'
import { drawRibbons } from './pool.ts'
import { trickDef } from './registry.ts'
import { count, Shop } from './shop.ts'
import { RIBBON_CHOICE, SKIPPED, TRICK_CHOICE } from './tune.ts'
import type { DeckCard, RunState } from './types.ts'

/** Tricks after an ordinary customer, ribbons after a Big Name. Either can be left where it is, for a favour. */

/** After a sale from their own stream; in the alley from that of the night, as many as there were. */
export function dealTricks(run: RunState, emit?: Emit): void {
  const { night, tricks } = run.week!
  new Shop(run, emit, '', night ? 'night' : 'offers').offer(tricks.length || count(run, 'offer', TRICK_CHOICE))
}

export function dealRibbons(run: RunState, emit?: Emit): void {
  const week = run.week!
  run.phase = 'ribbon'
  week.ribbons = drawRibbons(run, 'offers', RIBBON_CHOICE, week.ribbons)
  if (emit) emit({ e: 'ribbons', ribbons: week.ribbons, n: week.spent })
}

/** Who does it, when it is the player: learning, tying, buying. */
export const you = (run: RunState, emit?: Emit): Shop => new Shop(run, emit, 'you')

export function learn(run: RunState, i: number, emit?: Emit): void {
  you(run, emit).learn(run.week!.tricks[i]!)
  clear(run)
}

export function tie(run: RunState, i: number, uid: number, emit?: Emit): void {
  you(run, emit).tie(uid, run.week!.ribbons[i]!)
  clear(run)
}

export function skip(run: RunState, emit?: Emit): void {
  new Shop(run, emit, 'skip').favours(SKIPPED)
  clear(run)
}

function clear(run: RunState): void {
  const week = run.week!
  week.tricks = []
  week.ribbons = []
}

/** One ribbon per trick, and none on junk. */
export const isBare = (card: DeckCard): boolean => !card.ribbon && !trickDef(card.id).junk
