import type { Action } from '../../core/index.ts'

type Play = Extract<Action, { a: 'play' }>

/** A trick that asks for something before it can be played. */
export interface Choosing {
  uid: number
  /** Options by number, or tricks of the hand by uid. */
  kind: 'option' | 'tricks'
  offers: number[]
  picked: number[]
  /** What is picked is enough. */
  ready: boolean
}

const sameSet = (a: readonly number[], b: readonly number[]): boolean => a.length === b.length && a.every((n) => b.includes(n))

/** Playing this trick: done at once, or first a question. `hand` tells tricks from options. */
export function choose(legal: readonly Action[], uid: number, isOption: boolean, picked: number[] = []): Play | Choosing | undefined {
  const plays = legal.filter((action): action is Play => action.a === 'play' && action.uid === uid)
  const picks = plays.map((play) => play.pick ?? [])
  if (!plays.length) return undefined
  if (plays.length === 1) return plays[0]
  const more = picks.filter((pick) => pick.length > picked.length && picked.every((n) => pick.includes(n)))
  const now = picks.findIndex((pick) => sameSet(pick, picked))
  if (now >= 0 && !more.length) return plays[now]
  return { uid, kind: isOption ? 'option' : 'tricks', offers: [...new Set(more.flat())].filter((n) => !picked.includes(n)), picked, ready: now >= 0 }
}
