import type { Hand } from './hand.ts'
import { owners } from './hooks.ts'
import { priceOf } from './price.ts'
import { FAREWELL, THANKS } from './tune.ts'
import type { Haggle, Result, RunState, SaleWay } from './types.ts'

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
  run.sales.push({
    ...s.result, cust: s.cust, goods: s.goods, day: run.day, slot: run.slot, worth: s.worth, rent: s.rent,
    played: s.all.played, homes: s.all.homes, shakes: s.shook?.shakes ?? 0, risky: s.shook?.risky ?? 0,
  })
  for (const owner of owners(h, 'over')) owner.rule.over!(owner, s.result)
  if (run.biscuits <= 0) endRun(h, 'shop')
  else if (soft) offerStool(h, s)
}

/** He takes his rent and leaves favours, or eats a biscuit (rules.md 11). */
function landlord(h: Hand, price: number): { favours: number; biscuit: boolean } {
  const { run, s } = h
  if (!s.rent) return { favours: 0, biscuit: false }
  const paid = price >= s.rent
  const favours = paid ? 1 + Math.floor(Math.log2(price / s.rent)) : 0
  if (h.emit) h.emit({ e: 'landlord', rent: s.rent, price, favours, biscuit: !paid })
  if (paid) h.as('landlord').favours(favours)
  else {
    run.biscuits--
    if (h.emit) h.emit({ e: 'biscuits', from: run.biscuits + 1, to: run.biscuits, by: 'landlord' })
  }
  return { favours, biscuit: !paid }
}

function offerStool(h: Hand, s: Haggle): void {
  const { run } = h
  if (run.stools.length < run.stoolRoom) {
    run.stools.push(s.cust)
    if (h.emit) h.emit({ e: 'seat', i: run.stools.length - 1, cust: s.cust })
    return
  }
  run.guest = s.cust
  run.phase = 'seat'
}

/** The regular on stool `i` gets up, and the guest sits down. */
export function giveSeat(h: Hand, i: number): void {
  const { run } = h
  const left = run.stools[i]!
  run.stools[i] = run.guest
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
