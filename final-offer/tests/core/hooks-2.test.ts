import { describe, expect, it } from 'vitest'
import { back, closer, moveInfo, openPile, preview, register, shakeOdds } from '../../src/core/index.ts'
import type { Hand } from '../../src/core/index.ts'
import { table } from '../kit.ts'
import { everyday } from './fixtures/everyday.ts'
import { customer, goods, regular, season, trick } from './fixtures/probe.ts'

/** Hooks and operations that a few strange lines of content.md asked for. */
register(everyday)
trick('call', { type: 'CHARM', quick: true, play(t) { t.home() } })
trick('throwOut', { quick: true, play(t) { t.out() } })

describe('goes: they are sent somewhere', () => {
  it('a rule may have them stay, or go elsewhere; for tricks, home, a tile, the door', () => {
    customer('stubborn', { goes(h, g) { if (g.why === 'trick') g.to = h.tile } })
    const t = table({ cust: 'stubborn', hand: ['call', 'walk', 'throwOut'], tile: 2 })
    expect(t.play('call').tile).toBe(2)
    expect(t.play('walk').tile).toBe(2)
    expect(t.play('throwOut').phase).toBe('talk')
    regular('detour', { goes(_, g) { if (g.to === 3) g.to = 1 } })
    expect(table({ hand: ['walk'], stools: ['detour'], tile: 2 }).play('walk').tile).toBe(1)
  })
})

describe('again: this trick happens so many more times', () => {
  it('in the same way, with the same choice and its ribbon', () => {
    trick('stutter', { type: 'PRICE', choose: { of: 2 }, play(t) {
      t.add(t.pick[0] ? 10 : 1)
      if (t.s.onlookers) { t.onlookers(-1); t.again(2) }
    } })
    expect(table({ hand: ['stutter'] }).play('stutter', 1).gain).toBe(10)
    const t = table({ hand: ['stutter+black'], onlookers: 1, tile: 1 }).play('stutter', 1)
    expect(t.gain).toBe(15 + 10 + 10)
    expect(t.tile).toBe(4)
    expect(t.all('happen')).toHaveLength(3)
  })
})

describe('when and then: a number that is another one', () => {
  it('as long as something is true', () => {
    trick('either', { type: 'PRICE', quick: true, n: { add: { base: 40, when: (t) => t.tile >= 4, then: 120 } }, play(t) { t.add('add') } })
    expect(table({ hand: ['either'], tile: 3 }).play('either').gain).toBe(40)
    expect(table({ hand: ['either'], tile: 4 }).play('either').gain).toBe(120)
  })
})

describe('sees: tricks of the pile that lie open', () => {
  it('the next ones, the next one first; nothing if nobody has the eye for it', () => {
    regular('eyes', { sees: () => 2 })
    const t = table({ stools: ['eyes'], hand: ['nod'], pile: ['silly', 'tea', 'nod'] })
    expect(openPile(t.run).map((uid) => t.s.cards[uid]!.id)).toEqual(['silly', 'tea'])
    expect(openPile(table({ hand: ['nod'] }).run)).toEqual([])
  })
})

describe('wouldBe: what a trick would do', () => {
  it('is tried on a copy', () => {
    const seen: object[] = []
    customer('wary', { beforeTrick(h, p) { seen.push(h.wouldBe(p.card.uid)) } }, { moves: [closer(1)] })
    const t = table({ cust: 'wary', hand: ['silly', 'friend', 'walk'], tile: 4 }).play('silly')
    expect(seen[0]).toEqual({ price: 160, tile: 5, out: true })
    expect(t.phase).toBe('last')
    expect(t.all('price')).toHaveLength(1)
  })
})

describe('strings', () => {
  it('lastString: those after this one are taken away', () => {
    customer('short', {}, { moves: [{ sign: 'rest', do(h) { if (h.s.string === 1) h.lastString() } }] })
    const t = table({ cust: 'short', hand: ['nod'], strings: [1, 1, 1, 1], tile: 5, passed: [] })
    t.s.tile = 1
    t.play('nod').play('nod')
    expect(t.all('beads')).toMatchObject([{ string: 3, from: 1, to: 0 }, { string: 2, from: 1, to: 0 }])
    expect(t.s.strings).toEqual([1, 1])
    expect(t.saw({ e: 'reach' })).toBe(true)
  })
})

describe('shuffleNumbers', () => {
  it('deals the numbers out anew, and no forecast shows the new order', () => {
    customer('mixer', {}, { moves: [{ sign: 'shuffle', do(h) { h.shuffleNumbers() } }] })
    const t = table({ cust: 'mixer', hand: ['nod'], strings: [1, 3], tile: 3 })
    expect(preview(t.run, { a: 'play', uid: t.s.hand[0]! }).unsure).toBe(true)
    expect(moveInfo(t.run)[0]).toMatchObject({ sign: 'shuffle', to: -1 })
    t.play('nod')
    expect(t.numbers[0]).toBe(0)
    expect(t.numbers.toSorted()).toEqual([0, 1.2, 1.4, 1.7, 2, 2.5])
    expect(t.numbers).not.toEqual([0, 1.2, 1.4, 1.7, 2, 2.5])
    expect(t.s.carried).toBe(t.numbers.indexOf(Math.max(...t.s.runner.map((tile) => (tile.passed ? tile.x : 0)))))
  })
})

describe('habit: a customer with somebody else’s habit as well', () => {
  it('its rule and its move, right after their own, both announced', () => {
    season('borrow', { setup(h) { if (h.s.cust === 'nobody2') h.habit('critic') } })
    customer('nobody2', {}, { moves: [back(1)], shows: 2 })
    const t = table({ cust: 'nobody2', seasons: ['borrow'], hand: ['tea', 'nod', 'nod'], tile: 3, strings: [1, 3, 3, 3] })
    expect(moveInfo(t.run).map((m) => [m.by, m.string, m.sign, m.to])).toEqual([
      ['cust:nobody2', 0, 'back', 4], ['cust:critic', 0, 'closer', 3], ['cust:nobody2', 1, 'back', 4],
    ])
    t.play('nod')
    expect(t.all('move')).toMatchObject([{ by: 'cust:nobody2', sign: 'back' }, { by: 'cust:critic', sign: 'closer' }])
    expect(t.tile).toBe(3)
  })

  it('one skip skips both, and the soft spot is still their own', () => {
    customer('giver', { afterTrick(h) { h.soft() } })
    season('borrow2', { setup(h) { h.habit('giver') } })
    const t = table({ seasons: ['borrow2'], hand: ['nod'], strings: [1, 3], marks: { skip: true } })
    t.s.soft.goal = 1
    t.play('nod')
    expect(t.all('move')).toHaveLength(0)
    expect(t.s.soft.now).toBe(0)
  })
})

describe('what somebody else’s trick asks for', () => {
  const parrot = (id: string) => customer(id, {}, { moves: [{ sign: 'again', do(h: Hand) { h.repeat(h.last()) } }] })
  trick('cups', { play(t) { t.look(3) } })
  trick('grabs', { play(t) { t.go(2); t.grab() } })

  it('a look is open at once, takes no bead and does not wait for the next trick', () => {
    parrot('echo')
    const t = table({ cust: 'echo', hand: ['cups', 'nod'], strings: [1, 3], pile: ['silly', 'tea', 'nod', 'sit', 'walk', 'nod'] })
    t.play('cups')
    t.take('tea')
    expect(t.phase).toBe('look')
    expect(t.s.string).toBe(1)
    t.take('nod')
    expect(t.phase).toBe('talk')
    expect(t.s.bead).toBe(0)
    expect(t.play('nod').s.bead).toBe(1)
  })

  it('their hand is taken at once', () => {
    parrot('echo2')
    const t = table({ cust: 'echo2', hand: ['grabs', 'nod', 'nod'], strings: [1, 1, 3], tile: 1, reach: 1 }).play('grabs')
    // Out of reach the first time, and the second time when the parrot says it.
    expect([t.phase, t.tile]).toEqual(['talk', 2])
    t.s.reach = 2
    t.swallow('nod').swallow('nod')
    expect(t.saw({ e: 'move', string: 1 })).toBe(true)
    expect(t.saw({ e: 'reach' })).toBe(true)
  })
})

describe('customers made of two', () => {
  it('whoever has waited on the doorstep leaves, even if the other one is moved next', () => {
    customer('pair', { afterTrick(h) { h.turn() } }, { two: { at: 0, home: 'both', hand: 'both' }, moves: [closer(1)] })
    const t = table({ cust: 'pair', hand: ['nod', 'nod'], tile: 5 })
    t.play('nod')
    expect(t.saw({ e: 'leave', from: 5, why: 'beads' })).toBe(true)
    const held = table({ cust: 'pair', hand: ['nod', 'nod'], tile: 5, glasses: 1 }).play('nod')
    expect(held.phase).toBe('talk')
    expect([held.tile, held.s.other]).toEqual([0, 5])
  })
})

describe('dice when the hands meet', () => {
  it('are not in the odds, and the odds say so', () => {
    goods('locked', { hands(h) { h.mul([0.5, 1, 2, 4][h.dice(4)]!) } })
    const t = table({ goods: 'locked', hand: ['nod'], pile: ['nod', 'nod'], played: 1, glasses: 0, tile: 1, passed: [] })
    expect(shakeOdds(t.run)).toMatchObject({ unsure: true, breaks: 0, price: 105 })
    expect(preview(t.run, { a: 'hand' }).unsure).toBe(true)
  })
})

describe('one tile farther', () => {
  it('is never less than the number they bring, wherever the numbers have gone', () => {
    customer('swapped', { setup(h) { h.runner((tiles) => { tiles[2]!.x = 3; tiles[3]!.x = 0; tiles[3]!.here = false }) } })
    const t = table({ cust: 'swapped', hand: ['call'], tile: 2, marks: { farther: 1 } }).play('call')
    expect(t.price).toBe(300)
  })
})
