import { describe, expect, it } from 'vitest'
import { act, register, summary } from '../../src/core/index.ts'
import type { Sale } from '../../src/core/index.ts'
import { table } from '../kit.ts'
import { play } from './fixtures/bot.ts'
import { everyday } from './fixtures/everyday.ts'
import { bazaar, until, week } from './fixtures/week.ts'

register(everyday)
register(bazaar)

describe('the page of a customer in the receipt book', () => {
  it('who, what, the rent, the price, the tricks', () => {
    const t = table({ cust: 'critic', goods: 'thing', day: 1, slot: 2, rent: 40, hand: ['tea', 'silly', 'silly'], pile: [], tile: 0 })
    t.play('silly').play('silly').play('tea').takeHand()
    while (t.phase === 'shake') t.sold()
    if (t.phase === 'last') t.half()
    const [page] = t.run.sales
    expect(page).toMatchObject({ cust: 'critic', goods: 'thing', day: 1, slot: 2, worth: 250, rent: 40, played: 3, tricks: { silly: 2, tea: 1 }, left: '', asked: 0, flips: 0 })
    expect(page!.price).toBe(t.price)
    expect(page!.favours).toBe(1 + Math.floor(Math.log2(page!.price / 40)))
  })

  it('homecomings by the tile whose number they brought; those without a number at the counter', () => {
    const t = table({ hand: ['come', 'go', 'come', 'go', 'come', 'special', 'come'], tile: 2, rent: 0, strings: [9, 9] })
    const home = (...names: string[]): readonly number[] => {
      for (const name of names) t.play(name)
      return t.s.homesFrom
    }
    expect(home('come')).toEqual([0, 0, 1, 0, 0, 0])
    expect(home('go', 'come')).toEqual([0, 0, 1, 1, 0, 0])
    expect(home('go', 'come')).toEqual([0, 1, 1, 1, 0, 0])
    expect(home('special', 'come')).toEqual([1, 1, 1, 1, 0, 0])
  })

  it('every shake with its risk; the grip breaks, the shout is heard', () => {
    const t = table({ played: 1, tile: 1, rent: 1000, pile: ['silly', 'tea', 'tea', 'silly'], coins: 700 })
    t.takeHand().stack('tea').shake().stack('silly')
    const { price } = t.s.shook!
    t.shake()
    expect(t.phase).toBe('last')
    t.stack('silly').full()
    expect(t.act({ a: 'letgo' }).run.sales[0]).toMatchObject({
      way: 'lost', price: 0, biscuit: 1, shakes: 2, risky: 2, risks: [0.5, 0.67], left: 'grip', asked: price, flips: 1, soft: false, seated: false,
    })
  })
})

describe('the last curtain', () => {
  const page = (patch: Partial<Sale>): Sale => ({ way: 'hand', price: 100, worth: 100, day: 0, ...patch }) as Sale

  it('counts who came, who bought, who got away; the best and the boldest sale', () => {
    const run = until(week({ seed: 77, seasons: ['gentle'] }), 'market', 0)
    run.sales = [page({ price: 900, worth: 60 }), page({ price: 4000, worth: 1000, day: 1 }), page({ way: 'lost', price: 0, cust: 'bea', day: 1 }), page({ price: 50, day: 1 })]
    run.takings = 4950
    run.stools = ['ali', 'early']
    run.favours = 9
    act(run, { a: 'forget', uid: 0 })
    act(run, { a: 'buy', what: 'trick', i: 3 })
    expect(summary(run)).toEqual({
      seed: 77, won: false, why: '', day: 1, customers: 4, sold: 3, takings: 4950,
      best: run.sales[1], boldest: run.sales[0], away: [run.sales[2]], regulars: ['ali', 'early'],
      learned: [run.deck.at(-1)!.id], forgotten: ['base-shout'],
    })
  })

  it('knows why it ended, at any end', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const run = week({ seed, seasons: seed % 2 ? ['gentle'] : [] })
      play(run, seed)
      const end = summary(run)
      expect(end.why).toBe(run.biscuits > 0 ? 'week' : 'shop')
      expect(end.won).toBe(end.why === 'week')
      expect(end.sold + end.away.length).toBe(end.customers)
      expect(end.takings).toBe(run.sales.reduce((sum, sale) => sum + sale.price, 0))
      expect(new Set(run.sales.map((sale) => sale.cust)).size).toBe(run.sales.length)
    }
  })

  it('a run that ends before anybody bought anything has no best sale', () => {
    expect(summary(week())).toMatchObject({ customers: 0, sold: 0, best: null, boldest: null, day: 0 })
  })
})
