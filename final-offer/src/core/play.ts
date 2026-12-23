import { takeBeads } from './beads.ts'
import { fill, HOLE, moveCard, putInHand, reshuffle, typesOf } from './cards.ts'
import type { BeadBend, Playing } from './defs.ts'
import type { Hand } from './hand.ts'
import { owners } from './hooks.ts'
import { ribbonDef, trickDef } from './registry.ts'
import { meet } from './shake.ts'
import { DIZZY } from './tune.ts'
import type { Card, Haggle, Played } from './types.ts'

/** The trick leaves the hand and counts as played. Returns the hand that speaks for it. */
export function lay(h: Hand, uid: number, pick: readonly number[]): Hand {
  const { s } = h
  const card = s.cards[uid]!
  s.waiting = s.tile >= s.sill
  const at = s.hand.indexOf(uid)
  if (at >= 0) s.hand[at] = HOLE
  s.inPlay = uid
  s.history.push({ uid, id: card.id, types: typesOf(card), pick, string: s.string })
  s.all.played++
  s.on.played++
  const t = h.forTrick(card, pick)
  s.takes = beadsOf(t, card)
  return t
}

/** What is about to happen, before any rule has had its say. Uses up the marks that fit. */
export const playing = (s: Haggle, card: Card): Playing => ({ card, types: typesOf(card), flipped: false, times: 1 + markedTimes(s, card), struck: '', held: '' })

/** Playing a trick from the hand, step by step as in rules.md 2. */
export function play(h: Hand, uid: number, pick: readonly number[]): void {
  const { s } = h
  const card = s.cards[uid]!
  const t = lay(h, uid, pick)
  const p = playing(s, card)
  const { types } = p
  for (const owner of owners(t, 'beforeTrick')) owner.rule.beforeTrick!(owner, p)
  if (!p.struck) countTimes(t, p)
  if (h.emit) h.emit({ e: 'play', uid, id: card.id, types, pick, times: p.times })
  if (p.struck) h.emit?.({ e: 'struck', uid, id: card.id, by: p.struck })
  else if (p.held) {
    s.held.push({ uid, pick, times: p.times, grown: card.grown })
    if (h.emit) h.emit({ e: 'held', uid, id: card.id, by: p.held })
  } else happen(h, card, pick, p.times)
  if (h.live) for (const owner of owners(t, 'afterTrick')) owner.rule.afterTrick!(owner, p)
  if (h.live && openLook(h)) return
  finish(h)
}

/** Everything that says "one more time", for played and flipped tricks. */
export function countTimes(t: Hand, p: Playing): void {
  for (const owner of owners(t, 'times')) owner.rule.times!(owner, p)
}

/** "Your next trick happens … more times": the first trick that fits uses it up. */
function markedTimes(s: Haggle, card: Card): number {
  if (!s.marks.more.length) return 0
  const types = typesOf(card)
  const fits = s.marks.more.filter((mark) => mark.type === '' || types.includes(mark.type))
  s.marks.more = s.marks.more.filter((mark) => !fits.includes(mark))
  return fits.reduce((sum, mark) => sum + mark.n, 0)
}

/** More than any string has: "takes every bead left". */
export const ALL_LEFT = 99

/** Beads the trick will take; 0 is Quick. */
function beadsOf(t: Hand, card: Card): number {
  const def = trickDef(card.id)
  const quick = def.quick || (card.ribbon && ribbonDef(card.ribbon).quick)
  const bend: BeadBend = { card, types: typesOf(card), n: quick ? 0 : def.beads === 'string' ? ALL_LEFT : (def.beads ?? 1) }
  for (const owner of owners(t, 'beads')) owner.rule.beads!(owner, bend)
  if (!t.s.marks.quick) return Math.max(0, bend.n)
  t.s.marks.quick--
  return 0
}

/** A trick happens so many times in a row. */
export function happen(h: Hand, card: Card, pick: readonly number[], times: number): void {
  for (let i = 1; i <= times; i++) once(h, card, pick, { n: i, of: times })
}

export interface Way {
  n: number
  of: number
  /** "Half strength" is 0.5. */
  strength?: number
  /** "Without steps back". */
  noBack?: boolean
}

/** A trick does what it says, one time, then its ribbon does. */
export function once(h: Hand, card: Card, pick: readonly number[], way: Way): void {
  const { s } = h
  if (!h.live || dizzy(h)) return
  s.happened++
  if (h.emit) h.emit({ e: 'happen', uid: card.uid, id: card.id, n: way.n, of: way.of, by: h.by })
  // It may happen later, or again: what has left your hand by then is not chosen.
  const chosen = trickDef(card.id).choose?.hand ? pick.filter((uid) => s.hand.includes(uid)) : pick
  const t = h.forTrick(card, chosen, way.strength, way.noBack)
  trickDef(card.id).play(t)
  if (card.ribbon) ribbonDef(card.ribbon).play?.(t.as(`ribbon:${card.ribbon}`, t.now))
  dizzy(h)
}

/** After so many tricks in one action the customer has to sit down. */
function dizzy(h: Hand): boolean {
  if (h.s.happened < DIZZY || !h.live) return !h.live
  h.s.dizzy = true
  if (h.emit) h.emit({ e: 'dizzy' })
  return true
}

/**
 * Only the feet of a trick: back, closer, home, to a tile. Everything else in it stays silent.
 * Without its `own` steps only those of its ribbon are left. */
export function feet(h: Hand, card: Card, own = true): void {
  const t = h.forTrick(card, autoPick(card), 1, false, 'feet')
  if (own) trickDef(card.id).play(t)
  if (card.ribbon) ribbonDef(card.ribbon).play?.(t.as(`ribbon:${card.ribbon}`, t.now))
}

/** What a trick picks when nobody can choose: flipped, or happening from the hand. */
export function autoPick(card: Card): readonly number[] {
  const choose = trickDef(card.id).choose
  return choose?.of ? [choose.flipped ?? 0] : []
}

/** The last trick that was played before the one in play, and that is not itself a repeater. */
export function lastPlayed(s: Haggle, fits: (played: Played) => boolean = () => true): Played | undefined {
  const end = s.history.length - (s.inPlay >= 0 ? 1 : 0)
  for (let i = end - 1; i >= 0; i--) {
    const played = s.history[i]!
    if (!trickDef(played.id).repeats && fits(played)) return played
  }
  return undefined
}

/** Shows the next tricks of the pile if a trick asked for it. Returns whether there is something to choose. */
function openLook(h: Hand): boolean {
  const { s } = h
  while (s.looks.length) {
    reshuffle(h)
    const cards = lookedAt(s)
    if (cards.length) {
      s.phase = 'look'
      if (h.emit) h.emit({ e: 'look', cards: cards.map((uid) => ({ uid, id: s.cards[uid]!.id })), by: h.by })
      return true
    }
    s.looks.shift()
  }
  return false
}

/** The tricks you are looking at, the next one first. */
export const lookedAt = (s: Haggle): number[] => (s.looks.length ? s.pile.slice(-s.looks[0]!).reverse() : [])

export function take(h: Hand, uid: number): void {
  const { s } = h
  s.looks.shift()
  s.pile.splice(s.pile.indexOf(uid), 1)
  putInHand(s, uid)
  if (h.emit) h.emit({ e: 'take', uid, id: s.cards[uid]!.id })
  s.phase = 'talk'
  // With no beads waiting, somebody else's trick has asked for the look, and the string has gone on already.
  if (!openLook(h) && s.takes !== NO_TRICK) finish(h)
}

/** `takes` while no trick is being played. */
export const NO_TRICK = -1

/**
 * Before your next decision: the hand is full, and what a trick has asked for while you were not playing it
 * (the parrot repeats it, a silence does) happens now.
 */
export function yourTurn(h: Hand): void {
  fill(h)
  if (!grabbed(h)) openLook(h)
}

/** "You take their hand": as soon as the trick is over, if they are within reach. */
function grabbed(h: Hand): boolean {
  const { s } = h
  if (!s.grab) return false
  s.grab = false
  if (!h.canReach) return false
  meet(h)
  return true
}

/** The trick goes to the discard, the hand is filled, the beads fall. */
function finish(h: Hand): void {
  const { s } = h
  const card = s.cards[s.history.at(-1)!.uid]!
  card.grown = 0
  // It may be back in the hand already.
  if (s.inPlay >= 0) putAway(h, card)
  if (!h.live) return
  const { takes } = s
  s.takes = NO_TRICK
  if (grabbed(h)) return
  fill(h)
  takeBeads(h, takes, trickDef(card.id).silent ?? false)
}

function putAway(h: Hand, card: Card): void {
  const def = trickDef(card.id)
  const gone = def.once || def.junk || (card.ribbon && ribbonDef(card.ribbon).once)
  moveCard(h, card.uid, gone ? 'gone' : 'discard')
}

/** A trick is thrown away unsaid (rules.md 6). */
export function swallow(h: Hand, uid: number): void {
  const { s } = h
  const card = s.cards[uid]!
  s.waiting = s.tile >= s.sill
  s.hand[s.hand.indexOf(uid)] = HOLE
  s.discard.push(uid)
  const free = s.on.swallowed < s.freeSwallows
  s.on.swallowed++
  s.all.swallowed++
  if (h.emit) h.emit({ e: 'swallow', uid, id: card.id, free })
  for (const owner of owners(h, 'swallow')) owner.rule.swallow!(owner, card, free)
  fill(h)
  if (!free) takeBeads(h, 1, true)
}
