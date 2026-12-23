import { describe, expect, it } from 'vitest'
import { act, legal, register, rentFor, tune } from '../../src/core/index.ts'
import type { GameEvent } from '../../src/core/index.ts'
import { bazaar, onward, signs, told, until, week } from './fixtures/week.ts'

register(bazaar)

describe('the chain of a week', () => {
  it('goes through all phases of four days, and is won after the last night', () => {
    const run = week({ seasons: ['gentle'] })
    const phases = [run.phase]
    while (run.phase !== 'end') {
      onward(run)
      phases.push(run.phase)
    }
    const customer = ['door', 'haggle']
    const day = ['morning', ...customer, 'offer', ...customer, 'offer', ...customer, 'ribbon', 'evening', 'market', 'alley']
    // A stool is not always free, and the dealer in the alley has an offer of his own.
    const seen = phases.filter((phase, i) => phase !== 'seat' && phases[i - 1] !== 'seat' && !(phase === 'offer' && phases[i - 1] === 'alley'))
    expect(seen).toEqual([...day, ...day, ...day, ...day, 'end'])
    expect(run.end).toBe('week')
    expect(run.sales.map((sale) => [sale.day, sale.slot])).toEqual([0, 1, 2, 3].flatMap((d) => [[d, 0], [d, 1], [d, 2]]))
    expect(legal(run)).toEqual([])
    expect(() => act(run, { a: 'go' })).toThrow('illegal')
  })

  it('ends on the spot when the last biscuit is gone', () => {
    const run = week()
    run.biscuits = 0.5
    run.week!.door = [{ cust: 'ali', goods: 'lamp', friend: '', memory: '' }]
    run.phase = 'door'
    act(run, { a: 'door', i: 0 })
    run.haggle!.rent = 1e6
    onward(run)
    expect(run.phase).toBe('end')
    expect(run.end).toBe('shop')
  })

  it('can be shorter: one day, and it is won', () => {
    const run = week({ seasons: ['gentle'], days: 1 })
    while (run.phase !== 'end') onward(run)
    expect([run.end, run.sales.length]).toEqual(['week', 3])
  })

  it('nothing of one phase can be done in another', () => {
    const run = week()
    const wrong = [{ a: 'door', i: 0 }, { a: 'learn', i: 0 }, { a: 'skip' }, { a: 'again' }, { a: 'buy', what: 'biscuit' }, { a: 'thank' }, { a: 'hand' }, { a: 'alley', i: 0 }] as const
    for (const action of wrong) expect(() => act(run, action)).toThrow('illegal')
    act(run, { a: 'go' })
    expect(() => act(run, { a: 'go' })).toThrow('illegal')
    expect(() => act(run, { a: 'door', i: 2 })).toThrow('illegal')
    act(run, { a: 'door', i: 0 })
    expect(() => act(run, { a: 'go' })).toThrow('illegal')
    expect(() => act(run, { a: 'skip' })).toThrow('illegal')
  })
})

describe('morning', () => {
  it('tells inflation, the three rents and the Big Name, who then really comes', () => {
    const events: GameEvent[] = []
    const run = week({ seasons: [] }, (event) => events.push(event))
    expect(events[0]).toEqual({ e: 'morning', day: 0, from: 1, inflation: 1, rents: tune.RENT[0], big: 'north' })
    until(run, 'door', 0, 2)
    expect(run.week!.door.map((who) => who.cust)).toEqual(['north'])
  })

  it('every coin number is 2.5 times that of yesterday', () => {
    const run = until(week({ seasons: ['gentle'] }), 'alley', 0)
    const events = told(run, legal(run).at(-1)!)
    if (run.phase === 'offer') events.push(...told(run, { a: 'skip' }))
    expect(events.find((event) => event.e === 'morning')).toMatchObject({ day: 1, from: 1, inflation: 2.5, rents: tune.RENT[1]!.map((rent) => Math.round(rent / 100)) })
  })

  it('the rents on the slip are those the customers bring', () => {
    const events: GameEvent[] = []
    const run = week({ seasons: ['gentle'] }, (event) => events.push(event))
    const { rents } = events[0] as Extract<GameEvent, { e: 'morning' }>
    for (let slot = 0; slot < 3; slot++) {
      until(run, 'door', 0, slot)
      expect(rentFor(run, run.week!.door[0]!.cust)).toBe(rents[slot])
    }
  })

  it('gifts that do something every morning do it, and say so', () => {
    const run = until(week({ seasons: ['gentle'] }), 'alley', 0)
    run.stools = ['early']
    run.week!.alley = ''
    run.favours = 0
    const events = told(run, { a: 'go' })
    expect(events.map((event) => event.e)).toEqual(['morning', 'rule', 'favours'])
    expect(run.favours).toBe(1)
  })

  it('the nephew eats a biscuit before anything begins', () => {
    const events: GameEvent[] = []
    expect(week({ seasons: ['nephew'] }, (event) => events.push(event)).biscuits).toBe(2)
    expect(events.map((event) => event.e)).toEqual(['rule', 'biscuits', 'morning'])
  })
})

describe('the first deck', () => {
  it('is the shopkeeper’s own, or the one that is asked for', () => {
    expect(week().deck.map((card) => card.id)).toEqual(bazaar.keepers!.plain!.deck)
    expect(week({ deck: ['own', { id: 'base-cup', ribbon: 'quick' }] }).deck).toEqual([{ uid: 0, id: 'own' }, { uid: 1, id: 'base-cup', ribbon: 'quick' }])
  })

  it('may begin with a trick of each sign', () => {
    const decks = Array.from({ length: 12 }, (_, seed) => week({ seed, keeper: 'signs' }).deck.map((card) => card.id))
    for (const deck of decks) expect(deck.slice(5).map((id) => id.split('-')[0])).toEqual(signs)
    expect(new Set(decks.map((deck) => deck.join())).size).toBeGreaterThan(6)
  })

  it('a shopkeeper with three stools has three', () => {
    expect(week({ keeper: 'signs' }).stoolRoom).toBe(3)
  })
})
