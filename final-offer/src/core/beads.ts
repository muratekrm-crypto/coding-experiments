import type { Move } from './defs.ts'
import type { Hand } from './hand.ts'
import { inHand } from './cards.ts'
import { owners } from './hooks.ts'
import { customerDef, trickDef } from './registry.ts'
import { meet } from './shake.ts'
import type { By, Tally } from './types.ts'
import { goOut, stepOut } from './walk.ts'

export const newTally = (): Tally => ({ beads: 0, played: 0, swallowed: 0, silent: 0, homes: 0, falls: 0, copies: 0 })

export const beadsLeft = (h: Hand): number => h.s.strings[h.s.string]! - h.s.bead

/** Beads fall, one after the other, but never into the next string. `n` −1 takes all that are left. */
export function takeBeads(h: Hand, n: number, silent: boolean): void {
  const { s } = h
  const { string } = s
  const count = n < 0 ? beadsLeft(h) : n
  if (count > 0 && s.waiting) stepOut(h)
  const goesOn = (): boolean => h.live && s.phase === 'talk' && s.string === string
  for (let i = 0; i < count && goesOn() && beadsLeft(h) > 0; i++) fall(h, silent)
  // A rule may have shortened the string to the beads that had already fallen.
  if (goesOn() && beadsLeft(h) <= 0) endString(h)
}

function fall(h: Hand, silent: boolean): void {
  const { s } = h
  if (silent) {
    s.all.silent++
    s.on.silent++
    for (const owner of owners(h, 'silent')) owner.rule.silent!(owner)
    if (!h.live) return
  }
  s.bead++
  s.all.beads++
  s.on.beads++
  if (h.emit) h.emit({ e: 'bead', string: s.string, bead: s.bead, of: s.strings[s.string]!, silent })
  for (const owner of owners(h, 'bead')) owner.rule.bead!(owner, s.all.beads)
}

/** The move that the owner of a habit has announced for this string. */
export function moveOf(owner: Hand, string: number): Move {
  const { moves } = customerDef(owner.by.slice(5))
  return typeof moves === 'function' ? moves(owner) : moves[string % moves.length]!
}

/** Whose habits make the customer move: their own, and those they have from others. */
export function movers(h: Hand): Hand[] {
  return h.s.actors.filter((actor) => actor.by.startsWith('cust:')).map((actor) => h.of(actor, 'move'))
}

/** The last bead of a string has fallen: the customer moves, and the next string begins. */
function endString(h: Hand): void {
  const { s } = h
  const did = !struckDown(h)
  if (did) for (const owner of movers(h)) {
    if (!h.live) break
    const move = moveOf(owner, s.string)
    if (h.emit) h.emit({ e: 'move', string: s.string, sign: move.sign, n: typeof move.n === 'function' ? move.n(owner) : move.n ?? 0, by: owner.by })
    move.do(owner)
  }
  if (h.live) for (const owner of owners(h, 'moved')) owner.rule.moved!(owner, did)
  if (h.live) for (const owner of owners(h, 'stringEnd')) owner.rule.stringEnd!(owner)
  if (h.live) nextString(h)
}

/** Somebody keeps the customer from moving: first a mark, then the rules, and only one of them. */
function struckDown(h: Hand): boolean {
  const { s } = h
  const by = whoSkips(h)
  s.marks.skip = false
  if (by && h.emit) h.emit({ e: 'skipped', string: s.string, by })
  return by !== ''
}

/** Who strikes the move down, or nobody. Asks the rules, so whoever only wants to know asks on a copy. */
export function whoSkips(h: Hand): By {
  if (h.s.marks.skip) return 'skip'
  return owners(h, 'move').find((owner) => owner.rule.move!(owner))?.by ?? ''
}

/** What belongs to one string ends; then comes the next, or the hands meet, or they leave. */
export function nextString(h: Hand): void {
  const { s } = h
  s.marks.stay = false
  if (s.actors.some((actor) => actor.until === 'string')) s.actors = s.actors.filter((actor) => actor.until !== 'string')
  growHand(h)
  s.on = newTally()
  if (s.string + 1 < s.strings.length) {
    s.string++
    s.bead = 0
    startString(h)
  } else if (h.canReach) meet(h)
  else goOut(h, 'end')
}

export function startString(h: Hand): void {
  const { s } = h
  if (h.emit) h.emit({ e: 'string', n: s.string, beads: s.strings[s.string]!, last: s.string === s.strings.length - 1 })
  for (const owner of owners(h, 'stringStart')) owner.rule.stringStart!(owner)
}

/** Every trick in the hand that grows, grows. */
export function growHand(h: Hand): void {
  for (const uid of inHand(h.s)) {
    const card = h.s.cards[uid]!
    const { n } = trickDef(card.id)
    if (!n || !Object.values(n).some((num) => typeof num === 'object' && num.grow)) continue
    card.grown++
    if (h.emit) h.emit({ e: 'grow', uid, id: card.id, n: card.grown, by: h.by })
  }
}
