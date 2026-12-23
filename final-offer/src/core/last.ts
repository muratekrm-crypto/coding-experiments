import { onePile, fill, typesOf } from './cards.ts'
import { beadsLeft, nextString } from './beads.ts'
import type { Hand } from './hand.ts'
import { owners } from './hooks.ts'
import { priceOf } from './price.ts'
import { sell } from './sale.ts'
import { DOOR, GRIP, HALF } from './tune.ts'
import type { Haggle } from './types.ts'

/** They are walking away, through the door or because the grip broke. */
export function lastCall(h: Hand, way: 'door' | 'grip'): void {
  const { s } = h
  s.out = false
  s.phase = 'last'
  s.last = { way, price: priceOf(s), half: HALF, full: way === 'door' ? DOOR : GRIP, flips: 0 }
  onePile(h)
  for (const owner of owners(h, 'lastCall')) owner.rule.lastCall!(owner, way)
  s.last.half *= s.lastPays
  s.last.full *= s.lastPays
  const { price, half, full } = s.last
  if (h.emit) h.emit({ e: 'last', way, price, half: price * half, full: price * full, of: s.pile.length, hits: hits(s) })
}

/** Tricks in the pile that would bring them back. */
export const hits = (s: Haggle): number => s.pile.filter((uid) => typesOf(s.cards[uid]!).includes('CHARM')).length

export function callHalf(h: Hand): void {
  if (h.emit) h.emit({ e: 'shout', for: 'half' })
  comeBack(h, h.s.last!.half, 'half')
}

/** Flips the next trick: a CHARM trick brings them back. */
export function callFull(h: Hand): void {
  const { s } = h
  const last = s.last!
  last.flips++
  if (h.emit) h.emit({ e: 'shout', for: 'full' })
  const card = s.cards[s.pile.pop()!]!
  s.discard.push(card.uid)
  const types = typesOf(card)
  const good = types.includes('CHARM')
  if (h.emit) h.emit({ e: 'flip', uid: card.uid, id: card.id, types, good })
  if (!good) return
  const host = last.way === 'door' && owners(h, 'back').find((owner) => owner.rule.back!(owner))
  if (host) goOn(h, host)
  else comeBack(h, last.full, 'full')
}

function comeBack(h: Hand, share: number, way: 'half' | 'full'): void {
  h.s.coins = (h.s.last!.price * share) / h.s.mult
  if (h.emit) h.emit({ e: 'turn', price: priceOf(h.s) })
  sell(h, way)
}

/** They come home, and the haggle goes on where it stopped. */
function goOn(h: Hand, host: Hand): void {
  const { s } = h
  s.phase = 'talk'
  s.last = null
  s.lastPays = 1
  s.looks = []
  if (h.emit) h.emit({ e: 'turn', price: priceOf(s) })
  host.home()
  fill(h)
  if (h.live && beadsLeft(h) <= 0) nextString(h)
}

