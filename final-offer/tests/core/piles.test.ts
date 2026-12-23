import { describe, expect, it } from 'vitest'
import { register } from '../../src/core/index.ts'
import { table } from '../kit.ts'
import { everyday } from './fixtures/everyday.ts'
import { customer, goods, regular, trick } from './fixtures/probe.ts'

register(everyday)
trick('pour', { n: { glasses: 3 }, quick: true, play(t) { t.glasses('glasses') } })
trick('back1', { quick: true, play(t) { t.back(1) } })
trick('back2', { quick: true, play(t) { t.back(2) } })
trick('hot', { quick: true, play(t) { t.glasses(1); t.stays('string') }, rule: { glassStays: () => true } })
trick('refill', { quick: true, play(t) { t.refill() } })
trick('samovar', { quick: true, once: true, play(t) { t.stays() }, rule: { stringStart(h) { h.glasses(1) }, glass(h) { h.mul(1.1) } } })
trick('gather', { quick: true, play(t) { t.onlookers(8) } })
trick('sultan', { type: 'PRICE', quick: true, play(t) { t.junk('doubt', 2) } })
trick('truth', { quick: true, play(t) { for (const card of t.around('doubt')) if (t.lose(card.uid)) t.mul(1.25) } })
trick('cousin', { quick: true, play(t) { const last = t.last(); if (last) t.copy(last.uid, 'hand') } })
trick('eleven', { quick: true, play(t) { const last = t.last(); if (last) t.copy(last.uid, 'pile', 3) } })
trick('grows', { type: 'PRICE', n: { add: { base: 20, grow: 30 } }, play(t) { t.add('add') } })
trick('polish', { quick: true, play(t) { t.grow() } })
trick('subject', { quick: true, play(t) { t.newHand() } })
trick('blow', { quick: true, play(t) { t.draught() } })
trick('takeBack', { quick: true, play(t) { if (t.extras(-1)) t.beads(2) } })

describe('what piles up', () => {
  it('glasses: emptied by steps, never by steps closer', () => {
    const t = table({ hand: ['pour', 'back2', 'tea'], tile: 3 }).play('pour').play('tea').play('back2')
    expect(t.s).toMatchObject({ glasses: 1, empties: 2, tile: 1 })
    expect(t.all('pile').map((p) => [p.what, p.from, p.to])).toEqual([['glasses', 3, 2], ['empties', 0, 1], ['glasses', 2, 1], ['empties', 1, 2]])
  })

  it('glasses that stay full on this string', () => {
    const t = table({ hand: ['hot', 'back2', 'nod', 'back2'], strings: [1, 3] }).play('hot').play('back2')
    expect(t.s).toMatchObject({ glasses: 1, empties: 0, tile: 1 })
    expect(t.play('nod').play('back2').s).toMatchObject({ glasses: 0, empties: 1, tile: 2 })
  })

  it('refills, and rules about emptied glasses', () => {
    const t = table({ hand: ['samovar', 'pour', 'back2', 'refill', 'nod'], strings: [1, 3] }).play('samovar').play('pour').play('back2')
    expect(t.price).toBe(121)
    expect(t.play('refill').s).toMatchObject({ glasses: 3, empties: 0 })
    expect(t.play('nod').s.glasses).toBe(4)
  })

  it('onlookers: room for 20', () => {
    const t = table({ hand: ['gather', 'gather', 'gather'] }).play('gather').play('gather').play('gather')
    expect(t.s.onlookers).toBe(20)
    expect(t.saw({ e: 'pile', what: 'onlookers', from: 16, to: 20 })).toBe(true)
  })

  it('Doubts lie in the pile, wherever chance puts them, and go with the customer', () => {
    const places = new Set<number>()
    for (let seed = 0; seed < 30; seed++) {
      const t = table({ seed, hand: ['sultan', 'nod', 'nod', 'nod', 'nod'] }).play('sultan')
      expect(t.s.cards.filter((c) => c.id === 'doubt')).toHaveLength(2)
      expect(t.run.deck.some((c) => c.id === 'doubt')).toBe(false)
      places.add(t.pile.indexOf('doubt'))
    }
    expect(places.size).toBeGreaterThan(4)
  })

  it('Doubts can be taken away, wherever they are, and a rule hears of it', () => {
    goods('antique', { start(h) { h.junk('doubt', 2) }, gone(h, card) { if (card.id === 'doubt') h.mul(1.15) } })
    const t = table({ goods: 'antique', hand: ['truth', 'doubt'] }).play('truth')
    expect(t.gone).toEqual(['doubt', 'doubt', 'doubt'])
    expect(t.hand).not.toContain('doubt')
    expect(t.s.mult).toBeCloseTo((1.25 * 1.15) ** 3)
  })

  it('extras can be taken back, if there are any', () => {
    expect(table({ hand: ['takeBack'], extras: 1 }).play('takeBack').s).toMatchObject({ extras: 0, strings: [5, 3, 3, 3] })
    expect(table({ hand: ['takeBack'] }).play('takeBack').s.strings).toEqual([3, 3, 3, 3])
  })

  it('copies of the last trick, with its ribbon, until the customer is gone', () => {
    const t = table({ hand: ['silly+red', 'cousin', 'eleven', 'nod', 'nod'] }).play('silly').play('cousin')
    expect(t.hand).toContain('silly')
    expect(t.s.cards.at(-1)).toMatchObject({ id: 'silly', ribbon: 'red', copy: true, deck: -1 })
    t.play('silly').play('eleven')
    expect(t.s.all.copies).toBe(4)
    expect(t.run.deck.filter((c) => c.id === 'silly')).toHaveLength(1)
  })

  it('tricks that grow do so at the end of a string in your hand, or when something says so', () => {
    const t = table({ hand: ['grows', 'polish', 'nod'], strings: [1, 3] }).play('polish')
    expect(t.printed('grows')).toBe(50)
    expect(t.play('nod').printed('grows')).toBe(80)
  })

  it('a new hand', () => {
    const t = table({ hand: ['subject', 'silly', 'tea', 'sit', 'go'] }).play('subject')
    expect(t.hand).toEqual(Array(5).fill('nod'))
    expect(t.discard).toEqual(['silly', 'tea', 'sit', 'go', 'subject'])
  })

  it('the wind takes a trick out of the hand, any one; the hand is full again', () => {
    const blown = new Set<unknown>()
    for (let seed = 0; seed < 20; seed++) {
      const t = table({ seed, hand: ['blow', 'silly', 'tea', 'sit', 'go'] }).play('blow')
      expect(t.hand).toHaveLength(5)
      const [gone] = t.all('draught')
      blown.add(gone!.id)
      expect(t.discard).toEqual([gone!.id, 'blow'])
    }
    expect(blown).toEqual(new Set(['silly', 'tea', 'sit', 'go']))
  })

  it('a rule can hear that somebody steps onto the doorstep', () => {
    regular('window', { tile(h, tile) { if (tile === h.lastTile) h.draught() } })
    const t = table({ stools: ['window'], hand: ['back2', 'back1', 'nod', 'nod', 'nod'], tile: 2 }).play('back2')
    expect(t.all('draught')).toHaveLength(0)
    expect(t.play('back1').all('draught')).toHaveLength(1)
  })

  it('a rule may take what is drawn; the hand is filled again', () => {
    goods('readers', { drawn(h, card) { if (card.id === 'doubt') h.lose(card.uid) } })
    const t = table({ goods: 'readers', hand: ['nod', 'nod', 'nod', 'nod', 'nod'], pile: ['doubt', 'silly'] }).play('nod')
    expect(t.hand[0]).toBe('silly')
    expect(t.gone).toEqual(['doubt'])
  })

  it('a customer who comes home may bring tricks back; more than five stay in the hand', () => {
    customer('pockets', { home(h) { for (const uid of [...h.s.pocket]) h.move(uid, 'hand') } })
    const t = table({ cust: 'pockets', hand: ['tea', 'nod', 'nod', 'nod', 'nod', 'silly'], tile: 1 })
    t.s.pocket = [t.s.hand.pop()!]
    expect(t.play('tea').hand).toHaveLength(5)
    expect(t.hand[0]).toBe('silly')
  })
})
