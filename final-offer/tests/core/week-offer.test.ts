import { describe, expect, it } from 'vitest'
import { act, legal, register, trickDef } from '../../src/core/index.ts'
import type { Rarity, RunState, WeekSetup } from '../../src/core/index.ts'
import { bazaar, may, signs, told, until, week } from './fixtures/week.ts'

register(bazaar)

const seeds = Array.from({ length: 150 }, (_, i) => i + 1)
const gentle = (more: Partial<WeekSetup> = {}): RunState => week({ seasons: ['gentle'], ...more })
/** The table is just being cleared on this day, for this customer. */
const after = (seed: number, slot: number, day = 0): RunState => {
  const run = until(gentle({ seed }), 'door', 0, slot)
  run.day = day
  act(run, { a: 'door', i: 0 })
  run.haggle!.phase = 'done'
  return run
}

describe('one of three tricks after an ordinary customer', () => {
  it('three different ones, from the base set and the four signs of this run', () => {
    const sets: string[] = []
    for (const seed of seeds) {
      const run = after(seed, seed % 2)
      expect(told(run, { a: 'go' })).toEqual([{ e: 'offer', tricks: run.week!.tricks, n: 0 }])
      expect(run.phase).toBe('offer')
      const { tricks } = run.week!
      expect(new Set(tricks).size).toBe(3)
      sets.push(...tricks.map((id) => trickDef(id).set))
    }
    expect(new Set(sets)).toEqual(new Set(['base', ...signs]))
    // Every set has as many tricks as the others; those of the signs come twice as often.
    expect(sets.filter((set) => set === 'base').length / sets.length).toBeLessThan(0.16)
  })

  it('later in the week the rare ones come more often', () => {
    const share = (day: number, rarity: Rarity): number => {
      const all = seeds.flatMap((seed) => {
        const run = after(seed, 0, day)
        act(run, { a: 'go' })
        return run.week!.tricks
      })
      return all.filter((id) => trickDef(id).rarity === rarity).length / all.length
    }
    expect(share(0, 'C')).toBeGreaterThan(0.6)
    expect(share(0, 'R')).toBeLessThan(0.08)
    expect(share(3, 'R')).toBeGreaterThan(0.13)
    expect(share(3, 'C')).toBeLessThan(0.5)
  })

  it('the one you take is in your deck, and you go on to the next door', () => {
    const run = after(3, 0)
    act(run, { a: 'go' })
    const [, id] = run.week!.tricks
    const before = run.deck
    const events = told(run, { a: 'learn', i: 1 })
    expect(events.map((event) => event.e)).toEqual(['learn', 'door'])
    expect(run.deck).toEqual([...before, { uid: before.length, id }])
    expect(run.week!.learned).toEqual([id])
    expect([run.phase, run.slot]).toEqual(['door', 1])
  })

  it('or none of them, for 1 favour', () => {
    const run = after(3, 0)
    act(run, { a: 'go' })
    const { favours, deck } = run
    expect(told(run, { a: 'skip' })[0]).toEqual({ e: 'favours', from: favours, to: favours + 1, by: 'skip' })
    expect(run.deck).toEqual(deck)
  })

  it('a favour deals three others: 1, 2, 4 within the same offer', () => {
    const run = after(3, 0)
    act(run, { a: 'go' })
    run.favours = 7
    for (const left of [6, 4, 0]) {
      const before = run.week!.tricks
      act(run, { a: 'again' })
      expect(run.favours).toBe(left)
      expect(run.week!.tricks).toHaveLength(3)
      for (const id of run.week!.tricks) expect(before).not.toContain(id)
    }
    expect(may(run, 'again')).toBe(false)
  })

  it('a gift may show one more', () => {
    const run = after(3, 0)
    run.stools = ['choosy']
    act(run, { a: 'go' })
    expect(run.week!.tricks).toHaveLength(4)
    expect(new Set(run.week!.tricks).size).toBe(4)
  })
})

describe('one of three ribbons after the Big Name', () => {
  const big = (seed = 5, more: Partial<WeekSetup> = {}): RunState => {
    const run = until(gentle({ seed, ...more }), 'door', 0, 2)
    act(run, { a: 'door', i: 0 })
    run.haggle!.phase = 'done'
    act(run, { a: 'go' })
    return run
  }

  it('three different ones, tied to a trick of your choice; then it is evening', () => {
    const run = big()
    expect(run.phase).toBe('ribbon')
    const { ribbons } = run.week!
    expect(new Set(ribbons).size).toBe(3)
    const { uid, id } = run.deck[4]!
    const events = told(run, { a: 'tie', i: 2, uid })
    expect(events[0]).toEqual({ e: 'tie', uid, id, ribbon: ribbons[2], by: 'you' })
    expect(run.deck[4]).toEqual({ uid, id, ribbon: ribbons[2] })
    expect(run.phase).toBe('evening')
  })

  it('one ribbon per trick, and none on junk', () => {
    const run = big()
    run.favours = 0
    run.deck = [{ uid: 0, id: 'own', ribbon: 'far' }, { uid: 1, id: 'rubbish' }, { uid: 2, id: 'base-cup' }]
    expect(legal(run)).toEqual([...[0, 1, 2].map((i) => ({ a: 'tie', i, uid: 2 })), { a: 'skip' }])
    expect(() => act(run, { a: 'tie', i: 0, uid: 0 })).toThrow('illegal')
    expect(() => act(run, { a: 'tie', i: 0, uid: 1 })).toThrow('illegal')
    expect(() => act(run, { a: 'tie', i: 0, uid: 9 })).toThrow('illegal')
  })

  it('only those that the profile knows', () => {
    const run = big(5, { ribbons: ['far', 'near'] })
    expect(run.week!.ribbons.toSorted()).toEqual(['far', 'near'])
  })

  it('a favour deals others, and none of them is worth 1 favour', () => {
    const run = big()
    run.favours = 1
    const before = run.week!.ribbons
    act(run, { a: 'again' })
    // Five ribbons in this bazaar: the two others come first.
    expect(run.week!.ribbons.filter((id) => !before.includes(id))).toHaveLength(2)
    act(run, { a: 'skip' })
    expect([run.favours, run.phase]).toEqual([1, 'evening'])
  })
})

describe('after a sale', () => {
  const touched = (stools: string[]): RunState => {
    const run = until(gentle(), 'door', 0)
    run.stools = stools
    act(run, { a: 'door', i: 0 })
    run.haggle!.soft.now = run.haggle!.soft.goal
    run.haggle!.phase = 'last'
    run.haggle!.last = { way: 'door', price: 100, half: 0.5, full: 3, flips: 0 }
    run.favours = 0
    act(run, { a: 'call', for: 'half' })
    run.favours = 0
    return run
  }

  it('a touched soft spot takes a free stool, and the receipt book knows', () => {
    const run = touched([])
    expect(run.stools).toEqual([run.haggle!.cust])
    expect(run.sales.at(-1)).toMatchObject({ soft: true, seated: true, left: 'door', asked: 100, flips: 0, way: 'half', price: 50 })
    expect(legal(run)).toEqual([{ a: 'go' }])
  })

  it('with full stools you choose who leaves, for 2 favours', () => {
    const run = touched(['ozan', 'pina', 'rana', 'sami'])
    expect(legal(run)).toEqual([...[0, 1, 2, 3].map((i) => ({ a: 'seat', i })), { a: 'thank' }])
    expect(told(run, { a: 'seat', i: 2 }).map((event) => event.e)).toEqual(['stand', 'favours', 'seat'])
    expect(run.stools).toEqual(['ozan', 'pina', run.haggle!.cust, 'sami'])
    expect([run.favours, run.sales.at(-1)!.seated]).toEqual([2, true])
    act(run, { a: 'go' })
    expect(run.phase).toBe('offer')
  })

  it('or you thank them, for 1', () => {
    const run = touched(['ozan', 'pina', 'rana', 'sami'])
    act(run, { a: 'thank' })
    expect([run.favours, run.stools, run.sales.at(-1)!.seated]).toEqual([1, ['ozan', 'pina', 'rana', 'sami'], false])
  })
})
