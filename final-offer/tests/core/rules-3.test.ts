import { describe, expect, it } from 'vitest'
import { register, trickDef } from '../../src/core/index.ts'
import type { Rule } from '../../src/core/index.ts'
import { table } from '../kit.ts'
import { everyday } from './fixtures/everyday.ts'
import { customer, regular, ribbon, trick } from './fixtures/probe.ts'

register(everyday)
trick('plus', { type: 'PRICE', n: { add: 40 }, play(t) { t.add('add') } })
trick('times', { n: { x: 1.4 }, play(t) { t.mul('x') } })
trick('fall', { n: { x: 0.5 }, play(t) { t.mul('x') } })
trick('fallTwice', { n: { x: 0.8 }, play(t) { t.mul('x'); t.mul('x') } })
trick('setTo', { play(t) { t.set(200) } })
trick('half', { play(t) { t.repeat(t.last(), { strength: 0.5 }) }, repeats: true })
trick('mixed', { type: 'PRICE', n: { add: 40, x: 1.4, back: 3, glasses: 3 }, play(t) { t.add('add'); t.mul('x'); t.back('back'); t.glasses('glasses') } })
trick('each', { play(t) { for (let i = 0; i < t.s.onlookers; i++) t.mul(1.08) } })
trick('share', { play(t) { t.mul(1 + 0.05 * t.s.onlookers) } })
trick('two', { type: 'PRICE', n: { add: 40 }, play(t) { t.add('add'); t.add('add') } })

describe('3 Coins and multipliers', () => {
  it('“+40” adds 40 × 2.5 a day × everything so far, exactly what is printed', () => {
    const t = table({ hand: ['plus'], day: 2, mult: 3 })
    expect(t.printed('plus')).toBe(40 * 6.25 * 3)
    expect(t.play('plus').gain).toBe(750)
    expect(t.s.mult).toBe(3)
  })

  it('shares are added together, then halves, then flat bonuses such as onlookers', () => {
    regular('more', { coin(_, c) { c.share += 0.25 } })
    const t = table({ hand: ['plus'], stools: ['half', 'more'], onlookers: 2, cust: 'half' })
    // 40 × (1 + 0.5 + 0.25) × 0.5 + 10
    expect(t.play('plus').gain).toBe(45)
    expect(table({ hand: ['plus'], stools: ['half'], cust: 'half' }).play('plus').gain).toBe(30)
  })

  it('“×1.4” and “−20%” change the multiplier, and with it every later coin number', () => {
    const t = table({ hand: ['times', 'plus', 'loss'] }).play('times')
    expect(t.price).toBe(140)
    expect(t.s.coins).toBe(100)
    expect(t.play('plus').gain).toBe(56)
  })

  it('“+5% for each onlooker” is one multiplication, “×1.08 each” is one per onlooker', () => {
    expect(table({ hand: ['share'], onlookers: 4 }).play('share').price).toBe(120)
    const t = table({ hand: ['each'], onlookers: 4 }).play('each')
    expect(t.all('price')).toHaveLength(4)
    expect(t.price).toBe(Math.round(100 * 1.08 ** 4))
  })

  it('onlookers join a PRICE trick once each time it happens, with its first coin number', () => {
    expect(table({ hand: ['two'], onlookers: 3 }).play('two').gain).toBe(95)
    expect(table({ hand: ['times'], onlookers: 3 }).play('times').gain).toBe(40)
    expect(table({ hand: ['tea'], onlookers: 3 }).play('tea').gain).toBe(15)
  })

  it('every effect that lowers the price counts as one fall', () => {
    const t = table({ hand: ['fallTwice', 'plus'] }).play('fallTwice').play('plus')
    expect(t.s.all.falls).toBe(2)
  })

  it('“whenever the price falls” answers each of them', () => {
    customer('broken', { fell(h, from, to) { h.add((from - to) * 3) } })
    expect(table({ cust: 'broken', hand: ['fall'] }).play('fall').price).toBe(125)
  })

  it('in a handshake the price never falls', () => {
    regular('grumble', { hold(h) { h.mul(0.5) } })
    const t = table({ hand: ['nod', 'nod'], pile: [], stools: ['grumble'] }).play('nod').takeHand()
    expect(t.price).toBe(110)
  })

  it('half strength: coins halved, ×1.4 becomes ×1.2, steps and things halved and rounded up', () => {
    const t = table({ hand: ['mixed', 'half'] }).play('mixed')
    expect(t.price).toBe(196)
    expect(t.tile).toBe(3)
    const { coins, mult } = t.s
    t.run.haggle!.glasses = 0
    t.play('half')
    expect(t.s.coins).toBe(coins + 20)
    expect(t.s.mult).toBeCloseTo(mult * 1.2)
    expect(t.tile).toBe(5)
    expect(t.s.glasses).toBe(2)
  })

  it('double strength: coins and steps doubled, ×1.4 becomes ×1.8', () => {
    ribbon('thread', { strength: 2 })
    trick('strong', { type: 'PRICE', n: { add: 40, x: 1.4, back: 2, glasses: 3 }, play(t) { t.add('add'); t.mul('x'); t.back('back'); t.glasses('glasses') } })
    const t = table({ hand: ['strong+thread'] }).play('strong')
    expect(t.s.coins).toBe(180)
    expect(t.tile).toBe(4)
    expect(t.s.mult).toBeCloseTo(1.8)
    expect(t.s.glasses).toBe(6)
  })

  it('a price that is set is reached by changing coins; the multiplier stays', () => {
    const t = table({ hand: ['setTo'], mult: 4 }).play('setTo')
    expect(t.price).toBe(200)
    expect(t.s).toMatchObject({ coins: 50, mult: 4 })
    expect(t.saw({ e: 'price', from: 400, to: 200, kind: 'set' })).toBe(true)
  })

  it('a ceiling caps whatever would go past it, and can be lifted', () => {
    const ceiling: Rule = { setup(h) { h.cap(150) }, bead(h, n) { if (n === 2) h.cap(300) } }
    customer('carat', ceiling)
    const t = table({ cust: 'carat', hand: ['plus', 'plus', 'plus'], coins: 100 }).play('plus').play('plus')
    expect(t.price).toBe(150)
    expect(t.play('plus').price).toBe(190)
  })

  it('a price event carries the values before and after, how it was changed, and by whom', () => {
    const t = table({ hand: ['times'], stools: ['phone'], tile: 4 }).play('times')
    expect(t.all('price')).toEqual([{ e: 'price', from: 100, to: 140, kind: 'mul', x: 1.4, by: 'trick:times' }])
  })

  it('no number is too large', () => {
    const t = table({ hand: ['times', 'plus'], coins: 1e299, mult: 1e200 }).play('times').play('plus')
    expect(t.price).toBe(1e300)
    expect(Number.isFinite(t.s.coins) && Number.isFinite(t.s.mult)).toBe(true)
  })
})

it('tells who asks for a number that a trick does not have', () => {
  trick('typo', { play(t) { t.add('ad') } })
  expect(() => table({ hand: ['typo'] }).play('typo')).toThrow('typo has no number "ad"')
  expect(() => trickDef('nothing')).toThrow('no trick "nothing"')
})
