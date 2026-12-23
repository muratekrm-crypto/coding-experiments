import { describe, expect, it } from 'vitest'
import { preview, shakeOdds } from '../../src/core/index.ts'
import { table } from '../kit.ts'
import { customer, regular, trick } from './fixtures/probe.ts'

trick('cheaper', { quick: true, play(t) { t.mul(0.5) } })
trick('kick', { quick: true, play(t) { t.out() } })
trick('charm', { type: 'CHARM', play() {} })
trick('back5', { play(t) { t.back(5) } })

describe('what content may ask', () => {
  it('fell says whose doing it was', () => {
    let who = ''
    regular('ears', { fell(_h, _from, _to, by) { who = by } })
    table({ stools: ['ears'], hand: ['cheaper'] }).play('cheaper')
    expect(who).toBe('trick:cheaper')
  })
  it('typesOf counts what the Mirror Maker added', () => {
    const seen: string[] = []
    regular('eyes', { use(h) { seen.push(...h.typesOf(h.s.pile.at(-1)!)) } })
    const t = table({ stools: ['eyes'], pile: ['charm'] })
    t.s.cards[0]!.also = 'PRICE'
    t.act({ a: 'use', i: 0 })
    expect(seen).toEqual(['CHARM', 'PRICE'])
  })
})

describe('a ceiling', () => {
  customer('capped', { start(h) { h.cap(150) } })

  it('holds in the odds of a handshake', () => {
    const { run } = table({ cust: 'capped', played: 1, tile: 0, pile: ['nod', 'back5'], coins: 120 })
    expect(shakeOdds(run)).toMatchObject({ r: 1, gain: 30, price: 150 })
  })
  it('holds at the door, and the odds there know it', () => {
    const t = table({ cust: 'capped', hand: ['kick'], pile: ['charm'] }).play('kick')
    expect(t.all('last')[0]).toMatchObject({ half: 50, full: 150 })
    expect(t.stack('charm').full().run.sales[0]!.price).toBe(150)
  })
})

it('the forecast does not give away a trick that is drawn and pocketed at once', () => {
  customer('thief', {}, { moves: [{ sign: 'swallow', do(h) {
    const [left] = h.hand
    h.move(left!.uid, 'pocket')
    h.feet(left!.uid)
  } }] })
  const t = table({ cust: 'thief', hand: ['nod', 'nod'], pile: ['back5'], strings: [1, 1] })
  expect(preview(t.run, { a: 'play', uid: t.s.hand[0]! })).toMatchObject({ unsure: true, then: { tile: 0 } })
  expect(preview(t.run, { a: 'play', uid: t.s.hand[1]! })).toMatchObject({ unsure: false, then: { tile: 0 } })
})
