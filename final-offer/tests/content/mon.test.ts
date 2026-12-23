import { describe, expect, it } from 'vitest'
import { signs } from '../../src/art/index.ts'
import { customers as carat } from '../../src/content/customers/carat.ts'
import { customers as monday, threeTypes } from '../../src/content/customers/mon.ts'
import { goods as things } from '../../src/content/goods/mon.ts'
import { act, clone, legal, moveInfo, newRun, preview, priceOf, register, shakeOdds, startHaggle } from '../../src/core/index.ts'
import type { CustomerDef, RunState, TrickType } from '../../src/core/index.ts'
import { everyday, list } from '../core/fixtures/everyday.ts'
import { trick } from '../core/fixtures/probe.ts'
import { table } from '../kit.ts'
import type { Table } from '../kit.ts'

const people = [...monday, ...carat]
register(everyday)
register({ customers: list(people), goods: list(things) })

trick('back1', { quick: true, play(t) { t.back(1) } })
trick('back5', { quick: true, play(t) { t.back(5) } })
trick('closer1', { quick: true, play(t) { t.closer(1) } })
trick('home', { quick: true, play(t) { t.home() } })
trick('push', { type: 'PRICE', quick: true, play(t) { t.back(1) } })
trick('price', { type: 'PRICE', play() {} })
trick('charm', { type: 'CHARM', play() {} })
trick('cheaper', { quick: true, play(t) { t.mul(0.5) } })
trick('double', { quick: true, play(t) { t.mul(2) } })
trick('kick', { quick: true, play(t) { t.out() } })

const nods = (n: number): string[] => Array<string>(n).fill('nod')
/** Somebody whose next trick takes the last bead of the string. */
const atEnd = (cust: string, setup: Table = {}) => table({ cust, hand: nods(5), strings: [1, 1, 1, 1], ...setup })
const bubble = (t: { run: RunState }) => moveInfo(t.run)[0]!
/** Plays nods until so many strings are over. */
function strings(t: ReturnType<typeof table>, n: number) {
  for (let i = 0; i < n; i++) t.play('nod')
  return t
}

describe('words', () => {
  const words = (line: string): number => line.replace(/\[[a-z-]+\]/g, '').split(/\s+/).filter((w) => /[\p{L}\d]/u.test(w)).length
  const known = new Set(Object.keys(signs))
  const unknown = (line: string): string[] => [...line.matchAll(/\[([a-z-]+)\]/g)].map((m) => m[1]!).filter((id) => !known.has(id))

  it.each(people)('$id: short lines, whole sentences, signs that exist', ({ habit, soft, gift }) => {
    expect(words(habit.line)).toBeLessThanOrEqual(8)
    expect(words(soft.line)).toBeLessThanOrEqual(4)
    expect(words(gift.line)).toBeLessThanOrEqual(6)
    for (const { line, text } of [habit, soft, gift]) {
      expect(unknown(line)).toEqual([])
      expect(text).toMatch(/^[A-Z].*\.$/)
      expect(text).not.toMatch(/[[\]'"]/)
    }
  })

  it.each(people)('$id: every move has a drawn sign and words of their own', ({ id }) => {
    const t = atEnd(id, { hand: nods(8), pile: nods(8), tile: 1, marks: { stay: true } })
    for (let i = 0; i < 4 && t.phase === 'talk'; i++) {
      const { sign, say, odds } = bubble(t)
      expect([sign, ...odds.map((o) => o.sign)].filter((name) => !known.has(name))).toEqual([])
      expect(say).toMatch(/^\p{Lu}/u)
      t.play('nod')
    }
  })
})

describe('Miss Just-Looking', () => {
  it('starts on tile 3 and takes 1 back every move, as announced', () => {
    const t = atEnd('looker')
    expect(t.tile).toBe(3)
    expect(bubble(t)).toMatchObject({ sign: 'back', n: 1, to: 4, leaves: false })
    expect(strings(t, 1).tile).toBe(4)
    expect(strings(t, 1).tile).toBe(5)
  })
  it('a skipped move, a glass, the doorstep', () => {
    expect(atEnd('looker', { marks: { skip: true } }).play('nod').tile).toBe(3)
    expect(atEnd('looker', { glasses: 1 }).play('nod')).toMatchObject({ tile: 3, s: { glasses: 0, empties: 1 } })
    const t = atEnd('looker', { tile: 5 })
    expect(bubble(t).leaves).toBe(true)
    expect(t.play('nod').phase).toBe('last')
  })
  it('soft spot: two homecomings, not one, and nothing takes it away', () => {
    const t = table({ cust: 'looker', hand: ['home', 'back1', 'home', 'back5'] }).play('home')
    expect(t.s.soft).toEqual({ now: 1, goal: 2 })
    expect(t.play('back1').play('home').s.soft.now).toBe(2)
    expect(t.play('back5').s.soft.now).toBe(2)
  })
})

describe('The Man on the Phone', () => {
  it('3 back and 2 closer take turns, also when one of them is skipped', () => {
    const t = atEnd('phone')
    expect(bubble(t)).toMatchObject({ say: 'Come home!', sign: 'back', n: 3, to: 4 })
    expect(strings(t, 1).tile).toBe(4)
    expect(bubble(t)).toMatchObject({ say: 'Fine, buy it!', sign: 'closer', n: 2, to: 2 })
    expect(strings(t, 1).tile).toBe(2)
    const skipped = atEnd('phone', { marks: { skip: true } }).play('nod')
    expect(bubble(skipped).sign).toBe('closer')
  })
  it('glasses hold one step each', () => expect(atEnd('phone', { glasses: 2 }).play('nod')).toMatchObject({ tile: 2, s: { empties: 2 } }))
  it('soft spot: the doorstep, not the tile before; it stays when he comes back', () => {
    const t = table({ cust: 'phone', hand: ['back1', 'back1', 'home'], tile: 3 }).play('back1')
    expect(t.s.soft.now).toBe(0)
    expect(t.play('back1').play('home').s.soft).toEqual({ now: 1, goal: 1 })
  })
})

describe('Mr. Half-Price', () => {
  it('half the coins for PRICE tricks, all of them for others', () => {
    expect(table({ cust: 'half', hand: ['silly'] }).play('silly').gain).toBe(30)
    expect(table({ cust: 'half', hand: ['tea'] }).play('tea').gain).toBe(15)
    expect(table({ cust: 'half', hand: ['silly'], onlookers: 2 }).play('silly').gain).toBe(40)
  })
  it.each([[0, 0], [1, 0], [2, 1], [3, 1], [4, 2], [5, 2]])('from tile %i he walks to %i', (tile, to) => {
    const t = atEnd('half', { tile, marks: { stay: true } })
    expect(bubble(t)).toMatchObject({ sign: 'closer', n: Math.ceil(tile / 2), to })
    expect(t.play('nod').tile).toBe(to)
  })
  it('from tile 1 he brings his number home himself', () => expect(atEnd('half', { tile: 1 }).play('nod').price).toBe(120))
  it('a glass does not keep him from coming closer, a skip does', () => {
    expect(atEnd('half', { tile: 4, glasses: 1 }).play('nod')).toMatchObject({ tile: 2, s: { glasses: 1 } })
    expect(atEnd('half', { tile: 4, marks: { skip: true } }).play('nod').tile).toBe(4)
  })
  it('soft spot: a trick of yours lowers the price, and higher prices do not undo it', () => {
    const t = table({ cust: 'half', hand: ['silly', 'cheaper', 'double'] }).play('silly')
    expect(t.s.soft.now).toBe(0)
    expect(t.play('cheaper').play('double').s.soft).toEqual({ now: 1, goal: 1 })
  })
})

describe('The Contrarian', () => {
  it('turns with every move, and says so', () => {
    const t = table({ cust: 'contra', hand: ['nod', 'closer1', 'nod', 'closer1'], strings: [1, 1, 1], tile: 2 })
    expect(bubble(t)).toMatchObject({ say: 'After this, closer means back.', to: 2 })
    expect(t.play('nod').play('closer1').tile).toBe(3)
    expect(bubble(t).say).toBe('After this, closer is closer again.')
    expect(t.play('nod').play('closer1').tile).toBe(2)
  })
  it('a skipped move does not turn him', () => expect(atEnd('contra', { marks: { skip: true }, hand: ['nod', 'back1'] }).play('nod').play('back1').tile).toBe(2))
  it('turned on the doorstep: a call sends him out, a push brings him in, a glass holds the call', () => {
    const turned = (hand: string[], glasses = 0) => atEnd('contra', { tile: 4, hand: ['nod', ...hand], strings: [1, 9], glasses }).play('nod')
    expect(turned(['tea']).play('tea').phase).toBe('last')
    expect(turned(['silly']).play('silly').tile).toBe(2)
    expect(turned(['tea'], 2).play('tea')).toMatchObject({ tile: 4, phase: 'talk' })
  })
  it('a trick that names a tile is not turned, nor is the pull; flipped tricks are', () => {
    const t = atEnd('contra', { tile: 1, hand: ['nod', 'walk'], strings: [1, 9] }).play('nod').play('walk')
    expect(t.tile).toBe(3)
    const hand = atEnd('contra', { tile: 1, pile: ['nod', 'silly', 'tea'], hand: ['nod'], strings: [1, 9] }).play('nod')
    expect(shakeOdds(hand.run).breakers.map((b) => b.id)).toEqual(['tea'])
  })
  it('soft spot: home by a PRICE trick, not by another one; it stays', () => {
    const t = table({ cust: 'contra', hand: ['home', 'nod', 'push', 'push', 'closer1'], strings: [1, 9], tile: 1 }).play('home')
    expect(t.s.soft.now).toBe(0)
    t.play('nod').play('closer1')
    expect(t.tile).toBe(1)
    expect(t.play('push')).toMatchObject({ tile: 0, s: { soft: { now: 1 } } })
    expect(t.play('push').s.soft.now).toBe(1)
  })
})

describe('The Napper', () => {
  it('sleeps, sleeps, jumps 4 back, and sleeps again', () => {
    const t = atEnd('napper', { tile: 1 })
    expect(bubble(t)).toMatchObject({ sign: 'skip', say: 'Zzz.', to: 1 })
    expect(strings(t, 2).tile).toBe(1)
    expect(bubble(t)).toMatchObject({ sign: 'back', n: 4, to: 5 })
    expect(strings(t, 1).tile).toBe(5)
    expect(bubble(t).sign).toBe('skip')
  })
  it('the jump from tile 2 goes through the door, unless glasses hold him', () => {
    expect(bubble(atEnd('napper', { tile: 2, string: 2 })).leaves).toBe(true)
    expect(atEnd('napper', { tile: 2, string: 2 }).play('nod').phase).toBe('last')
    expect(atEnd('napper', { tile: 2, string: 2, glasses: 1 }).play('nod')).toMatchObject({ tile: 5, phase: 'talk' })
  })
  it('soft spot: his hand on the third string, not after the jump; a jump he slept through does not count', () => {
    const third = (setup: Table = {}) => atEnd('napper', { hand: ['nod', 'home', 'nod'], string: 2, pile: ['nod', 'back5'], played: 1, ...setup })
    expect(third().takeHand().s.soft).toEqual({ now: 1, goal: 1 })
    expect(third().play('nod').play('home').takeHand().s.soft.now).toBe(0)
    expect(third({ marks: { skip: true } }).play('nod').takeHand().s.soft.now).toBe(1)
  })
  it('… and a broken grip does not take it away', () => {
    const t = table({ cust: 'napper', played: 1, pile: ['back5', 'nod'] }).takeHand().stack('back5').shake()
    expect(t).toMatchObject({ phase: 'last', s: { soft: { now: 1 } } })
  })
})

describe('The Critic', () => {
  it('looks at the last two tricks, and the bubble changes with them', () => {
    const t = table({ cust: 'critic', hand: ['nod', 'charm', 'charm', 'nod', 'nod'], strings: [3, 3] })
    expect(bubble(t)).toMatchObject({ sign: 'closer', n: 1, to: 1 })
    t.play('nod').play('nod')
    expect(bubble(t)).toMatchObject({ sign: 'back', n: 2, to: 4 })
    expect(t.play('charm').tile).toBe(1)
  })
  it('two of a type: 2 back, held by glasses, out of the door from tile 4, nothing if skipped', () => {
    const same = (setup: Table) => table({ cust: 'critic', hand: ['nod', 'nod'], strings: [2, 2], ...setup }).play('nod').play('nod')
    expect(same({}).tile).toBe(4)
    expect(same({ glasses: 1 }).tile).toBe(3)
    expect(same({ tile: 4 }).phase).toBe('last')
    expect(same({ marks: { skip: true } }).tile).toBe(2)
  })
  it('soft spot: three types on one string, not over two; it stays', () => {
    const over = table({ cust: 'critic', hand: ['nod', 'charm', 'price', 'nod', 'charm'], strings: [2, 3, 1] }).play('nod').play('charm').play('price').play('charm')
    expect(over.s.soft.now).toBe(0)
    expect(over.play('nod').s.soft).toEqual({ now: 1, goal: 1 })
  })
})

describe('The Gambler', () => {
  it.each([['price', 130, 2], ['charm', 140, 0], ['nod', 100, 4]])('flips your next trick: %s', (top, price, tile) => {
    const t = atEnd('gambler', { pile: ['nod', top] }).play('nod')
    expect(t).toMatchObject({ price, tile })
    expect(t.discard).toContain(top)
  })
  it('announces three outcomes with their odds in the pile', () => {
    const t = table({ cust: 'gambler', hand: ['nod', 'nod'], pile: ['price', 'price', 'price', 'charm', 'nod'] })
    expect(bubble(t)).toMatchObject({ sign: 'flipped', to: -1, odds: [{ sign: 'multiplied', n: 1.3, p: 0.6 }, { sign: 'closer', n: 2, p: 0.2 }, { sign: 'back', n: 2, p: 0.2 }] })
  })
  it('the odds come true, also when the pile does not last', () => {
    const types: TrickType[] = ['PRICE', 'CHARM', 'SCHEME']
    const told = [0, 0, 0]
    const seen = [0, 0, 0]
    const rounds = 1500
    for (let seed = 1; seed <= rounds; seed++) {
      const run = newRun({ seed, deck: ['special', 'special', 'silly', 'tea', 'tea', 'sit', 'loss', 'nod', 'nod'], queue: [{ cust: 'gambler', goods: 'bowl' }] })
      act(run, { a: 'go' })
      for (let n = seed; run.haggle!.phase === 'talk'; n = (n * 48271) % 2147483647) {
        const hand = run.haggle!.hand
        const { odds } = moveInfo(run)[0]!
        const last = run.haggle!.strings[run.haggle!.string]! - run.haggle!.bead === 1
        act(run, { a: 'play', uid: hand[n % hand.length]! }, (event) => {
          if (event.e !== 'flip' || event.by !== 'cust:gambler') return
          expect(last).toBe(true)
          types.forEach((type, i) => {
            told[i]! += odds[i]!.p
            if (event.types.includes(type)) seen[i]!++
          })
        })
      }
    }
    const all = seen[0]! + seen[1]! + seen[2]!
    expect(all).toBeGreaterThan(rounds)
    types.forEach((_, i) => expect(Math.abs(told[i]! - seen[i]!) / all).toBeLessThan(0.03))
  })
  it('a trick that counts as two types does both', () => {
    const t = atEnd('gambler', { pile: ['nod', 'price'] })
    t.s.cards.find((card) => card.id === 'price')!.also = 'SCHEME'
    expect(t.play('nod')).toMatchObject({ price: 130, tile: 4 })
  })
  it('a glass holds 1 of 2 back; from tile 4 a SCHEME trick sends him out; skipped, he flips nothing', () => {
    expect(atEnd('gambler', { glasses: 1 }).play('nod').tile).toBe(3)
    expect(atEnd('gambler', { tile: 4 }).play('nod').phase).toBe('last')
    expect(atEnd('gambler', { marks: { skip: true } }).play('nod').saw({ e: 'flip' })).toBe(false)
  })
  it('soft spot: two risky shakes that hold; a break afterwards does not take it away', () => {
    const t = table({ cust: 'gambler', played: 1, tile: 0, pile: ['nod', 'nod', 'nod', 'back5'] }).takeHand().stack('nod', 'nod', 'back5').shake()
    expect(t.s.soft.now).toBe(1)
    expect(t.shake().s.soft.now).toBe(2)
    expect(t.shake()).toMatchObject({ phase: 'last', s: { soft: { now: 2 } } })
  })
})

describe('Auntie Pockets', () => {
  it('names the trick she will take and shows where it takes her', () => {
    const t = atEnd('auntie', { hand: ['silly', 'nod', 'nod', 'nod', 'tea'], tile: 1 })
    expect(bubble(t)).toMatchObject({ sign: 'swallow', say: 'In here, my lamb: Silly Price', to: 3 })
    expect(t.play('nod')).toMatchObject({ price: 100, tile: 3, hand: ['nod', 'nod', 'nod', 'nod', 'tea'] })
    expect(t.s.pocket.map((uid) => t.s.cards[uid]!.id)).toEqual(['silly'])
  })
  it('play the left one, and she takes what comes in its place: the forecast says that nobody knows', () => {
    const t = atEnd('auntie', { hand: ['nod', 'tea', 'tea', 'tea', 'tea'], pile: ['silly', 'nod'] })
    expect(preview(t.run, { a: 'play', uid: t.s.hand[0]! })).toMatchObject({ unsure: true, then: { tile: 0 } })
    expect(preview(t.run, { a: 'play', uid: t.s.hand[1]! }).unsure).toBe(false)
    expect(t.play('nod').tile).toBe(2)
  })
  it('home, everything is back in your hand, also by the trick she has just taken', () => {
    const t = atEnd('auntie', { hand: ['silly', 'nod', 'nod', 'nod', 'home'] }).play('nod')
    expect(t.play('home')).toMatchObject({ price: 140, tile: 0, s: { pocket: [] } })
    expect(t.hand).toContain('silly')
    expect(atEnd('auntie', { hand: ['tea', ...nods(4)], tile: 2 }).play('nod')).toMatchObject({ price: 140, hand: ['tea', ...nods(4)] })
  })
  it('your hand can grow beyond five and is not filled then', () => {
    const t = atEnd('auntie', { hand: ['stitch', 'stitch', 'home', 'nod', 'nod'], tile: 1 }).play('nod').play('nod')
    expect(t.s.pocket).toHaveLength(2)
    expect(t.play('home').s.hand).toHaveLength(6)
  })
  it('in a handshake what she has pocketed is not flipped, until she comes home', () => {
    const t = atEnd('auntie', { hand: ['stitch', 'nod', 'nod', 'nod', 'nod'], pile: ['nod', 'home', 'back5'], tile: 1 }).play('nod')
    t.takeHand()
    expect(t.pile).not.toContain('stitch')
    t.stack('home').shake()
    expect(t.pile).toContain('stitch')
    expect(t.s).toMatchObject({ hand: [], pocket: [] })
  })
  it('glasses hold her steps, a skipped move keeps the trick, an empty hand gives her nothing', () => {
    expect(atEnd('auntie', { hand: ['silly', 'nod'], glasses: 1 }).play('nod').tile).toBe(1)
    expect(atEnd('auntie', { hand: ['silly', 'nod'], marks: { skip: true } }).play('nod')).toMatchObject({ tile: 0, s: { pocket: [], soft: { now: 0 } } })
    const empty = atEnd('auntie', { hand: [], pile: [] })
    expect(bubble(empty).say).toBe('Nothing for Auntie?')
    expect(empty.act({ a: 'wait' }).s.soft.now).toBe(0)
  })
  it('a push she has pocketed can carry her out of the door', () => {
    const t = atEnd('auntie', { hand: ['silly', 'nod'], tile: 4 })
    expect(bubble(t).leaves).toBe(true)
    expect(t.play('nod').phase).toBe('last')
  })
  it('soft spot: three tricks, counted even if they are back in your hand', () => {
    const t = strings(atEnd('auntie', { hand: ['stitch', 'stitch', 'nod', 'nod', 'nod', 'home', 'nod'] }), 2)
    expect(t.s.soft).toEqual({ now: 2, goal: 3 })
    expect(strings(t.play('home'), 1).s.soft.now).toBe(3)
  })
})

describe('The Kid With One Coin', () => {
  it('one coin, whatever you do, and no rent', () => {
    const t = table({ cust: 'kid', hand: ['silly', 'double', 'home'], goods: 'bowl' })
    expect(t).toMatchObject({ price: 1, s: { rent: 0, worth: 110 } })
    expect(t.play('silly').play('double')).toMatchObject({ price: 1, tile: 2 })
    expect(t.play('home')).toMatchObject({ price: 1, run: { favours: 1 } })
    expect(bubble(t)).toMatchObject({ sign: 'coin', n: 1 })
  })
  it('a favour for every number he brings home, none for coming home without one', () => {
    const t = table({ cust: 'kid', hand: ['back1', 'home', 'back1', 'home'] }).play('back1').play('home')
    expect(t.run.favours).toBe(1)
    expect(t.play('back1').play('home')).toMatchObject({ tile: 0, run: { favours: 1 } })
  })
  it('one coin is all he pays when he is called back through the door', () => {
    const t = table({ cust: 'kid', hand: ['kick'], pile: ['charm'] }).play('kick')
    expect(t.all('last')[0]).toMatchObject({ half: 1, full: 1 })
    expect(t.stack('charm').full().run.sales[0]).toMatchObject({ price: 1, favours: 0, biscuit: 0 })
  })
  it('a favour for every risky shake that holds, none for a safe one', () => {
    const t = table({ cust: 'kid', played: 1, pile: ['nod', 'nod', 'back5'] }).takeHand().stack('nod', 'back5').shake()
    expect(t.run.favours).toBe(1)
    expect(t.shake()).toMatchObject({ phase: 'last', run: { favours: 1 } })
    expect(table({ cust: 'kid', played: 1, pile: ['nod'] }).takeHand().run.favours).toBe(0)
  })
  it('soft spot: the sale, half price too; not if he goes', () => {
    expect(table({ cust: 'kid', hand: ['kick'] }).play('kick').half().run.stools).toEqual(['kid'])
    const gone = table({ cust: 'kid', hand: ['kick'], pile: ['nod'] }).play('kick').full().act({ a: 'letgo' })
    expect(gone.run).toMatchObject({ stools: [], biscuits: 3 })
  })
})

describe('The Shy One', () => {
  it('starts on the doorstep and comes 1 closer every move', () => {
    const t = table({ cust: 'shy', hand: ['closer1', 'nod'], strings: [1, 1] })
    expect(t).toMatchObject({ tile: 5, s: { carried: 5 } })
    expect(t.play('closer1').play('nod').tile).toBe(3)
    expect(bubble(t)).toMatchObject({ sign: 'closer', n: 1, to: 2 })
  })
  it('PRICE tricks push 1 more, also flipped; others do not; one without steps does not', () => {
    expect(table({ cust: 'shy', hand: ['special'], tile: 1 }).play('special').tile).toBe(3)
    expect(table({ cust: 'shy', hand: ['back1'], tile: 1 }).play('back1').tile).toBe(2)
    expect(table({ cust: 'shy', hand: ['stitch'], tile: 1 }).play('stitch').tile).toBe(1)
    expect(shakeOdds(table({ cust: 'shy', tile: 0, played: 1, pile: ['special', 'back1'] }).run).breakers.map((b) => b.id)).toEqual(['special'])
  })
  it('a skip keeps him where he is, a glass holds a push', () => {
    expect(atEnd('shy', { tile: 3, marks: { skip: true } }).play('nod').tile).toBe(3)
    expect(table({ cust: 'shy', hand: ['special'], tile: 1, glasses: 1 }).play('special').tile).toBe(2)
  })
  const home = (...hand: string[]) => table({ cust: 'shy', hand: ['home', ...hand], pile: ['nod', 'nod', 'back5'], played: 1 }).play('home')
  it('soft spot: half of it at his first homecoming, the rest when you take his hand', () => {
    const t = home('back1')
    expect(t.s.soft).toEqual({ now: 1, goal: 2 })
    expect(t.play('back1').takeHand().s.soft.now).toBe(2)
  })
  it('… not if he was past tile 3 in between, or never home', () => {
    const far = home('back5', 'home').play('back5')
    expect(far.s.soft.now).toBe(0)
    expect(far.play('home').takeHand().s.soft.now).toBe(0)
    expect(table({ cust: 'shy', tile: 2, played: 1 }).takeHand().run.stools).toEqual([])
  })
  it('… and what happens after he has given you his hand does not take it away', () => {
    const t = home().takeHand().stack('back5').shake()
    expect(t).toMatchObject({ phase: 'last', tile: 5, s: { soft: { now: 2 } } })
    expect(t.half().run.stools).toEqual(['shy'])
  })
})

describe('Madam Carat', () => {
  it('a ceiling of 3 times the worth; what lies above it is lost', () => {
    const t = table({ cust: 'carat', hand: ['double', 'double', 'silly', 'cheaper'] }).play('double')
    expect(t.price).toBe(200)
    expect(t.play('double').price).toBe(300)
    expect(t.play('silly').price).toBe(300)
    expect(t.play('cheaper').price).toBe(150)
  })
  it('a homecoming lifts it twice as high before the number counts', () => {
    const t = table({ cust: 'carat', hand: ['double', 'double', 'back1', 'home'] }).play('double').play('double').play('back1').play('home')
    expect(t.price).toBe(360)
    expect(t.s.cap).toBe(600)
    expect(t.saw({ e: 'rule', by: 'cust:carat' })).toBe(true)
  })
  it('it holds in a handshake and at the door, and the odds know it', () => {
    const t = table({ cust: 'carat', hand: ['double', 'double', 'back5', 'nod'], pile: ['nod', 'charm', 'back5'] }).play('double').play('double')
    expect(shakeOdds(t.run)).toMatchObject({ gain: 0, price: 300 })
    t.play('back5').play('nod')
    expect(t.all('last')[0]).toMatchObject({ price: 300, half: 150, full: 300 })
  })
  it('1 back every move; skipped, held, on the doorstep', () => {
    expect(bubble(atEnd('carat'))).toMatchObject({ sign: 'back', n: 1, to: 1 })
    expect(atEnd('carat').play('nod').tile).toBe(1)
    expect(atEnd('carat', { marks: { skip: true } }).play('nod').tile).toBe(0)
    expect(atEnd('carat', { glasses: 1 }).play('nod').tile).toBe(0)
    expect(atEnd('carat', { tile: 5 }).play('nod').phase).toBe('last')
  })
  it('soft spot: the ceiling 3 times; leaning on it counts once; it stays', () => {
    const t = table({ cust: 'carat', hand: ['double', 'double', 'double', 'cheaper', 'double', 'cheaper'] }).play('double')
    expect(t.s.soft.now).toBe(0)
    expect(t.play('double').play('double').s.soft).toEqual({ now: 1, goal: 3 })
    expect(t.play('cheaper').play('double').s.soft.now).toBe(2)
    expect(t.play('cheaper').s.soft.now).toBe(2)
  })
})

/** For every gift a small table on which it does what it says, and how to tell. */
const gifts: Record<string, (stools: string[]) => boolean> = {
  looker(stools) {
    const t = table({ stools, hand: ['back5', 'back5'], tile: 1 }).play('back5')
    return t.phase === 'talk' && t.tile === 5 && t.play('back5').phase === 'last'
  },
  phone: (stools) => table({ stools, hand: ['back1'], tile: 4 }).play('back1').saw({ e: 'price', from: 100, to: 120, by: 'gift:phone' }),
  half: (stools) => table({ stools, hand: ['silly', 'tea'] }).play('silly').gain === 90,
  contra: (stools) => {
    const t = table({ stools, hand: ['home', 'back1', 'home'], tile: 2 }).play('home')
    return t.all('home')[0]!.x === 1.7 && t.play('back1').play('home').all('home')[0]!.x === 1.2
  },
  napper(stools) {
    const t = table({ cust: 'carat', stools, hand: ['nod', 'nod'], strings: [1, 1, 1], tile: 0 }).play('nod')
    return t.saw({ e: 'skipped', by: 'gift:napper' }) && t.play('nod').tile === 1
  },
  critic(stools) {
    const t = table({ stools, hand: ['nod', 'charm', 'price', 'charm'], strings: [9] }).play('nod').play('charm').play('price')
    return t.price === 120 && !t.play('charm').saw({ e: 'price', by: 'gift:critic' })
  },
  gambler: (stools) => Math.abs(shakeOdds(table({ stools, played: 1, tile: 0, pile: ['nod', 'back5'] }).run).r - 1.15) < 1e-9,
  auntie(stools) {
    const t = table({ stools, hand: ['silly', 'silly', 'silly'] }).swallow('silly').swallow('silly')
    return t.s.bead === 0 && t.s.pocket.length === 2 && t.swallow('silly').s.bead === 1 && t.s.pocket.length === 2
  },
  kid: (stools) => table({ stools, hand: ['kick'] }).play('kick').half().saw({ e: 'favours', from: 0, to: 1, by: 'gift:kid' }),
  shy: (stools) => table({ cust: 'looker', stools }).tile === 2 && table({ stools, hand: ['home'] }).play('home').saw({ e: 'home', tile: 2 }),
  carat: (stools) => table({ stools, hand: ['silly'], coins: 1950 }).play('silly').saw({ e: 'rule', by: 'gift:carat' }),
}

describe('gifts', () => {
  it('everybody has one', () => expect(Object.keys(gifts)).toEqual(people.map(({ id }) => id)))

  it.each(Object.keys(gifts))('%s: alone, and beside every other one, on either side', (id) => {
    const works = gifts[id]!
    expect(works([id])).toBe(true)
    expect(works([])).toBe(false)
    const others = Object.keys(gifts).filter((other) => other !== id)
    expect(others.filter((other) => !works([id, other]))).toEqual([])
    expect(others.filter((other) => !works([other, id]))).toEqual([])
  })

  it('Miss Just-Looking stops each customer once, also when they are tired of waiting', () => {
    const t = table({ stools: ['looker'], hand: ['nod', 'nod', 'nod'], tile: 5 }).play('nod')
    expect(t).toMatchObject({ tile: 5, phase: 'talk', s: { bead: 1 } })
    expect(t.play('nod').phase).toBe('last')
    startHaggle(t.run, 'phone', 'lamp')
    t.s.tile = 5
    expect(t.play('nod').phase).toBe('talk')
  })
  it('the Man on the Phone: also through the door, not for starting there', () => {
    expect(table({ stools: ['phone'], hand: ['back5'], tile: 3 }).play('back5').all('last')[0]).toMatchObject({ price: 120 })
    expect(table({ cust: 'shy', stools: ['phone'] }).price).toBe(100)
  })
  it('Mr. Half-Price beside himself: shares first, then half', () => expect(table({ cust: 'half', stools: ['half'], hand: ['silly'] }).play('silly').gain).toBe(45))
  it('the Contrarian waits for a homecoming that brings a number, once per customer', () => {
    const t = table({ stools: ['contra'], hand: ['home', 'back1', 'home'], tile: 1, passed: [] }).play('home')
    expect(t.price).toBe(100)
    expect(t.play('back1').play('home').price).toBe(140)
    startHaggle(t.run, 'looker', 'lamp')
    expect(t.play('home').saw({ e: 'home', x: 2 })).toBe(true)
  })
  it('the Napper keeps the Contrarian from turning and Auntie from pocketing', () => {
    expect(atEnd('contra', { stools: ['napper'], hand: ['nod', 'closer1'] }).play('nod').play('closer1').tile).toBe(0)
    expect(atEnd('auntie', { stools: ['napper'] }).play('nod').s.pocket).toEqual([])
  })
  it('the Critic counts a trick of several types as whichever helps', () => {
    const played = (...types: TrickType[][]) => types.map((list) => ({ uid: 0, id: '', types: list, pick: [], string: 0 }))
    expect(threeTypes(played(['PRICE'], ['CHARM'], ['PRICE', 'SCHEME']))).toBe(true)
    expect(threeTypes(played(['PRICE', 'CHARM'], ['PRICE'], ['SCHEME']))).toBe(true)
    expect(threeTypes(played(['PRICE'], ['PRICE'], ['CHARM', 'SCHEME']))).toBe(false)
    expect(threeTypes(played(['PRICE'], ['CHARM']))).toBe(false)
  })
  it('Auntie gives everything back when the customer is gone', () => {
    const t = table({ stools: ['auntie'], hand: ['silly', 'kick'], pile: ['nod'] }).swallow('silly').play('kick').half()
    startHaggle(t.run, 'phone', 'lamp')
    expect(t.s.pocket).toEqual([])
    expect(t.s.cards.map((card) => card.id)).toContain('silly')
  })
  it('the Kid: after every sale, and never after a loss', () => {
    const t = table({ stools: ['kid'], hand: ['kick'], pile: ['nod'] }).play('kick').full().act({ a: 'letgo' })
    expect(t.run.favours).toBe(0)
    for (const favours of [1, 2]) {
      startHaggle(t.run, 'phone', 'lamp')
      expect(t.play('kick').half().run.favours).toBe(favours)
    }
  })
  it('the Shy One brings Miss Just-Looking closer, and the Napper to his first number', () => {
    expect(table({ cust: 'looker', stools: ['shy'] })).toMatchObject({ tile: 2, s: { carried: 2 } })
    expect(table({ cust: 'napper', stools: ['shy'], hand: ['tea'] }).play('tea').price).toBe(140)
  })
  it('Madam Carat: once a day, whoever it is, and again tomorrow; at the door too', () => {
    const t = table({ stools: ['carat'], hand: ['double', 'kick'], pile: [], coins: 1500 }).play('double')
    expect(t.price).toBe(4500)
    startHaggle(t.run, 'phone', 'lamp')
    t.s.coins = 1000
    expect(t.play('double').price).toBe(2000)
    t.run.day = 1
    startHaggle(t.run, 'phone', 'lamp')
    t.s.coins = 2900
    expect(t.play('double').price).toBe(8700)
    const door = table({ stools: ['carat'], hand: ['kick'], pile: ['charm'], coins: 1000 }).play('kick')
    expect(door.stack('charm').full().run.sales[0]!.price).toBe(4500)
  })
})

describe('careless play', () => {
  const deck = ['special', 'special', 'special', 'silly', 'silly', 'tea', 'tea', 'sit', 'loss', 'come', 'stitch', 'friend', 'walk', 'again', 'go', 'doubt']
  const goods = things.map(({ id }) => id)
  const helpers = (n: number): string[] => [people[n % people.length]!.id, people[(n * 7 + 3) % people.length]!.id]

  /** Plays anything that is legal; what was foretold for certain has to happen. */
  function play(run: RunState, seed: number): void {
    const s = run.haggle!
    for (let n = seed; s.phase !== 'done'; n = (n * 48271) % 2147483647) {
      const actions = legal(run)
      const action = actions[n % actions.length]!
      const foretold = s.phase === 'talk' ? preview(run, action) : undefined
      act(run, action)
      if (foretold && !foretold.unsure && s.phase === 'talk') expect({ tile: s.tile, price: priceOf(s) }).toEqual({ tile: foretold.then.tile, price: foretold.then.price })
      expect(priceOf(s)).toBeGreaterThanOrEqual(1)
      expect(priceOf(s)).toBeLessThanOrEqual(s.cap)
    }
  }

  it.each(people)('$id: every haggle ends, forecasts come true, looking changes nothing', ({ id }: CustomerDef) => {
    const ways = new Set<string>()
    for (let seed = 1; seed <= 120; seed++) {
      const run = newRun({ seed, deck, favours: seed % 3, stools: helpers(seed), queue: [{ cust: id, goods: goods[seed % goods.length]! }] })
      act(run, { a: 'go' })
      const before = clone(run)
      moveInfo(run)
      for (const action of legal(run)) preview(run, action)
      expect(run).toEqual(before)
      play(run, seed)
      ways.add(run.sales[0]!.way)
    }
    expect([...ways]).toEqual(expect.arrayContaining(['hand', 'half', 'lost']))
  })
})
