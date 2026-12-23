import * as shop from '../../src/app/content.ts'
import { createDrawer } from '../../src/app/document.ts'
import { createGame, type Controller } from '../../src/app/game.ts'
import { savedRun } from '../../src/app/savedrun.ts'
import { createStore, type Trouble } from '../../src/app/store.ts'
import type { Action, WeekSetup } from '../../src/core/index.ts'
import type { Hud, Turn } from '../../src/view/game.ts'

shop.fillShop()

/** Four days, so that there is enough to do. */
export const setupFor = (seed: number): WeekSetup => ({ ...shop.setupFor(seed), days: 4 })

/** A browser's storage: with room for so many characters, or none at all. */
export function storage(room = Infinity): Storage & { all: Map<string, string> } {
  const all = new Map<string, string>()
  return {
    all,
    get length() { return all.size },
    clear: () => all.clear(),
    key: (i) => [...all.keys()][i] ?? null,
    getItem: (key) => all.get(key) ?? null,
    removeItem: (key) => void all.delete(key),
    setItem(key, text) {
      const others = [...all].reduce((sum, [other, value]) => sum + (other === key ? 0 : value.length), 0)
      if (others + text.length > room) throw new Error('QuotaExceededError')
      all.set(key, text)
    },
  }
}

export interface Page {
  game: Controller
  drawer: ReturnType<typeof runDrawer>
  troubles: Trouble[]
  errors: string[]
}

const runDrawer = (from: () => Storage | undefined, troubles: Trouble[]) =>
  createDrawer(createStore(from, (trouble) => troubles.push(trouble)), savedRun)

/** Opens the page: the run of this storage, or a new one. The seed is one whose week lasts for eighty actions. */
export function open(from: () => Storage | undefined, seed = 101, kept: unknown[] = []): Page {
  const troubles: Trouble[] = []
  const errors: string[] = []
  const drawer = runDrawer(from, troubles)
  const game = createGame(drawer.read(kept) ?? setupFor(seed), { drawer, setupFor, report: (error, where) => errors.push(`${where}: ${error}`) })
  return { game, drawer, troubles, errors }
}

/** Something legal that depends only on the number of the action. */
export function next(game: Controller, i = game.actions.length): Action {
  const all = game.legal()
  return all[(i * 7) % all.length]!
}

export function playOn(game: Controller, count: number): void {
  for (let i = 0; i < count && game.legal().length; i++) game.dispatch(next(game))
}

/** A scene that only writes down what it is told. */
export function hud(log: string[]): Hud & { turns: Turn[] } {
  const turns: Turn[] = []
  return {
    turns, idle: true,
    show: (run) => void log.push(`show ${run.phase}`),
    play(turn) {
      turns.push(turn)
      log.push(`play ${turn.n}`)
    },
    hurry: () => void log.push('hurry'),
    shown: () => ({ price: null, tile: null, hand: [] }),
  }
}
