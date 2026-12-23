import { expect } from 'vitest'
import { priceOf } from '../../../src/core/index.ts'
import type { GameEvent, RunState } from '../../../src/core/index.ts'

/** Follows a haggle by its events alone, as the stage does. */
export function watcher() {
  const seen = {
    price: 0, places: [0, 0], who: 0, carried: 0, numbers: [] as number[], strings: [] as number[], string: 0, bead: 0, soft: 0,
    hand: new Set<number>(), pile: new Set<number>(), discard: new Set<number>(), gone: new Set<number>(), pocket: new Set<number>(), play: new Set<number>(),
    glasses: 0, empties: 0, onlookers: 0, extras: 0, favours: 0, biscuits: 3,
  }
  type Place = 'hand' | 'pile' | 'discard' | 'gone' | 'pocket' | 'play'
  const put = (uid: number, to: Place): void => {
    for (const place of ['hand', 'pile', 'discard', 'gone', 'pocket', 'play'] as const) seen[place].delete(uid)
    seen[to].add(uid)
  }
  const pour = (...places: Place[]): void => {
    for (const place of places) for (const uid of [...seen[place]]) put(uid, 'pile')
  }
  const check = (from: number): void => expect(from).toBe(seen.price)

  const hear = (event: GameEvent): void => {
    switch (event.e) {
      case 'enter':
        Object.assign(seen, { price: event.price, places: [event.tile, event.other], who: 0, strings: event.strings, carried: 0, soft: 0, glasses: 0, empties: 0, onlookers: 0, extras: 0 })
        for (const place of ['hand', 'pile', 'discard', 'gone', 'pocket', 'play'] as const) seen[place].clear()
        break
      case 'price': case 'home': case 'hold': case 'break':
        check(event.from)
        seen.price = event.to
        if (event.e === 'home') {
          if (event.tile) seen.numbers[event.tile] = 0
          seen.carried = 0
        }
        break
      case 'turn': case 'sold': seen.price = event.price; break
      case 'walk':
        expect(event.from).toBe(seen.places[event.who])
        seen.places[event.who] = event.to
        break
      case 'saved': seen.places[seen.who] = event.tile; seen.places[seen.who ? 0 : 1] = event.other!; break
      case 'who': seen.who = event.who; break
      case 'carried': expect(event.from).toBe(seen.carried); seen.carried = event.to; break
      case 'runner': case 'carpet': seen.numbers = [...event.numbers]; break
      case 'draw': put(event.uid, 'hand'); break
      case 'take': put(event.uid, 'hand'); break
      case 'play': put(event.uid, 'play'); break
      case 'swallow': case 'flip': case 'draught': put(event.uid, 'discard'); break
      case 'card': put(event.uid, event.to); break
      case 'shuffle': pour('discard', ...(event.of === 'everything' ? ['hand' as const] : [])); break
      case 'pile': expect(event.from).toBe(seen[event.what]); seen[event.what] = event.to; break
      case 'string': seen.string = event.n; seen.bead = 0; break
      case 'bead': seen.bead = event.bead; break
      case 'beads':
        if (event.to) seen.strings[event.string] = event.to
        else seen.strings.length = event.string
        break
      case 'soft': seen.soft = event.now; break
      case 'favours': case 'biscuits': expect(event.from).toBe(seen[event.e]); seen[event.e] = event.to; break
    }
  }
  return { seen, hear }
}

/** What they told is what is there. */
export function compare(run: RunState, seen: ReturnType<typeof watcher>['seen']): void {
  const s = run.haggle!
  expect({
    price: seen.price, places: seen.places, carried: seen.carried, numbers: seen.numbers, strings: seen.strings, string: seen.string, soft: seen.soft,
    glasses: seen.glasses, empties: seen.empties, onlookers: seen.onlookers, extras: seen.extras, favours: seen.favours, biscuits: seen.biscuits,
    hand: [...seen.hand].sort(), discard: [...seen.discard].sort(), gone: [...seen.gone].sort(), pocket: [...seen.pocket].sort(),
  }).toEqual({
    price: s.phase === 'done' && s.result!.way !== 'lost' ? s.result!.price : priceOf(s), places: s.who ? [s.other, s.tile] : [s.tile, s.other], carried: s.carried,
    numbers: s.runner.map((tile) => (tile.here ? tile.x : 0)), strings: s.strings, string: s.string, soft: s.soft.now,
    glasses: s.glasses, empties: s.empties, onlookers: s.onlookers, extras: s.extras, favours: run.favours, biscuits: run.biscuits,
    // A dizzy customer may sit down before the gap in the hand is filled.
    hand: s.hand.filter((uid) => uid >= 0).sort(), discard: [...s.discard].sort(), gone: [...s.gone].sort(), pocket: [...s.pocket].sort(),
  })
}
