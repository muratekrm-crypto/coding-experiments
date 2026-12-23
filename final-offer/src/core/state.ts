import { newTally, startString } from './beads.ts'
import { draw, fill, typesOf } from './cards.ts'
import { newChance, shuffle } from './chance.ts'
import type { Emit } from './events.ts'
import type { Hand } from './hand.ts'
import { owners, plainHand } from './hooks.ts'
import { inflation, priceOf } from './price.ts'
import { customerDef, goodsDef, keeperDef, ribbonDef, ruleOf } from './registry.ts'
import { carryBest, newRunner, numbersOf } from './runner.ts'
import { household } from './shop.ts'
import { BISCUITS, EVERYTHING, FREE_SWALLOWS, HAND, DEAR_WORTH, REACH, RENT, STOOLS, STRINGS, TILES } from './tune.ts'
import type { Actor, By, Card, Haggle, Memory, RunSetup, RunState, TrickType } from './types.ts'

/** A run that is about to call in its first customer. `act` starts with `go`. */
export function newRun(setup: RunSetup): RunState {
  const keeper = setup.keeper ? keeperDef(setup.keeper) : undefined
  const deck = setup.deck.map((card, uid) => (typeof card === 'string' ? { uid, id: card } : { ...card, uid }))
  return {
    phase: 'haggle', seed: setup.seed, chance: newChance(setup.seed),
    day: setup.day ?? 0, slot: setup.slot ?? 0, keeper: setup.keeper ?? '', seasons: [...(setup.seasons ?? [])], themes: [...(setup.themes ?? [])],
    favours: setup.favours ?? 0, biscuits: setup.biscuits ?? BISCUITS, deck, nextUid: deck.length,
    stools: [...(setup.stools ?? [])], stoolRoom: keeper?.stools ?? STOOLS, guest: '',
    takings: 0, sales: [], mem: {}, queue: [...setup.queue], haggle: null, week: null, end: '',
  }
}

/** Everybody who bends rules at a table, in the order of rules.md 9. */
function actorsFor(run: RunState, cust: string, goods: string): Actor[] {
  const guests: By[] = [`soft:${cust}`, `goods:${goods}`]
  // The customer is always there, because the move is theirs too.
  return [`cust:${cust}`, ...guests.filter(ruleOf), ...household(run)].map((by) => ({ by, mem: {}, until: 'haggle' }))
}

/** What the landlord wants from this customer. Known before they come in. */
export function rentFor(run: RunState, cust: string): number {
  if (customerDef(cust).noRent) return 0
  return bendRent(run, run.slot, actorsFor(run, cust, '').map((actor) => actor.by))
}

/** The three rents on the slip of paper in the morning, whoever comes. */
export const rentsToday = (run: RunState): number[] => [0, 1, 2].map((slot) => bendRent(run, slot, household(run)))

function bendRent(run: RunState, slot: number, rules: By[]): number {
  return Math.round(rules.reduce((rent, by) => ruleOf(by)?.rent?.(rent, run) ?? rent, RENT[run.day]?.[slot] ?? 0))
}

/** Sets the table (rules.md 1). `first` are the tricks that are drawn first, if that is not left to chance. */
export function startHaggle(run: RunState, cust: string, goods: string, emit?: Emit, first: readonly string[] = []): void {
  const customer = customerDef(cust)
  const keeper = run.keeper ? keeperDef(run.keeper) : undefined
  const runner = newRunner(keeper?.tiles ?? TILES)
  const s: Haggle = run.haggle = {
    cust, goods, phase: 'talk', worth: goodsDef(goods).worth * inflation(run.day), rent: rentFor(run, cust), coins: 1, mult: 1, cap: EVERYTHING,
    runner, sill: runner.length - 1, carpets: 0, tile: customer.at ?? 0, other: customer.two?.at ?? 0, who: 0, carried: 0,
    reach: customer.reach ?? keeper?.reach ?? REACH,
    strings: [...(customer.strings ?? STRINGS)], string: 0, bead: 0, waiting: false,
    cards: run.deck.map(cardOf), pile: [], hand: [], discard: [], gone: [], pocket: [], inPlay: -1, takes: -1,
    handSize: customer.hand ?? keeper?.hand ?? HAND, freeSwallows: FREE_SWALLOWS,
    glasses: 0, empties: 0, onlookers: 0, extras: 0,
    actors: actorsFor(run, cust, goods),
    marks: { skip: false, stay: false, quick: 0, more: [], farther: 0, twice: 0 },
    held: [], history: [], all: newTally(), on: newTally(), soft: { now: 0, goal: customer.soft.goal },
    looks: [], grab: false, shook: null, last: null, lastPays: 1, spent: 0, out: false, dizzy: false, homesFrom: [], happened: 0, result: null,
  }
  for (const owner of owners(plainHand(run, undefined), 'setup')) owner.rule.setup!(owner)
  remember(s, run.week?.memory[cust])
  s.worth = Math.round(s.worth)
  s.coins = Math.min(s.cap, s.worth)
  s.runner[s.tile]!.passed = true
  s.runner[s.other]!.passed = true

  const h = plainHand(run, emit)
  if (emit) {
    emit({
      e: 'enter', cust, goods, worth: s.worth, rent: s.rent, price: priceOf(s), tile: s.tile, other: s.other,
      strings: s.strings.slice(), reach: s.reach,
    })
    emit({ e: 'runner', numbers: numbersOf(s) })
  }
  carryBest(h)
  deal(h, first)
  for (const owner of owners(h, 'start')) owner.rule.start!(owner)
  startString(h)
  fill(h)
}

/** What the last time you met does to this one (content.md 2.4). */
function remember(s: Haggle, memory: Memory | undefined): void {
  if (memory === 'dear') {
    s.worth *= DEAR_WORTH
    s.tile = Math.min(s.tile + 1, s.runner.length - 1)
  }
  if (memory === 'left') s.strings[0]!++
  if (memory === 'family') s.soft.now = Math.min(1, s.soft.goal)
}

function cardOf(card: RunState['deck'][number], uid: number): Card {
  return { uid, id: card.id, ribbon: card.ribbon ?? '', also: card.also ?? '', deck: card.uid, copy: false, grown: 0 }
}

/** The first hand: Slip-Knot tricks come first, and there is a PRICE and a CHARM trick if the deck has them. */
function deal(h: Hand, stacked: readonly string[]): void {
  const { s } = h
  const first = (uid: number): boolean => isFirst(s.cards[uid]!)
  const pile = shuffle(h.run, 'table', s.cards.map((card) => card.uid))
  s.pile = [...pile.filter((uid) => !first(uid)), ...pile.filter(first)]
  for (const id of stacked.toReversed()) {
    const at = s.pile.findIndex((uid) => s.cards[uid]!.id === id)
    if (at >= 0) s.pile.push(...s.pile.splice(at, 1))
  }
  const hand = s.pile.splice(-s.handSize).reverse()
  want(s, hand, 'PRICE', 'CHARM')
  want(s, hand, 'CHARM', 'PRICE')
  // Back on top and drawn one by one, so that everybody sees them come.
  s.pile.push(...hand.reverse())
  for (let i = hand.length; i > 0; i--) draw(h)
  fill(h)
}

const isFirst = (card: Card): boolean => card.ribbon !== '' && ribbonDef(card.ribbon).first === true

/** Swaps the first `type` trick of the pile into a hand that has none, for a trick that is not needed itself. */
function want(s: Haggle, hand: number[], type: TrickType, other: TrickType): void {
  const has = (uid: number, wanted: TrickType): boolean => typesOf(s.cards[uid]!).includes(wanted)
  if (hand.some((uid) => has(uid, type))) return
  const from = s.pile.findLastIndex((uid) => has(uid, type))
  if (from < 0) return
  const others = hand.filter((uid) => has(uid, other)).length
  const at = hand.findLastIndex((uid) => !isFirst(s.cards[uid]!) && !(others === 1 && has(uid, other)))
  if (at < 0) return
  const swap = hand[at]!
  hand[at] = s.pile[from]!
  s.pile[from] = swap
}
