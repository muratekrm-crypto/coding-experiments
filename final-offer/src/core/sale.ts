import type { Hand } from './hand.ts'
import { owners } from './hooks.ts'
import { priceOf } from './price.ts'
import { FAREWELL, HALF_BISCUIT, HALF_RENT, THANKS } from './tune.ts'
import type { Haggle, Result, RunState, Sale, SaleWay } from './types.ts'

/** The goods are sold at the price of this moment. */
export function sell(h: Hand, way: SaleWay): void {
  const { s } = h
  s.out = false
  s.dizzy = false
  s.phase = 'done'
  for (const owner of owners(h, 'sold')) owner.rule.sold!(owner, way)
  const price = priceOf(s)
  if (h.emit) h.emit({ e: 'sold', price, worth: s.worth, times: price / s.worth, way })
  h.run.takings += price
  finish(h, way, price)
}

/** They are gone, and so is the money. */
export function lose(h: Hand): void {
  if (h.emit) h.emit({ e: 'lost', price: h.s.last?.price ?? priceOf(h.s) })
  h.s.phase = 'done'
  finish(h, 'lost', 0)
}

function finish(h: Hand, way: Result['way'], price: number): void {
  const { run, s } = h
  const soft = way !== 'lost' && s.soft.goal > 0 && s.soft.now >= s.soft.goal
  s.result = { way, price, ...landlord(h, price), soft }
  run.sales.push(record(run, s, s.result))
  for (const owner of owners(h, 'over')) owner.rule.over!(owner, s.result)
  if (run.biscuits <= 0) endRun(h, 'shop')
  else if (soft) offerStool(h, s)
}

/** A page for the receipt book. Balance, memories, feats and the last curtain are made from these. */
function record(run: RunState, s: Haggle, result: Result): Sale {
  const tricks: Record<string, number> = {}
  for (const { id } of s.history) tricks[id] = (tricks[id] ?? 0) + 1
  return {
    ...result, cust: s.cust, goods: s.goods, day: run.day, slot: run.slot, worth: s.worth, rent: s.rent,
    played: s.all.played, tricks, homes: s.all.homes, homesFrom: s.homesFrom,
    shakes: s.shook?.shakes ?? 0, risky: s.shook?.risky ?? 0, risks: s.shook?.risks ?? [],
    left: s.last?.way ?? '', asked: s.last?.price ?? 0, flips: s.last?.flips ?? 0, seated: false,
  }
}

/** What a sale at this price would bring from the landlord, and what it would cost (rules.md 11). A price of 0 is no sale. */
export function stake(run: RunState, price: number): { favours: number; biscuit: number } {
  const { rent } = run.haggle!
  if (!rent) return { favours: 0, biscuit: 0 }
  if (price >= rent) return { favours: 1 + Math.floor(Math.log2(price / rent)), biscuit: 0 }
  return { favours: 0, biscuit: Math.min(run.biscuits, price >= rent * HALF_RENT ? HALF_BISCUIT : 1) }
}

/** He takes his rent and leaves favours, or he eats. */
function landlord(h: Hand, price: number): { favours: number; biscuit: number } {
  const { run, s } = h
  const { favours, biscuit } = stake(run, price)
  if (s.rent && h.emit) h.emit({ e: 'landlord', rent: s.rent, price, favours, biscuit })
  h.as('landlord').favours(favours)
  if (biscuit) {
    const from = run.biscuits
    run.biscuits -= biscuit
    if (h.emit) h.emit({ e: 'biscuits', from, to: run.biscuits, by: 'landlord' })
  }
  return { favours, biscuit }
}

function offerStool(h: Hand, s: Haggle): void {
  const { run } = h
  if (run.stools.length < run.stoolRoom) {
    run.stools.push(s.cust)
    noteSeat(run)
    if (h.emit) h.emit({ e: 'seat', i: run.stools.length - 1, cust: s.cust })
    return
  }
  run.guest = s.cust
  run.phase = 'seat'
}

const noteSeat = (run: RunState): void => { run.sales.push({ ...run.sales.pop()!, seated: true }) }

/** The regular on stool `i` gets up, and the guest sits down. */
export function giveSeat(h: Hand, i: number): void {
  const { run } = h
  const left = run.stools[i]!
  run.stools[i] = run.guest
  noteSeat(run)
  if (h.emit) h.emit({ e: 'stand', i, cust: left })
  h.as(`cust:${left}`).favours(FAREWELL)
  if (h.emit) h.emit({ e: 'seat', i, cust: run.guest })
  dismiss(run)
}

export function thank(h: Hand): void {
  h.as(`cust:${h.run.guest}`).favours(THANKS)
  dismiss(h.run)
}

function dismiss(run: RunState): void {
  run.guest = ''
  run.phase = 'haggle'
}

export function endRun(h: Hand, why: 'shop' | 'week'): void {
  h.run.phase = 'end'
  h.run.end = why
  if (h.emit) h.emit({ e: 'end', why })
}
