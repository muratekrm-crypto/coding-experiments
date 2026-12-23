import { describe, expect, it } from 'vitest'
import { act, legal, prices, register, rentFor, trickDef, tune } from '../../src/core/index.ts'
import type { GameEvent, RunState } from '../../src/core/index.ts'
import { Shop } from '../../src/core/shop.ts'
import { alley } from '../../src/content/alley.ts'
import { bazaar, may, onward, told, until, week } from './fixtures/week.ts'

register(bazaar)

const seeds = Array.from({ length: 60 }, (_, i) => i + 1)
const at = (phase: 'evening' | 'market' | 'alley', seed = 1, day = 0): RunState => until(week({ seed, seasons: ['gentle'] }), phase, day)

describe('evening', () => {
  it('a letter comes, every evening another one, in their order', () => {
    const run = week({ seasons: ['gentle'] })
    for (let day = 0; day < 4; day++) {
      until(run, 'ribbon', day)
      expect(told(run, { a: 'skip' }).find((event) => event.e === 'evening')).toEqual({ e: 'evening', day, letter: `letter${day}` })
      expect(run.week!.letter).toBe(`letter${day}`)
    }
    expect(run.week!.letters).toEqual(['letter0', 'letter1', 'letter2', 'letter3'])
  })

  it('gifts that do something every evening do it, and say so', () => {
    const run = until(week({ seasons: ['gentle'] }), 'ribbon', 0)
    run.stools = ['late']
    expect(told(run, { a: 'skip' }).slice(1)).toMatchObject([{ e: 'evening' }, { e: 'rule', by: 'gift:late' }, { e: 'favours', by: 'gift:late' }])
  })
})

describe('the market', () => {
  it('four tricks, the third not common, the last one rare, and two ribbons, all different', () => {
    for (const seed of seeds) {
      const run = at('evening', seed)
      expect(told(run, { a: 'go' })).toEqual([{ e: 'market', tricks: run.week!.stand!.tricks, ribbons: run.week!.stand!.ribbons, n: 0 }])
      const { tricks, ribbons } = run.week!.stand!
      expect(new Set(tricks).size).toBe(4)
      expect(new Set(ribbons).size).toBe(2)
      expect(trickDef(tricks[2]!).rarity).not.toBe('C')
      expect(trickDef(tricks[3]!).rarity).toBe('R')
    }
  })

  it('tricks cost 3 to 6 by rarity, and each can be bought once', () => {
    const run = at('market')
    run.favours = 30
    expect(prices(run).tricks).toEqual(run.week!.stand!.tricks.map((id) => ({ C: 3, U: 4, R: 6 })[trickDef(id).rarity as 'C']))
    const id = run.week!.stand!.tricks[3]!
    expect(told(run, { a: 'buy', what: 'trick', i: 3 })).toMatchObject([
      { e: 'favours', from: 30, to: 24, by: 'market' }, { e: 'bought', what: 'trick', i: 3, cost: 6 }, { e: 'learn', id },
    ])
    expect(run.deck.at(-1)!.id).toBe(id)
    expect(() => act(run, { a: 'buy', what: 'trick', i: 3 })).toThrow('illegal')
    expect(run.phase).toBe('market')
  })

  it('a ribbon costs 4 and is tied at once', () => {
    const run = at('market')
    run.favours = 4
    const [ribbon] = run.week!.stand!.ribbons
    const { uid } = run.deck[2]!
    act(run, { a: 'buy', what: 'ribbon', i: 0, uid })
    expect(run.deck[2]!.ribbon).toBe(ribbon)
    expect(run.favours).toBe(0)
    run.favours = 4
    expect(() => act(run, { a: 'buy', what: 'ribbon', i: 1, uid })).toThrow('illegal')
    expect(() => act(run, { a: 'buy', what: 'ribbon', i: 0, uid: run.deck[3]!.uid })).toThrow('illegal')
  })

  it('forgetting costs 2, each further one of the night 1 more, and 2 again tomorrow', () => {
    const run = at('market')
    run.favours = 9
    for (const cost of [2, 3, 4]) {
      expect(prices(run).forget).toBe(cost)
      act(run, { a: 'forget', uid: run.deck[0]!.uid })
    }
    expect(run.favours).toBe(0)
    expect(run.week!.forgotten).toEqual(['base-shout', 'base-shout', 'base-shout'])
    expect(prices(until(run, 'market', 1)).forget).toBe(2)
  })

  it('nobody forgets the last five', () => {
    const run = at('market')
    run.favours = 30
    run.deck = run.deck.slice(0, 5)
    expect(may(run, 'forget')).toBe(false)
  })

  it('a biscuit costs 5, then 7, then 9 over the whole run; halves are filled up, never above 4', () => {
    const run = at('market')
    run.favours = 30
    run.biscuits = 0.5
    for (const [cost, now] of [[5, 1.5], [7, 2.5]] as const) {
      expect(prices(run).biscuit).toBe(cost)
      act(run, { a: 'buy', what: 'biscuit' })
      expect(run.biscuits).toBe(now)
    }
    until(run, 'market', 1)
    run.favours = 30
    run.biscuits = 3.5
    expect(told(run, { a: 'buy', what: 'biscuit' })[0]).toMatchObject({ from: 30, to: 21 })
    expect(run.biscuits).toBe(4)
    expect(prices(run).biscuit).toBe(0)
    expect(() => act(run, { a: 'buy', what: 'biscuit' })).toThrow('illegal')
  })

  it('a fifth stool costs 8, once in a run', () => {
    const run = at('market')
    run.favours = 30
    expect(told(run, { a: 'buy', what: 'stool' }).at(-1)).toEqual({ e: 'room', from: 4, to: 5, by: 'you' })
    expect([run.stoolRoom, run.favours]).toEqual([5, 22])
    expect(() => act(run, { a: 'buy', what: 'stool' })).toThrow('illegal')
    until(run, 'market', 1).favours = 30
    expect(prices(run).stool).toBe(0)
  })

  it('a favour lays the stand out again: 1, 2, 4, and what was forgotten stays counted', () => {
    const run = at('market')
    run.favours = 12
    act(run, { a: 'forget', uid: run.deck[0]!.uid })
    act(run, { a: 'buy', what: 'trick', i: 0 })
    run.favours = 7
    for (const left of [6, 4, 0]) {
      const { tricks } = run.week!.stand!
      act(run, { a: 'again' })
      expect(run.favours).toBe(left)
      expect(run.week!.stand!.tricks.filter(Boolean)).toHaveLength(4)
      // One rare trick on every sign and one of the base set: there is always another.
      expect(tricks).not.toContain(run.week!.stand!.tricks[3])
    }
    expect(prices(run).forget).toBe(3)
  })

  it('you can only buy what you can pay, and leave when you like', () => {
    const run = at('market')
    run.favours = 0
    expect(legal(run)).toEqual([{ a: 'go' }])
    expect(() => act(run, { a: 'buy', what: 'biscuit' })).toThrow('illegal')
    expect(() => act(run, { a: 'forget', uid: 0 })).toThrow('illegal')
    act(run, { a: 'go' })
    expect(run.phase).toBe('alley')
  })
})

describe('the alley', () => {
  const meet = (id: string, change: (run: RunState) => void = () => {}): RunState => {
    const run = at('alley')
    run.week!.alley = id
    run.favours = 5
    change(run)
    return run
  }

  it('one encounter a night, never the same twice', () => {
    for (const seed of seeds.slice(0, 20)) {
      const run = week({ seed, seasons: ['gentle'] })
      for (let day = 0; day < 4; day++) until(run, 'alley', day)
      expect(new Set(run.week!.nights).size).toBe(4)
    }
  })

  it('two choices; a choice that costs favours is not there without them', () => {
    const run = meet('rainman')
    expect(legal(run)).toEqual([{ a: 'alley', i: 0 }, { a: 'alley', i: 1 }])
    run.favours = 0
    expect(legal(run)).toEqual([{ a: 'alley', i: 1 }])
    expect(() => act(run, { a: 'alley', i: 0 })).toThrow('illegal')
    expect(() => act(run, { a: 'go' })).toThrow('illegal')
  })

  it('if nothing can be done, you walk on', () => {
    const run = meet('sewer', (r) => { r.week!.alley = '' })
    expect(legal(run)).toEqual([{ a: 'go' }])
    act(run, { a: 'go' })
    expect([run.phase, run.day]).toEqual(['morning', 1])
  })

  it('what is promised for tomorrow is in force all of tomorrow, and only then', () => {
    const run = meet('rainman')
    act(run, { a: 'alley', i: 0 })
    expect(run.favours).toBe(4)
    const share = (): number => rentFor(run, 'ali') / tune.RENT[run.day]![0]!
    expect(share()).toBeCloseTo(0.005, 3)
    until(run, 'evening', 1)
    until(run, 'door', 2, 0)
    expect(share()).toBeCloseTo(0.01, 3)
  })

  it('also at the table and in the evening', () => {
    const run = meet('rainman')
    act(run, { a: 'alley', i: 1 })
    act(run, { a: 'go' })
    act(run, { a: 'door', i: 0 })
    expect(run.haggle!.strings).toEqual([4, 3, 3, 3])
    until(run, 'ribbon', 1)
    expect(told(run, { a: 'skip' }).slice(2)).toMatchObject([{ e: 'rule', by: 'alley:rainman:1' }, { e: 'favours', by: 'alley:rainman:1' }])
  })

  it('tricks can be asked for, each in its place', () => {
    const run = meet('sewer', (r) => { r.deck = r.deck.map((card, i) => (i < 2 ? { ...card, ribbon: 'far' } : card)) })
    const plain = run.deck.length - 2
    expect(legal(run).filter((action) => action.a === 'alley' && action.i === 0)).toHaveLength(2 * plain)
    expect(() => act(run, { a: 'alley', i: 0, pick: [2, 0] })).toThrow('illegal')
    expect(() => act(run, { a: 'alley', i: 0, pick: [0] })).toThrow('illegal')
    act(run, { a: 'alley', i: 0, pick: [0, 2] })
    expect(run.deck.slice(0, 3).map((card) => card.ribbon)).toEqual([undefined, 'far', 'far'])
  })

  it('it may offer tricks; after that it is morning', () => {
    const run = meet('dealer')
    const events = told(run, { a: 'alley', i: 1 })
    expect(events.map((event) => event.e)).toEqual(['chosen', 'favours', 'offer'])
    expect(run.week!.tricks.map((id) => trickDef(id).rarity)).toEqual(['R', 'R'])
    act(run, { a: 'again' })
    expect(run.week!.tricks).toHaveLength(2)
    act(run, { a: 'learn', i: 0 })
    expect([run.phase, run.day]).toEqual(['morning', 1])
  })

  it('junk from the alley is in the deck, but nobody learned it', () => {
    const run = meet('giver')
    act(run, { a: 'alley', i: 0 })
    expect([run.favours, run.deck.at(-1)!.id]).toEqual([8, 'rubbish'])
    expect(run.week!.learned).not.toContain('rubbish')
  })
})

describe('what somebody in the alley can do', () => {
  it('one more type for a trick; any trick, any ribbon, dice that everybody sees, all from the night', () => {
    const run = at('alley')
    const events: GameEvent[] = []
    const w = new Shop(run, (event) => events.push(event), 'alley:giver:0')
    const { street, goods, offers, table } = run.chance
    w.also(run.deck[1]!.uid, 'SCHEME')
    expect(run.deck[1]!.also).toBe('SCHEME')
    expect(trickDef(w.trick('R')!).rarity).toBe('R')
    expect(Object.keys(bazaar.ribbons!)).toContain(w.ribbon())
    expect(['a', 'b']).toContain(w.any(['a', 'b']))
    const got = w.dice(6)
    const yes = w.chance(0.5)
    expect(events.slice(1)).toEqual([{ e: 'dice', n: 6, got, by: w.by }, { e: 'dice', n: 0, got: yes ? 1 : 0, by: w.by }])
    expect(run.chance).toMatchObject({ street, goods, offers, table })
  })

  it('nobody but the landlord takes the last biscuit', () => {
    const run = at('alley')
    const w = new Shop(run, undefined, '')
    run.biscuits = 2.5
    w.biscuits(-1)
    expect(run.biscuits).toBe(1.5)
    w.biscuits(-1)
    expect(run.biscuits).toBe(1)
    run.biscuits = 0.5
    w.biscuits(-1)
    expect(run.biscuits).toBe(0.5)
  })
})

describe('The Man Who Forgets for You', () => {
  const him = (deck: number): RunState => {
    register({ alley: { forgetter: alley.find((def) => def.id === 'forgetter')! } })
    const run = at('alley')
    run.week!.alley = 'forgetter'
    run.week!.learned = []
    run.deck = run.deck.slice(0, deck)
    return run
  }

  it('forgets one trick of your choice', () => {
    const run = him(9)
    const { uid, id } = run.deck[4]!
    expect(told(run, { a: 'alley', i: 0, pick: [uid] })[1]).toEqual({ e: 'forget', uid, id, by: 'alley:forgetter:0' })
    expect(run.deck).toHaveLength(8)
    expect(run.week!.forgotten).toEqual([id])
  })

  it('or two, and remembers any one by mistake', () => {
    const run = him(9)
    const uids = run.deck.slice(0, 2).map((card) => card.uid)
    act(run, { a: 'alley', i: 1, pick: uids.toReversed() })
    expect(run.deck).toHaveLength(8)
    for (const uid of uids) expect(run.deck.some((card) => card.uid === uid)).toBe(false)
    expect(run.week!.learned).toEqual([run.deck.at(-1)!.id])
  })

  it('leaves you five', () => {
    expect(legal(him(6)).every((action) => action.a === 'alley' && action.i === 0)).toBe(true)
    expect(legal(him(5))).toEqual([{ a: 'go' }])
  })
})

it('people and goods of a week are the same, whatever a favour deals again', () => {
  const people = (spend: boolean): string[] => {
    const run = week({ seed: 4, seasons: ['gentle'] })
    const doors: string[] = []
    while (run.phase !== 'end') {
      if (run.phase === 'door') doors.push(...run.week!.door.map((who) => `${who.cust} wants ${who.goods}`))
      if (spend && ['offer', 'ribbon', 'market'].includes(run.phase)) {
        run.favours = 1
        act(run, { a: 'again' })
      }
      onward(run)
    }
    return doors
  }
  const quiet = people(false)
  expect(quiet).toHaveLength(20)
  expect(people(true)).toEqual(quiet)
})
