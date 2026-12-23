import { roll } from './chance.ts'
import { clone } from './clone.ts'
import type { CustomerDef, GoodsDef } from './defs.ts'
import type { Emit } from './events.ts'
import { custWeight, draw, goodsWeight, prefer } from './pool.ts'
import { priceOf } from './price.ts'
import { customerDef, every } from './registry.ts'
import { count, Shop } from './shop.ts'
import { startHaggle } from './state.ts'
import { CUSTOMERS, DOOR_ROOM, FRIEND } from './tune.ts'
import type { By, RunState, Visitor } from './types.ts'

/** Somebody knocks: the next ordinary customers, or the Big Name, alone. */
export function openDoor(run: RunState, emit?: Emit): void {
  const week = run.week!
  run.phase = 'door'
  week.spent = 0
  const { first } = week
  if (first) week.door = [visitor(run, customerDef(first.cust), first.goods, '')]
  else if (isBig(run)) week.door = [visitor(run, customerDef(week.big), drawGoods(run, []), '')]
  else week.door = drawPeople(run, count(run, 'door', DOOR_ROOM))
  knock(run, emit)
}

/** A favour brings others. */
export function otherPeople(run: RunState, emit?: Emit): void {
  const { week } = run
  week!.door = drawPeople(run, week!.door.length)
  knock(run, emit)
}

/** There is somebody else who could come. A Big Name is a Big Name, and who was asked for stays. */
export const mayKnock = (run: RunState): boolean => !isBig(run) && !run.week!.first && candidates(run).length >= run.week!.door.length

export function callIn(run: RunState, i: number, emit?: Emit): void {
  const week = run.week!
  const { cust, goods, memory } = week.door[i]!
  const pile = week.first?.pile
  week.first = null
  week.door = []
  run.phase = 'haggle'
  if (emit) emit({ e: 'called', i, cust })
  if (memory && emit) emit({ e: 'memory', cust, what: memory })
  if (memory === 'cheap') new Shop(run, emit, `cust:${cust}`).favours(1)
  startHaggle(run, cust, goods, emit, pile)
}

/** What somebody at the door would be like at the table: exact, whatever rules are in force. */
export interface Visit {
  worth: number
  /** The first price: the worth, unless they cannot pay that much. */
  price: number
  rent: number
  tile: number
  reach: number
  strings: number[]
}

export function visit(run: RunState, i: number): Visit {
  const copy = clone(run)
  const { cust, goods } = copy.week!.door[i]!
  startHaggle(copy, cust, goods)
  const { worth, rent, tile, reach, strings } = copy.haggle!
  return { worth, price: priceOf(copy.haggle!), rent, tile, reach, strings }
}

const isBig = (run: RunState): boolean => run.slot === CUSTOMERS - 1 && run.week!.big !== ''

function knock(run: RunState, emit?: Emit): void {
  const week = run.week!
  week.seen = [...week.seen, ...week.door.map((who) => who.cust)]
  if (emit) emit({ e: 'door', people: week.door, n: week.spent })
}

/** Nobody comes twice; only when everybody has been there, those come again who were never called in. */
function candidates(run: RunState): readonly CustomerDef[] {
  const { seen, door, big } = run.week!
  const served = new Set(run.sales.map((sale) => sale.cust))
  const free = every.customers().filter((def) => !def.big && def.day <= run.day && def.id !== big && !served.has(def.id) && !door.some((who) => who.cust === def.id))
  return prefer(free, (def) => !seen.includes(def.id))
}

function drawPeople(run: RunState, n: number): Visitor[] {
  const people: Visitor[] = []
  let left = candidates(run)
  const friendly = roll(run, 'street') < FRIEND
  const friendAt = Math.floor(roll(run, 'street') * n)
  const come = (def: CustomerDef, friend: By | ''): Visitor => {
    left = left.filter((other) => other !== def)
    return visitor(run, def, drawGoods(run, people.map((who) => who.goods)), friend)
  }
  for (let i = 0; i < n && left.length; i++) {
    const friends = friendly && i === friendAt ? left.filter((def) => friendOf(run, def)) : []
    const def = draw(run, 'street', friends.length ? friends : left, custWeight(run))!
    people.push(come(def, friends.length ? friendOf(run, def) : ''))
  }
  return people
}

/** Whose friend somebody is: of a regular whose gift goes with theirs, or of one of the four signs. */
function friendOf(run: RunState, def: CustomerDef): By | '' {
  const goes = (a: CustomerDef, b: string): boolean => a.goesWith?.includes(b) ?? false
  const regular = run.stools.find((id) => goes(def, id) || goes(customerDef(id), def.id))
  if (regular) return `cust:${regular}`
  const theme = run.themes.find((id) => goes(def, id))
  return theme ? `theme:${theme}` : ''
}

/** Two at the door never want the same, and what is sold is sold. */
function drawGoods(run: RunState, taken: readonly string[]): string {
  const sold = new Set(run.sales.filter((sale) => sale.way !== 'lost').map((sale) => sale.goods))
  const today = every.goods().filter((def) => def.day <= run.day)
  const there = prefer(today, (def: GoodsDef) => Boolean(def.many) || !sold.has(def.id))
  return draw(run, 'goods', prefer(there, (def) => !taken.includes(def.id)), goodsWeight(run))!.id
}

function visitor(run: RunState, def: CustomerDef, goods: string, friend: By | ''): Visitor {
  return { cust: def.id, goods, friend, memory: run.week!.memory[def.id] ?? '' }
}
