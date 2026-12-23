import type { CoinBend } from './defs.ts'
import type { GameEvent } from './events.ts'
import type { Hand } from './hand.ts'
import { owners } from './hooks.ts'
import { EVERYTHING, INFLATION, ONLOOKER } from './tune.ts'
import type { Haggle } from './types.ts'

export function priceOf(s: Haggle): number {
  return Math.min(EVERYTHING, Math.max(1, Math.round(s.coins * s.mult)))
}

export const inflation = (day: number): number => INFLATION ** day

/** Coins that "+n" adds right now, after every rule that bends coin numbers. Printed number = this × mult. */
export function coinsFor(h: Hand, n: number): number {
  const { s, now } = h
  const bend: CoinBend = { n: n * (now?.strength ?? 1), types: now?.types ?? [], card: now?.card ?? null, share: 0, times: 1, flat: 0 }
  if (now?.crowd && bend.types.includes('PRICE')) bend.flat = ONLOOKER * s.onlookers
  for (const owner of owners(h, 'coin')) owner.rule.coin!(owner, bend)
  return (bend.n * (1 + bend.share) * bend.times + bend.flat) * inflation(h.run.day)
}

/** What "+n" changes the price by, and so the number that is printed. */
export const printed = (h: Hand, n: number): number => coinsFor(h, n) * h.s.mult

export function add(h: Hand, n: number): void {
  const coins = coinsFor(h, n)
  // Onlookers join in once each time a trick happens, with its first coin number.
  if (h.now) h.now.crowd = false
  change(h, h.s.coins + coins, h.s.mult, 'add', coins * h.s.mult)
}

export function multiply(h: Hand, x: number): void {
  const factor = Math.max(0, 1 + (x - 1) * (h.now?.strength ?? 1))
  change(h, h.s.coins, h.s.mult * factor, 'mul', factor)
}

export function setPrice(h: Hand, price: number): void {
  change(h, Math.max(1, price) / h.s.mult, h.s.mult, 'set', price)
}

/** The one place where an effect changes the price. `kind` may write its own event, which then is told in any case. */
export function change(h: Hand, coins: number, mult: number, kind: 'add' | 'mul' | 'set' | ((from: number, to: number) => GameEvent), x = 0): void {
  const { s } = h
  const before = s.coins * s.mult
  // In a handshake the price never falls.
  if (s.phase === 'shake' && coins * mult < before) return
  const from = priceOf(s)
  s.mult = Math.min(EVERYTHING, mult)
  s.coins = Math.min(coins, s.cap / s.mult)
  const to = priceOf(s)
  if (h.emit) {
    if (typeof kind === 'function') h.emit(kind(from, to))
    else if (to !== from) h.emit({ e: 'price', from, to, kind, x, by: h.by })
  }
  if (s.coins * s.mult < before * (1 - 1e-12)) {
    s.all.falls++
    s.on.falls++
    for (const owner of owners(h, 'fell')) owner.rule.fell!(owner, from, to, h.by)
  }
  if (to !== from) for (const owner of owners(h, 'price')) owner.rule.price!(owner, from, to)
}

/** Lowers or lifts the ceiling, and the price with it. */
export function setCap(h: Hand, cap: number): void {
  h.s.cap = Math.min(EVERYTHING, cap)
  if (h.s.coins * h.s.mult > h.s.cap) change(h, h.s.cap / h.s.mult, h.s.mult, 'set', h.s.cap)
}
