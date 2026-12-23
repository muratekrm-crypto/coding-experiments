import { describe, expect, it } from 'vitest'
import { register, shakeOdds } from '../../src/core/index.ts'
import type { Hand } from '../../src/core/index.ts'
import { table } from '../kit.ts'
import { everyday } from './fixtures/everyday.ts'
import { customer, goods, regular, ribbon, trick } from './fixtures/probe.ts'

register(everyday)
trick('back1', { play(t) { t.back(1) } })
trick('back2', { play(t) { t.back(2) } })
trick('closer1', { type: 'CHARM', play(t) { t.closer(1) } })
trick('closer3', { type: 'CHARM', play(t) { t.closer(3) } })
trick('loud', { type: 'PRICE', play(t) { t.add(100); t.mul(3); t.glasses(2); t.skip(); t.beads(2); t.junk('nod'); t.closer(1) } })
trick('says', { play(t) { t.back(3) }, flip(t) { t.closer(1); t.add(40); t.mul(0.5) } })
trick('grab', { play(t) { t.go(2); t.grab() } })
trick('option', { choose: { of: 2, flipped: 1 }, play(t) { if (t.pick[0] === 1) t.closer(2); else t.back(5) } })
trick('double', { play() {}, flip(t) { t.pays(2) } })
trick('later', { play() {}, flip(t) { t.paysLater(0.1) } })
const pile = (...tricks: string[]): string[] => tricks

/** Their hand is taken; the pile is exactly this one. */
const shaking = (setup: Parameters<typeof table>[0]) => table({ played: 1, ...setup }).takeHand()

describe('7 The handshake', () => {
  it('7.1 allowed within reach, once a trick was played or swallowed', () => {
    const t = table({ hand: ['nod', 'nod'], tile: 2 })
    expect(t.may('hand')).toBe(false)
    expect(t.swallow('nod').may('hand')).toBe(true)
    const far = table({ hand: ['nod'], tile: 3 }).play('nod')
    expect(far.may('hand')).toBe(false)
    expect(() => far.takeHand()).toThrow('illegal')
    expect(table({ hand: ['nod'], tile: 3, reach: 3 }).play('nod').may('hand')).toBe(true)
  })

  it('7.2 the price is remembered, waiting marks are gone, everything that is not gone becomes one pile', () => {
    const t = table({ hand: ['doubt', 'loss', 'back2'], pile: pile('back2', 'back2'), discard: ['back2'], tile: 2 }).play('doubt').play('loss')
    expect(t.s.marks.more).toHaveLength(1)
    t.takeHand()
    expect(t.s.shook).toMatchObject({ price: 80, coins: 100, mult: 0.8 })
    expect(t.s.marks.more).toHaveLength(0)
    expect(t.s.pile).toHaveLength(5)
    expect(t.s.hand).toHaveLength(0)
    expect(t.saw({ e: 'reach', price: 80, tile: 1, pile: 5 })).toBe(true)
  })

  it('7.2 what was held back never happens', () => {
    customer('holder', { beforeTrick(h, p) { p.held = h.by } })
    const t = table({ cust: 'holder', hand: ['nod', 'loud'], pile: pile('nod') }).play('loud').takeHand()
    expect(t.s.held).toEqual([])
    expect(t.all('happen')).toHaveLength(0)
  })

  it('7.2 `hands` comes before the price is remembered', () => {
    goods('chandelier', { hands(h) { h.mul(0.5) } })
    expect(shaking({ goods: 'chandelier', pile: pile('back2'), tile: 1 }).s.shook!.price).toBe(50)
  })

  it('7.3 the customer pulls one step, then the top trick is flipped', () => {
    const t = shaking({ pile: pile('back1', 'back2') })
    expect(t.phase).toBe('shake')
    t.stack('back1').shake()
    expect(t.story.filter((e) => e !== 'carried').slice(0, 4)).toEqual(['shake', 'walk', 'flip', 'walk'])
    expect(t.all('walk').slice(0, 2).map((w) => [w.from, w.to, w.why])).toEqual([[0, 1, 'pull'], [1, 2, 'trick']])
  })

  it('7.3 the pull is held by a glass, and not turned round', () => {
    const t = table({ hand: ['nod'], pile: pile('nod'), glasses: 1 }).play('nod').takeHand()
    expect(t.saw({ e: 'blocked', by: 'glass' })).toBe(true)
    const c = table({ cust: 'contra', hand: ['nod'], pile: pile('back2', 'back2'), tile: 1 })
    c.s.actors[0]!.mem.turned = true
    c.play('nod').takeHand()
    expect(c.all('walk').map((w) => w.to).slice(0, 2)).toEqual([2, 0])
  })

  it('7.3 only its steps happen, everything else stays silent', () => {
    const t = shaking({ pile: pile('loud') })
    expect(t.saw({ e: 'flip', id: 'loud' })).toBe(true)
    expect(t.s).toMatchObject({ glasses: 0, strings: [3, 3, 3, 3] })
    expect(t.s.marks.skip).toBe(false)
    expect(t.s.cards).toHaveLength(1)
    // Home from tile 1 with ×1.2, then 5% of the 100 you shook on.
    expect(t.price).toBe(125)
  })

  it('7.3 or what its Flipped text says; the lowering part does nothing', () => {
    // Pulled to tile 1, home: ×1.2. +40 × 1.2. ×0.5 does nothing. 5% of 100.
    expect(shaking({ pile: pile('says') }).price).toBe(173)
  })

  it('7.3 as often as rules say it happens, and it does not count as played', () => {
    customer('twins', { times(_, p) { p.times++ } })
    const t = table({ cust: 'twins', hand: ['nod'], pile: pile('back1'), reach: 9 }).play('nod').takeHand()
    expect(t.all('walk').filter((w) => w.why === 'trick')).toHaveLength(2)
    expect(t.s.all.played).toBe(1)
  })

  it('7.3 a trick with a choice takes the one marked in its data', () => {
    expect(shaking({ pile: pile('option'), tile: 2 })).toMatchObject({ tile: 1, phase: 'done' })
  })

  it('7.3 a homecoming brings its number, on the whole price', () => {
    // Pulled to tile 3, home with ×1.7, then 5% of the 100 you shook on.
    expect(shaking({ pile: pile('closer3'), tile: 2 }).price).toBe(175)
  })

  it('7.4 out of reach the grip breaks: back to the price you shook on, and the last call', () => {
    const t = shaking({ pile: pile('back2', 'back2', 'back2'), tile: 1, coins: 400 }).shake()
    expect(t.phase).toBe('last')
    expect(t.price).toBe(400)
    expect(t.saw({ e: 'break', to: 400 })).toBe(true)
    expect(t.s.last).toMatchObject({ way: 'grip', price: 400 })
  })

  it('7.4 if something says that the break holds, they are put on the farthest tile within reach', () => {
    regular('firm', { broke(h) { if (h.mem.used) return false; h.mem.used = true; return true } })
    const t = shaking({ stools: ['firm'], pile: pile('back2', 'back2'), tile: 2 })
    expect(t.saw({ e: 'saved', tile: 2, by: 'gift:firm' })).toBe(true)
    expect(t.tile).toBe(2)
    expect(t.phase).toBe('shake')
    ribbon('eye', { rule: { broke: () => true } })
    expect(shaking({ pile: pile('back2+eye'), tile: 2 }).phase).toBe('done')
  })

  it.each([[1, 11, 0.1], [3, 9, 0.35], [6, 6, 1], [9, 3, 2]])('7.5 fair odds: %i of them break, %i hold: %f', (breaks, holds, r) => {
    const t = shaking({ pile: [...Array<string>(breaks).fill('back2'), ...Array<string>(holds).fill('closer1')], tile: 2, coins: 1000 })
    expect(shakeOdds(t.run)).toMatchObject({ of: breaks + holds, breaks })
    t.stack('closer1').shake()
    expect(t.all('hold')[0]).toMatchObject({ r, risky: true, from: 1000, to: 1000 * (1 + r) })
  })

  it('7.5 the odds are rounded to 5% and never pay less than 5%', () => {
    const t = shaking({ pile: [...Array<string>(60).fill('closer1'), 'back2'], tile: 2, coins: 1000 }).stack('closer1').shake()
    expect(t.all('hold')[0]).toMatchObject({ r: 0.05, risky: true })
  })

  it('7.5 if every trick would break it, a shake would pay 200%', () => {
    const t = shaking({ pile: pile('back2', 'back2'), tile: 2 }).shake()
    expect(t.saw({ e: 'shake', r: 2, breakers: 2, of: 2 })).toBe(true)
  })

  it('7.5 the gain is a share of the price you shook on, a plain amount; later multipliers apply to it', () => {
    const t = table({ hand: ['nod'], pile: pile('closer1', 'closer1', 'closer1'), tile: 0, coins: 1000 }).play('nod').takeHand()
    const holds = t.all('hold')
    expect(holds).toHaveLength(4)
    const homes = t.all('home').reduce((x, h) => x * (h.x as number), 1)
    expect(t.price).toBeGreaterThanOrEqual(Math.floor(1000 * homes + 200 - 1))
    expect(t.s.mult).toBeCloseTo(homes)
  })

  it('7.5 rules change what a shake pays: shares, times, the whole price', () => {
    const risky = shaking({ stools: ['gambler'], pile: pile('back2', 'closer1'), tile: 2, coins: 1000 }).stack('closer1').shake()
    expect(risky.all('hold')[0]!.r).toBeCloseTo(1.15)
    regular('gloves', { pay(_, p) { if (!p.risky) p.r = 0.15 } })
    expect(shaking({ stools: ['gloves'], pile: pile('nod') }).price).toBe(115)
    regular('never', { pay(_, p) { p.whole = true } })
    // Home with ×1.2, and 5% of 120 instead of 100.
    expect(shaking({ stools: ['never'], pile: pile('closer1') }).price).toBe(126)
  })

  it('7.5 “this shake pays twice”, “every later shake pays 10% more”', () => {
    expect(shaking({ pile: pile('double'), coins: 1000 }).price).toBe(1100)
    const later = shaking({ pile: pile('later', 'later', 'later'), coins: 1000, reach: 9 })
    expect(later.all('hold').map((h) => +(h.r as number).toFixed(4))).toEqual([0.05, 0.055, 0.06])
  })

  it('7.6 b is found by trying every trick, and names the breakers and where they would take them', () => {
    const t = shaking({ pile: ['nod', 'back2', 'back2', 'closer1', 'go'], tile: 2 })
    expect(shakeOdds(t.run)).toEqual({
      unsure: false, of: 5, breaks: 4, r: 2, gain: 200, price: 300,
      breakers: expect.arrayContaining([
        expect.objectContaining({ id: 'back2', count: 2, tile: 5, out: false }),
        expect.objectContaining({ id: 'go', count: 1, tile: 5, out: true }),
        expect.objectContaining({ id: 'nod', count: 1, tile: 3, out: false }),
      ]) as unknown,
    })
  })

  it('7.6 trying changes nothing', () => {
    const t = shaking({ pile: ['nod', 'back2'], tile: 2 })
    const before = JSON.stringify(t.run)
    shakeOdds(t.run)
    expect(JSON.stringify(t.run)).toBe(before)
  })

  it('7.7 shakes nobody can lose run by themselves; then you say shake or sold', () => {
    const t = shaking({ pile: ['nod', 'nod', 'nod', 'nod'] })
    expect(t.all('hold')).toHaveLength(2)
    expect(t.tile).toBe(2)
    expect(t.legal()).toEqual([{ a: 'shake' }, { a: 'sold' }])
    expect(t.sold().saw({ e: 'sold', price: 110, way: 'hand' })).toBe(true)
  })

  it('7.7 an empty pile means sold', () => {
    expect(table({ hand: ['nod', 'nod'], pile: [] }).play('nod').takeHand().phase).toBe('done')
  })

  it('7.7 a rule may not let you say “sold” yet', () => {
    customer('strong', { maySell: (h: Hand) => h.s.shook!.risky >= 3 }, { reach: 4 })
    const t = table({ cust: 'strong', hand: ['nod'], pile: pile('back2', 'back2'), tile: 4 }).play('nod').takeHand()
    expect(t.legal()).toEqual([{ a: 'shake' }])
    expect(() => t.sold()).toThrow('illegal')
  })

  it('a trick may take their hand as soon as it is over', () => {
    const t = table({ hand: ['grab', 'back2'], pile: pile('back2'), tile: 5 }).play('grab')
    expect(t.phase).toBe('shake')
    expect(t.s.pile).toHaveLength(3)
    expect(table({ hand: ['grab'], tile: 5, reach: 1 }).play('grab').phase).toBe('talk')
  })
})
