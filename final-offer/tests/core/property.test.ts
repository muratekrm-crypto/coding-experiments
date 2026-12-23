import { describe, expect, it } from 'vitest'
import { act, callOdds, clone, describe as wordsOf, legal, preview, priceOf, register, shakeOdds } from '../../src/core/index.ts'
import type { Action, GameEvent, Haggle, RunState } from '../../src/core/index.ts'
import { everything } from './fixtures/all.ts'
import { anyRun, generator, oneOf, playOn } from './fixtures/random.ts'
import { compare, watcher } from './fixtures/watcher.ts'

/**
 * Random legal play with every customer, goods, regular, ribbon, shopkeeper, season and trick there is, in any combination.
 * `RUNS=5000 npx vitest run tests/core/property` looks longer. A failure names the seed.
 */
register(everything)
const RUNS = Number(process.env.RUNS ?? 250)
const FROM = Number(process.env.FROM ?? 1)

/** Runs something for many seeds and says which one failed. */
function always(what: string, times: number, check: (seed: number) => void): void {
  it(what, { timeout: 0 }, () => {
    for (let seed = FROM; seed < FROM + times; seed++) {
      try {
        check(seed)
      } catch (e) {
        throw new Error(`seed ${seed}: ${(e as Error).message}`, { cause: e })
      }
    }
  })
}

const need = (ok: boolean, what: string): void => { if (!ok) throw new Error(what) }
const near = (a: number, b: number, slack: number): boolean => Math.abs(a - b) <= slack + 1e-9 * Math.max(Math.abs(a), Math.abs(b))

function tableIsSound(s: Haggle): void {
  const price = priceOf(s)
  need(Number.isFinite(price) && price >= 1, `price ${price}`)
  need(Number.isFinite(s.coins) && s.coins > 0 && Number.isFinite(s.mult) && s.mult > 0, `coins ${s.coins} × ${s.mult}`)
  const last = s.runner.length - 1
  need([s.tile, s.other, s.carried].every((tile) => Number.isInteger(tile) && tile >= 0 && tile <= last), `tiles ${s.tile}, ${s.other}, ${s.carried} of ${last}`)
  need(!s.carried || (s.runner[s.carried]!.here && s.runner[s.carried]!.passed), `they carry ${s.carried}, which is not there`)
  need(s.runner.some((tile) => tile.here), 'the runner is bare')
  need(s.glasses >= 0 && s.empties >= 0 && s.extras >= 0 && s.onlookers >= 0 && s.onlookers <= 20, 'less than nothing on the counter')
  need(s.happened <= 99, `${s.happened} tricks in one action`)
  // While it is not your turn, the trick in play may have left its gap.
  const hand = s.phase === 'talk' ? s.hand : s.hand.filter((uid) => uid >= 0)
  const places = [...s.pile, ...hand, ...s.discard, ...s.gone, ...s.pocket, ...(s.inPlay < 0 ? [] : [s.inPlay])].sort((a, b) => a - b)
  need(places.length === s.cards.length && places.every((uid, i) => uid === i), `cards ${places.join()} of ${s.cards.length} in phase ${s.phase}`)
  if (s.phase === 'talk') {
    need(s.bead < s.strings[s.string]!, 'no bead left on this string')
    need(!s.out && !s.dizzy && !s.grab && !s.looks.length, 'something is not over yet')
    need(s.hand.length >= Math.min(s.handSize, s.hand.length + s.pile.length + s.discard.length), 'the hand is not full')
  }
}

describe('random play', () => {
  always('the table is sound before every decision, and every legal action works', RUNS, (seed) => {
    const roll = generator(seed)
    playOn(anyRun(seed, everything), roll, (run, actions) => {
      need(actions.length > 0, 'nothing is legal')
      if (run.haggle) tableIsSound(run.haggle)
      if (roll(8) === 0) for (const action of actions) act(clone(run), action)
    })
  })

  always('whoever hears all events never has to look at the state', RUNS / 2, (seed) => {
    const run = anyRun(seed, everything)
    const { seen, hear } = watcher()
    Object.assign(seen, { favours: run.favours, biscuits: run.biscuits })
    playOn(run, generator(seed), (now) => { if (now.haggle && now.haggle.phase !== 'look' && (now.haggle.phase !== 'done' || now.biscuits > 0)) compare(now, seen) }, hear)
  })

  always('the same seed and the same actions give the same run; a copy and a loaded one go on in the same way', RUNS / 2, (seed) => {
    const roll = generator(seed)
    const run = anyRun(seed, everything)
    const actions = playOn(run, roll, undefined, undefined, roll(60))
    const again = anyRun(seed, everything)
    for (const action of actions) act(again, action)
    const futures = [again, clone(run), JSON.parse(JSON.stringify(run)) as RunState]
    const now = JSON.stringify(run)
    for (const other of futures) need(JSON.stringify(other) === now, 'the copy differs')
    const next = playOn(run, roll)
    for (const other of futures) {
      for (const action of next) act(other, action)
      need(JSON.stringify(other) === JSON.stringify(run), 'the futures differ')
    }
  })

  always('the odds of a handshake and of a last call are what happens when every possible top trick is tried', RUNS, (seed) => {
    playOn(anyRun(seed, everything), generator(seed), (run) => {
      const s = run.haggle
      if (run.phase === 'haggle' && s?.phase === 'shake') oddsAreTrue(run)
      if (run.phase === 'haggle' && s?.phase === 'last' && !s.last!.flips && s.pile.length) callIsTrue(run)
    })
  })

  always('what a forecast says for certain comes true', RUNS / 2, (seed) => {
    const roll = generator(seed)
    playOn(anyRun(seed, everything), roll, (run, actions) => {
      if (run.phase !== 'haggle' || run.haggle?.phase !== 'talk') return
      const action = oneOf(actions, roll)
      const before = JSON.stringify(run)
      const said = preview(run, action)
      need(JSON.stringify(run) === before, 'a forecast has changed something')
      if (said.unsure || said.leaves || said.hands) return
      const copy = clone(run)
      act(copy, action)
      const s = copy.haggle!
      if (s.phase !== 'talk') return need(s.dizzy || s.phase === 'done', `forecast talk, got ${s.phase}`)
      need(said.then.price === priceOf(s) && said.then.tile === s.tile && said.then.other === s.other, `${JSON.stringify(action)}: ${JSON.stringify(said.then)}, but ${priceOf(s)} on ${s.tile}`)
    })
  })
})

/** Puts every trick on top once. */
function oddsAreTrue(run: RunState): void {
  const odds = shakeOdds(run)
  let breaks = 0
  for (const uid of run.haggle!.pile) {
    const copy = clone(run)
    const { pile } = copy.haggle!
    pile.push(pile.splice(pile.indexOf(uid), 1)[0]!)
    const events: GameEvent[] = []
    act(copy, { a: 'shake' }, (event) => { events.push(event) })
    const first = events.find((event) => event.e === 'hold' || event.e === 'break')
    if (first?.e === 'break') breaks++
  }
  need(odds.of === run.haggle!.pile.length && odds.breaks === breaks, `${odds.breaks} of ${odds.of} break, but really ${breaks}`)
  need(odds.breakers.reduce((sum, b) => sum + b.count, 0) === breaks, 'the names do not add up')
}

function callIsTrue(run: RunState): void {
  const odds = callOdds(run)
  let hits = 0
  for (const uid of run.haggle!.pile) {
    const copy = clone(run)
    const { pile } = copy.haggle!
    pile.push(pile.splice(pile.indexOf(uid), 1)[0]!)
    const events: GameEvent[] = []
    act(copy, { a: 'call', for: 'full' }, (event) => { events.push(event) })
    if (events.some((event) => event.e === 'turn')) hits++
  }
  need(odds.hits === hits, `${odds.hits} come back, but really ${hits}`)
}

describe('the number on the card is the change of the price', () => {
  const plain = (n: number): string => `<${n}>`

  always('for every trick, at any table', RUNS, (seed) => {
    const roll = generator(seed)
    playOn(anyRun(seed, everything), roll, (run, actions) => {
      if (run.phase !== 'haggle' || run.haggle?.phase !== 'talk') return
      const action = oneOf(actions, roll)
      if (action.a !== 'play') return
      const { id } = run.haggle.cards[action.uid]!
      const printed = /\+<(-?\d+)>/.exec(wordsOf(run, action.uid, plain).line)
      const real = firstCoins(run, action, id)
      if (printed && real !== undefined) need(near(Number(printed[1]), real, 0.5), `${id} says +${printed[1]}, but brings ${real}`)
    })
  })

  /** What the first coin number of a trick brings, if nothing has changed the price before it. */
  function firstCoins(run: RunState, action: Action, id: string): number | undefined {
    const copy = clone(run)
    const ours: GameEvent[] = []
    act(copy, action, (event) => { ours.push(event) })
    const first = ours.findIndex((event) => event.e === 'happen' && event.id === id && event.by === '')
    const change = ours.slice(first + 1).find((event) => event.e === 'price' || event.e === 'home' || event.e === 'happen')
    // Somebody else's trick, held back until now, may have come before.
    if (first < 0 || ours.slice(0, first).some((event) => event.e !== 'play' && event.e !== 'rule')) return undefined
    return change?.e === 'price' && change.kind === 'add' && change.by === `trick:${id}` ? change.x : undefined
  }
})

describe('words', () => {
  it('no trick, ribbon or rule leaves a gap in its words, at a table or away from it', () => {
    const run = anyRun(1, everything)
    act(run, legal(run)[0]!)
    const s = run.haggle!
    for (const id of Object.keys(everything.tricks)) {
      s.cards[0]!.id = id
      const { line, text } = wordsOf(run, 0, String)
      expect(`${line} ${text}`, id).not.toMatch(/[{}]|NaN|undefined|\(s\)/)
    }
  })
})
