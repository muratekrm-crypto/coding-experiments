import { describe, expect, it } from 'vitest'
import { moveInfo, openPile, preview, register, shakeOdds } from '../../src/core/index.ts'
import { table } from '../kit.ts'
import { everything } from './fixtures/all.ts'

/** The strangest customers of content.md 2, each said by its test in the words of the line. */
register(everything)

describe('Tuesday', () => {
  it('The Poet: two alike rhyme; a string without a rhyme: 2 back', () => {
    const t = table({ cust: 'poet', hand: ['nod', 'nod', 'tea', 'nod'], strings: [2, 2, 2] }).play('nod').play('nod')
    expect([t.price, t.tile]).toEqual([110, 0])
    expect(moveInfo(t.run)[0]).toMatchObject({ sign: 'back', to: 2 })
    expect(t.play('tea').play('nod').tile).toBe(2)
  })

  it('The Lady With the Parrot: the parrot repeats your last trick; let it bring her home', () => {
    const t = table({ cust: 'parrot', hand: ['tea'], strings: [1, 3], tile: 4 }).play('tea')
    expect(t.saw({ e: 'happen', id: 'tea', by: 'cust:parrot' })).toBe(true)
    expect([t.tile, t.s.soft.now]).toEqual([0, 1])
    // Her gift: with every customer, once, at the end of the first string.
    const g = table({ stools: ['parrot'], hand: ['stitch', 'nod'], strings: [1, 1, 3] }).swallow('nod').play('stitch').swallow('nod')
    expect(g.gain).toBe(20)
    expect(g.swallow('nod').gain).toBe(0)
  })

  it('The Strong Man: his hand up to tile 4, but 3 risky shakes before you may say “Sold”', () => {
    const t = table({ cust: 'strong', pile: ['go', 'nod', 'nod', 'nod', 'nod', 'nod'], hand: ['nod'], tile: 1, played: 1 }).takeHand()
    expect(t.phase).toBe('shake')
    for (let i = 0; i < 2; i++) {
      expect(t.may('sold')).toBe(false)
      t.stack('nod').shake()
    }
    t.stack('nod').shake()
    expect(t.s.soft.now).toBe(3)
    expect(t.phase === 'done' || t.may('sold')).toBe(true)
  })

  it('The Man in White Gloves: shakes hands only at the counter, every risky shake pays 40% more', () => {
    expect(table({ cust: 'gloves', hand: ['nod'], tile: 1, played: 1 }).may('hand')).toBe(false)
    const pile = ['go', 'sit', 'sit', 'sit']
    const plain = shakeOdds(table({ hand: ['go'], pile, played: 1, reach: 0 }).run).r
    expect(shakeOdds(table({ cust: 'gloves', hand: ['go'], pile, played: 1 }).run).r).toBeCloseTo(plain * 1.4)
  })

  it('The Fortune Teller: names the type of the string’s first trick; right ×1.25, wrong 2 back', () => {
    const seen = (seed: number) => table({ cust: 'seer', seed, hand: ['nod', 'silly', 'tea'] })
    const scheme = [1, 2, 3, 4, 5, 6, 7, 8, 9].map(seen).find((t) => moveInfo(t.run)[0]!.sign === 'scheme')!
    expect([scheme.play('nod').price, scheme.s.soft.now]).toEqual([125, 1])
    expect(scheme.play('silly').gain).toBe(75)
    const wrong = [1, 2, 3, 4, 5, 6, 7, 8, 9].map(seen).find((t) => moveInfo(t.run)[0]!.sign !== 'scheme')!
    expect([wrong.play('nod').price, wrong.tile]).toEqual([100, 2])
  })

  it('… and from the stool: you always see the next trick; in a handshake, only before the first shake', () => {
    const t = table({ stools: ['seer'], hand: ['nod'], pile: ['go', 'nod', 'nod', 'nod'], played: 1, tile: 1, passed: [] })
    expect(openPile(t.run)).toEqual([t.s.pile.at(-1)])
    t.takeHand()
    expect(openPile(t.run)).toEqual([t.s.pile.at(-1)])
    t.stack('nod').shake()
    expect(openPile(t.run)).toEqual([])
  })

  it('The Tour Guide: a printed route, shown from the start; and once with every customer you may send them to tile 3', () => {
    const t = table({ cust: 'guide', hand: ['nod', 'nod'], strings: [1, 1, 1, 1], tile: 4 })
    expect(moveInfo(t.run).map((m) => m.n)).toEqual([4, 1, 5, 2])
    expect(t.play('nod').s.soft.now).toBe(1)
    expect(t.play('nod').tile).toBe(1)
    const g = table({ stools: ['guide'], hand: ['nod'], tile: 0 })
    expect(g.act({ a: 'use', i: 0 }).tile).toBe(3)
    expect(g.may('use')).toBe(false)
  })

  it('The Retired Judge: every fourth trick does nothing', () => {
    const t = table({ cust: 'judge', hand: ['stitch', 'stitch', 'stitch', 'silly'] }).play('stitch').play('stitch').play('stitch').play('silly')
    expect([t.gain, t.tile, t.s.bead, t.s.soft.now]).toEqual([0, 0, 1, 0])
    expect(table({ cust: 'judge', hand: ['loss'], played: 3 }).play('loss').s.soft.now).toBe(1)
  })

  it('The Hiccupper: after the second trick of every string: hic!; cured when the price doubles at once', () => {
    const t = table({ cust: 'hiccup', hand: ['stitch', 'stitch', 'nod', 'genuine', 'nod'] }).play('stitch').play('stitch')
    expect(t.tile).toBe(1)
    t.play('genuine')
    expect(t.s.soft.now).toBe(1)
    t.play('nod').play('nod').play('nod').play('nod')
    expect(t.tile).toBe(1)
  })

  it('The Tax Inspector: 1 back for each PRICE trick on that string', () => {
    const t = table({ cust: 'tax', hand: ['stitch', 'stitch', 'nod'], strings: [1, 3] }).play('stitch').play('stitch')
    expect(moveInfo(t.run)[0]).toMatchObject({ n: 2, to: 2 })
    expect(t.play('nod').tile).toBe(2)
  })
})

describe('Wednesday', () => {
  it('The Couple Who Disagree: your tricks move her and him in turn; home when both are at the counter', () => {
    const t = table({ cust: 'couple', hand: ['silly', 'go', 'sit', 'friend', 'nod'], pile: ['friend', 'friend'] })
    t.play('silly').play('go')
    expect([t.tile, t.s.other]).toEqual([2, 3])
    t.play('friend')
    expect([t.s.other, t.s.all.homes]).toEqual([0, 0])
    t.play('friend')
    expect([t.tile, t.s.other, t.s.all.homes]).toEqual([0, 0, 1])
    // They share one number, the best that either of them has passed.
    expect(t.all('home')[0]).toMatchObject({ tile: 3, x: 1.7 })
  })

  it('… and every move the one who is farther away takes 1 back', () => {
    const t = table({ cust: 'couple', hand: ['nod', 'nod'], strings: [1, 1, 3], tile: 1, passed: [] })
    t.s.other = 3
    t.play('nod')
    // The trick moved nobody, and it is the other one’s turn.
    expect([t.tile, t.s.other]).toEqual([4, 1])
    t.s.other = 4
    expect(t.play('nod').s.soft.now).toBe(0)
  })

  it('The Parents With the Sleeping Baby: one PRICE trick that raises the price by half wakes it: 3 back', () => {
    const t = table({ cust: 'parents', hand: ['stitch', 'silly', 'nod'], coins: 100 }).play('stitch')
    expect(t.tile).toBe(0)
    expect(t.play('silly').tile).toBe(5)
  })

  it('… and from the stool: the first PRICE trick of every string pushes nobody back', () => {
    const t = table({ stools: ['parents'], hand: ['silly', 'silly'] }).play('silly')
    expect(t.tile).toBe(0)
    expect(t.play('silly').tile).toBe(2)
  })

  it('The Man Waiting for His Wife: she comes after 3, 4, 5 or 6 strings, odds shown', () => {
    const lengths = new Set<number>()
    for (let seed = 1; seed < 40; seed++) {
      const t = table({ cust: 'waiting', seed, hand: ['nod'], strings: [1, 1, 1, 1, 1, 1] })
      t.play('nod').play('nod')
      expect(moveInfo(t.run)[0]!.odds[0]).toEqual({ sign: 'home', p: 1 / 4 })
      expect(preview(t.run, { a: 'play', uid: t.s.hand[0]! }).unsure).toBe(true)
      while (t.phase === 'talk') t.play('nod')
      lengths.add(t.s.strings.length)
      expect(t.s.soft.now).toBe(1)
    }
    expect([...lengths].sort()).toEqual([3, 4, 5, 6])
  })

  it('… and from the stool: when the last bead falls, there is one more string of 2', () => {
    const t = table({ stools: ['waiting'], hand: ['nod'], strings: [1] }).play('nod')
    expect([t.phase, t.s.strings]).toEqual(['talk', [1, 2]])
    expect(t.play('nod').play('nod').saw({ e: 'reach' })).toBe(true)
  })
})

describe('Thursday', () => {
  it('The Twins: every trick happens one more time', () => {
    expect(table({ cust: 'twins', hand: ['silly'] }).play('silly').gain).toBe(120)
  })

  it('The Magician: every move he turns the price around: 127 becomes 721', () => {
    const t = table({ cust: 'magician', hand: ['nod'], strings: [1, 3], coins: 127 }).play('nod')
    expect([t.price, t.s.soft.now]).toEqual([721, 1])
    expect(table({ stools: ['magician'], hand: ['nod'], pile: [], coins: 2918, played: 1 }).takeHand().saw({ e: 'reach', price: 9821 })).toBe(true)
  })

  it('The Ghost: CHARM tricks go through him, and a step past the doorstep brings him home', () => {
    const t = table({ cust: 'ghost', hand: ['tea', 'go', 'run'], tile: 3 }).play('tea')
    expect(t.tile).toBe(3)
    t.play('go')
    expect(t.all('home')[0]).toMatchObject({ tile: 5, x: 2.5 })
    expect([t.tile, t.phase, t.s.soft.now]).toEqual([0, 'talk', 1])
  })

  it('… and flipped in a handshake as well', () => {
    const t = table({ cust: 'ghost', hand: ['nod'], pile: ['come'], tile: 1, played: 1 }).takeHand()
    expect(t.all('walk')).toHaveLength(1)
    expect(t.tile).toBe(2)
  })

  it('The Rival in a Moustache: every move he undoes what your last trick did to the price, and nothing else', () => {
    const t = table({ cust: 'rival', hand: ['silly', 'stitch', 'nod', 'nod'], strings: [2, 1, 1, 3] }).play('silly').play('stitch').play('nod')
    expect([t.price, t.s.soft.now]).toEqual([180, 1])
    const u = table({ cust: 'rival', goods: 'bathtub', hand: ['last'], strings: [1, 3], coins: 100 }).play('last')
    // The bead is not your trick.
    expect(u.price).toBe(100)
    const v = table({ cust: 'rival', goods: 'bathtub', hand: ['silly'], strings: [1, 3], coins: 100, glasses: 2 }).play('silly')
    expect(v.price).toBe(110)
  })
})

describe('Big Names', () => {
  it('Madam Carat: a ceiling at 3 times the worth; every homecoming triples it', () => {
    const t = table({ cust: 'carat', hand: ['silly', 'walk', 'run'], coins: 290 }).play('silly')
    expect([t.price, t.s.soft.now]).toEqual([300, 1])
    expect(t.play('run').price).toBe(420)
  })

  it('The Ambassador and the Interpreter: each trick works when you play the next, the last one on the move', () => {
    const t = table({ cust: 'envoy', hand: ['silly', 'stitch', 'tea'], strings: [2, 3] }).play('silly')
    expect([t.gain, t.tile, t.s.bead]).toEqual([0, 0, 1])
    t.play('stitch')
    expect([t.gain, t.tile]).toEqual([60, 2])
    t.play('tea')
    expect(t.saw({ e: 'move' })).toBe(true)
    expect([t.price, t.tile]).toEqual([252, 0])
  })

  it('… and from the stool: the last trick of every string happens again at half strength', () => {
    const t = table({ stools: ['envoy'], hand: ['nod', 'nod', 'silly'] }).play('nod').play('nod').play('silly')
    expect([t.gain, t.tile]).toEqual([90, 3])
  })

  it('The Matriarch: every CHARM trick is answered with a plate; 2 back unless you ate on that string', () => {
    const t = table({ cust: 'matriarch', hand: ['tea', 'nod'], strings: [2, 3] }).play('tea')
    expect([...t.hand, ...t.pile]).toContain('plate')
    expect(moveInfo(t.run)[0]).toMatchObject({ sign: 'back', n: 2 })
    const eaten = table({ cust: 'matriarch', hand: ['plate'], strings: [2, 3], tile: 3 }).play('plate')
    expect([eaten.tile, eaten.s.soft.now, eaten.gone]).toEqual([2, 1, ['plate']])
  })

  it('The Man of Round Numbers: 1,376 becomes 1,000; 1,600 becomes 2,000', () => {
    const after = (coins: number) => table({ cust: 'round', hand: ['nod'], strings: [1, 3], coins }).play('nod').price
    expect([1376, 1600, 95, 4, 1000].map(after)).toEqual([1000, 2000, 100, 4, 1000])
    // From the stool: every sale is rounded up, here 1,050.
    expect(table({ stools: ['round'], hand: ['nod'], pile: ['nod'], coins: 1000, played: 1 }).takeHand().price).toBe(2000)
  })

  it('The Duchess and the Small Dog: she follows only when the leash is tight; the dog comes home', () => {
    const t = table({ cust: 'duchess', hand: ['silly', 'go', 'friend', 'friend'], strings: [9, 3] }).play('silly')
    expect([t.tile, t.s.other]).toEqual([2, 0])
    t.play('go')
    expect([t.tile, t.s.other]).toEqual([5, 3])
    expect(t.may('hand')).toBe(false)
    t.play('friend').play('friend')
    expect([t.tile, t.s.other, t.s.all.homes, t.s.soft.now]).toEqual([0, 2, 1, 1])
    expect(t.may('hand')).toBe(true)
  })

  it('The Retired Admiral: every move the numbers shift one tile, and he staggers', () => {
    const t = table({ cust: 'admiral', hand: ['nod', 'nod', 'run'], strings: [1, 1, 3] }).play('nod')
    expect([t.numbers, t.tile]).toEqual([[0, 2.5, 1.2, 1.4, 1.7, 2], 1])
    t.play('nod')
    expect(t.all('home')[0]).toMatchObject({ tile: 2, x: 2.5 })
    expect(t.s.soft.now).toBe(1)
  })

  it('The Philosopher: every move the numbers on the carpet are shuffled', () => {
    const t = table({ cust: 'philosopher', hand: ['nod', 'nod', 'nod', 'nod'], strings: [1, 3] }).play('nod')
    expect(t.saw({ e: 'runner', by: 'cust:philosopher' })).toBe(true)
    t.swallow('nod').swallow('nod').swallow('nod').swallow('nod')
    expect(t.s.soft.now).toBe(1)
  })

  it('The Cat: your tricks do not move it, not even “Home”; every silent bead brings it 1 closer', () => {
    const t = table({ cust: 'cat', hand: ['friend', 'walk', 'nod', 'nod'], tile: 4 }).play('friend').play('walk')
    expect(t.tile).toBe(4)
    expect(t.swallow('nod').swallow('nod').tile).toBe(3)
    expect(moveInfo(t.run)[0]!.odds).toHaveLength(6)
    expect(t.s.rent).toBe(0)
  })
})

describe('Full Moon', () => {
  it('every Big Name also has the habit of an ordinary customer', () => {
    const t = table({ cust: 'carat', seasons: ['moon'], hand: ['nod', 'nod'], strings: [1, 3] })
    const borrowed = t.s.actors[1]!.by
    expect(borrowed).toMatch(/^cust:(critic|half|contra|tax|poet|hiccup)$/)
    expect(moveInfo(t.run).map((m) => m.by)).toEqual(['cust:carat', borrowed])
    expect(t.play('nod').all('move').map((e) => e.by)).toEqual(['cust:carat', borrowed])
    expect(table({ cust: 'poet', seasons: ['moon'] }).s.actors.filter((a) => a.by.startsWith('cust:'))).toHaveLength(1)
  })
})
