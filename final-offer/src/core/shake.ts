import { flipTop, onePile } from './cards.ts'
import type { PayBend, Playing } from './defs.ts'
import type { Hand } from './hand.ts'
import { owners, plainHand } from './hooks.ts'
import { lastCall } from './last.ts'
import { autoPick, countTimes, feet } from './play.ts'
import { change, priceOf } from './price.ts'
import { trickDef } from './registry.ts'
import { sell } from './sale.ts'
import { clone } from './clone.ts'
import { PAY_STEP, PULL, SAFE, SHAKE_CAP } from './tune.ts'
import type { By, Card, RunState } from './types.ts'
import { step } from './walk.ts'

/** A trick that would break the grip, and where it would take them. */
export interface Breaker {
  id: string
  ribbon: string
  /** So many of them are in the pile. */
  count: number
  uid: number
  /** Where they stand after the pull and the trick; past the doorstep they are `out`. */
  tile: number
  out: boolean
}

export interface Breakers {
  /** Tricks in the pile, and how many of them break the grip. */
  of: number
  breaks: number
  breakers: Breaker[]
}

/** The next shake, before anybody decides. */
export interface ShakeOdds extends Breakers {
  /** Dice will fall when the hands meet (the Suitcase): `gain` and `price` do not know yet what they do. */
  unsure: boolean
  /** Share of the price it pays if it holds, how much that is, and the price then, if the trick itself changes nothing. */
  r: number
  gain: number
  price: number
}

/** The hands meet, and shakes begin. */
export function meet(h: Hand): void {
  join(h)
  shakeOn(h)
}

/** The price is remembered, and everything becomes one pile. */
function join(h: Hand, everybody = owners(h, 'hands')): void {
  const { s } = h
  for (const owner of everybody) owner.rule.hands!(owner)
  s.looks = []
  s.grab = false
  s.marks.more = []
  s.marks.quick = 0
  s.held = []
  s.shook = { price: priceOf(s), coins: s.coins, mult: s.mult, shakes: 0, risky: 0, times: 1, more: 0, later: 0, risks: [] }
  s.phase = 'shake'
  onePile(h)
  if (h.emit) h.emit({ e: 'reach', price: s.shook.price, tile: s.tile, pile: s.pile.length })
}

/** Shakes nobody can lose run by themselves. */
export function shakeOn(h: Hand): void {
  while (h.s.phase === 'shake') {
    if (!h.s.pile.length) return sell(h, 'hand')
    const odds = findBreakers(h.run)
    if (odds.breaks) return
    shake(h, odds)
  }
}

/** One shake: the pull, the flip, and it holds or it breaks. */
export function shake(h: Hand, odds: Breakers = findBreakers(h.run)): void {
  const { s } = h
  const shook = s.shook!
  const risky = odds.breaks > 0
  shook.shakes++
  if (risky) shook.risky++
  shook.risks = [...shook.risks, Math.round(100 * odds.breaks / odds.of) / 100]
  const pay = shakePay(h, odds)
  if (h.emit) h.emit({ e: 'shake', n: shook.shakes, r: shareOf(pay), breakers: odds.breaks, of: odds.of })
  const card = s.cards[s.pile.at(-1)!]!
  if (!pullAndFlip(h)) return breakGrip(h)
  for (const owner of owners(h.forTrick(card, []), 'hold')) owner.rule.hold!(owner, pay)
  const r = shareOf(pay) * shook.times
  const gain = r * (pay.whole ? priceOf(s) : shook.price)
  shook.times = 1
  shook.more += shook.later
  shook.later = 0
  change(h, s.coins + gain / s.mult, s.mult, (from, to) => ({ e: 'hold', n: shook.shakes, r, risky, from, to }))
}

/** The customer pulls, the top trick is flipped. Returns whether the grip holds. */
function pullAndFlip(h: Hand): boolean {
  const { s } = h
  step(h.as('pull'), PULL, 1, 'pull')
  const card = flipTop(h)!
  const { flip } = trickDef(card.id)
  const t = h.forTrick(card, autoPick(card), 1, false, flip ? 'text' : 'feet')
  const p: Playing = { card, types: t.types, flipped: true, times: 1, struck: '', held: '' }
  countTimes(t, p)
  for (let i = 0; i < p.times && h.live; i++) {
    if (flip) flip(t)
    feet(h, card, !flip)
  }
  if (h.live && h.canReach) return true
  const saver = owners(t, 'broke').find((owner) => owner.rule.broke!(owner))
  if (!saver) return false
  // Put, not walked: no rule and no number has a say in it.
  s.out = false
  s.tile = Math.min(s.tile, s.reach)
  s.other = Math.min(s.other, s.reach)
  if (h.emit) h.emit({ e: 'saved', tile: s.tile, other: s.other, by: saver.by })
  return true
}

/** The price goes back to what you shook on, and they walk. */
function breakGrip(h: Hand): void {
  const { s } = h
  const from = priceOf(s)
  s.coins = s.shook!.coins
  s.mult = s.shook!.mult
  if (h.emit) h.emit({ e: 'break', from, to: priceOf(s), tile: s.tile })
  lastCall(h, 'grip')
}

/** Tries every trick of the pile on a copy of the table. */
function findBreakers(run: RunState): Breakers {
  const s = run.haggle!
  const tried = new Map<string, Breaker | null>()
  const odds: Breakers = { of: s.pile.length, breaks: 0, breakers: [] }
  for (const uid of s.pile) {
    const card = s.cards[uid]!
    const key = `${card.id}|${card.ribbon}|${card.grown}`
    let breaker = tried.get(key)
    if (breaker === undefined) {
      breaker = tryFlip(run, uid)
      tried.set(key, breaker)
      if (breaker) odds.breakers.push(breaker)
    }
    if (!breaker) continue
    breaker.count++
    odds.breaks++
  }
  return odds
}

function tryFlip(run: RunState, uid: number): Breaker | null {
  const copy = clone(run)
  const s = copy.haggle!
  s.pile = s.pile.filter((other) => other !== uid)
  s.pile.push(uid)
  if (pullAndFlip(plainHand(copy, undefined))) return null
  const { id, ribbon } = s.cards[uid]!
  return { id, ribbon, count: 0, uid, tile: Math.max(s.tile, s.other), out: s.out }
}

/** What the next shake pays if it holds, as far as anybody can know before it. */
function shakePay(h: Hand, odds: Breakers, n = h.s.shook!.shakes): PayBend {
  const { of, breaks } = odds
  const { shook } = h.s
  const fair = breaks < of ? Math.round(breaks / (of - breaks) / PAY_STEP) / (1 / PAY_STEP) : SHAKE_CAP
  const pay: PayBend = {
    r: Math.min(SHAKE_CAP, Math.max(SAFE, fair)), risky: breaks > 0, n, more: shook!.more, times: 1, whole: false,
  }
  for (const owner of owners(h, 'pay')) owner.rule.pay!(owner, pay)
  return pay
}

const shareOf = (pay: PayBend): number => pay.r * (1 + pay.more) * pay.times

const chance = Symbol('chance')

/** Does somebody roll dice when the hands meet? Tried on a copy, and nobody hears what they show. */
function rolls(run: RunState, by: By): boolean {
  const h = plainHand(clone(run), (event) => { if (event.e === 'dice') throw chance })
  try {
    for (const owner of owners(h, 'hands')) if (owner.by === by) owner.rule.hands!(owner)
    return false
  } catch (e) {
    if (e !== chance) throw e
    return true
  }
}

/** What the next shake would be; during the talk, what the first one would be if you took their hand now. */
export function shakeOdds(run: RunState): ShakeOdds {
  const h = plainHand(clone(run), undefined)
  let unsure = false
  if (h.s.phase !== 'shake') {
    const all = owners(h, 'hands')
    const sure = all.filter((owner) => !rolls(run, owner.by))
    unsure = sure.length < all.length
    join(h, sure)
  }
  const odds = findBreakers(h.run)
  const pay = shakePay(h, odds, h.s.shook!.shakes + 1)
  const r = shareOf(pay)
  const price = priceOf(h.s)
  const gain = Math.min(h.s.cap - price, r * (pay.whole ? price : h.s.shook!.price))
  return { ...odds, unsure, r, gain, price: Math.round(price + gain) }
}
