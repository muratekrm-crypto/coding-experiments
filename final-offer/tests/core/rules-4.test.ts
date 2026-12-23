import { describe, expect, it } from 'vitest'
import { register } from '../../src/core/index.ts'
import { table } from '../kit.ts'
import { everyday } from './fixtures/everyday.ts'
import { customer, goods, regular, trick } from './fixtures/probe.ts'

register(everyday)
for (const n of [1, 2, 3, 4, 5]) {
  trick(`back${n}`, { quick: true, play(t) { t.back(n) } })
  trick(`closer${n}`, { quick: true, play(t) { t.closer(n) } })
}
trick('home', { quick: true, play(t) { t.home() } })
trick('stay', { quick: true, play(t) { t.stay() } })
trick('farther', { quick: true, play(t) { t.farther() } })
trick('twice', { quick: true, play(t) { t.twice() } })
const quiet = ['nod', 'nod', 'nod']

describe('4 Walking', () => {
  it('4.1 rules change the steps', () => {
    goods('pillow', { steps(_, s) { if (s.dir === 1 && s.n >= 3) s.n-- } })
    expect(table({ goods: 'pillow', hand: ['back3', 'back2'] }).play('back3').play('back2').tile).toBe(4)
  })

  it('4.1 each full glass holds one step and is empty afterwards; the rest is walked in one go', () => {
    const t = table({ hand: ['back5', 'back1'], glasses: 2 }).play('back5')
    expect(t.tile).toBe(3)
    expect(t.s).toMatchObject({ glasses: 0, empties: 2 })
    expect(t.all('walk')).toHaveLength(1)
    expect(t.saw({ e: 'blocked', by: 'glass' })).toBe(true)
    const w = table({ hand: ['back1'], glasses: 3 }).play('back1')
    expect(w.tile).toBe(0)
    expect(w.s.glasses).toBe(2)
  })

  it('4.1 the carried number moves along if there is a better one on the way', () => {
    const t = table({ hand: ['back2', 'closer1', 'back1'] }).play('back2')
    expect(t.s.carried).toBe(2)
    expect(t.play('closer1').s.carried).toBe(2)
  })

  it('4.1 a step past the doorstep is leaving', () => {
    const t = table({ hand: ['back3'], tile: 4 }).play('back3')
    expect(t.phase).toBe('last')
    expect(t.all('walk').map((w) => [w.from, w.to])).toEqual([[4, 5]])
    expect(t.saw({ e: 'leave', from: 5, why: 'step' })).toBe(true)
  })

  it('4.1 what stops them, in order: cannot leave, their own habit, regulars', () => {
    customer('ghost', { leave: () => 0 })
    const t = table({ cust: 'ghost', stools: ['looker'], hand: ['stay', 'back5', 'back5', 'back5'], tile: 5 }).play('stay').play('back5')
    expect(t.saw({ e: 'blocked', by: 'stay' })).toBe(true)
    expect(t.tile).toBe(5)
    t.s.marks.stay = false
    t.play('back5')
    expect(t.saw({ e: 'blocked', by: 'cust:ghost' })).toBe(true)
    expect(t.tile).toBe(0)
    expect(t.saw({ e: 'home', tile: 5 })).toBe(true)
    expect(t.s.actors.find((a) => a.by === 'gift:looker')!.mem.used).toBeUndefined()
  })

  it('4.1 a regular stops them on the doorstep, once', () => {
    const t = table({ stools: ['looker'], hand: ['back5', 'back1'], tile: 3 }).play('back5')
    expect(t.saw({ e: 'blocked', tile: 5, by: 'gift:looker' })).toBe(true)
    expect(t.saw({ e: 'rule', by: 'gift:looker' })).toBe(true)
    expect(t.phase).toBe('talk')
    expect(t.play('back1').phase).toBe('last')
  })

  it('4.2 closer, at most to the counter; arriving there is a homecoming', () => {
    const t = table({ hand: ['closer5', 'closer1'], tile: 3 }).play('closer5')
    expect(t.tile).toBe(0)
    expect(t.price).toBe(170)
    expect(t.saw({ e: 'home', tile: 3, x: 1.7, from: 100, to: 170, n: 1 })).toBe(true)
    expect(t.play('closer1').all('home')).toHaveLength(0)
  })

  it('4.3 “they go to tile 3” is not changed by rules and not held by glasses', () => {
    regular('push', { steps(_, s) { s.n += 2 } })
    expect(table({ stools: ['push'], hand: ['walk'], glasses: 2 }).play('walk').s).toMatchObject({ tile: 3, glasses: 2 })
    expect(table({ hand: ['walk'], tile: 5 }).play('walk').tile).toBe(3)
    expect(table({ hand: ['walk'], tile: 3 }).play('walk').all('walk')).toHaveLength(0)
  })

  it('4.4 standing looks at where a walk ends, passing at every tile on the way', () => {
    const stood: number[] = []
    const passed: number[] = []
    customer('watch', { tile(_, tile) { stood.push(tile) }, pass(_, tile) { passed.push(tile) } })
    table({ cust: 'watch', hand: ['back4', 'closer2'] }).play('back4').play('closer2')
    expect(stood).toEqual([4, 2])
    expect(passed).toEqual([1, 2, 3, 4, 3, 2])
  })

  describe('4.5 homecoming', () => {
    it('first the extras, then the number, which is then gone; the hands are empty again', () => {
      const t = table({ hand: ['home', 'back2'], tile: 5, extras: 2 }).play('home')
      expect(t.price).toBe(Math.round(130 * 2.5))
      expect(t.numbers).toEqual([0, 1.2, 1.4, 1.7, 2, 0])
      expect(t.s.carried).toBe(0)
      expect(t.play('back2').s.carried).toBe(2)
    })

    it('extras are worth more on a later day', () => {
      expect(table({ day: 1, hand: ['home'], tile: 1, passed: [], extras: 2 }).play('home').price).toBe(250 + 75)
    })

    it('one tile farther takes the next tile, whether its number is there or not; past the doorstep ×3, ×4', () => {
      const t = table({ hand: ['farther', 'home'], tile: 3 })
      t.s.runner[4]!.here = false
      expect(t.play('farther').play('home').price).toBe(200)
      expect(t.numbers[3]).toBe(0)
      expect(table({ hand: ['farther', 'home'], tile: 5 }).play('farther').play('home').price).toBe(300)
      expect(table({ hand: ['farther', 'farther', 'home'], tile: 5 }).play('farther').play('farther').play('home').price).toBe(400)
    })

    it('twice, if something says so, and only once', () => {
      const t = table({ hand: ['twice', 'home', 'back2', 'home'], tile: 4 }).play('twice').play('home')
      expect(t.price).toBe(400)
      expect(t.play('back2').play('home').price).toBe(560)
    })

    it('rules may add to it, multiply it, or let it pay nothing', () => {
      goods('chess', { bring(h, b) { if (h.s.string === 0) b.nothing = true; else b.plus = 0.5 } })
      const t = table({ goods: 'chess', hand: ['home'], tile: 2 }).play('home')
      expect(t.price).toBe(100)
      expect(t.s.all.homes).toBe(1)
      expect(t.numbers[2]).toBe(1.4)
      expect(table({ goods: 'chess', hand: ['home'], tile: 2, string: 1 }).play('home').price).toBe(190)
      goods('lamps', { bring(_, b) { b.times = 2 } })
      expect(table({ goods: 'lamps', hand: ['home'], tile: 2 }).play('home').price).toBe(280)
    })

    it('with no number left to bring it counts, but multiplies by nothing, and uses up what waited for it', () => {
      const t = table({ hand: ['farther', 'home'], tile: 2 }).play('farther')
      t.s.runner[1]!.here = false
      t.s.runner[2]!.here = false
      t.s.carried = 0
      t.play('home')
      expect(t.price).toBe(100)
      expect(t.s.all.homes).toBe(1)
      expect(t.s.marks.farther).toBe(0)
      expect(t.saw({ e: 'home', tile: 0, x: 1 })).toBe(true)
    })

    it('then `home`, then the good carpet: every number is back and 1 higher, any number of times', () => {
      const t = table({ hand: ['home', ...quiet], tile: 1 })
      const only = (tile: number): void => t.s.runner.forEach((r, i) => { r.here = i === tile })
      only(1)
      t.play('home')
      expect(t.numbers).toEqual([0, 2.2, 2.4, 2.7, 3, 3.5])
      expect(t.saw({ e: 'carpet', n: 1, numbers: [0, 2.2, 2.4, 2.7, 3, 3.5] })).toBe(true)
      expect(t.story.indexOf('carpet')).toBeGreaterThan(t.story.indexOf('home'))
      const again = table({ hand: ['home'], tile: 1 })
      again.s.runner = t.s.runner.map((r, i) => ({ ...r, here: i === 1, passed: i === 1 }))
      again.s.carpets = 1
      again.s.carried = 1
      expect(again.play('home').numbers).toEqual([0, 3.2, 3.4, 3.7, 4, 4.5])
    })

    it('past the doorstep a good carpet is 1 higher too', () => {
      const t = table({ hand: ['farther', 'home'], tile: 5 })
      t.s.carpets = 1
      expect(t.play('farther').play('home').price).toBe(400)
    })
  })

  it('4.6 reversed walking turns tricks and gifts round, not moves and not leaving', () => {
    regular('shove', { silent(h) { h.back(1) } })
    const t = table({ cust: 'contra', hand: ['back1', 'closer1', 'closer5', ...quiet], tile: 3, stools: ['shove'] })
    t.s.actors[0]!.mem.turned = true
    expect(t.play('back1').tile).toBe(2)
    expect(t.play('closer1').tile).toBe(3)
    expect(t.play('closer5').phase).toBe('last')
    const w = table({ cust: 'contra', hand: ['nod', 'nod', 'nod'], tile: 3, stools: ['shove'] })
    w.s.actors[0]!.mem.turned = true
    expect(w.swallow('nod').swallow('nod').tile).toBe(2)
    const out = table({ cust: 'contra', hand: ['nod'], tile: 5 })
    out.s.actors[0]!.mem.turned = true
    expect(out.play('nod').phase).toBe('last')
  })

  it('4.7 customers made of two have two places; both must be home, both must be in reach', () => {
    customer('couple', { afterTrick(h) { h.turn() } }, { two: { at: 0, home: 'both', hand: 'both' } })
    const t = table({ cust: 'couple', hand: ['back3', 'back2', 'home', 'home'] }).play('back3')
    expect(t.s).toMatchObject({ tile: 0, other: 3, who: 1 })
    expect(t.may('hand')).toBe(false)
    t.play('back2').play('home')
    expect(t.s).toMatchObject({ tile: 2, other: 0, who: 1 })
    expect(t.all('home')).toHaveLength(0)
    expect(t.may('hand')).toBe(true)
    expect(t.play('home').saw({ e: 'home', tile: 3, x: 1.7 })).toBe(true)
  })

  it('4.7 whose hand you shake is part of their habit', () => {
    customer('duchess', {}, { two: { at: 3, home: 'first', hand: 'second' } })
    const t = table({ cust: 'duchess', hand: ['nod', 'back1', 'home'] }).play('nod')
    expect(t.may('hand')).toBe(false)
    t.play('back1')
    expect(t.play('home').all('home')).toHaveLength(1)
    t.s.other = 2
    expect(t.may('hand')).toBe(true)
  })
})
