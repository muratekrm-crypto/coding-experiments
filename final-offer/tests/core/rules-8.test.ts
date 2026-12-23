import { describe, expect, it } from 'vitest'
import { register, stake, tune } from '../../src/core/index.ts'
import { table } from '../kit.ts'
import { everyday } from './fixtures/everyday.ts'
import { customer, goods, regular, ribbon, trick } from './fixtures/probe.ts'

register(everyday)
trick('back9', { play(t) { t.back(9) } })
trick('charm', { type: 'CHARM', play(t) { t.closer(1) } })
trick('street', { quick: true, once: true, play(t) { t.stays() }, rule: { back: () => true } })
trick('outside', { play(t) { t.callPays(2); t.out() } })
trick('loop', { play(t) { t.add(1); t.happen(t.card.uid) } })

/** They have just walked out of the door. */
const gone = (setup: Parameters<typeof table>[0] = {}) => table({ hand: ['back9'], pile: ['charm', 'nod', 'nod', 'nod'], coins: 400, rent: 300, ...setup }).play('back9')
/** The grip has just broken, with the price you shook on at 400. */
const broken = (setup: Parameters<typeof table>[0] = {}) => table({ played: 1, pile: ['back9', 'back9', 'charm'], tile: 2, coins: 400, rent: 300, ...setup }).takeHand().stack('back9').shake()

describe('8 The last call, the sale', () => {
  it('8.1 through the door or after a broken grip; everything that is not gone is one pile', () => {
    const t = gone({ hand: ['back9', 'doubt', 'nod'] })
    expect(t.s.last).toMatchObject({ way: 'door', price: 400, flips: 0 })
    expect(t.s.pile).toHaveLength(7)
    expect(t.saw({ e: 'last', way: 'door', price: 400, half: 200, full: 1200, of: 7, hits: 1 })).toBe(true)
    expect(broken().s.last).toMatchObject({ way: 'grip', price: 400 })
    expect(broken().s.pile).toHaveLength(3)
  })

  it('8.2 half price only before the first flip, and it always works', () => {
    const t = gone()
    expect(t.legal()).toEqual([{ a: 'call', for: 'half' }, { a: 'call', for: 'full' }])
    t.half()
    expect(t.price).toBe(200)
    expect(t.s.result).toMatchObject({ way: 'half', price: 200 })
    expect(t.saw({ e: 'turn', price: 200 })).toBe(true)
    expect(broken().half().price).toBe(200)
    expect(() => gone().stack('nod').full().half()).toThrow('illegal')
  })

  it('8.3 a CHARM trick brings them back: ×3 through the door, ×1 after a broken grip', () => {
    const t = gone().stack('charm').full()
    expect(t.saw({ e: 'flip', id: 'charm', good: true })).toBe(true)
    expect(t.s.result).toMatchObject({ way: 'full', price: 1200 })
    expect(broken().stack('charm').full().price).toBe(400)
  })

  it('8.3 the trick does nothing but show its type; anything else and they keep walking', () => {
    const t = gone().stack('back9').full()
    expect(t.phase).toBe('last')
    expect(t.all('walk')).toHaveLength(0)
    ribbon('patchwork', { all: true })
    expect(gone({ pile: ['nod+patchwork'] }).stack('nod').full().phase).toBe('done')
  })

  it('8.3 rules may pay more for a shout, or for this last call altogether', () => {
    goods('door', { lastCall(h, way) { if (way === 'door') h.s.last!.full = 4 } })
    expect(gone({ goods: 'door' }).stack('charm').full().price).toBe(1600)
    const out = (): ReturnType<typeof table> => table({ hand: ['outside'], pile: ['charm'], coins: 400, stools: ['looker'] }).play('outside')
    expect(out().half().price).toBe(400)
    expect(out().stack('charm').full().price).toBe(2400)
  })

  it('8.4 after a miss: another flip for a favour, or let them go; flipped tricks do not return', () => {
    const t = gone({ favours: 3 }).stack('nod').full()
    expect(t.legal()).toEqual([{ a: 'letgo' }, { a: 'again' }])
    expect(t.s.pile).toHaveLength(4)
    t.stack('charm').act({ a: 'again' })
    expect(t.price).toBe(1200)
    expect(t.run.favours).toBeGreaterThanOrEqual(2)
    const poor = gone().stack('nod').full()
    expect(poor.legal()).toEqual([{ a: 'letgo' }])
    poor.act({ a: 'letgo' })
    expect(poor.s.result).toMatchObject({ way: 'lost', price: 0 })
    expect(poor.saw({ e: 'lost', price: 400 })).toBe(true)
  })

  it('8.4 with nothing left to flip only letting go remains', () => {
    const t = gone({ pile: [], favours: 9 }).full()
    expect(t.legal()).toEqual([{ a: 'letgo' }])
  })

  it('8.5 the first favour on a customer costs 1, every further one twice as much, whatever for', () => {
    const t = table({ favours: 7, hand: ['back9', 'silly'], pile: ['nod', 'nod', 'nod', 'nod', 'nod', 'nod'] })
    t.act({ a: 'again' })
    expect(t.run.favours).toBe(6)
    expect(t.hand).toEqual(['nod', 'nod', 'nod', 'nod', 'nod'])
    expect(t.discard).toEqual(['back9', 'silly'])
    expect(t.s.bead).toBe(0)
    t.act({ a: 'again' })
    expect(t.run.favours).toBe(4)
    t.act({ a: 'again' })
    expect(t.run.favours).toBe(0)
    expect(t.may('again')).toBe(false)
    expect(() => t.act({ a: 'again' })).toThrow('illegal')
  })

  it('8.5 a new hand and another flip are paid from the same series', () => {
    const t = table({ favours: 3, hand: ['nod', 'nod', 'nod', 'nod', 'nod'], pile: ['back9', 'nod', 'nod', 'nod', 'nod', 'nod', 'nod'] })
    t.act({ a: 'again' }).play('back9').stack('nod').full()
    expect(t.act({ a: 'again' }).run.favours).toBe(0)
  })

  it('8.6 `sold` rules change the price, then the landlord holds out his hand', () => {
    goods('round', { sold(h) { h.set(h.price * 2) } })
    const t = gone({ goods: 'round' }).half()
    expect(t.s.result!.price).toBe(400)
    expect(t.story.indexOf('landlord')).toBeGreaterThan(t.story.indexOf('sold'))
    expect(t.saw({ e: 'sold', price: 400, worth: 100, times: 4, way: 'half' })).toBe(true)
  })

  it('8.6 what is left of a customer is one line in the book', () => {
    const t = gone().half()
    expect(t.run.sales).toEqual([expect.objectContaining({ cust: 'nobody', goods: 'thing', day: 0, slot: 0, worth: 100, rent: 300, price: 200, way: 'half', played: 1 })])
  })

  describe('8.7 the soft spot', () => {
    const touched = (way: 'sold' | 'lost', stools: string[] = []): ReturnType<typeof table> => {
      const t = gone({ cust: 'looker', stools })
      t.s.soft.now = 2
      return way === 'sold' ? t.half() : t.stack('nod').full().act({ a: 'letgo' })
    }

    it('touched, and the sale made: the customer takes a stool', () => {
      const t = touched('sold')
      expect(t.run.stools).toEqual(['looker'])
      expect(t.saw({ e: 'seat', i: 0, cust: 'looker' })).toBe(true)
      expect(touched('lost').run.stools).toEqual([])
      expect(gone({ cust: 'looker' }).half().run.stools).toEqual([])
    })

    it('all stools taken: somebody gives up their place and leaves 2 favours, or you thank them for 1', () => {
      const t = touched('sold', ['napper', 'phone', 'half', 'critic'])
      expect(t.run.phase).toBe('seat')
      expect(t.legal()).toHaveLength(5)
      const { favours } = t.run
      t.act({ a: 'seat', i: 1 })
      expect(t.run.stools).toEqual(['napper', 'looker', 'half', 'critic'])
      expect(t.run.favours).toBe(favours + 2)
      expect(t.legal()).toEqual([{ a: 'go' }])
      const thanked = touched('sold', ['napper', 'phone', 'half', 'critic']).act({ a: 'thank' })
      expect(thanked.run.favours).toBe(1)
      expect(thanked.run.stools).toHaveLength(4)
    })
  })

  it('8.8 dizzy: 99 tricks within one action, and they buy at the price of that moment', () => {
    const t = table({ hand: ['loop'], tile: 5, coins: 100 }).play('loop')
    expect(t.all('happen')).toHaveLength(99)
    expect(t.saw({ e: 'dizzy' })).toBe(true)
    expect(t.s.result).toMatchObject({ way: 'dizzy', price: 199 })
    expect(t.all('reach')).toHaveLength(0)
  })

  it('a shout may bring them back into the haggle: they come home, and it goes on', () => {
    const t = table({ hand: ['street', 'back9', 'nod'], pile: ['charm', 'nod', 'nod', 'nod', 'nod', 'nod'], tile: 3, coins: 100 }).play('street').play('back9')
    expect(t.phase).toBe('last')
    t.stack('charm').full()
    expect(t).toMatchObject({ phase: 'talk', tile: 0, price: 250 })
    expect(t.hand).toHaveLength(5)
    expect(t.s).toMatchObject({ string: 0, bead: 0, last: null })
    expect(t.gone).toEqual(['street'])
  })

  it('… and at the end of the last string their hand is waiting', () => {
    const t = table({ hand: ['street', 'nod'], pile: ['charm', 'nod', 'nod', 'nod', 'nod', 'nod'], tile: 3, strings: [1] }).play('street').play('nod')
    expect(t.s.last!.way).toBe('door')
    t.stack('charm').full()
    expect(t.saw({ e: 'reach', tile: 0 })).toBe(true)
  })
})

describe('11 The landlord', () => {
  const sale = (price: number, setup: Parameters<typeof table>[0] = {}) => gone({ rent: 100, coins: price * 2, ...setup }).half()

  it.each([[100, 1], [199, 1], [200, 2], [399, 2], [400, 3], [1600, 5]])('11.2 at %i for a rent of 100 you get %i', (price, favours) => {
    const t = sale(price)
    expect(t.s.result).toMatchObject({ price, favours, biscuit: 0 })
    expect(t.run).toMatchObject({ favours, biscuits: 3 })
    expect(t.saw({ e: 'favours', from: 0, to: favours, by: 'landlord' })).toBe(true)
  })

  it('11.3 at least half the rent: half a biscuit, no favours', () => {
    expect(sale(50).run).toMatchObject({ favours: 0, biscuits: 2.5 })
    expect(sale(99).saw({ e: 'biscuits', from: 3, to: 2.5 })).toBe(true)
  })

  it('11.4 below half the rent, or no sale: a whole one', () => {
    expect(sale(49).run).toMatchObject({ favours: 0, biscuits: 2 })
    expect(gone().stack('nod').full().act({ a: 'letgo' }).run.biscuits).toBe(2)
  })

  it('11.5 he never eats more than is there; with nothing left the run is over', () => {
    const t = sale(10, { biscuits: 0.5 })
    expect(t.s.result!.biscuit).toBe(0.5)
    expect(t.run).toMatchObject({ biscuits: 0, phase: 'end', end: 'shop' })
    expect(t.legal()).toEqual([])
    expect(t.saw({ e: 'end', why: 'shop' })).toBe(true)
  })

  it('11.6 a sale below the rent is still a sale', () => {
    const t = gone({ cust: 'looker', rent: 1000 })
    t.s.soft.now = 2
    expect(t.half().run.stools).toEqual(['looker'])
    expect(t.run.sales).toHaveLength(1)
  })

  it('11.7 some customers bring no rent: no favours, no biscuit', () => {
    customer('cat', {}, { noRent: true })
    const t = table({ cust: 'cat', hand: ['back9'] }).play('back9').half()
    expect(t.s.rent).toBe(0)
    expect(t.run).toMatchObject({ favours: 0, biscuits: 3 })
    expect(t.all('landlord')).toHaveLength(0)
  })

  it('11.8 all sales are added up', () => {
    expect(sale(150).run.takings).toBe(150)
    expect(gone().stack('nod').full().act({ a: 'letgo' }).run.takings).toBe(0)
  })

  it('11.1 rules may change the rent', () => {
    regular('landlord', { rent: (rent) => rent * 0.9 })
    expect(table({ stools: ['landlord'] }).s.rent).toBe(Math.round(tune.RENT[0]![0]! * 0.9))
  })

  it('says beforehand what a price is worth here', () => {
    const t = table({ rent: 100, biscuits: 0.5 })
    expect([0, 49, 50, 100, 800].map((price) => stake(t.run, price))).toEqual([
      { favours: 0, biscuit: 0.5 }, { favours: 0, biscuit: 0.5 }, { favours: 0, biscuit: 0.5 }, { favours: 1, biscuit: 0 }, { favours: 4, biscuit: 0 },
    ])
  })
})
