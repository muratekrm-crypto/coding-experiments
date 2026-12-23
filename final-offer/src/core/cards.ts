import { dice, shuffle } from './chance.ts'
import type { Place } from './events.ts'
import type { Hand } from './hand.ts'
import { owners } from './hooks.ts'
import { ribbonDef, trickDef } from './registry.ts'
import { DRAUGHT } from './tune.ts'
import type { Card, Haggle, TrickType } from './types.ts'

/** A gap in the hand: the next trick drawn takes this place. There are none when it is your turn. */
export const HOLE = -1

const single: Record<TrickType, readonly TrickType[]> = { PRICE: ['PRICE'], CHARM: ['CHARM'], SCHEME: ['SCHEME'] }
const all: readonly TrickType[] = ['PRICE', 'CHARM', 'SCHEME']

export function typesOf(card: Card): readonly TrickType[] {
  const { type } = trickDef(card.id)
  if (card.ribbon && ribbonDef(card.ribbon).all) return all
  return card.also && card.also !== type ? [type, card.also] : single[type]
}

/** The tricks in the hand, without gaps. */
export const inHand = (s: Haggle): number[] => s.hand.filter((uid) => uid !== HOLE)

/** Brings a new trick to this table: a copy, or junk. */
export function newCard(s: Haggle, like: Omit<Card, 'uid'>): Card {
  const card = { ...like, uid: s.cards.length }
  s.cards.push(card)
  return card
}

/** Takes a trick out of wherever it is. */
function lift(s: Haggle, uid: number): Place | '' {
  const at = s.hand.indexOf(uid)
  if (at >= 0) {
    s.hand[at] = HOLE
    return 'hand'
  }
  for (const place of ['pile', 'discard', 'gone', 'pocket'] as const) {
    const i = s[place].indexOf(uid)
    if (i < 0) continue
    s[place].splice(i, 1)
    return place
  }
  if (s.inPlay === uid) s.inPlay = -1
  return ''
}

/** Moves a trick. Into the pile it goes to a random place. Returns false if it was there already. */
export function moveCard(h: Hand, uid: number, to: Place): boolean {
  const { s } = h
  if (s[to].includes(uid)) return false
  const from = lift(s, uid)
  if (to === 'hand') putInHand(s, uid)
  else if (to === 'pile') s.pile.splice(dice(h.run, 'table', s.pile.length + 1), 0, uid)
  else s[to].push(uid)
  const card = s.cards[uid]!
  if (h.emit) h.emit({ e: 'card', uid, id: card.id, from, to, by: h.by })
  if (to === 'gone') vanish(h, card)
  return true
}

/** A trick is gone until the next customer; junk that is in the deck is gone for good. */
export function vanish(h: Hand, card: Card): void {
  if (card.deck >= 0 && trickDef(card.id).junk) h.run.deck = h.run.deck.filter((c) => c.uid !== card.deck)
  for (const owner of owners(h, 'gone')) owner.rule.gone!(owner, card)
}

export function putInHand(s: Haggle, uid: number): number {
  const at = s.hand.indexOf(HOLE)
  if (at < 0) return s.hand.push(uid) - 1
  s.hand[at] = uid
  return at
}

/** If the pile is empty, the discard becomes the new pile. */
export function reshuffle(h: Hand): void {
  const { s } = h
  if (s.pile.length || !s.discard.length) return
  s.pile = shuffle(h.run, 'table', s.discard)
  s.discard = []
  if (h.emit) h.emit({ e: 'shuffle', n: s.pile.length })
}

/** Draws one trick into the first gap. The next trick is the last of `pile`. */
export function draw(h: Hand): boolean {
  const { s } = h
  reshuffle(h)
  const uid = s.pile.pop()
  if (uid === undefined) return false
  const at = putInHand(s, uid)
  const card = s.cards[uid]!
  if (h.emit) h.emit({ e: 'draw', uid, id: card.id, at })
  for (const owner of owners(h, 'drawn')) owner.rule.drawn!(owner, card)
  return true
}

/** Turns over the top trick and puts it into the discard. */
export function flipTop(h: Hand, good?: (types: readonly TrickType[]) => boolean): Card | undefined {
  const { s } = h
  const uid = s.pile.pop()
  if (uid === undefined) return undefined
  s.discard.push(uid)
  const card = s.cards[uid]!
  const types = typesOf(card)
  if (h.emit) h.emit({ e: 'flip', uid, id: card.id, types, ...(good && { good: good(types) }), by: h.by })
  return card
}

/** Fills the hand and closes what gaps are left. */
export function fill(h: Hand): void {
  const { s } = h
  let count = inHand(s).length
  while (count < s.handSize && draw(h)) count = inHand(s).length
  if (s.hand.includes(HOLE)) s.hand = inHand(s)
}

/** The whole hand goes, a new one comes. */
export function newHand(h: Hand): void {
  for (const uid of inHand(h.s)) moveCard(h, uid, 'discard')
  h.s.hand = []
  fill(h)
}

/** Everything that is not gone is shuffled into one pile, for the handshake and the last call. */
export function onePile(h: Hand): void {
  const { s } = h
  s.pile = shuffle(h.run, 'table', [...s.pile, ...inHand(s), ...s.discard])
  s.hand = []
  s.discard = []
  if (h.emit) h.emit({ e: 'shuffle', n: s.pile.length })
}

/** Somebody steps onto the doorstep and the wind takes tricks out of your hand. */
export function draught(h: Hand): void {
  const { s } = h
  if (!DRAUGHT || s.phase !== 'talk') return
  const cards: { uid: number; id: string }[] = []
  for (let i = 0; i < DRAUGHT; i++) {
    const hand = inHand(s)
    if (!hand.length) break
    const uid = hand[dice(h.run, 'table', hand.length)]!
    lift(s, uid)
    s.discard.push(uid)
    cards.push({ uid, id: s.cards[uid]!.id })
  }
  if (!cards.length) return
  if (h.emit) h.emit({ e: 'draught', cards })
  for (let i = 0; i < cards.length; i++) draw(h)
}
