import { callIn, mayKnock, openDoor, otherPeople } from './door.ts'
import type { Emit } from './events.ts'
import { plainHand } from './hooks.ts'
import { alleyActions, buy, choose, costOf, mayChoose, startAlley, startEvening, startMarket } from './night.ts'
import { dealRibbons, dealTricks, isBare, learn, skip, tie } from './offers.ts'
import { custWeight, draw } from './pool.ts'
import { inflation } from './price.ts'
import { every } from './registry.ts'
import { endRun } from './sale.ts'
import { ask, mayForget, Shop } from './shop.ts'
import { rentsToday } from './state.ts'
import { CUSTOMERS } from './tune.ts'
import type { Action, RunState } from './types.ts'

/**
 * The chain of a week: morning, door, haggle, offer, door, haggle, offer, door of the Big Name, haggle, ribbon, evening,
 * market, alley, next morning. The haggle itself, and who sits where after it, is decided in `act.ts`.
 */

/** Nobody is at the table, so the next step belongs to the week. */
export const isBetween = (run: RunState): boolean =>
  run.week !== null && run.phase !== 'seat' && run.phase !== 'end' && (run.phase !== 'haggle' || run.haggle?.phase === 'done')

// ---- what happens next

export function openShop(run: RunState, emit?: Emit): void {
  const week = run.week!
  run.phase = 'morning'
  run.slot = 0
  week.night = false
  week.stand = null
  week.letter = ''
  week.today = week.tomorrow
  week.tomorrow = []
  const known = every.customers().filter((def) => def.big && def.day <= run.day && !week.seen.includes(def.id))
  week.big = draw(run, 'street', known, custWeight(run))?.id ?? ''
  if (emit) emit({ e: 'morning', day: run.day, from: inflation(Math.max(0, run.day - 1)), inflation: inflation(run.day), rents: rentsToday(run), big: week.big })
  for (const by of week.today) new Shop(run, emit, by).acts()
  ask(run, emit, 'morning')
}

/** The next customer; if nobody is left who could come, the day is over. */
function nextCustomer(run: RunState, emit?: Emit): void {
  openDoor(run, emit)
  if (!run.week!.door.length) startEvening(run, emit)
}

function afterHaggle(run: RunState, emit?: Emit): void {
  run.week!.spent = 0
  if (run.slot === CUSTOMERS - 1) dealRibbons(run, emit)
  else dealTricks(run, emit)
}

/** On from an offer: to the next customer, or to the end of the day; from the alley to the next morning. */
function afterOffer(run: RunState, emit?: Emit): void {
  if (run.week!.night) return nextDay(run, emit)
  if (run.slot === CUSTOMERS - 1) return startEvening(run, emit)
  run.slot++
  nextCustomer(run, emit)
}

function nextDay(run: RunState, emit?: Emit): void {
  run.day++
  // The place for Friday. Until it is there, whoever gets through the last night has won.
  if (run.day > run.week!.lastDay) endRun(plainHand(run, emit), 'week')
  else openShop(run, emit)
}

// ---- what can be done

/** What the next favour costs that deals again what is on the table. */
export const dealCost = (run: RunState): number => 2 ** run.week!.spent

/** Whether a favour can deal this again: a door of ordinary people, an offer, the market. */
function mayDeal(run: RunState): boolean {
  if (run.favours < dealCost(run)) return false
  return (run.phase === 'door' && mayKnock(run)) || run.phase === 'offer' || run.phase === 'ribbon' || run.phase === 'market'
}

export function legalBetween(run: RunState): Action[] {
  const week = run.week!
  const again: Action[] = mayDeal(run) ? [{ a: 'again' }] : []
  switch (run.phase) {
    case 'door': return [...week.door.map((_, i): Action => ({ a: 'door', i })), ...again]
    case 'offer': return [...week.tricks.map((_, i): Action => ({ a: 'learn', i })), { a: 'skip' }, ...again]
    case 'ribbon': return [...ties(run, week.ribbons, (i, uid) => ({ a: 'tie', i, uid })), { a: 'skip' }, ...again]
    case 'market': return [...wares(run), ...again, { a: 'go' }]
    case 'alley': {
      const actions = alleyActions(run)
      return actions.length ? actions : [{ a: 'go' }]
    }
    default: return [{ a: 'go' }]
  }
}

function ties(run: RunState, ribbons: readonly string[], action: (i: number, uid: number) => Action): Action[] {
  const bare = run.deck.filter(isBare)
  return ribbons.flatMap((id, i) => (id ? bare.map((card) => action(i, card.uid)) : []))
}

function wares(run: RunState): Action[] {
  const { ribbons, tricks } = run.week!.stand!
  const all: Action[] = [
    ...tricks.map((_, i): Action => ({ a: 'buy', what: 'trick', i })),
    ...ties(run, ribbons, (i, uid) => ({ a: 'buy', what: 'ribbon', i, uid })),
    { a: 'buy', what: 'biscuit' }, { a: 'buy', what: 'stool' },
    ...run.deck.filter(mayForget).map((card): Action => ({ a: 'forget', uid: card.uid })),
  ]
  return all.filter((action) => mayPay(run, action))
}

function mayPay(run: RunState, action: Action): boolean {
  if (action.a !== 'buy' && action.a !== 'forget') return false
  const cost = costOf(run, action)
  return cost > 0 && cost <= run.favours
}

// ---- doing it

/** Returns false if this is not the time for it. */
export function actBetween(run: RunState, action: Action, emit?: Emit): boolean {
  const week = run.week!
  if (action.a === 'again') {
    if (!mayDeal(run)) return false
    new Shop(run, emit, 'again').favours(-dealCost(run))
    week.spent++
    dealAgain(run, emit)
    return true
  }
  switch (run.phase) {
    case 'morning':
      if (action.a !== 'go') return false
      nextCustomer(run, emit)
      return true
    case 'door':
      if (action.a !== 'door' || !week.door[action.i]) return false
      callIn(run, action.i, emit)
      return true
    case 'haggle':
      if (action.a !== 'go') return false
      afterHaggle(run, emit)
      return true
    case 'offer':
    case 'ribbon': {
      if (!takeOffer(run, action, emit)) return false
      afterOffer(run, emit)
      return true
    }
    case 'evening':
      if (action.a !== 'go') return false
      week.spent = 0
      startMarket(run, emit)
      return true
    case 'market':
      if (action.a !== 'go') return shopping(run, action, emit)
      startAlley(run, emit)
      return true
    case 'alley': return inAlley(run, action, emit)
    default: return false
  }
}

function dealAgain(run: RunState, emit?: Emit): void {
  if (run.phase === 'door') otherPeople(run, emit)
  else if (run.phase === 'offer') dealTricks(run, emit)
  else if (run.phase === 'ribbon') dealRibbons(run, emit)
  else startMarket(run, emit)
}

function takeOffer(run: RunState, action: Action, emit?: Emit): boolean {
  const { tricks, ribbons } = run.week!
  if (action.a === 'skip') skip(run, emit)
  else if (action.a === 'learn' && run.phase === 'offer' && tricks[action.i]) learn(run, action.i, emit)
  else if (action.a === 'tie' && run.phase === 'ribbon' && ribbons[action.i] && hasBare(run, action.uid)) tie(run, action.i, action.uid, emit)
  else return false
  return true
}

const hasBare = (run: RunState, uid: number): boolean => run.deck.some((card) => card.uid === uid && isBare(card))

function shopping(run: RunState, action: Action, emit?: Emit): boolean {
  if (action.a !== 'buy' && action.a !== 'forget') return false
  if (!mayPay(run, action)) return false
  if (action.a === 'forget' && !run.deck.some((card) => card.uid === action.uid && mayForget(card))) return false
  if (action.a === 'buy' && action.what === 'ribbon' && !hasBare(run, action.uid)) return false
  buy(run, action, emit)
  return true
}

function inAlley(run: RunState, action: Action, emit?: Emit): boolean {
  if (action.a === 'go') {
    if (alleyActions(run).length) return false
    nextDay(run, emit)
    return true
  }
  if (action.a !== 'alley' || !mayChoose(run, action.i, action.pick ?? [])) return false
  run.week!.spent = 0
  choose(run, action.i, action.pick ?? [], emit)
  // An encounter may have put tricks on the table to choose from.
  if (run.phase === 'alley') nextDay(run, emit)
  return true
}

