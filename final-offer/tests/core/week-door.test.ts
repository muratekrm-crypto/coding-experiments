import { describe, expect, it } from 'vitest'
import { act, clone, customerDef, legal, memoryOf, priceOf, register, visit } from '../../src/core/index.ts'
import type { Memory, RunState, Sale, WeekSetup } from '../../src/core/index.ts'
import { alley } from '../../src/content/alley.ts'
import { bazaar, may, onward, told, until, week } from './fixtures/week.ts'

register(bazaar)
register({ alley: { pigeon: alley.find((def) => def.id === 'pigeon')! } })

const seeds = Array.from({ length: 60 }, (_, i) => i + 1)
const gentle = (more: Partial<WeekSetup> = {}): RunState => week({ seasons: ['gentle'], ...more })
const names = (run: RunState): string[] => run.week!.door.map((who) => who.cust)
const open = (more: Partial<WeekSetup> = {}, change: (run: RunState) => void = () => {}): RunState => {
  const run = gentle(more)
  change(run)
  act(run, { a: 'go' })
  return run
}

describe('the door', () => {
  it('two people, each wants something else; you call one in, the other goes', () => {
    for (const seed of seeds) {
      const run = open({ seed })
      const [a, b] = run.week!.door
      expect(run.week!.door).toHaveLength(2)
      expect(a!.cust).not.toBe(b!.cust)
      expect(a!.goods).not.toBe(b!.goods)
      expect(legal(run)).toEqual([{ a: 'door', i: 0 }, { a: 'door', i: 1 }])
      expect(told(run, { a: 'door', i: 1 }).map((event) => event.e).slice(0, 2)).toEqual(['called', 'enter'])
      expect([run.phase, run.haggle!.cust, run.haggle!.goods]).toEqual(['haggle', b!.cust, b!.goods])
      expect(names(run)).toEqual([])
    }
  })

  it('nobody stands there twice in a run, and nobody before their day', () => {
    for (const seed of seeds.slice(0, 20)) {
      const run = gentle({ seed })
      const met: string[] = []
      while (run.phase !== 'end') {
        if (run.phase === 'door') {
          met.push(...names(run))
          for (const id of names(run)) expect(customerDef(id).day).toBeLessThanOrEqual(run.day)
        }
        onward(run)
      }
      expect(new Set(met).size).toBe(met.length)
      expect(met).toHaveLength(4 * 5)
    }
  })

  it('who is new today comes more often than who could have come before', () => {
    const today = seeds.filter((seed) => {
      const run = until(gentle({ seed }), 'door', 1)
      return run.week!.door.some((who) => customerDef(who.cust).day === 1)
    })
    expect(today.length).toBeGreaterThan(40)
  })

  it('what is sold does not come back, except where there are more of them', () => {
    let spoons = 0
    for (const seed of seeds) {
      const run = open({ seed }, (r) => { r.sales = ['lamp', 'spoon'].map((goods) => ({ goods, cust: '', way: 'hand' }) as Sale) })
      const goods = run.week!.door.map((who) => who.goods)
      expect(goods).not.toContain('lamp')
      if (goods.includes('spoon')) spoons++
    }
    expect(spoons).toBeGreaterThan(5)
  })

  it('the Big Name comes alone, third, and no favour brings anybody else', () => {
    const run = until(gentle(), 'door', 0, 2)
    run.favours = 20
    expect(names(run)).toEqual(['north'])
    expect(legal(run)).toEqual([{ a: 'door', i: 0 }])
  })

  it('the very first customer can be asked for, and then comes alone', () => {
    const run = open({ first: { cust: 'fil', goods: 'lamp' } })
    expect(run.week!.door).toEqual([{ cust: 'fil', goods: 'lamp', friend: '', memory: '' }])
    run.favours = 9
    expect(legal(run)).toEqual([{ a: 'door', i: 0 }])
    expect(until(run, 'door', 0, 1).week!.door).toHaveLength(2)
  })

  it('and the first tricks you draw with them can be laid in order', () => {
    const pile = ['base-shout', 'base-cup', 'own', 'base-shout', 'base-home', 'base-turn', 'base-cup']
    for (const seed of seeds.slice(0, 10)) {
      const run = open({ seed, first: { cust: 'fil', goods: 'lamp', pile } })
      act(run, { a: 'door', i: 0 })
      const { cards, hand, pile: rest } = run.haggle!
      expect([...hand, ...rest.toReversed()].slice(0, 7).map((uid) => cards[uid]!.id)).toEqual(pile)
    }
  })

  it('a favour brings two others: 1, then 2, then 4; the next door begins at 1 again', () => {
    const run = open({}, (r) => { r.favours = 7 })
    const met = names(run)
    for (const [cost, left] of [[1, 6], [2, 4]] as const) {
      expect(told(run, { a: 'again' })[0]).toMatchObject({ e: 'favours', from: left + cost, to: left, by: 'again' })
      expect(names(run)).toHaveLength(2)
      for (const id of names(run)) expect(met).not.toContain(id)
      met.push(...names(run))
    }
    run.favours = 3
    expect(may(run, 'again')).toBe(false)
    until(run, 'door', 0, 1).favours = 1
    expect(may(run, 'again')).toBe(true)
  })

  it('when everybody has been there, those come again who were never called in; when nobody is left, the day is over', () => {
    const run = open({}, (r) => { r.week!.seen = ['ali', 'bea', 'can', 'dede', 'ela', 'fil', 'early', 'late'] })
    expect(names(run)).toHaveLength(2)
    const alone = gentle()
    alone.sales = ['ali', 'bea', 'can', 'dede', 'ela', 'fil', 'early', 'late'].map((cust) => ({ cust, goods: 'pot', way: 'lost' }) as Sale)
    act(alone, { a: 'go' })
    expect(alone.phase).toBe('evening')
  })

  it('shows beforehand what they will be like at the table', () => {
    for (const seed of seeds) {
      const run = open({ seed })
      const before = clone(run)
      const seen = visit(run, 0)
      expect(run).toEqual(before)
      act(run, { a: 'door', i: 0 })
      const { worth, rent, tile, reach, strings } = run.haggle!
      expect(seen).toEqual({ worth, price: priceOf(run.haggle!), rent, tile, reach, strings })
    }
  })
})

describe('friends', () => {
  const friendly = (change: (run: RunState) => void, themes = ['red']): RunState[] => seeds.map((seed) => open({ seed, themes }, change))
  const day1 = (run: RunState): void => { run.day = 1 }

  it('at most one of the two comes because their gift goes with a stool, and says whose friend they are', () => {
    const runs = friendly((run) => { day1(run); run.stools = ['ali'] })
    const friends = runs.map((run) => run.week!.door.filter((who) => who.friend))
    expect(Math.max(...friends.map((list) => list.length))).toBe(1)
    const found = friends.flat()
    expect(found.length).toBeGreaterThan(20)
    for (const who of found) expect(who).toMatchObject({ cust: 'friendly', friend: 'cust:ali' })
    // On either side of the door.
    expect(new Set(runs.flatMap((run) => run.week!.door.findIndex((who) => who.friend)))).toEqual(new Set([-1, 0, 1]))
  })

  it('or with one of the signs over the street; without any of that nobody is a friend', () => {
    const found = friendly(day1, ['green']).flatMap((run) => run.week!.door.filter((who) => who.friend))
    expect(found.length).toBeGreaterThan(20)
    for (const who of found) expect(who).toMatchObject({ cust: 'friendly', friend: 'theme:green' })
    expect(friendly(day1).flatMap((run) => run.week!.door.filter((who) => who.friend))).toEqual([])
  })
})

describe('memory of the last time', () => {
  const meet = (what?: Memory) => {
    const run = open({ first: { cust: 'fil', goods: 'lamp' }, ...(what && { memory: { fil: what } }) })
    expect(run.week!.door[0]!.memory).toBe(what ?? '')
    const events = told(run, { a: 'door', i: 0 })
    if (what) expect(events[1]).toEqual({ e: 'memory', cust: 'fil', what })
    return run
  }
  const plain = meet()

  it('still paying it off: 1 tile back, the goods are worth 20% more', () => {
    const run = meet('dear')
    expect([run.haggle!.tile, run.haggle!.worth, priceOf(run.haggle!)]).toEqual([1, 72, 72])
    expect([plain.haggle!.tile, plain.haggle!.worth]).toEqual([0, 60])
  })

  it('telling everyone about you: 1 favour', () => expect(meet('cheap').favours).toBe(1))
  it('pretending it never happened: 1 more bead on the first string', () => expect(meet('left').haggle!.strings).toEqual([4, 3, 3, 3]))
  it('family: the soft spot starts one step closer to done', () => expect(meet('family').haggle!.soft).toEqual({ now: 1, goal: 1 }))

  it('is read from the page in the receipt book', () => {
    const page = { way: 'hand', worth: 100, rent: 300, price: 400, seated: false } as Sale
    expect(memoryOf(page)).toBe('')
    expect(memoryOf({ ...page, price: 299 })).toBe('cheap')
    expect(memoryOf({ ...page, price: 2500 })).toBe('dear')
    expect(memoryOf({ ...page, price: 2500, seated: true })).toBe('family')
    expect(memoryOf({ ...page, way: 'lost', price: 0 })).toBe('left')
  })
})

describe('The Pigeon With a Letter', () => {
  const inAlley = (): RunState => {
    const run = until(gentle(), 'alley', 0)
    run.week!.alley = 'pigeon'
    return run
  }

  it('read it: tomorrow you choose from three people, and only tomorrow', () => {
    const run = inAlley()
    const events = told(run, { a: 'alley', i: 0 })
    expect(events[0]).toEqual({ e: 'chosen', id: 'pigeon', i: 0 })
    expect(events.at(-1)).toEqual({ e: 'rule', by: 'alley:pigeon:0' })
    const doors: number[] = []
    while (run.day < 3) {
      onward(run)
      if (run.phase === 'door') doors.push(run.week!.door.length)
    }
    expect(doors).toEqual([3, 3, 1, 2, 2, 1])
  })

  it('send it on: 2 favours', () => {
    const run = inAlley()
    const { favours } = run
    act(run, { a: 'alley', i: 1 })
    expect(run.favours).toBe(favours + 2)
    expect(run.week!.today).toEqual([])
  })

  it('does not come on the last evening', () => {
    for (const seed of seeds.slice(0, 20)) expect(until(gentle({ seed }), 'alley', 3).week!.alley).not.toBe('pigeon')
  })
})
