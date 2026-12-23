import type { Pile } from './events.ts'
import type { Hand } from './hand.ts'
import { owners } from './hooks.ts'
import { ONLOOKER_ROOM } from './tune.ts'

/** Glasses, empties, onlookers and extras: more, or fewer with a negative number. Returns by how many it changed. */
export function pile(h: Hand, what: Pile, n: number): number {
  const { s } = h
  const from = s[what]
  const most = what === 'onlookers' ? ONLOOKER_ROOM : Infinity
  const to = Math.max(0, Math.min(most, from + n))
  if (to === from) return 0
  s[what] = to
  if (h.emit) h.emit({ e: 'pile', what, from, to, by: h.by })
  return to - from
}

/** A full glass is drunk. */
export function emptyGlass(h: Hand): void {
  if (!pile(h, 'glasses', -1)) return
  pile(h, 'empties', 1)
  for (const owner of owners(h, 'glass')) owner.rule.glass!(owner)
}

/** Every empty glass is full again. */
export function refill(h: Hand): void {
  const n = h.s.empties
  pile(h, 'empties', -n)
  pile(h, 'glasses', n)
}
