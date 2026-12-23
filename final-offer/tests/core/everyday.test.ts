import { describe, expect, it } from 'vitest'
import { register, shakeOdds } from '../../src/core/index.ts'
import { table } from '../kit.ts'
import { everyday } from './fixtures/everyday.ts'
import { trick } from './fixtures/probe.ts'

register(everyday)
trick('back1', { quick: true, play(t) { t.back(1) } })
trick('back5', { quick: true, play(t) { t.back(5) } })
trick('home', { quick: true, play(t) { t.home() } })
trick('charm', { type: 'CHARM', play() {} })
trick('price', { type: 'PRICE', play() {} })

describe('tricks', () => {
  it('Special Price: +25, 1 back', () => expect(table({ hand: ['special'] }).play('special')).toMatchObject({ gain: 25, tile: 1 }))
  it('Silly Price: +60, 2 back', () => expect(table({ hand: ['silly'] }).play('silly')).toMatchObject({ gain: 60, tile: 2 }))

  it('Pour Tea: 2 closer; at the counter +15', () => {
    expect(table({ hand: ['tea'], tile: 4 }).play('tea')).toMatchObject({ gain: 0, tile: 2 })
    expect(table({ hand: ['tea'] }).play('tea')).toMatchObject({ gain: 15, tile: 0 })
  })

  it('Sit, Sit!: 1 closer, they skip their next move', () => {
    const t = table({ cust: 'looker', hand: ['sit'], tile: 3, bead: 2 }).play('sit')
    expect(t.tile).toBe(2)
    expect(t.saw({ e: 'skipped', by: 'skip' })).toBe(true)
  })

  it('I Sell at a Loss!: −20%, 1 closer, the next PRICE trick one more time', () => {
    const t = table({ hand: ['loss', 'tea', 'special'], tile: 5 }).play('loss')
    expect(t).toMatchObject({ price: 80, tile: 4 })
    t.play('tea').play('special')
    expect(t).toMatchObject({ gain: 40, tile: 4 })
  })

  it('Look at the Stitching: Quick, +20', () => expect(table({ hand: ['stitch'] }).play('stitch')).toMatchObject({ gain: 20, s: { bead: 0 } }))

  it('For You, My Friend: Quick, 3 closer, −10%, after the homecoming', () => {
    const t = table({ hand: ['friend'], tile: 3 }).play('friend')
    expect(t).toMatchObject({ price: 153, tile: 0, s: { bead: 0 } })
  })

  it('Walk With Me: to tile 3 from wherever', () => {
    expect(table({ hand: ['walk'] }).play('walk').tile).toBe(3)
    expect(table({ hand: ['walk'], tile: 5 }).play('walk')).toMatchObject({ tile: 3, phase: 'talk' })
  })

  it('Come Back, My Friend!: 4 closer', () => expect(table({ hand: ['come'], tile: 5 }).play('come').tile).toBe(1))
  it('Fine. Go.: Quick, 3 back', () => expect(table({ hand: ['go'] }).play('go')).toMatchObject({ tile: 3, s: { bead: 0 } }))
  it('Really?: takes a bead, gone after, 2 back when flipped', () => {
    expect(table({ hand: ['doubt'] }).play('doubt')).toMatchObject({ gone: ['doubt'], s: { bead: 1 } })
    expect(shakeOdds(table({ played: 1, pile: ['doubt', 'back5'], tile: 0 }).takeHand().run)).toMatchObject({ breaks: 2 })
  })
})

describe('customers', () => {
  const nods = ['nod', 'nod', 'nod', 'nod']

  it('Miss Just-Looking: starts on 3, 1 back; two homecomings touch her', () => {
    const t = table({ cust: 'looker', hand: ['home', 'back1', 'home', 'nod'], strings: [1, 1] })
    expect(t.tile).toBe(3)
    expect(t.play('home').s.soft.now).toBe(1)
    expect(t.play('back1').play('home').s.soft).toEqual({ now: 2, goal: 2 })
    expect(t.play('nod').tile).toBe(1)
  })

  it('… and her gift stops a customer on the doorstep once', () => {
    const t = table({ stools: ['looker'], hand: ['back5', 'back5'], tile: 1 }).play('back5')
    expect(t).toMatchObject({ tile: 5, phase: 'talk' })
    expect(t.play('back5').phase).toBe('last')
  })

  it('The Man on the Phone: 3 back, 2 closer; the doorstep touches him; his gift is ×1.2 there', () => {
    const t = table({ cust: 'phone', hand: nods, strings: [1, 1, 1, 1] }).play('nod')
    expect(t.tile).toBe(4)
    expect(t.play('nod').tile).toBe(2)
    expect(t.play('nod').s.soft.now).toBe(1)
    expect(table({ stools: ['phone'], hand: ['back1'], tile: 4 }).play('back1').price).toBe(120)
  })

  it('Mr. Half-Price: half the coins, half the way back rounded up; falls touch him', () => {
    const t = table({ cust: 'half', hand: ['special', 'loss', 'nod'], tile: 4, strings: [2, 9] }).play('special')
    expect(t.gain).toBe(13)
    expect(t.play('loss').tile).toBe(2)
    expect(t.s.soft.now).toBe(1)
    expect(table({ stools: ['half'], hand: ['silly'] }).play('silly').gain).toBe(90)
  })

  it('The Contrarian: turned after every move, but not after a skipped one', () => {
    const t = table({ cust: 'contra', hand: ['nod', 'back1', 'back1', 'nod'], tile: 3, strings: [1, 1, 1] }).play('nod').play('back1')
    expect(t.tile).toBe(2)
    expect(t.play('nod').play('back1').tile).toBe(3)
    const s = table({ cust: 'contra', hand: ['sit', 'back1'], tile: 3, strings: [1, 1] }).play('sit').play('back1')
    expect(s.tile).toBe(3)
  })

  it('… a PRICE trick that brings him home touches him; his gift counts the first homecoming one tile farther', () => {
    const t = table({ cust: 'contra', hand: ['nod', 'special'], tile: 1, strings: [1, 3] }).play('nod').play('special')
    expect(t.tile).toBe(0)
    expect(t.s.soft.now).toBe(1)
    const g = table({ stools: ['contra'], hand: ['home', 'back1', 'home'], tile: 2 }).play('home')
    expect(g.price).toBe(170)
    expect(g.play('back1').play('home').price).toBe(204)
  })

  it('The Napper: sleeps, sleeps, 4 back; his gift lets everybody sleep first', () => {
    const t = table({ cust: 'napper', hand: nods, strings: [1, 1, 1, 1] }).play('nod').play('nod')
    expect(t.tile).toBe(0)
    expect(t.play('nod').tile).toBe(4)
    expect(table({ cust: 'napper', played: 1, pile: ['back5'] }).takeHand().s.soft.now).toBe(1)
    expect(table({ cust: 'looker', stools: ['napper'], hand: ['nod'], strings: [1, 1] }).play('nod').tile).toBe(3)
  })

  it('The Critic: two of the same type 2 back, else 1 closer; three types touch him, and his gift is ×1.2', () => {
    expect(table({ cust: 'critic', hand: ['nod', 'nod'], strings: [2, 1] }).play('nod').play('nod').tile).toBe(4)
    const t = table({ cust: 'critic', hand: ['nod', 'charm', 'price'], strings: [3, 1] }).play('nod').play('charm').play('price')
    expect(t.tile).toBe(1)
    expect(t.s.soft.now).toBe(1)
    const g = table({ stools: ['critic'], hand: ['nod', 'charm', 'price', 'nod'], strings: [9] }).play('nod').play('charm').play('price')
    expect(g.price).toBe(120)
    expect(g.play('nod').price).toBe(144)
  })

  it.each([['price', 130, 2], ['charm', 140, 0], ['nod', 100, 4]])('The Gambler flips your top trick: %s', (top, price, tile) => {
    const t = table({ cust: 'gambler', hand: [...nods, 'nod'], pile: ['nod', top], strings: [1, 1] }).play('nod')
    expect(t).toMatchObject({ price, tile })
    expect(t.saw({ e: 'flip', id: top, by: 'cust:gambler' })).toBe(true)
  })

  it('Auntie Pockets takes the trick on the left and its steps, and nothing else of it', () => {
    const t = table({ cust: 'auntie', hand: ['silly', 'nod', 'nod', 'nod', 'nod'], tile: 1, strings: [1, 1] }).play('nod')
    expect(t).toMatchObject({ price: 100, tile: 3 })
    expect(t.s.pocket).toHaveLength(1)
    expect(t.hand).toEqual(Array(5).fill('nod'))
    expect(t.s.soft.now).toBe(1)
    expect(t.saw({ e: 'card', id: 'silly', from: 'hand', to: 'pocket' })).toBe(true)
  })

  it('… home she empties them at once, the trick that brought her included', () => {
    const t = table({ cust: 'auntie', hand: ['tea', 'nod', 'nod', 'nod', 'nod'], tile: 2, strings: [1, 1] }).play('nod')
    expect(t.price).toBe(140)
    expect(t.s.pocket).toHaveLength(0)
    expect(t.hand).toEqual(['tea', 'nod', 'nod', 'nod', 'nod'])
  })

  it('… her gift: two free swallows, which go into her pocket', () => {
    const t = table({ stools: ['auntie'], hand: ['silly', 'tea', 'nod'] }).swallow('silly').swallow('tea')
    expect(t.s.bead).toBe(0)
    expect(t.s.pocket.map((uid) => t.s.cards[uid]!.id)).toEqual(['silly', 'tea'])
    expect(t.discard).toEqual([])
    expect(t.takeHand().s.discard.concat(t.s.pile).some((uid) => t.s.cards[uid]!.id === 'silly')).toBe(false)
  })

  it('The Kid With One Coin: the price is one coin, favours for homecomings, no rent', () => {
    const t = table({ cust: 'kid', hand: ['silly', 'home'] })
    expect(t).toMatchObject({ price: 1, s: { rent: 0 } })
    expect(t.play('silly').play('home')).toMatchObject({ price: 1, run: { favours: 1 } })
    const sold = table({ cust: 'kid', played: 1, pile: ['nod'] }).takeHand()
    expect(sold.run.sales[0]).toMatchObject({ price: 1, favours: 0, biscuit: 0, soft: true })
    expect(sold.run.stools).toEqual(['kid'])
    expect(table({ stools: ['kid'], played: 1, pile: ['nod'], rent: 100 }).takeHand().run.favours).toBe(2)
  })

  it('The Shy One: on the doorstep, PRICE tricks push 1 more, 1 closer every move', () => {
    const t = table({ cust: 'shy', hand: ['back1', 'special', 'nod'], strings: [1, 9] })
    expect(t.tile).toBe(5)
    t.s.tile = 2
    expect(t.play('back1').tile).toBe(3)
    t.s.tile = 1
    expect(t.play('special').tile).toBe(2)
    const s = table({ cust: 'shy', hand: ['home', 'back5'] }).play('home')
    expect(s.s.soft.now).toBe(1)
    expect(s.play('back5').s.soft.now).toBe(0)
    expect(table({ cust: 'looker', stools: ['shy'] }).tile).toBe(2)
  })
})

describe('goods', () => {
  it('Backgammon Set: doubles pay twice, only on risky shakes', () => {
    const paid = new Set<number>()
    for (let seed = 0; seed < 40; seed++) {
      const t = table({ seed, goods: 'backgammon', played: 1, pile: ['nod', 'nod', 'nod', 'nod', 'back5'], coins: 1000, reach: 4 }).takeHand()
      t.stack('nod').shake()
      paid.add(t.all('hold')[0]!.r as number)
    }
    expect([...paid].sort()).toEqual([expect.any(Number), expect.any(Number)])
    const [once, twice] = [...paid].sort((a, b) => a - b)
    expect(twice).toBeCloseTo(once! * 2)
  })

  it('Clock: beads 6 and 12 are ×1.2', () => {
    const t = table({ goods: 'clock', hand: ['nod'], strings: [12], coins: 100 })
    for (let i = 1; i <= 11; i++) t.play('nod')
    expect(t.price).toBe(120)
  })
})

describe('ribbons', () => {
  it('Red: Quick', () => expect(table({ hand: ['silly+red'] }).play('silly').s.bead).toBe(0))
  it('Black: 1 back as well', () => expect(table({ hand: ['silly+black'] }).play('silly').tile).toBe(3))
  it('Gold: the first time one more time, not when flipped', () => {
    const t = table({ hand: ['special+gold', 'nod', 'nod', 'nod', 'nod'], pile: [] }).play('special')
    expect(t.gain).toBe(50)
    expect(t.play('special').gain).toBe(25)
    expect(table({ played: 1, pile: ['special+gold'] }).takeHand().tile).toBe(2)
  })
})
