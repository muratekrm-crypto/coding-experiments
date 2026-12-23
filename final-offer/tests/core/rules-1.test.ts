import { describe, expect, it } from 'vitest'
import { register, tune } from '../../src/core/index.ts'
import { table } from '../kit.ts'
import { everyday } from './fixtures/everyday.ts'
import { customer, goods, ribbon, season } from './fixtures/probe.ts'

register(everyday)

describe('1 Setting the table', () => {
  it('1.1 worth is Monday’s worth × 2.5 a day, then the rules that change it, rounded', () => {
    expect(table({ day: 0 }).s.worth).toBe(100)
    expect(table({ day: 2 }).s.worth).toBe(625)
    goods('better', { setup(h) { h.worth(1.25) } }, { worth: 90 })
    expect(table({ goods: 'better', day: 1 }).s.worth).toBe(Math.round(90 * 2.5 * 1.25))
  })

  it('1.2 the price is coins × mult, rounded, never below 1, and starts at the worth', () => {
    expect(table().price).toBe(100)
    expect(table().s).toMatchObject({ coins: 100, mult: 1 })
    expect(table({ coins: 101, mult: 1.5 }).price).toBe(152)
    expect(table({ coins: 0.2, mult: 1 }).price).toBe(1)
  })

  it('1.3 the runner has a number on every tile but the counter', () => {
    const t = table()
    expect(t.numbers).toEqual([0, 1.2, 1.4, 1.7, 2, 2.5])
    expect(t.s.sill).toBe(5)
  })

  it('1.3 a rule may lengthen the runner: 3, then 4', () => {
    goods('longer', { setup(h) { h.lengthen(); h.lengthen() } })
    const t = table({ goods: 'longer' })
    expect(t.numbers).toEqual([0, 1.2, 1.4, 1.7, 2, 2.5, 3, 4])
    expect(t.s.sill).toBe(7)
  })

  it('1.3 a rule may change, move or take away numbers', () => {
    goods('scope', { setup(h) { h.runner((tiles) => { tiles[4]!.x += 0.5; tiles[1]!.here = false }) } })
    expect(table({ goods: 'scope' }).numbers).toEqual([0, 0, 1.4, 1.7, 2.5, 2.5])
    goods('roll', { start(h) { h.shift(1) } })
    expect(table({ goods: 'roll' }).numbers).toEqual([0, 2.5, 1.2, 1.4, 1.7, 2])
  })

  it('1.4 the rent depends on the day and on who comes first, second and third, and is known before', () => {
    expect(table({ day: 1, slot: 2 }).s.rent).toBe(tune.RENT[1]![2])
    const t = table()
    const { rent } = t.s
    t.run.day = 3
    expect(t.s.rent).toBe(rent)
  })

  it('1.5 the customer stands on their first tile and carries its number', () => {
    const t = table({ cust: 'looker' })
    expect(t.tile).toBe(3)
    expect(t.s.carried).toBe(3)
    expect(table().s.carried).toBe(0)
    expect(table({ cust: 'nobody', stools: ['shy'] }).tile).toBe(2)
  })

  it('1.5 they carry the best number they have passed that is still there', () => {
    const t = table({ hand: ['go', 'go', 'tea'], tile: 0 })
    t.play('go')
    expect(t.s.carried).toBe(3)
    expect(t.saw({ e: 'carried', from: 0, to: 3, x: 1.7 })).toBe(true)
    t.play('tea')
    expect(t.s.carried).toBe(3)
  })

  it('1.6 four strings of three beads, unless the customer or a rule says otherwise', () => {
    expect(table().s.strings).toEqual([3, 3, 3, 3])
    customer('six', {}, { strings: [6, 6] })
    expect(table({ cust: 'six' }).s.strings).toEqual([6, 6])
    goods('beadier', { setup(h) { h.s.strings[0]!++ } })
    expect(table({ goods: 'beadier' }).s.strings).toEqual([4, 3, 3, 3])
  })

  it('1.7 five tricks from a shuffled deck, with a PRICE and a CHARM trick among them', () => {
    for (let seed = 0; seed < 50; seed++) {
      const t = table({ seed, pile: [...Array<string>(14).fill('nod'), 'silly', 'tea'] })
      const start = t.run
      const again = table({ seed, pile: [...Array<string>(14).fill('nod'), 'silly', 'tea'] })
      expect(start).toEqual(again.run)
      const drawn = t.all('draw').map((e) => e.id)
      expect(drawn).toHaveLength(5)
      expect(drawn).toContain('silly')
      expect(drawn).toContain('tea')
    }
  })

  it('1.7 a deck without PRICE or CHARM tricks is dealt as it is', () => {
    expect(table().all('draw')).toHaveLength(5)
  })

  it('1.7 Slip-Knot tricks come first', () => {
    ribbon('knot', { first: true })
    for (let seed = 0; seed < 20; seed++) {
      const t = table({ seed, pile: [...Array<string>(12).fill('silly'), 'nod+knot', 'tea+knot'] })
      expect(new Set(t.all('draw').slice(0, 2).map((e) => e.id))).toEqual(new Set(['nod', 'tea']))
    }
  })

  it('1.8 `start` of every rule in the order of section 9, then `stringStart`', () => {
    const order: string[] = []
    const says = (who: string) => ({ start() { order.push(`${who} start`) }, stringStart() { order.push(`${who} string`) } })
    customer('says', says('customer'))
    goods('says', says('goods'))
    season('says', says('season'))
    table({ cust: 'says', goods: 'says', seasons: ['says'] })
    expect(order).toEqual(['customer start', 'goods start', 'season start', 'customer string', 'goods string', 'season string'])
  })
})
