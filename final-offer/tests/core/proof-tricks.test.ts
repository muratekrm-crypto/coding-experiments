import { describe, expect, it } from 'vitest'
import { register, shakeOdds } from '../../src/core/index.ts'
import { table } from '../kit.ts'
import { crowdPatter } from './fixtures/crowd-patter.ts'
import { doorstep } from './fixtures/doorstep.ts'
import { everyday, list } from './fixtures/everyday.ts'
import { extrasGripCousin } from './fixtures/extras-grip-cousin.ts'
import { customer } from './fixtures/probe.ts'
import { sobSilence } from './fixtures/sob-silence.ts'
import { teaTales } from './fixtures/tea-tales.ts'

/** The strangest lines of content.md 1, each said by its test in the words of the line. */
register(everyday)
register({ tricks: list([...doorstep, ...teaTales, ...crowdPatter, ...sobSilence, ...extrasGripCousin]) })

describe('Doorstep', () => {
  it('Read the Coffee Grounds: look at the next 3 tricks in your pile and take one', () => {
    const t = table({ hand: ['grounds', 'nod'], pile: ['silly', 'tea', 'sit', 'nod', 'nod'] }).play('grounds')
    expect(t.phase).toBe('look')
    expect(t.legal()).toHaveLength(3)
    expect(t.take('sit').hand).toEqual(expect.arrayContaining(['sit', 'nod', 'silly', 'tea']))
    expect([t.phase, t.s.bead]).toEqual(['talk', 0])
  })

  it('I Am Holding the Door: +120 on tile 4 or 5, and they wait one more trick', () => {
    const t = table({ hand: ['holding', 'nod', 'nod'], tile: 5 }).play('holding')
    expect([t.gain, t.phase]).toEqual([120, 'talk'])
    expect(t.play('nod').phase).toBe('last')
    expect(table({ hand: ['holding'], tile: 3 }).play('holding').gain).toBe(40)
  })

  it('Slam the Counter: if they land on the doorstep, they cannot leave on this string', () => {
    const t = table({ hand: ['slam', 'nod', 'go', 'nod'], tile: 3 }).play('slam').play('nod').play('go')
    expect([t.tile, t.phase]).toEqual([5, 'talk'])
    expect(t.play('nod').play('nod').phase).toBe('last')
  })

  it('The Whole Street Heard: a shout that brings them back does not end the haggle', () => {
    const t = table({ hand: ['street', 'silly', 'nod'], pile: ['tea', 'tea', 'tea'], tile: 4 }).play('street').play('silly')
    expect(t.phase).toBe('last')
    while (t.phase === 'last' && t.s.last!.flips === 0 && t.pile[0] !== 'tea') t.stack('tea')
    t.full()
    expect([t.phase, t.tile, t.price]).toEqual(['talk', 0, 400])
    expect(t.gone).toEqual(['street'])
  })

  it('And Don’t Come Back!: the last call pays twice as much, half price too', () => {
    const t = table({ hand: ['out'], stools: ['looker'], pile: ['tea'], tile: 1 }).play('out')
    expect(t.phase).toBe('last')
    expect(t.s.last).toMatchObject({ half: 1, full: 6 })
  })

  it('Unroll Another One: one tile longer (×3), and they step onto the last tile', () => {
    const t = table({ hand: ['unroll', 'friend'] }).play('unroll')
    expect([t.numbers, t.tile, t.s.carried]).toEqual([[0, 1.2, 1.4, 1.7, 2, 2.5, 3], 6, 6])
  })

  it('Intermission: one more string of 3 beads at the end, and a new hand', () => {
    const t = table({ hand: ['intermission', 'silly'] }).play('intermission')
    expect(t.s.strings).toEqual([3, 3, 3, 3, 3])
    expect(t.hand).toEqual(['nod', 'nod', 'nod', 'nod', 'nod'])
  })
})

describe('Tea House and Tall Tales', () => {
  it('Too Hot to Drink: full glasses hold and do not empty on this string', () => {
    const t = table({ hand: ['hot', 'silly', 'go', 'silly', 'nod'], tile: 1, glasses: 1 }).play('hot').play('silly')
    expect([t.tile, t.s.glasses, t.s.empties]).toEqual([1, 2, 0])
    t.play('nod')
    expect(t.play('go').s.glasses).toBe(0)
  })

  it('The Samovar: 1 glass at the start of every string, ×1.1 whenever a glass is emptied', () => {
    const t = table({ hand: ['samovar', 'nod', 'nod', 'silly'] }).play('samovar').play('nod').play('nod')
    expect(t.s.glasses).toBe(1)
    t.play('silly')
    expect([t.price, t.tile]).toEqual([176, 1])
  })

  it('Would I Lie to You? and A Museum Called count Doubts wherever they lie', () => {
    expect(table({ hand: ['lie'], pile: ['doubt', 'nod', 'doubt'], tile: 5, marks: { stay: true } }).play('lie').tile).toBe(2)
    expect(table({ hand: ['museum', 'doubt'], discard: ['doubt'] }).play('museum').gain).toBe(60)
  })

  it('There Is a Certificate: up to 2 Doubts are gone, +40 for each', () => {
    const t = table({ hand: ['paper', 'doubt'], pile: ['doubt', 'doubt', 'nod'] }).play('paper')
    expect(t.gain).toBe(80)
    expect(t.gone).toEqual(['doubt', 'doubt'])
  })

  it('There Is Another Buyer: if you hold a Doubt, it is gone and this happens two more times', () => {
    expect(table({ hand: ['other'] }).play('other').gain).toBe(35)
    const t = table({ hand: ['other', 'doubt'], onlookers: 1 }).play('other')
    expect(t.gain).toBe(3 * 40)
    expect(t.gone).toEqual(['doubt'])
    // The second time you hold another one.
    expect(table({ hand: ['other', 'doubt', 'doubt'] }).play('other').gain).toBe(5 * 35)
  })

  it('Look, a Bird!: throw away up to 2 tricks; Doubts thrown this way are gone', () => {
    const t = table({ hand: ['bird', 'doubt', 'silly', 'nod'] }).play('bird', 'doubt', 'silly')
    expect([t.gone, t.discard]).toEqual([['doubt'], ['silly', 'bird']])
    expect(t.hand).toEqual(['nod', 'nod', 'nod', 'nod', 'nod'])
  })

  it('The Truth: every Doubt is gone, ×1.25 for each', () => {
    const t = table({ hand: ['truth', 'doubt'], pile: ['doubt', 'nod'], discard: ['doubt'] }).play('truth')
    expect(t.price).toBe(Math.round(100 * 1.25 ** 3))
    expect(t.gone).toEqual(['doubt', 'doubt', 'doubt', 'truth'])
  })
})

describe('The Crowd and Patter', () => {
  it('Somebody Faints: 4 onlookers leave, your next PRICE trick happens two more times', () => {
    const t = table({ hand: ['faint', 'silly'], onlookers: 6 }).play('faint').play('silly')
    expect(t.s.onlookers).toBe(2)
    expect(t.gain).toBe(3 * 70)
  })

  it('Auction!: every onlooker bids ×1.08, one after the other; then half of them leave', () => {
    const t = table({ hand: ['auction'], onlookers: 5 }).play('auction')
    expect(t.price).toBe(Math.round(100 * 1.08 ** 5))
    expect(t.all('price')).toHaveLength(5)
    expect(t.s.onlookers).toBe(3)
  })

  it('Fast Talk: your next trick is Quick too', () => {
    const t = table({ hand: ['fast', 'silly', 'silly'] }).play('fast').play('silly')
    expect(t.s.bead).toBe(0)
    expect(t.play('silly').s.bead).toBe(1)
  })

  it('In One Breath: from the fifth trick of a string on ×1.5 as well', () => {
    const t = table({ hand: ['breath', 'stitch', 'stitch', 'stitch', 'stitch'] }).play('stitch').play('stitch').play('stitch').play('stitch').play('breath')
    expect(t.price).toBe(Math.round((100 + 80 + 30) * 1.5))
  })

  it('Where Was I?: your last trick comes back to your hand, but never another Where Was I?', () => {
    const t = table({ hand: ['silly', 'where', 'where'] }).play('silly').play('where')
    expect(t.hand).toContain('silly')
    t.swallow('silly').play('where')
    expect(t.hand.filter((id) => id === 'silly' || id === 'where')).toEqual(['silly'])
  })

  it('The Speech: every other trick in your hand happens too, left to right', () => {
    const t = table({ hand: ['silly', 'speech', 'apple', 'stitch'], tile: 3 }).play('speech')
    expect(t.all('happen').map((e) => e.id)).toEqual(['speech', 'silly', 'apple', 'stitch'])
    // Apple Tea takes the choice that is marked in its data.
    expect([t.gain, t.tile]).toEqual([80, 3])
    expect(t.hand).toEqual(['silly', 'nod', 'apple', 'stitch', 'nod'])
  })
})

describe('Sob Story and Long Silence', () => {
  it('Take It, It’s Free!: the next homecoming multiplies twice', () => {
    const t = table({ hand: ['free', 'friend'], tile: 3 }).play('free')
    expect(t.price).toBe(50)
    expect(t.play('friend').all('home')[0]).toMatchObject({ x: 1.7 * 1.7 })
  })

  it('A Broken Man: whenever the price falls, it then rises by three times as much', () => {
    const t = table({ hand: ['broken', 'loss', 'shoes'] }).play('broken').play('loss')
    expect(t.price).toBe(80 + 60)
    expect(t.play('shoes').price).toBe(133 + 21)
  })

  it('My Grandfather Made This: no steps if the price fell on this string', () => {
    const t = table({ hand: ['shoes', 'grandfather', 'grandfather', 'nod', 'nod'] }).play('grandfather')
    expect(t.tile).toBe(2)
    expect(t.play('shoes').play('grandfather').tile).toBe(1)
  })

  it('Look Out of the Window: every bead left passes in silence, +35 for each', () => {
    const t = table({ hand: ['window', 'nod'], bead: 1 }).play('window')
    expect([t.gain, t.s.string, t.s.all.silent]).toEqual([70, 1, 2])
  })

  it('Polish Something: every trick in your hand that grows, grows now; back to its first value once played', () => {
    const t = table({ hand: ['polish', 'eyebrow', 'sip', 'silly'], tile: 4 }).play('polish')
    expect(t.all('grow').map((e) => e.id)).toEqual(['eyebrow', 'sip'])
    expect(t.printed('eyebrow')).toBe(50)
    expect(t.play('sip').tile).toBe(2)
    expect(t.play('eyebrow').gain).toBe(50)
    expect(t.s.cards.filter((card) => card.id === 'eyebrow')[0]!.grown).toBe(0)
  })

  it('A Silence Between Friends: a silent bead repeats the last trick you played', () => {
    const t = table({ hand: ['between', 'special', 'nod', 'nod'] }).play('between').play('special')
    t.swallow('nod')
    expect(t.gain).toBe(0)
    t.swallow('nod')
    expect([t.gain, t.tile]).toEqual([25, 2])
  })

  it('Let It Sink In: on this string only', () => {
    const t = table({ hand: ['sink', 'nod', 'nod', 'window'] }).play('sink').swallow('nod').swallow('nod')
    expect(t.price).toBe(115)
    t.play('nod').play('window')
    expect(t.price).toBe(Math.round((100 + 35) * 1.15 * 1.15))
    expect(t.swallow('nod').swallow('nod').gain).toBe(0)
  })
})

describe('Throw It In, The Grip, The Cousin', () => {
  it('Everything Must Go: every other trick in your hand becomes 2 extras and is gone', () => {
    const t = table({ hand: ['silly', 'everything', 'tea'], pile: ['nod', 'nod', 'nod', 'nod', 'nod'] }).play('everything')
    expect([t.s.extras, t.gone]).toEqual([4, ['silly', 'tea']])
    expect(t.hand).toHaveLength(5)
  })

  it('Batteries Not Included: only if there is an extra to take back', () => {
    expect(table({ hand: ['batteries'] }).play('batteries').s.strings[0]).toBe(3)
    const t = table({ hand: ['batteries'], extras: 1 }).play('batteries')
    expect([t.s.strings[0], t.s.extras]).toEqual([5, 0])
  })

  it('Shake on It!: they come to tile 2, from wherever they are, and you take their hand', () => {
    const t = table({ hand: ['shakeon', 'nod'], pile: ['go'], tile: 5, passed: [] }).play('shakeon')
    expect(t.all('walk')[0]).toMatchObject({ from: 5, to: 2 })
    expect(t.phase).toBe('shake')
  })

  it('A Firm Handshake: the first break holds', () => {
    const t = table({ hand: ['firm'], pile: ['go', 'go', 'go'], tile: 1, played: 1 }).play('firm').takeHand()
    // A break that will be held does not count, so nothing asks you before it.
    expect(t.saw({ e: 'saved', by: 'trick:firm' })).toBe(true)
    expect([t.phase, t.tile]).toEqual(['shake', 2])
    expect(t.shake().phase).toBe('last')
  })

  it('A Pat on the Back and Look Them in the Eye: what happens instead when they are flipped', () => {
    const t = table({ hand: ['nod'], pile: ['go', 'pat', 'eye'], tile: 2, played: 1 }).takeHand().stack('pat')
    expect(t.shake().tile).toBe(0)
    expect(t.saw({ e: 'price', kind: 'add', by: 'trick:pat' })).toBe(true)
    expect(t.saw({ e: 'home' })).toBe(true)
    t.stack('eye').shake()
    expect([t.tile, t.saw({ e: 'price', kind: 'mul', x: 1.25 })]).toEqual([1, true])
  })

  it('One More Shake: this shake pays twice as much; With Both Hands: every later one 10% more', () => {
    const start = () => table({ hand: ['go'], pile: ['more', 'both', 'sit', 'sit'], tile: 0, played: 1, passed: [] }).takeHand()
    const t = start()
    const { r } = shakeOdds(t.run)
    t.stack('more').shake()
    expect(t.all('hold')[0]!.r).toBeCloseTo(r * 2)
    const b = start().stack('both').shake()
    expect(b.all('hold')[0]!.r).toBeCloseTo(r)
    expect(shakeOdds(b.run).r / 1.1).toBeCloseTo(0.35)
  })

  it('Never Let Go: every shake that holds pays on the whole price', () => {
    const t = table({ hand: ['neverlet', 'go', 'go'], pile: ['nod', 'nod', 'nod', 'nod'], tile: 0 }).play('neverlet').takeHand()
    const first = t.stack('nod').shake().all('hold')[0]!
    const second = t.stack('nod')
    if (second.phase === 'shake') second.shake()
    const next = second.all('hold').at(-1)!
    expect((next.to as number) / (next.from as number)).toBeCloseTo(1 + (next.r as number), 1)
    expect(first.from).toBe(100)
  })

  it('Same Thing, Different Shop: 25 more for each one already played on this customer, and a copy goes into your pile', () => {
    const t = table({ hand: ['same', 'same'], pile: [] }).play('same')
    expect([t.gain, t.s.all.copies]).toEqual([25, 1])
    expect(t.play('same').gain).toBe(50)
    expect(t.s.cards.filter((card) => card.copy)).toHaveLength(2)
  })

  it('Ask My Uncle: your last PRICE trick happens again, without steps back', () => {
    const t = table({ hand: ['silly', 'tea', 'uncle'] }).play('silly').play('tea').play('uncle')
    expect([t.gain, t.tile]).toEqual([60 * 1.4, 0])
  })

  it('I Have Eleven Cousins: 3 copies of your last trick go into your pile', () => {
    const t = table({ hand: ['silly', 'eleven', 'nod', 'nod', 'nod', 'nod'], pile: ['nod'] }).play('silly').play('eleven')
    expect(t.s.cards.filter((card) => card.copy).map((card) => card.id)).toEqual(['silly', 'silly', 'silly'])
    expect(t.all('card').filter((e) => e.to === 'pile')).toHaveLength(3)
  })

  it('The Twin Brother: the first trick of every string happens one more time', () => {
    const t = table({ hand: ['brother', 'nod', 'nod', 'stitch', 'stitch'] }).play('brother').play('nod').play('nod').play('stitch')
    expect(t.gain).toBe(40)
    expect(t.play('stitch').gain).toBe(20)
  })

  it('He Looks Just Like Me: choose a trick in your hand; you now have two of it', () => {
    const t = table({ hand: ['looks', 'silly', 'tea'] }).play('looks', 'silly')
    expect(t.hand).toEqual(['silly', 'silly', 'tea', 'nod', 'nod'])
  })
})

describe('growth and those who make tricks happen later', () => {
  it('a trick that was held back is as strong as when it was played', () => {
    customer('late', { beforeTrick(h, p) { h.release(); p.held = h.by } }, { moves: [{ sign: 'rest', do(h) { h.release() } }] })
    const t = table({ cust: 'late', hand: ['eyebrow', 'nod'] })
    t.s.cards[0]!.grown = 2
    expect(t.play('eyebrow').gain).toBe(0)
    expect(t.play('nod').gain).toBe(80)
    expect(t.s.cards[0]!.grown).toBe(0)
  })
})
