import { describe, expect, it } from 'vitest'
import { register } from '../../src/core/index.ts'
import type { Hand } from '../../src/core/index.ts'
import { table } from '../kit.ts'
import { everyday } from './fixtures/everyday.ts'
import { customer, regular, ribbon, trick } from './fixtures/probe.ts'

register(everyday)
trick('plus', { type: 'PRICE', n: { add: 10 }, play(t) { t.add('add') } })
trick('plusOnce', { type: 'PRICE', once: true, n: { add: 10 }, play(t) { t.add('add') } })
trick('twoBeads', { beads: 2, play() {} })
trick('allBeads', { beads: 'string', play() {} })
trick('choice', { choose: { of: 2 }, n: { closer: 1 }, play(t) { if (t.pick[0] === 0) t.back(1); else t.closer('closer') } })
trick('throwTwo', { choose: { hand: 2 }, play(t) { for (const uid of t.pick) t.move(uid, 'discard') } })
trick('copyOne', { quick: true, choose: { hand: 1, min: 1 }, play(t) { if (t.pick[0] !== undefined) t.copy(t.pick[0], 'hand') } })
trick('fast', { quick: true, play(t) { t.quick() } })
trick('lookThree', { quick: true, play(t) { t.look(3) } })
trick('holdOn', { n: { closer: 1 }, play(t) { t.stay() } })
trick('counts', { type: 'PRICE', n: { add: { each: 10, per: (t) => t.onString.length } }, play(t) { t.add('add') } })
trick('already', { type: 'PRICE', n: { add: { each: 10, per: (t) => t.played('already') - 1 } }, play(t) { t.add('add') } })
trick('grows', { type: 'PRICE', n: { add: { base: 20, grow: 30 } }, play(t) { t.add('add') } })
trick('lasting', { play(t) { t.stays() }, rule: { bead(h) { h.add(1) } } })
trick('onString', { quick: true, play(t) { t.stays('string') }, rule: { bead(h) { h.add(1) } } })

describe('2 Playing a trick', () => {
  it('2.1 it counts as played, on this string and with this customer, and joins the history', () => {
    const t = table({ hand: ['silly', 'tea'] }).play('silly').play('tea')
    expect(t.s.all.played).toBe(2)
    expect(t.s.on.played).toBe(2)
    expect(t.s.history.map((p) => p.types)).toEqual([['PRICE'], ['CHARM']])
  })

  it('2.1 “for each trick on this string” includes itself, “already played” does not', () => {
    const t = table({ hand: ['nod', 'counts', 'already', 'already'] }).play('nod').play('counts')
    expect(t.gain).toBe(20)
    expect(t.play('already').gain).toBe(0)
    expect(t.play('already').gain).toBe(10)
  })

  it('2.2 a rule may strike it down: it counts and takes its bead, but does nothing', () => {
    customer('judge', { beforeTrick(h, p) { if (h.s.all.played === 2) p.struck = h.by } })
    const t = table({ cust: 'judge', hand: ['silly', 'silly'] }).play('silly').play('silly')
    expect(t.gain).toBe(0)
    expect(t.s.bead).toBe(2)
    expect(t.s.all.played).toBe(2)
    expect(t.saw({ e: 'struck', id: 'silly', by: 'cust:judge' })).toBe(true)
  })

  it('2.2 a rule may hold it back for later', () => {
    customer('envoy', { beforeTrick(h, p) { h.release(); p.held = h.by } }, { moves: [{ sign: 'release', do(h) { h.release() } }] })
    const t = table({ cust: 'envoy', hand: ['silly', 'plus', 'nod'] }).play('silly')
    expect(t.gain).toBe(0)
    expect(t.saw({ e: 'held', id: 'silly' })).toBe(true)
    expect(t.play('plus').gain).toBe(60)
    expect(t.tile).toBe(2)
    t.play('nod')
    expect(t.gain).toBe(10)
    expect(t.saw({ e: 'move', sign: 'release' })).toBe(true)
  })

  it('2.3 everything that says “one more time” adds up', () => {
    customer('twins', { times(_, p) { p.times++ } })
    regular('second', { times(h, p) { if (h.s.all.played === 2) p.times++ } })
    const t = table({ cust: 'twins', stools: ['second'], hand: ['loss', 'plus+gold'], coins: 100 }).play('loss')
    expect(t.s.marks.more).toEqual([{ type: 'PRICE', n: 1 }, { type: 'PRICE', n: 1 }])
    t.play('plus')
    // 1, and twins, second trick, gold ribbon, two losses
    expect(t.all('happen')).toHaveLength(6)
  })

  it('2.3 a mark waits for the first trick that fits and is used up by it, even if that is struck down', () => {
    customer('nay', { beforeTrick(h, p) { if (p.card.id === 'plus' && h.played('plus') === 1) p.struck = h.by } })
    const t = table({ cust: 'nay', hand: ['loss', 'tea', 'plus', 'plus'] }).play('loss').play('tea')
    expect(t.s.marks.more).toHaveLength(1)
    t.play('plus')
    expect(t.s.marks.more).toHaveLength(0)
    expect(t.play('plus').all('happen')).toHaveLength(1)
  })

  it('2.4 each time the text from left to right, then the ribbon', () => {
    const t = table({ hand: ['silly+black'] }).play('silly')
    expect(t.story.filter((e) => ['play', 'happen', 'price', 'walk'].includes(e))).toEqual(['play', 'happen', 'price', 'walk', 'walk'])
    expect(t.all('walk').map((w) => [w.from, w.to, w.by])).toEqual([[0, 2, 'trick:silly'], [2, 3, 'ribbon:black']])
  })

  it('2.4 once they are out of the door the rest does not happen', () => {
    trick('stormy', { play(t) { t.back(9); t.add(100) } })
    const t = table({ hand: ['stormy'], tile: 2 }).play('stormy')
    expect(t.phase).toBe('last')
    expect(t.all('price')).toHaveLength(0)
    expect(t.s.bead).toBe(0)
  })

  it('2.5 `afterTrick` once, however often it happens', () => {
    let n = 0
    customer('counter', { times(_, p) { p.times = 3 }, afterTrick() { n++ } })
    table({ cust: 'counter', hand: ['nod'] }).play('nod')
    expect(n).toBe(1)
  })

  it('2.6 to the discard; Once and junk are gone, junk of the deck for good', () => {
    const t = table({ hand: ['nod', 'plusOnce', 'doubt'] }).play('nod').play('plusOnce').play('doubt')
    expect(t.discard).toEqual(['nod'])
    expect(t.gone).toEqual(['plusOnce', 'doubt'])
    expect(t.run.deck.map((card) => card.id)).toContain('plusOnce')
    expect(t.run.deck.map((card) => card.id)).not.toContain('doubt')
  })

  it('2.7 the hand is filled, the new trick takes the place of the old one', () => {
    const t = table({ hand: ['silly', 'nod', 'tea', 'sit', 'plus'], pile: ['walk', 'go'] }).play('tea')
    expect(t.hand).toEqual(['silly', 'nod', 'walk', 'sit', 'plus'])
    expect(t.saw({ e: 'draw', id: 'walk', at: 2 })).toBe(true)
  })

  it('2.7 an empty pile is filled from the discard first, the trick just played included', () => {
    const t = table({ hand: ['silly', 'nod', 'nod', 'nod', 'nod'], pile: [] }).play('silly')
    expect(t.saw({ e: 'shuffle', n: 1 })).toBe(true)
    expect(t.hand).toEqual(['silly', 'nod', 'nod', 'nod', 'nod'])
  })

  it('2.7 a hand with more tricks than `HAND` is not filled', () => {
    const t = table({ hand: ['nod', 'nod', 'nod', 'nod', 'nod', 'nod', 'silly'], pile: ['tea'] }).play('silly')
    expect(t.hand).toEqual(Array(6).fill('nod'))
  })

  it('2.8 one bead falls, or as many as it says, none if it is Quick', () => {
    const t = table({ hand: ['nod', 'stitch', 'nod+red', 'twoBeads'] }).play('stitch').play('nod+red')
    expect(t.s.bead).toBe(0)
    expect(t.play('nod').all('bead')).toHaveLength(1)
    expect(t.play('twoBeads').all('bead')).toHaveLength(2)
    expect(t.s.string).toBe(1)
  })

  it('2.8 beads never fall into the next string', () => {
    const t = table({ hand: ['twoBeads', 'allBeads'], bead: 2 }).play('twoBeads')
    expect(t.all('bead')).toHaveLength(1)
    expect(t.s).toMatchObject({ string: 1, bead: 0 })
    expect(t.play('allBeads').all('bead')).toHaveLength(3)
  })

  describe('“your last trick happens again”', () => {
    it('one time, with its ribbon, no bead of its own, not counted as played', () => {
      const t = table({ hand: ['plus+black', 'again', 'loss'] }).play('loss').play('plus').play('again')
      expect(t.gain).toBe(8)
      expect(t.tile).toBe(3)
      expect(t.all('happen').map((e) => [e.id, e.by])).toEqual([['again', ''], ['plus', 'trick:again']])
      expect(t.all('bead')).toHaveLength(1)
      expect(t.s.all.played).toBe(3)
    })

    it('tricks that repeat are never the last trick themselves', () => {
      const t = table({ hand: ['plus', 'again', 'again'] }).play('plus').play('again').play('again')
      expect(t.gain).toBe(10)
    })

    it('“your last PRICE trick, without steps back”; tricks that happen without being played', () => {
      trick('uncle', { repeats: true, play(t) { t.repeat(t.last('PRICE'), { noBack: true }) } })
      const t = table({ hand: ['silly+black', 'tea', 'uncle'] }).play('silly').play('tea').play('uncle')
      expect(t).toMatchObject({ gain: 60, tile: 1 })
      trick('speech', { play(s) { for (const card of s.hand) s.happen(card.uid) } })
      const s = table({ hand: ['plus', 'speech', 'choice', 'plus'] }).play('speech')
      expect(s.all('happen').map((e) => e.id)).toEqual(['speech', 'plus', 'choice', 'plus'])
      expect(s).toMatchObject({ gain: 20, tile: 1, s: { all: { played: 1 } } })
    })

    it('nothing happens if there was none', () => {
      expect(table({ hand: ['again'] }).play('again').gain).toBe(0)
    })
  })

  describe('choices', () => {
    it('are made when the trick is played; happening again it uses the same', () => {
      const t = table({ hand: ['choice', 'again'], tile: 3 }).play('choice', 0)
      expect(t.tile).toBe(4)
      expect(t.play('again').tile).toBe(5)
    })

    it('if that is impossible, nothing', () => {
      const t = table({ hand: ['throwTwo', 'again', 'silly', 'tea', 'nod'] }).play('throwTwo', 'silly', 'tea')
      expect(t.discard).toEqual(['silly', 'tea', 'throwTwo'])
      expect(t.play('again').all('card').map((c) => c.id)).toEqual(['again'])
    })

    it('every one of them is legal, no other', () => {
      const t = table({ hand: ['throwTwo', 'silly', 'tea', 'nod'], pile: [] })
      expect(t.legal().filter((a) => a.a === 'play' && a.uid === 0)).toHaveLength(1 + 3 + 3)
      expect(() => t.act({ a: 'play', uid: 0, pick: [0] })).toThrow('illegal')
      expect(() => table({ hand: ['choice'] }).play('choice')).toThrow('illegal')
    })

    it('a trick that needs another one can be played alone', () => {
      const t = table({ hand: ['copyOne'], pile: [], discard: [] })
      expect(t.play('copyOne').s.cards).toHaveLength(1)
    })
  })

  describe('looking at the pile', () => {
    it('you take one before the hand is filled, the others stay where they are', () => {
      const t = table({ hand: ['nod', 'lookThree', 'nod', 'nod', 'nod'], pile: ['silly', 'tea', 'sit', 'go'] }).play('lookThree')
      expect(t.phase).toBe('look')
      expect(t.legal()).toHaveLength(3)
      t.take('tea')
      expect(t.hand).toEqual(['nod', 'tea', 'nod', 'nod', 'nod'])
      expect(t.pile).toEqual(['silly', 'sit', 'go'])
      expect(t.discard).toEqual(['lookThree'])
    })

    it('happening twice, you look twice', () => {
      const t = table({ hand: ['lookThree+gold'] }).play('lookThree').take('nod')
      expect(t.phase).toBe('look')
      expect(t.take('nod').phase).toBe('talk')
    })

    it('with nothing left to look at, nothing', () => {
      expect(table({ hand: ['lookThree'], pile: [] }).play('lookThree').phase).toBe('talk')
    })
  })

  describe('marks', () => {
    it('numbers add up, “skip” does not', () => {
      const t = table({ hand: ['loss', 'loss', 'sit', 'sit', 'plus'], strings: [6, 1, 1] }).play('loss').play('loss').play('sit').play('sit')
      expect(t.s.marks.skip).toBe(true)
      expect(t.play('plus').all('happen')).toHaveLength(3)
      const w = table({ cust: 'looker', hand: ['sit', 'sit', 'nod', 'nod'], strings: [2, 1, 1] }).play('sit').play('sit')
      expect(w.saw({ e: 'skipped', by: 'skip' })).toBe(true)
      expect(w.play('nod').saw({ e: 'move' })).toBe(true)
    })

    it('“your next trick is Quick” counts for the next one only', () => {
      const t = table({ hand: ['fast', 'nod', 'nod'] }).play('fast').play('nod')
      expect(t.s.bead).toBe(0)
      expect(t.play('nod').s.bead).toBe(1)
    })
  })

  it('“on this string” ends after the move at the end of that string', () => {
    const t = table({ hand: ['onString', 'nod', 'nod', 'nod', 'nod'], strings: [2, 3] }).play('onString').play('nod')
    expect(t.gain).toBe(1)
    expect(t.play('nod').gain).toBe(1)
    expect(t.play('nod').gain).toBe(0)
  })

  it('“cannot leave on this string” still holds during the move of that string', () => {
    const t = table({ cust: 'looker', hand: ['holdOn', 'nod'], tile: 5, strings: [1, 3] }).play('holdOn')
    expect(t.saw({ e: 'blocked', by: 'stay' })).toBe(true)
    expect(t.tile).toBe(5)
    expect(t.play('nod').phase).toBe('last')
  })

  it('“with this customer” stays until the haggle ends, and two of them count twice', () => {
    const t = table({ hand: ['lasting', 'lasting', 'nod'], strings: [2, 3] }).play('lasting').play('lasting').play('nod')
    expect(t.gain).toBe(2)
  })

  it('a trick that has grown is back to its first value once played', () => {
    const t = table({ hand: ['grows', 'nod', 'again'], strings: [1, 9] }).play('nod')
    expect(t.printed('grows')).toBe(50)
    expect(t.play('grows').gain).toBe(50)
    expect(t.play('again').gain).toBe(20)
  })
})

it('ribbons may bring a trick back to the hand', () => {
  ribbon('blue', { rule: { afterTrick(h: Hand) { if (h.first) h.move(h.card.uid, 'hand') } } })
  const t = table({ hand: ['plus+blue', 'nod', 'nod', 'nod', 'nod'] }).play('plus')
  expect(t.hand).toEqual(['plus', 'nod', 'nod', 'nod', 'nod'])
  expect(t.play('plus').discard).toEqual(['plus'])
})
