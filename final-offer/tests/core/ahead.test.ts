import { describe, expect, it } from 'vitest'
import { act, callOdds, clone, doorstep, homePrice, moveInfo, movesOf, preview, priceOf, register, shakeOdds } from '../../src/core/index.ts'
import type { Action } from '../../src/core/index.ts'
import { table } from '../kit.ts'
import { everyday } from './fixtures/everyday.ts'
import { back, closer } from '../../src/core/index.ts'
import { customer, goods, season, trick } from './fixtures/probe.ts'

register(everyday)
trick('back1', { play(t) { t.back(1) } })
trick('back5', { play(t) { t.back(5) } })
trick('back2', { play(t) { t.back(2) } })
trick('home', { quick: true, play(t) { t.home() } })
trick('lookThree', { play(t) { t.add(10); t.look(3) } })
trick('closer1', { type: 'CHARM', play(t) { t.closer(1) } })
const look = (t: ReturnType<typeof table>, name: string) => preview(t.run, { a: 'play', uid: t.s.hand.find((uid) => t.s.cards[uid]!.id === name)! })

describe('preview', () => {
  it('where they would stand, what the price would be, and the price if they came home from there', () => {
    const t = table({ hand: ['silly'] })
    expect(look(t, 'silly')).toMatchObject({ now: { tile: 2, price: 160, home: 224 }, moves: false, leaves: false, homes: 0, unsure: false })
  })

  it('changes nothing', () => {
    const t = table({ cust: 'gambler', hand: ['silly', 'nod'], strings: [1, 1] })
    const before = JSON.stringify(t.run)
    look(t, 'silly')
    moveInfo(t.run)
    doorstep(t.run)
    homePrice(t.run)
    expect(JSON.stringify(t.run)).toBe(before)
  })

  it('the trick and the move are told apart', () => {
    const t = table({ cust: 'looker', hand: ['silly'], tile: 1, bead: 2 })
    expect(look(t, 'silly')).toMatchObject({ now: { tile: 3 }, then: { tile: 4 }, moves: true })
  })

  it('coming home for ×n', () => {
    expect(look(table({ hand: ['home'], tile: 3 }), 'home')).toMatchObject({ homes: 1.7, now: { tile: 0, price: 170 } })
  })

  it('leaving, and who stops them', () => {
    expect(look(table({ hand: ['back5'], tile: 3 }), 'back5')).toMatchObject({ leaves: true, stops: [] })
    expect(look(table({ hand: ['back5'], tile: 3, stools: ['looker'] }), 'back5')).toMatchObject({ leaves: false, stops: ['gift:looker'], now: { tile: 5 } })
    expect(look(table({ hand: ['back2'], tile: 5, glasses: 2 }), 'back2')).toMatchObject({ leaves: true, stops: ['glass'] })
    expect(look(table({ hand: ['nod'], tile: 5 }), 'nod')).toMatchObject({ leaves: true })
  })

  it('the hands meet at the end', () => {
    expect(look(table({ hand: ['nod'], strings: [1] }), 'nod')).toMatchObject({ hands: true, then: { price: 100 } })
  })

  it('what chance or a hidden trick decides is not told', () => {
    for (const top of ['silly', 'tea', 'nod']) {
      const t = table({ cust: 'gambler', hand: ['nod', 'nod', 'nod', 'nod', 'nod'], pile: ['nod', top], strings: [1, 1] })
      expect(look(t, 'nod')).toMatchObject({ unsure: true, now: { tile: 2, price: 100 }, then: { tile: 2, price: 100 } })
    }
    customer('dicey', {}, { moves: [{ sign: 'dice', do(h) { h.back(h.dice(3)) } }] })
    expect(look(table({ cust: 'dicey', hand: ['back1'], strings: [1, 1] }), 'back1')).toMatchObject({ unsure: true, then: { tile: 1 } })
    expect(look(table({ hand: ['lookThree'] }), 'lookThree')).toMatchObject({ unsure: true, now: { price: 110 } })
  })

  it('that the wind will take a trick, but not which', () => {
    season('wind', { tile(h, tile) { if (tile === h.lastTile) h.draught() } })
    const seen = look(table({ seasons: ['wind'], hand: ['back1', 'silly', 'tea'], tile: 4 }), 'back1')
    expect(seen.draught).toBe(true)
    expect(JSON.stringify(seen)).not.toMatch(/silly|tea/)
  })

  it('is what really happens', () => {
    for (let seed = 1; seed < 60; seed++) {
      const t = table({ seed, cust: 'half', stools: ['phone', 'looker'], hand: ['silly', 'tea', 'loss', 'friend', 'go'], pile: ['special', 'come', 'sit', 'walk'] })
      for (let i = 0; i < 12 && t.phase === 'talk'; i++) {
        const actions = t.legal().filter((a) => a.a === 'play')
        const action: Action = actions[(seed * 31 + i * 17) % actions.length]!
        const seen = preview(t.run, action)
        t.act(action)
        if (seen.hands || seen.leaves) continue
        expect({ tile: t.tile, price: t.price }).toEqual({ tile: seen.then.tile, price: seen.then.price })
      }
    }
  })
})

describe('movesOf', () => {
  it('says what every string ends with, before and after, if the habit is a list', () => {
    const t = table({ cust: 'phone', strings: [3, 3, 3], string: 1 })
    expect(movesOf(t.run).map((all) => all.map(({ sign, n }) => `${sign} ${n}`))).toEqual([['back 3'], ['closer 2'], ['back 3']])
  })

  it('says only what is announced if they decide at the table', () => {
    const t = table({ cust: 'critic', strings: [3, 3, 3], string: 1, tile: 3 })
    expect(movesOf(t.run).map((all) => all.length)).toEqual([0, 1, 0])
    expect(movesOf(t.run)[1]).toEqual(moveInfo(t.run))
  })
})

describe('moveInfo', () => {
  it('the announced move, where it would lead, and who strikes it down', () => {
    expect(moveInfo(table({ cust: 'looker' }).run)).toEqual([
      { string: 0, by: 'cust:looker', sign: 'back', n: 1, say: 'Just looking.', odds: [], skipped: '', to: 4, leaves: false },
    ])
    expect(moveInfo(table({ cust: 'looker', stools: ['napper'] }).run)[0]).toMatchObject({ skipped: 'gift:napper', to: 3 })
    expect(moveInfo(table({ cust: 'looker', marks: { skip: true } }).run)[0]).toMatchObject({ skipped: 'skip' })
  })

  it('that a move would send them out', () => {
    expect(moveInfo(table({ cust: 'looker', tile: 5 }).run)[0]).toMatchObject({ leaves: true })
    expect(moveInfo(table({ cust: 'looker', tile: 5, stools: ['looker'] }).run)[0]).toMatchObject({ leaves: false, to: 5 })
  })

  it('changes with the table: half the way, the last two tricks, the trick on the left', () => {
    const t = table({ cust: 'half', tile: 5 })
    expect(moveInfo(t.run)[0]).toMatchObject({ sign: 'closer', n: 3, to: 2 })
    const c = table({ cust: 'critic', hand: ['nod', 'nod'] }).play('nod')
    expect(moveInfo(c.run)[0]).toMatchObject({ sign: 'closer', n: 1 })
    expect(moveInfo(c.play('nod').run)[0]).toMatchObject({ sign: 'back', n: 2 })
    expect(moveInfo(table({ cust: 'auntie', hand: ['silly', 'nod'], tile: 1 }).run)[0]).toMatchObject({ sign: 'pocket', to: 3 })
  })

  it('chance stays chance', () => {
    expect(moveInfo(table({ cust: 'gambler', pile: ['nod'] }).run)[0]).toMatchObject({ sign: 'flip', to: -1, leaves: false })
    customer('coin', {}, { moves: [{ sign: 'coin', odds: [{ sign: 'back', n: 2, p: 0.5 }, { sign: 'closer', n: 2, p: 0.5 }], do(h) { if (h.chance(0.5)) h.back(2); else h.closer(2) } }] })
    expect(moveInfo(table({ cust: 'coin' }).run)[0]).toMatchObject({ to: -1, odds: [{ sign: 'back' }, { sign: 'closer' }] })
  })

  it('customers who show more than one move', () => {
    customer('general', {}, { moves: [back(2), closer(3), back(3), back(4)], shows: 4 })
    const t = table({ cust: 'general', hand: ['nod'], strings: [1, 3, 3, 3] })
    expect(moveInfo(t.run).map((m) => [m.string, m.sign, m.n])).toEqual([[0, 'back', 2], [1, 'closer', 3], [2, 'back', 3], [3, 'back', 4]])
    expect(moveInfo(t.play('nod').run)).toHaveLength(3)
  })
})

describe('doorstep', () => {
  it('the second bubble: the next bead sends them off, unless somebody stops them', () => {
    expect(doorstep(table({ tile: 4 }).run)).toBeNull()
    expect(doorstep(table({ tile: 5 }).run)).toEqual({ leaves: true, stops: '' })
    expect(doorstep(table({ tile: 5, glasses: 1 }).run)).toEqual({ leaves: false, stops: 'glass' })
    expect(doorstep(table({ tile: 5, stools: ['looker'] }).run)).toEqual({ leaves: false, stops: 'gift:looker' })
  })
})

describe('odds', () => {
  it('of the next shake, and during the talk of the first one', () => {
    const t = table({ played: 1, hand: ['back2', 'closer1'], pile: ['closer1', 'closer1'], tile: 2 })
    const first = shakeOdds(t.run)
    expect(first).toMatchObject({ of: 4, breaks: 1, r: 0.35, gain: 35, price: 135 })
    expect(shakeOdds(t.takeHand().run)).toEqual(first)
  })

  it('are what happens when every trick is tried', () => {
    const t = table({ played: 1, stools: ['looker'], pile: ['silly', 'tea', 'nod', 'walk', 'go', 'come', 'back1', 'friend'], tile: 1, glasses: 1 }).takeHand()
    const { breaks, breakers } = shakeOdds(t.run)
    const breaking = t.s.pile.filter((uid) => {
      const copy = clone(t.run)
      const { pile } = copy.haggle!
      pile.push(pile.splice(pile.indexOf(uid), 1)[0]!)
      act(copy, { a: 'shake' })
      return copy.haggle!.phase === 'last' && copy.haggle!.shook!.shakes === t.s.shook!.shakes + 1
    })
    expect(breaking).toHaveLength(breaks)
    expect(new Set(breaking.map((uid) => t.s.cards[uid]!.id))).toEqual(new Set(breakers.map((b) => b.id)))
  })

  it('say what the rules pay, but not what dice will', () => {
    goods('dicey', { hold(h, p) { if (h.dice(2)) p.times = 2 } })
    expect(shakeOdds(table({ goods: 'dicey', played: 1, pile: ['nod'] }).run).r).toBe(0.05)
  })

  it('of the last call', () => {
    const t = table({ hand: ['back5'], pile: ['tea', 'nod', 'nod'], tile: 5, coins: 101 }).play('back5')
    expect(callOdds(t.run)).toEqual({ of: 4, hits: 1, half: 51, full: 303 })
    expect(priceOf(t.half().s)).toBe(51)
  })
})
