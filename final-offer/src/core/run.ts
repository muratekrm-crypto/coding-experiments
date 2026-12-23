import type { Emit } from './events.ts'
import { draw, trickPool } from './pool.ts'
import { every, keeperDef } from './registry.ts'
import { ask } from './shop.ts'
import { newRun } from './state.ts'
import { LAST_DAY, DEAR_FROM } from './tune.ts'
import type { Memory, RunSetup, RunState, Sale, WeekSetup } from './types.ts'
import { openShop } from './week.ts'

/** A whole run: it stands in the morning of its first day. The same setup and the same actions give the same week. */
export function newWeek(setup: WeekSetup, emit?: Emit): RunState {
  const { seed, keeper, themes, seasons = [], first = null, memory = {}, days = LAST_DAY + 1 } = setup
  const run = newRun({ seed, keeper, themes, seasons, deck: [], queue: [] })
  run.week = {
    memory, ribbons: setup.ribbons ?? every.ribbons().map((def) => def.id), lastDay: days - 1, first,
    seen: [], big: '', door: [], tricks: [], choice: [], stand: null, letter: '', alley: '', spent: 0, night: false,
    today: [], tomorrow: [], nights: [], letters: [], learned: [], forgotten: [], biscuits: 0, stool: false,
  }
  run.deck = firstDeck(run, setup).map((card, uid) => (typeof card === 'string' ? { uid, id: card } : { ...card, uid }))
  run.nextUid = run.deck.length
  ask(run, emit, 'begin')
  openShop(run, emit)
  return run
}

/** The shopkeeper's own deck; some begin with a trick of each sign over the street as well, any one. */
function firstDeck(run: RunState, { deck, keeper, themes }: WeekSetup): Readonly<RunSetup['deck']> {
  const def = keeperDef(keeper)
  const own = deck ?? def.deck ?? []
  if (!def.themed) return own
  const pool = trickPool(run)
  return [...own, ...themes.flatMap((theme) => draw(run, 'offers', pool.filter((trick) => trick.set === theme))?.id ?? [])]
}

/** What the last curtain shows. Everything else can be read from `sales`, one page per customer. */
export interface Summary {
  seed: number
  won: boolean
  why: RunState['end']
  /** The day it ended on, 0 is Monday. */
  day: number
  /** Customers who were at your table, and those who bought. */
  customers: number
  sold: number
  takings: number
  /** The highest price of all, and the most for what it was worth. */
  best: Sale | null
  boldest: Sale | null
  /** Those who walked out for good. */
  away: Sale[]
  /** Who sits on your stools. */
  regulars: string[]
  learned: string[]
  forgotten: string[]
}

export function summary(run: RunState): Summary {
  const { sales, week } = run
  const sold = sales.filter((sale) => sale.way !== 'lost')
  const top = (value: (sale: Sale) => number): Sale | null =>
    sold.reduce<Sale | null>((best, sale) => (best && value(best) >= value(sale) ? best : sale), null)
  return {
    seed: run.seed, won: run.end === 'week', why: run.end, day: sales.at(-1)?.day ?? 0,
    customers: sales.length, sold: sold.length, takings: run.takings,
    best: top((sale) => sale.price), boldest: top((sale) => sale.price / sale.worth),
    away: sales.filter((sale) => sale.way === 'lost'), regulars: run.stools.slice(),
    learned: [...(week?.learned ?? [])], forgotten: [...(week?.forgotten ?? [])],
  }
}

/** How they will remember this, the next time they come, in any run; empty if there is nothing to remember. */
export function memoryOf(sale: Sale): Memory | '' {
  if (sale.way === 'lost') return 'left'
  if (sale.seated) return 'family'
  if (sale.price >= sale.worth * DEAR_FROM) return 'dear'
  return sale.price < sale.rent || !sale.rent ? 'cheap' : ''
}
