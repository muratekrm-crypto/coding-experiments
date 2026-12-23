import { describe, expect, it } from 'vitest'
import { signs } from '../../src/art/index.ts'
import { customers as carat } from '../../src/content/customers/carat.ts'
import { customers as monday } from '../../src/content/customers/mon.ts'
import { goods } from '../../src/content/goods/mon.ts'
import { register, shakeOdds, startHaggle } from '../../src/core/index.ts'
import { everyday, list } from '../core/fixtures/everyday.ts'
import { trick } from '../core/fixtures/probe.ts'
import { table } from '../kit.ts'

register(everyday)
register({ customers: list([...monday, ...carat]), goods: list(goods) })

for (const n of [1, 2, 3, 5]) trick(`back${n}`, { quick: true, play(t) { t.back(n) } })
for (const n of [1, 2]) trick(`closer${n}`, { quick: true, play(t) { t.closer(n) } })
trick('charm', { type: 'CHARM', play() {} })
trick('kick', { quick: true, play(t) { t.out() } })

describe('words and worth', () => {
  it('seven things, as the table says', () => {
    expect(goods.map(({ id, worth }) => [id, worth])).toEqual([['lamp', 60], ['pot', 90], ['bowl', 110], ['pillow', 80], ['spoon', 70], ['backgammon', 90], ['slippers', 60]])
  })
  it.each(goods)('$id: at most six words, drawn signs, whole sentences', ({ twist: { line, text } }) => {
    const words = line.replace(/\[[a-z-]+\]/g, '').split(/\s+/).filter((w) => /[\p{L}\d]/u.test(w))
    expect(words.length).toBeLessThanOrEqual(6)
    for (const [, id] of line.matchAll(/\[([a-z-]+)\]/g)) expect(signs).toHaveProperty(id!)
    expect(text).toMatch(/^[A-Z].*\.$/)
  })
})

describe('Copper Coffee Pot', () => {
  const pot = (hand: string[], cust = 'nobody') => table({ goods: 'pot', cust, hand, tile: 4, strings: [9] })

  it('the first CHARM trick is Quick, the second one is not', () => {
    const t = pot(['nod', 'tea', 'tea']).play('nod').play('tea')
    expect(t.s.bead).toBe(1)
    expect(t.saw({ e: 'rule', by: 'goods:pot' })).toBe(true)
    expect(t.play('tea').s.bead).toBe(2)
  })
  it('a trick that is Quick anyway leaves the pot warm', () => expect(pot(['friend', 'tea']).play('friend').play('tea').s.bead).toBe(0))
  it('with the Critic: the free trick still counts for him', () => {
    const t = table({ goods: 'pot', cust: 'critic', hand: ['silly', 'tea', 'silly'], tile: 2, strings: [2, 2] }).play('silly').play('tea')
    expect(t.s.bead).toBe(1)
    expect(t.play('silly').tile).toBe(3)
  })
  it('with the Shy One: a free call does not make him leave the doorstep', () => {
    const t = table({ goods: 'pot', cust: 'shy', hand: ['charm', 'nod'] }).play('charm')
    expect(t).toMatchObject({ tile: 5, phase: 'talk' })
    expect(t.play('nod').phase).toBe('last')
  })
})

describe('Feather Pillow', () => {
  it.each([['back1', 1], ['back2', 2], ['back3', 2], ['back5', 4]])('%s: %i back', (id, tile) => {
    expect(table({ goods: 'pillow', hand: [id] }).play(id).tile).toBe(tile)
  })
  it('a walk to a tile is not a step back', () => expect(table({ goods: 'pillow', hand: ['walk'] }).play('walk').tile).toBe(3))
  it('with the Shy One: his extra step comes first, then the pillow', () => {
    expect(table({ goods: 'pillow', cust: 'shy', hand: ['silly'], tile: 0 }).play('silly').tile).toBe(2)
  })
  it('with the Napper and the Man on the Phone: they jump less far, and the bubble says where', () => {
    expect(table({ goods: 'pillow', cust: 'napper', hand: ['nod', 'nod'], string: 2, strings: [1, 1, 1, 1] }).play('nod').tile).toBe(3)
    expect(table({ goods: 'pillow', cust: 'phone', hand: ['nod', 'nod'], strings: [1, 1] }).play('nod').tile).toBe(3)
  })
  it('with the Contrarian: 3 closer that became 3 back are softened too', () => {
    const t = table({ goods: 'pillow', cust: 'contra', hand: ['nod', 'friend'], tile: 1, strings: [1, 9] }).play('nod').play('friend')
    expect(t.tile).toBe(3)
  })
})

describe('Silver Spoon, One of Six', () => {
  const meet = (t: ReturnType<typeof table>, id = 'spoon') => {
    startHaggle(t.run, 'nobody', id)
    return t.s.worth
  }
  const sell = () => table({ goods: 'spoon', hand: ['kick'], pile: ['nod'] }).play('kick').half()

  it('sell it: the next one is worth twice as much, also after other goods', () => {
    const t = sell()
    expect(meet(t, 'lamp')).toBe(60)
    expect(meet(t)).toBe(140)
  })
  it('… only the next one, unless you sell that too', () => {
    const t = sell()
    meet(t)
    t.play('kick').full().act({ a: 'letgo' })
    expect(meet(t)).toBe(70)
    const again = sell()
    meet(again)
    again.play('kick').half()
    expect(meet(again)).toBe(140)
  })
  it('a spoon that walks out of the door doubles nothing', () => {
    expect(meet(table({ goods: 'spoon', hand: ['kick'], pile: ['nod'] }).play('kick').full().act({ a: 'letgo' }))).toBe(70)
  })
  it('with Madam Carat: her ceiling is 3 times the doubled worth', () => {
    const t = sell()
    startHaggle(t.run, 'carat', 'spoon')
    expect(t.s.cap).toBe(420)
  })
  it('with the Kid: one coin, but a sale is a sale', () => {
    const t = table({ goods: 'spoon', cust: 'kid', hand: ['kick'], pile: ['nod'] }).play('kick').half()
    expect(meet(t)).toBe(140)
  })
})

describe('Backgammon Set', () => {
  const shake = (seed: number, cust: string, pile = ['nod', 'nod', 'nod', 'nod', 'back5'], stools: string[] = []) => {
    const t = table({ seed, goods: 'backgammon', cust, stools, played: 1, pile, tile: 0, coins: 1000 }).takeHand()
    const { gain } = shakeOdds(t.run)
    return { t: t.stack('nod').shake(), gain }
  }

  it('doubles pay twice, one time in six', () => {
    let doubles = 0
    for (let seed = 1; seed <= 600; seed++) {
      const { t, gain } = shake(seed, 'nobody')
      const [a, b] = t.all('dice').map((dice) => dice.got)
      expect(t.gain).toBeCloseTo(a === b ? 2 * gain : gain, 0)
      if (a === b) doubles++
    }
    expect(doubles).toBeGreaterThan(70)
    expect(doubles).toBeLessThan(130)
  })
  it('no dice when nobody can lose, or when the grip breaks', () => {
    expect(table({ goods: 'backgammon', played: 1, pile: ['nod'] }).takeHand().all('dice')).toEqual([])
    expect(table({ goods: 'backgammon', played: 1, pile: ['nod', 'back5'] }).takeHand().stack('back5').shake().all('dice')).toEqual([])
  })
  it('with the Gambler on his stool: 15% more, then doubled', () => {
    for (let seed = 1; seed <= 40; seed++) {
      const { t } = shake(seed, 'nobody', undefined, ['gambler'])
      const [a, b] = t.all('dice').map((dice) => dice.got)
      expect(t.all('hold')[0]!.r).toBeCloseTo(0.25 * 1.15 * (a === b ? 2 : 1))
    }
  })
  it('with the Kid: doubles are still one coin and one favour', () => {
    for (let seed = 1; seed <= 40; seed++) expect(shake(seed, 'kid').t).toMatchObject({ price: 1, run: { favours: 1 } })
  })
})

describe('Woollen Slippers', () => {
  it('the first walk closer of every string is 1 longer', () => {
    const t = table({ goods: 'slippers', hand: ['closer1', 'closer1', 'nod', 'closer1'], tile: 5, strings: [1, 1] }).play('closer1')
    expect(t.tile).toBe(3)
    expect(t.play('closer1').tile).toBe(2)
    expect(t.play('nod').play('closer1').tile).toBe(0)
  })
  it('back does not wear them out, nor does a call at the counter', () => {
    const t = table({ goods: 'slippers', hand: ['closer1', 'back3', 'closer1'] }).play('closer1').play('back3').play('closer1')
    expect(t.tile).toBe(1)
  })
  it('with Mr. Half-Price and the Shy One: their own walk may be the first', () => {
    expect(table({ goods: 'slippers', cust: 'half', hand: ['nod'], tile: 4, strings: [1, 1] }).play('nod').tile).toBe(1)
    const t = table({ goods: 'slippers', cust: 'shy', hand: ['closer1', 'nod'], tile: 5, strings: [1, 1] }).play('closer1').play('nod')
    expect(t.tile).toBe(2)
  })
  it('with the Contrarian: a push that became a call is 1 longer', () => {
    const t = table({ goods: 'slippers', cust: 'contra', hand: ['nod', 'back1', 'closer1'], tile: 3, strings: [1, 9] }).play('nod').play('closer1')
    expect(t.tile).toBe(4)
    expect(t.play('back1').tile).toBe(2)
  })
})
