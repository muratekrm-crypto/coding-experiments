import { act, legal, tune } from '../../../src/core/index.ts'
import type { Action, RunState } from '../../../src/core/index.ts'

/** Somebody who does anything that is allowed: first any kind of thing, then any one of that kind. Has its own dice. */
export function anything(seed: number): (actions: readonly Action[]) => Action {
  let state = (seed * 7919 + 1) % 2147483647
  const pick = <T>(list: readonly T[]): T => {
    state = (state * 48271) % 2147483647
    return list[Math.floor((state / 2147483647) * list.length)]!
  }
  return (actions) => {
    const kind = pick([...new Set(actions.map(({ a }) => a))])
    return pick(actions.filter(({ a }) => a === kind))
  }
}

/** Plays to the end and returns the list of actions. `before` sees every moment and what is about to be done. */
export function play(run: RunState, seed: number, before: (run: RunState, action: Action, actions: readonly Action[]) => void = () => {}): Action[] {
  const choose = anything(seed)
  const done: Action[] = []
  while (run.phase !== 'end') {
    const actions = legal(run)
    if (!actions.length) throw new Error(`nothing to do in phase ${run.phase}/${run.haggle?.phase}`)
    if (done.length > 3000) throw new Error('this week never ends')
    const action = choose(actions)
    before(run, action, actions)
    act(run, action)
    done.push(action)
  }
  return done
}

/** What has to be true at every moment of every run. Plain throws, because it is asked a million times. */
export function check(run: RunState): void {
  const fail = (what: string): never => { throw new Error(`${what} on day ${run.day} in phase ${run.phase}, seed ${run.seed}`) }
  if (run.stools.length > run.stoolRoom || run.stoolRoom > tune.STOOLS + 2) fail('too many stools')
  if (new Set(run.stools).size < run.stools.length) fail('somebody sits twice')
  if (run.biscuits < 0 || run.biscuits > tune.BISCUIT_ROOM || run.biscuits * 2 % 1) fail(`${run.biscuits} biscuits`)
  if (run.favours < 0 || run.favours % 1) fail(`${run.favours} favours`)
  if (new Set(run.deck.map((card) => card.uid)).size < run.deck.length) fail('a trick is in the deck twice')
  if (run.deck.length < tune.DECK_LEAST) fail('hardly a deck')
  const { haggle: s } = run
  if (!s) return
  // While you look at the pile, the trick that lets you is still in play, and its place in the hand is empty.
  const places = [...s.hand, ...s.pile, ...s.discard, ...s.gone, ...s.pocket, s.inPlay].filter((uid) => uid >= 0).sort((a, b) => a - b)
  if (places.length !== s.cards.length || places.some((uid, i) => uid !== i)) fail('a trick is in two places, or nowhere')
}
