import type { AlleyChoice } from './defs.ts'
import type { Emit } from './events.ts'
import { draw, drawRibbons, drawTricks, rarityOf } from './pool.ts'
import { alleyBy, alleyDef, every, ruleOf } from './registry.ts'
import { ask, Shop } from './shop.ts'
import { you } from './offers.ts'
import { BISCUIT_PRICE, BISCUIT_ROOM, BISCUIT_STEP, DECK_LEAST, FORGET_PRICE, FORGET_STEP, LAST_DAY, RIBBON_PRICE, STAND, STAND_RIBBONS, STOOL_PRICE, TRICK_PRICE } from './tune.ts'
import type { Action, DeckCard, RunState } from './types.ts'

/** The shutters come down, a letter comes, a neighbour goes. */
export function startEvening(run: RunState, emit?: Emit): void {
  const week = run.week!
  run.phase = 'evening'
  week.night = true
  week.letter = every.letters().find((letter) => letter.day === run.day)?.id ?? ''
  if (week.letter) week.letters = [...week.letters, week.letter]
  if (emit) emit({ e: 'evening', day: run.day, letter: week.letter })
  ask(run, emit, 'evening')
}

// ---- the market

/** The stand is laid out: four tricks, one of them rare, and two ribbons. */
export function startMarket(run: RunState, emit?: Emit): void {
  const week = run.week!
  run.phase = 'market'
  const old = week.stand
  week.stand = {
    tricks: drawTricks(run, 'night', STAND, old?.tricks),
    ribbons: drawRibbons(run, 'night', STAND_RIBBONS, old?.ribbons),
    forgot: old?.forgot ?? 0,
  }
  if (emit) emit({ e: 'market', tricks: week.stand.tricks, ribbons: week.stand.ribbons, n: week.spent })
}

/** What everything costs tonight. 0 is not for sale: sold, no room for it, or nothing to forget. */
export interface Prices {
  tricks: number[]
  ribbons: number[]
  biscuit: number
  stool: number
  forget: number
}

export function prices(run: RunState): Prices {
  const { stand, biscuits, stool } = run.week!
  return {
    tricks: stand!.tricks.map((id) => (id ? TRICK_PRICE[rarityOf(id)] : 0)),
    ribbons: stand!.ribbons.map((id) => (id ? RIBBON_PRICE : 0)),
    biscuit: run.biscuits < BISCUIT_ROOM ? BISCUIT_PRICE + BISCUIT_STEP * biscuits : 0,
    stool: stool ? 0 : STOOL_PRICE,
    forget: run.deck.length > DECK_LEAST ? FORGET_PRICE + FORGET_STEP * stand!.forgot : 0,
  }
}

type Buying = Extract<Action, { a: 'buy' | 'forget' }>

export function costOf(run: RunState, action: Buying): number {
  const cost = prices(run)
  if (action.a === 'forget') return cost.forget
  if (action.what === 'trick') return cost.tricks[action.i] ?? 0
  if (action.what === 'ribbon') return cost.ribbons[action.i] ?? 0
  return cost[action.what]
}

export function buy(run: RunState, action: Buying, emit?: Emit): void {
  const week = run.week!
  const stand = week.stand!
  const cost = costOf(run, action)
  const shop = you(run, emit)
  const without = (list: readonly string[], i: number): string[] => list.map((id, at) => (at === i ? '' : id))
  new Shop(run, emit, 'market').favours(-cost)
  if (emit) emit({ e: 'bought', what: action.a === 'forget' ? 'forget' : action.what, i: 'i' in action ? action.i : 0, cost })
  if (action.a === 'forget') {
    shop.forget(action.uid)
    week.stand = { ...stand, forgot: stand.forgot + 1 }
    return
  }
  switch (action.what) {
    case 'trick':
      shop.learn(stand.tricks[action.i]!)
      week.stand = { ...stand, tricks: without(stand.tricks, action.i) }
      return
    case 'ribbon':
      shop.tie(action.uid, stand.ribbons[action.i]!)
      week.stand = { ...stand, ribbons: without(stand.ribbons, action.i) }
      return
    case 'biscuit':
      shop.biscuits(1)
      week.biscuits++
      return
    case 'stool':
      shop.room()
      week.stool = true
  }
}

// ---- the alley

/** One encounter a night, none of them twice in a run. */
export function startAlley(run: RunState, emit?: Emit): void {
  const week = run.week!
  run.phase = 'alley'
  const open = every.alley().filter((def) => !week.nights.includes(def.id) && run.day <= (def.until ?? LAST_DAY))
  week.alley = draw(run, 'night', open)?.id ?? ''
  if (!week.alley) return
  week.nights = [...week.nights, week.alley]
  if (emit) emit({ e: 'alley', id: week.alley })
}

/** Everything that can be done here: a choice, and the tricks it asks for. */
export function alleyActions(run: RunState): Action[] {
  const { alley } = run.week!
  if (!alley) return []
  return alleyDef(alley).choices.flatMap((choice, i) => {
    if (!isOpen(run, choice)) return []
    if (!choice.pick) return [{ a: 'alley', i } as const]
    return sets(run.deck, choice).map((pick) => ({ a: 'alley', i, pick }) as const)
  })
}

export function mayChoose(run: RunState, i: number, pick: readonly number[]): boolean {
  const choice = run.week!.alley ? alleyDef(run.week!.alley).choices[i] : undefined
  if (!choice || !isOpen(run, choice) || pick.length !== (choice.pick ?? 0) || new Set(pick).size < pick.length) return false
  return pick.every((uid, nth) => run.deck.some((card) => card.uid === uid && (choice.fits?.(card, nth) ?? true)))
}

export function choose(run: RunState, i: number, pick: readonly number[], emit?: Emit): void {
  const week = run.week!
  const id = week.alley
  const choice = alleyDef(id).choices[i]!
  const by = alleyBy(id, i)
  const shop = new Shop(run, emit, by)
  if (emit) emit({ e: 'chosen', id, i })
  week.alley = ''
  if (choice.cost) shop.favours(-choice.cost)
  if (ruleOf(by)) week.tomorrow = [...week.tomorrow, by]
  choice.do?.(shop, pick.map((uid) => shop.card(uid)!))
}

const isOpen = (run: RunState, choice: AlleyChoice): boolean => run.favours >= (choice.cost ?? 0) && (choice.may?.(run) ?? true)

/** Every way to pick the tricks; in which order matters only if the choice says what fits where. */
function sets(deck: readonly DeckCard[], { pick = 0, fits }: AlleyChoice): number[][] {
  let found: DeckCard[][] = [[]]
  for (let nth = 0; nth < pick; nth++) {
    found = found.flatMap((set) => deck.filter((card) => (fits ? !set.includes(card) && fits(card, nth) : !set.length || card.uid > set.at(-1)!.uid)).map((card) => [...set, card]))
  }
  return found.map((set) => set.map((card) => card.uid))
}
