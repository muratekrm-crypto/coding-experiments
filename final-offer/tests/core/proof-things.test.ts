import { describe, expect, it } from 'vitest'
import { act, newRun, preview, rentFor, register, shakeOdds } from '../../src/core/index.ts'
import { table } from '../kit.ts'
import { everything } from './fixtures/all.ts'

/** The strangest goods, the ribbons, shopkeepers and seasons of content.md, each said by its test in the words of the line. */
register(everything)

describe('goods', () => {
  it('Reading Glasses: the first piece of junk you draw on each string is gone at once', () => {
    const t = table({ goods: 'glasses', hand: ['nod', 'nod'], pile: ['doubt', 'tea', 'doubt', 'nod', 'nod'] })
    t.s.actors.find((a) => a.by === 'goods:glasses')!.mem = {}
    t.play('nod')
    expect([t.gone, t.hand]).toEqual([['doubt'], ['tea', 'nod', 'doubt', 'nod', 'nod']])
  })

  it('Chess Set: no homecoming pays on the first string; the next one pays 0.5 more', () => {
    const t = table({ goods: 'chess', hand: ['run', 'friend'], tile: 3 }).play('run')
    expect([t.gain, t.numbers[3]]).toEqual([0, 1.7])
    t.s.tile = 1
    t.s.runner[1]!.passed = true
    t.s.carried = 1
    expect(t.play('friend').all('home')[0]!.x).toBeCloseTo(1.7)
  })

  it('Rolled-Up Carpet: one more tile, ×3', () => {
    expect(table({ goods: 'carpet' }).numbers).toEqual([0, 1.2, 1.4, 1.7, 2, 2.5, 3])
  })

  it('Map of the Bazaar, Wrong: the numbers are in a random order', () => {
    const orders = new Set([1, 2, 3, 4, 5].map((seed) => table({ goods: 'map', seed }).numbers.join()))
    expect(orders.size).toBeGreaterThan(3)
  })

  it('Half a Chandelier: worth double, but the price is halved when you take their hand', () => {
    const t = table({ goods: 'chandelier', hand: ['nod'], played: 1, tile: 1, passed: [] })
    expect(t.s.worth).toBe(2 * 150)
    expect(shakeOdds(t.run)).toMatchObject({ unsure: false, price: 158 })
    expect(t.takeHand().saw({ e: 'reach', price: 150 })).toBe(true)
  })

  it('Suitcase, Locked: ×0.5, ×1, ×2 or ×4 at the handshake, and nobody can know before', () => {
    const prices = new Set<number>()
    for (let seed = 1; seed < 30; seed++) {
      const t = table({ goods: 'suitcase', seed, hand: ['nod'], played: 1 })
      expect(shakeOdds(t.run)).toMatchObject({ unsure: true, price: 105 })
      expect(preview(t.run, { a: 'hand' }).then.price).toBe(100)
      prices.add(t.takeHand().all('reach')[0]!.price as number)
    }
    expect([...prices].sort((a, b) => a - b)).toEqual([50, 100, 200, 400])
  })

  it('Telescope: tiles 4 and 5 are 0.5 higher, tiles 1 and 2 have none', () => {
    const t = table({ goods: 'telescope', hand: ['friend'], tile: 2 })
    expect(t.numbers).toEqual([0, 0, 0, 1.7, 2.5, 3])
    expect(t.play('friend').all('home')[0]).toMatchObject({ tile: 0, x: 1 })
  })

  it('Silver Spoon: sell it, and the next one you meet is worth twice as much', () => {
    const run = newRun({ seed: 1, deck: ['nod', 'nod'], queue: [{ cust: 'nobody', goods: 'spoon' }, { cust: 'nobody', goods: 'spoon' }] })
    act(run, { a: 'go' })
    act(run, { a: 'play', uid: run.haggle!.hand[0]! })
    act(run, { a: 'hand' })
    while (run.haggle!.phase === 'shake') act(run, { a: 'shake' })
    act(run, { a: 'go' })
    expect(run.haggle!.worth).toBe(140)
  })

  it('Antique, From Tuesday: starts with 2 Doubts; every Doubt removed ×1.15', () => {
    const t = table({ goods: 'antique', hand: ['doubt', 'truth'], coins: 100, pile: [] })
    expect(t.pile).toEqual(['doubt', 'doubt'])
    expect(t.play('doubt').price).toBe(115)
  })

  it('Empty Birdcage, Shadow Puppet, Portrait', () => {
    const t = table({ goods: 'birdcage', hand: ['tea', 'silly', 'silly'], tile: 2, coins: 100 }).play('tea').play('silly')
    expect(t.s.bead).toBe(1)
    expect(t.play('silly').s.bead).toBe(2)
    expect(table({ goods: 'puppet', hand: ['stitch', 'nod'], strings: [1, 3], coins: 100 }).play('stitch').play('nod').price).toBe(140)
    const p = table({ goods: 'portrait', hand: ['silly', 'silly'] })
    expect([p.printed('silly'), p.play('silly').gain, p.play('silly').gain]).toEqual([60, 60, 72])
  })
})

describe('ribbons', () => {
  it('Red, Gold, Blue: Quick; happens one more time; comes back to your hand, the first time on each customer', () => {
    expect(table({ hand: ['silly+red'] }).play('silly').s.bead).toBe(0)
    const gold = table({ hand: ['silly+gold'], pile: [] }).play('silly')
    expect([gold.gain, gold.play('silly').gain]).toEqual([120, 60])
    const blue = table({ hand: ['silly+blue', 'nod'] }).play('silly')
    expect([blue.hand.includes('silly'), blue.s.bead]).toEqual([true, 1])
    expect(blue.play('silly').hand).not.toContain('silly')
  })

  it('Green, Black, Coin String: 1 closer, 1 back, +30 as well', () => {
    expect(table({ hand: ['silly+green'] }).play('silly').tile).toBe(1)
    expect(table({ hand: ['silly+black'] }).play('silly').tile).toBe(3)
    expect(table({ hand: ['silly+coins'], day: 1 }).play('silly').gain).toBe(225)
  })

  it('Evil-Eye Bead: flipped in a handshake, it can never break the grip', () => {
    const t = table({ hand: ['nod'], pile: ['go+bead', 'go'], tile: 2, played: 1, glasses: 0 }).takeHand()
    expect(shakeOdds(t.run).breakers.map((b) => b.ribbon)).toEqual(['', ''])
    expect(t.stack('go+bead').shake().saw({ e: 'saved', by: 'ribbon:bead' })).toBe(true)
  })

  it('Bell: play it, then look at the next 3 tricks in your pile and take one', () => {
    const t = table({ hand: ['silly+bell'], pile: ['tea', 'sit', 'walk', 'nod'] }).play('silly')
    expect([t.gain, t.phase]).toEqual([60, 'look'])
    expect(t.take('walk').s.bead).toBe(1)
  })

  it('Slip Knot: always in your first hand', () => {
    const deck = ['silly+knot', ...Array<string>(20).fill('nod')]
    for (let seed = 1; seed < 6; seed++) {
      const run = newRun({ seed, deck: deck.map((name) => (name.includes('+') ? { id: 'silly', ribbon: 'knot' } : name)), queue: [{ cust: 'nobody', goods: 'thing' }] })
      act(run, { a: 'go' })
      expect(run.haggle!.hand.map((uid) => run.haggle!.cards[uid]!.id)).toContain('silly')
    }
  })

  it('Tassel: if it brings them home, the homecoming counts one tile farther', () => {
    expect(table({ hand: ['friend+tassel'], tile: 3 }).play('friend').all('home')[0]!.x).toBe(2)
    expect(table({ hand: ['friend', 'nod+tassel'], tile: 3 }).play('friend').all('home')[0]!.x).toBe(1.7)
  })

  it('Patchwork: counts as all three types', () => {
    const t = table({ stools: ['critic'], hand: ['nod+patchwork'], onlookers: 2, marks: { more: [{ type: 'CHARM', n: 1 }] } }).play('nod')
    expect(t.all('happen')).toHaveLength(2)
  })

  it('Loose Thread: every number on it is doubled; Once', () => {
    const t = table({ hand: ['silly+thread'] }).play('silly')
    expect([t.gain, t.tile, t.gone]).toEqual([120, 4, ['silly']])
    expect(table({ hand: ['last+thread'] }).play('last').price).toBe(180)
  })
})

describe('shopkeepers', () => {
  it('Rıfat: the fifth lamp of a day pays ×2 on that homecoming, and they all go out', () => {
    const t = table({ keeper: 'rifat', hand: ['friend'], tile: 1 })
    t.run.mem['keeper:rifat'] = { day: 0, lamps: 4 }
    expect(t.play('friend').price).toBe(Math.round(100 * 1.2 * 2 * 0.9))
    expect(t.run.mem['keeper:rifat']).toEqual({ day: 0, lamps: 0 })
  })

  it('Nazlı: when you take a hand, each full glass is +10%', () => {
    expect(table({ keeper: 'nazli' }).s.glasses).toBe(1)
    expect(table({ keeper: 'nazli', hand: ['nod'], glasses: 3, played: 1 }).takeHand().saw({ e: 'reach', price: 130 })).toBe(true)
  })

  it('Feride: 7 tiles, but she reaches only tiles 0 and 1; Mümtaz: 25% more and a Doubt; The Prompter: 6 tricks, 3 stools', () => {
    const feride = table({ keeper: 'feride' })
    expect([feride.numbers.at(-1), feride.s.reach]).toEqual([3, 1])
    const mumtaz = table({ keeper: 'mumtaz' })
    expect([mumtaz.s.worth, mumtaz.pile.at(-1)]).toEqual([125, 'doubt'])
    const prompter = table({ keeper: 'prompter', hand: ['nod'] })
    expect([prompter.play('nod').hand.length, prompter.run.stoolRoom]).toEqual([6, 3])
  })
})

describe('seasons', () => {
  it('Freshly Waxed: whoever steps back onto tile 3 slides to tile 4', () => {
    expect(table({ seasons: ['wax'], hand: ['go'] }).play('go').tile).toBe(4)
    expect(table({ seasons: ['wax'], hand: ['tea'], tile: 5 }).play('tea').tile).toBe(3)
  })

  it('Word Gets Around: the trick you used most yesterday takes 1 more bead today', () => {
    const t = table({ seasons: ['word'], day: 1, hand: ['silly', 'nod'] })
    t.run.mem['season:word'] = { 0: { silly: 3, tea: 2 } }
    expect(t.play('silly').s.bead).toBe(2)
    expect(t.play('nod').s.string).toBe(1)
  })

  it('A Draught in the Shop: whenever somebody steps onto the doorstep, the wind takes one trick', () => {
    const t = table({ seasons: ['draught'], hand: ['silly', 'nod', 'nod', 'nod', 'nod'], tile: 3 }).play('silly')
    expect(t.all('draught')).toHaveLength(1)
    expect(t.hand).toHaveLength(5)
  })

  it('Everybody Has a Cousin: the first time they pass tile 3, −10%', () => {
    const t = table({ seasons: ['everycousin'], hand: ['go', 'go', 'friend'], tile: 1 }).play('go')
    expect(t.price).toBe(90)
    expect(t.play('friend').saw({ e: 'rule', by: 'season:everycousin' })).toBe(false)
  })

  it('and from his stool the Landlord asks 10% less', () => {
    expect(rentFor(table({ stools: ['landlord'] }).run, 'looker')).toBe(rentFor(table().run, 'looker') * 0.9)
  })
})
