import { describe, expect, it } from 'vitest'
import { register } from '../../src/core/index.ts'
import { table } from '../kit.ts'
import { everyday } from './fixtures/everyday.ts'
import { customer, goods, regular, season, trick } from './fixtures/probe.ts'

register(everyday)
trick('stay', { play(t) { t.stay() } })
trick('wait', { type: 'PRICE', play(t) { t.wait() } })
trick('closer1', { play(t) { t.closer(1) } })
trick('back1', { play(t) { t.back(1) } })
trick('thereAndBack', { play(t) { t.closer(1); t.back(1) } })
trick('twoBeads', { beads: 2, play() {} })
trick('glass', { play(t) { t.glasses(1) } })
trick('moreBeads', { quick: true, play(t) { t.beads(2) } })
trick('fewerBeads', { quick: true, play(t) { t.beads(-9) } })
trick('oneMoreString', { quick: true, play(t) { t.string(3) } })
trick('silence', { beads: 'string', silent: true, play() {} })
trick('grows', { type: 'PRICE', n: { add: { base: 20, grow: 30 } }, play(t) { t.add('add') } })
customer('stepper')

describe('5 Beads and moves', () => {
  describe('5.1 nobody waits on a doorstep', () => {
    it('who stood there before the trick and has not moved leaves, before the bead falls', () => {
      const t = table({ hand: ['nod'], tile: 5 }).play('nod')
      expect(t.phase).toBe('last')
      expect(t.saw({ e: 'leave', from: 5, why: 'beads' })).toBe(true)
      expect(t.all('bead')).toHaveLength(0)
    })

    it('a trick that brings them away in time saves you', () => {
      expect(table({ hand: ['closer1'], tile: 5 }).play('closer1').phase).toBe('talk')
      expect(table({ hand: ['thereAndBack'], tile: 5 }).play('thereAndBack').phase).toBe('talk')
    })

    it('whoever has only just stepped there, by a trick or by their own move, waits for one more', () => {
      const t = table({ hand: ['back1', 'nod'], tile: 4 }).play('back1')
      expect(t).toMatchObject({ phase: 'talk', tile: 5 })
      expect(t.play('nod').phase).toBe('last')
      const m = table({ cust: 'stepper', hand: ['nod', 'closer1'], tile: 4, bead: 2 }).play('nod')
      expect(m).toMatchObject({ phase: 'talk', tile: 5 })
      expect(m.play('closer1')).toMatchObject({ phase: 'talk', tile: 4 })
    })

    it('Quick tricks and free swallows make nobody leave, other swallows do', () => {
      const t = table({ hand: ['stitch', 'nod', 'nod'], tile: 5 }).play('stitch').swallow('nod')
      expect(t).toMatchObject({ phase: 'talk', tile: 5 })
      expect(t.swallow('nod').phase).toBe('last')
    })

    it('a glass, “cannot leave” or a regular stops it; then the bead falls, and the question comes back', () => {
      const t = table({ hand: ['nod', 'stay', 'nod', 'nod'], tile: 5, glasses: 1, stools: ['looker'], strings: [9] }).play('nod')
      expect(t.saw({ e: 'blocked', by: 'glass' })).toBe(true)
      expect(t.s.bead).toBe(1)
      expect(t.play('stay').saw({ e: 'blocked', by: 'stay' })).toBe(true)
      t.s.marks.stay = false
      expect(t.play('nod').saw({ e: 'blocked', by: 'gift:looker' })).toBe(true)
      expect(t.s.bead).toBe(3)
      expect(t.play('nod').phase).toBe('last')
    })

    it('a trick with two beads asks once', () => {
      expect(table({ hand: ['twoBeads'], tile: 5, glasses: 1 }).play('twoBeads')).toMatchObject({ phase: 'talk' })
    })

    it('a trick may ask them to wait one more', () => {
      const t = table({ hand: ['wait', 'nod'], tile: 5 }).play('wait')
      expect(t.phase).toBe('talk')
      expect(t.play('nod').phase).toBe('last')
    })

    it('a rule may make another tile a doorstep too', () => {
      season('draught', { setup(h) { h.s.sill-- } })
      const t = table({ hand: ['back1', 'nod'], tile: 3, seasons: ['draught'] }).play('back1')
      expect(t.phase).toBe('talk')
      expect(t.play('nod').phase).toBe('last')
    })
  })

  describe('5.2 the last bead of a string', () => {
    it('`bead` happens, then the customer makes the announced move', () => {
      const t = table({ cust: 'looker', goods: 'clock', hand: ['nod'], tile: 1, bead: 2 })
      t.s.all.beads = 5
      t.play('nod')
      expect(t.price).toBe(108)
      expect(t.tile).toBe(2)
      expect(t.story.filter((e) => ['bead', 'price', 'move', 'walk', 'string'].includes(e))).toEqual(['bead', 'price', 'move', 'walk', 'string'])
    })

    it('a mark skips the move, once', () => {
      const t = table({ cust: 'stepper', hand: ['sit', 'nod'], strings: [1, 1, 3] }).play('sit')
      expect(t.saw({ e: 'skipped', string: 0, by: 'skip' })).toBe(true)
      expect(t.tile).toBe(0)
      expect(t.play('nod').tile).toBe(1)
    })

    it('a rule may strike the move down, and a mark comes first', () => {
      const t = table({ cust: 'stepper', stools: ['napper'], hand: ['sit', 'nod'], strings: [2, 1, 3] }).play('sit').play('nod')
      expect(t.saw({ e: 'skipped', by: 'skip' })).toBe(true)
      expect(table({ cust: 'stepper', stools: ['napper'], hand: ['nod'], strings: [1, 1] }).play('nod').saw({ e: 'skipped', by: 'gift:napper' })).toBe(true)
    })

    it('moves take turns', () => {
      const t = table({ cust: 'phone', hand: ['nod', 'nod', 'nod'], tile: 1, strings: [1, 1, 1, 3] })
      expect(t.play('nod').tile).toBe(4)
      expect(t.play('nod').tile).toBe(2)
      expect(t.play('nod').tile).toBe(5)
    })
  })

  it('5.3 “on this string” ends, tricks in the hand grow, the free swallow is back, the next string begins', () => {
    const begun: number[] = []
    goods('bell', { stringStart(h) { begun.push(h.s.string) } })
    const t = table({ goods: 'bell', hand: ['grows', 'nod', 'nod', 'nod'], strings: [2, 3] }).swallow('nod').play('nod').play('nod')
    expect(t.saw({ e: 'grow', id: 'grows', n: 1 })).toBe(true)
    expect(t.s.on.swallowed).toBe(0)
    expect(begun).toEqual([0, 1])
    expect(t.saw({ e: 'string', n: 1, beads: 3, last: true })).toBe(true)
  })

  describe('5.4 after the last string', () => {
    it('the hands meet if the customer is within reach', () => {
      const t = table({ cust: 'stepper', hand: ['nod'], tile: 1, strings: [1] }).play('nod')
      expect(t.saw({ e: 'reach', tile: 2 })).toBe(true)
    })

    it('otherwise they leave, whoever would like to stop them', () => {
      const t = table({ cust: 'stepper', hand: ['nod'], tile: 2, strings: [1], stools: ['looker'] }).play('nod')
      expect(t.saw({ e: 'leave', from: 3, why: 'end' })).toBe(true)
      expect(t.phase).toBe('last')
    })

    it('a rule may add another string at the very end', () => {
      goods('oneMore', { stringEnd(h) { if (h.s.string === 0) h.string(2) } })
      const t = table({ goods: 'oneMore', hand: ['nod'], strings: [1] }).play('nod')
      expect(t.s).toMatchObject({ string: 1, strings: [1, 2], phase: 'talk' })
    })
  })

  it('5.5 a customer may decide at the start of a string, by chance, what the move will be', () => {
    customer('cat', { stringStart(h) { h.mem.to = 1 + h.dice(5) } }, { moves: (h) => ({ sign: 'tile', n: h.mem.to, do: (c) => c.go(c.mem.to) }) })
    for (let seed = 0; seed < 5; seed++) {
      const t = table({ cust: 'cat', seed, hand: ['nod'], strings: [1, 1] })
      const { to } = t.s.actors[0]!.mem
      expect(t.play('nod').tile).toBe(to)
    }
  })

  describe('5.6 beads added to a string', () => {
    it('count for that string only', () => {
      const t = table({ hand: ['moreBeads'] }).play('moreBeads')
      expect(t.s.strings).toEqual([5, 3, 3, 3])
      expect(t.saw({ e: 'beads', string: 0, from: 3, to: 5 })).toBe(true)
    })

    it('a string is never shorter than the beads already fallen', () => {
      const t = table({ hand: ['fewerBeads'], bead: 1 }).play('fewerBeads')
      expect(t.s.strings[0]).toBe(1)
      expect(t.s.string).toBe(1)
    })

    it('there can be one more string', () => {
      expect(table({ hand: ['oneMoreString'] }).play('oneMoreString').s.strings).toEqual([3, 3, 3, 3, 3])
    })
  })
})

describe('6 Swallowing', () => {
  it('the trick goes to the discard, the hand is filled, the first on a string is free', () => {
    const t = table({ hand: ['silly', 'nod', 'nod', 'nod', 'nod'], pile: ['tea'] }).swallow('silly')
    expect(t.hand).toEqual(['tea', 'nod', 'nod', 'nod', 'nod'])
    expect(t.discard).toEqual(['silly'])
    expect(t.s.bead).toBe(0)
    expect(t.saw({ e: 'swallow', id: 'silly', free: true })).toBe(true)
    expect(t.s.all.played).toBe(0)
  })

  it('any other takes a silent bead: `silent` happens, then the bead falls', () => {
    const order: string[] = []
    regular('ear', { silent() { order.push('silent') }, bead() { order.push('bead') } })
    const t = table({ hand: ['nod', 'nod', 'nod'], stools: ['ear'] }).swallow('nod').swallow('nod')
    expect(order).toEqual(['silent', 'bead'])
    expect(t.s.all.silent).toBe(1)
    expect(t.saw({ e: 'bead', silent: true })).toBe(true)
  })

  it('a rule may allow more free ones', () => {
    const t = table({ hand: ['nod', 'nod', 'nod'], stools: ['auntie'] }).swallow('nod').swallow('nod')
    expect(t.s.bead).toBe(0)
    expect(t.swallow('nod').s.bead).toBe(1)
  })

  it('with nothing left in your hand you can only let beads pass in silence', () => {
    trick('gone', { once: true, play() {} })
    const t = table({ hand: ['gone'], pile: [], tile: 4, strings: [2] }).play('gone')
    expect(t.legal()).toEqual([{ a: 'wait' }])
    t.act({ a: 'wait' })
    expect(t.s.all.silent).toBe(1)
    expect(t.phase).toBe('last')
    expect(() => table({ hand: ['nod'] }).act({ a: 'wait' })).toThrow('illegal')
  })

  it('beads that a trick lets pass in silence are silent beads as well', () => {
    const t = table({ hand: ['silence'], bead: 1 }).play('silence')
    expect(t.s.all.silent).toBe(2)
    expect(t.s.string).toBe(1)
  })
})
