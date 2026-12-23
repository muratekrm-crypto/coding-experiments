import { act, legal, newRun } from '../../../src/core/index.ts'
import type { Action, Content, Emit, RunState } from '../../../src/core/index.ts'

/** A generator of its own, so that a test never touches the chance of a run. */
export function generator(seed: number): (n: number) => number {
  let a = seed * 0x9e3779b9 | 0
  return (n) => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return Math.floor((((t ^ (t >>> 14)) >>> 0) / 4294967296) * n)
  }
}

export const oneOf = <T>(list: readonly T[], roll: (n: number) => number): T => list[roll(list.length)]!

/** A run with any customers, goods, regulars, shopkeeper, seasons and deck that the content has: three haggles in a row. */
export function anyRun(seed: number, content: Required<Pick<Content, 'tricks' | 'customers' | 'goods' | 'ribbons' | 'seasons'>> & Pick<Content, 'keepers'>): RunState {
  const roll = generator(seed)
  const [tricks, customers, goods, ribbons, keepers, seasons] =
    [content.tricks, content.customers, content.goods, content.ribbons, content.keepers ?? {}, content.seasons].map((area) => Object.keys(area))
  const some = (list: string[], most: number): string[] => [...new Set(Array.from({ length: roll(most + 1) }, () => oneOf(list, roll)))]
  const slot = roll(3)
  return newRun({
    seed, day: roll(4), slot, favours: roll(4), biscuits: 3,
    ...(keepers!.length && roll(2) && { keeper: oneOf(keepers!, roll) }),
    stools: some(customers!, 4), seasons: some(seasons!, 3),
    deck: Array.from({ length: 6 + roll(20) }, () => {
      const id = oneOf(tricks!, roll)
      return roll(3) ? { id } : { id, ribbon: oneOf(ribbons!, roll) }
    }),
    queue: Array.from({ length: 3 }, () => ({ cust: oneOf(customers!, roll), goods: oneOf(goods!, roll) })),
  })
}

/** Plays at random until the run is over or it is enough. `visit` sees every decision before it is made. */
export function playOn(run: RunState, roll: (n: number) => number, visit?: (run: RunState, actions: Action[]) => void, emit?: Emit, most = 400): Action[] {
  const done: Action[] = []
  while (run.phase !== 'end' && done.length < most) {
    const actions = legal(run)
    visit?.(run, actions)
    const action = oneOf(actions, roll)
    act(run, action, emit)
    done.push(action)
  }
  return done
}
