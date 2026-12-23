import { beforeEach, describe, expect, it } from 'vitest'
import { tricks as base } from '../../src/content/tricks/base.ts'
import { tricks as doorstep } from '../../src/content/tricks/doorstep.ts'
import { tricks as junk } from '../../src/content/tricks/junk.ts'
import { tricks as signatures } from '../../src/content/tricks/signatures.ts'
import { register } from '../../src/core/index.ts'
import type { TrickDef } from '../../src/core/index.ts'
import { everyday, list } from '../core/fixtures/everyday.ts'
import { ribbon } from '../core/fixtures/probe.ts'
import { table } from '../kit.ts'
import type { Table } from '../kit.ts'

const tricks: TrickDef[] = [...base, ...doorstep, ...signatures, ...junk]

beforeEach(() => {
  register(everyday)
  register({ tricks: list(tricks) })
  ribbon('faint', { strength: 0.5 })
  ribbon('loose', { strength: 2 })
})

/** The trick in the hand of somebody who does nothing, goods worth 100. */
const holding = (name: string, setup: Table = {}) => table({ hand: [name, 'nod'], ...setup })
const beadsOn = (t: ReturnType<typeof table>) => t.s.bead

describe('the base set', () => {
  it('Special Price: +25. 1 back.', () => {
    const t = holding('special', { tile: 1 }).play('special')
    expect([t.gain, t.tile, beadsOn(t)]).toEqual([25, 2, 1])
  })

  it('Silly Price: +60. 2 back.', () => {
    const t = holding('silly', { tile: 1 }).play('silly')
    expect([t.gain, t.tile, beadsOn(t)]).toEqual([60, 3, 1])
  })

  it('Pour Tea: 2 closer. If they are already at the counter: +15 instead.', () => {
    expect(holding('tea', { tile: 3 }).play('tea').tile).toBe(1)
    const t = holding('tea', { tile: 0 }).play('tea')
    expect([t.gain, t.tile, t.s.all.homes]).toEqual([15, 0, 0])
  })

  it('Pour Tea that brings them home adds nothing: they were not there yet', () => {
    expect(holding('tea', { tile: 2 }).play('tea').price).toBe(140)
  })

  it('Sit, Sit!: 1 closer. They skip their next move.', () => {
    const t = table({ cust: 'looker', hand: ['sit', 'nod', 'nod'], tile: 3 }).play('sit').play('nod')
    expect(t.tile).toBe(2)
    t.play('nod')
    expect(t.tile).toBe(2)
    expect(t.saw({ e: 'skipped', string: 0, by: 'skip' })).toBe(true)
    t.play('nod').play('nod').play('nod')
    expect(t.tile).toBe(3)
  })

  it('I Sell at a Loss!: −20%. 1 closer. Your next PRICE trick happens one more time.', () => {
    const t = table({ hand: ['loss', 'tea', 'special', 'stitch'], tile: 3 }).play('loss')
    expect([t.price, t.tile]).toEqual([80, 2])
    t.play('tea')
    expect(t.price).toBe(136)
    t.play('special')
    expect([t.gain, t.tile]).toEqual([Math.round(2 * 25 * 1.36), 2])
    expect(t.play('stitch').gain).toBe(27)
  })

  it('Look at the Stitching: Quick. +20.', () => {
    const t = holding('stitch').play('stitch')
    expect([t.gain, beadsOn(t)]).toEqual([20, 0])
  })

  it('Lower Your Voice: 1 closer, then +30. A number they bring home multiplies this as well.', () => {
    const t = holding('whisper', { tile: 3 }).play('whisper')
    expect([t.gain, t.tile]).toEqual([30, 2])
    expect(holding('whisper', { tile: 1 }).play('whisper').price).toBe(156)
    expect(holding('whisper', { tile: 0 }).play('whisper').price).toBe(130)
  })

  it('For You, My Friend: Quick. 3 closer. −10%.', () => {
    const t = holding('friend', { tile: 4 }).play('friend')
    expect([t.price, t.tile, beadsOn(t)]).toEqual([90, 1, 0])
  })

  it('We Are Closing Early: +90. 1 back. Takes 2 beads.', () => {
    const t = holding('closing').play('closing')
    expect([t.gain, t.tile, beadsOn(t)]).toEqual([90, 1, 2])
  })

  it('We Are Closing Early never takes a bead of the next string', () => {
    const t = holding('closing', { bead: 2 }).play('closing')
    expect([t.s.string, t.s.bead]).toEqual([1, 0])
  })

  it('My Cousin Sells It for Double: +20 for each tile between them and the counter. Then 1 back.', () => {
    const t = holding('cousin', { tile: 3 }).play('cousin')
    expect([t.gain, t.tile]).toEqual([60, 4])
    expect(holding('cousin', { tile: 0 }).play('cousin').gain).toBe(0)
  })

  it('Hold This for a Second: +30. They cannot leave on this string, not even from the doorstep.', () => {
    const t = table({ hand: ['hold', 'silly', 'special', 'nod'], tile: 5, pile: ['go'] }).play('hold')
    expect([t.gain, t.tile, t.phase]).toEqual([30, 5, 'talk'])
    t.play('silly')
    expect([t.tile, t.phase]).toEqual([5, 'talk'])
    t.play('nod')
    expect([t.s.string, t.phase]).toEqual([1, 'talk'])
    expect(t.play('special').phase).toBe('last')
  })

  it('Change the Subject: Quick. Your other tricks go to the discard, and you draw a new hand.', () => {
    const t = table({ hand: ['subject', 'tea', 'sit', 'silly', 'loss'] }).play('subject')
    expect(t.hand).toEqual(Array(5).fill('nod'))
    expect(t.discard.toSorted()).toEqual(['loss', 'silly', 'sit', 'subject', 'tea'])
    expect(beadsOn(t)).toBe(0)
  })

  it('Read the Coffee Grounds: Quick. Look at the next 3 tricks and take one instead of drawing. The others stay.', () => {
    const t = table({ hand: ['grounds', 'nod', 'nod', 'nod', 'nod'], pile: ['tea', 'sit', 'silly', 'loss'] }).play('grounds')
    expect(t.legal()).toHaveLength(3)
    t.take('sit')
    expect(t.hand).toEqual(['sit', 'nod', 'nod', 'nod', 'nod'])
    expect(t.pile).toEqual(['tea', 'silly', 'loss'])
    expect(beadsOn(t)).toBe(0)
  })

  it('Last One in the Bazaar: ×1.4. 2 back.', () => {
    const t = holding('last', { tile: 1 }).play('last')
    expect([t.price, t.tile]).toEqual([140, 3])
  })

  it('Say It Again: your last trick on this customer happens again, never one that repeats others', () => {
    const t = table({ hand: ['special', 'again', 'again'] }).play('special').play('again')
    expect([t.gain, t.tile, beadsOn(t)]).toEqual([25, 2, 2])
    t.play('again')
    expect([t.gain, t.tile]).toEqual([25, 3])
  })

  it('Say It Again as the first trick does nothing', () => {
    const t = holding('again').play('again')
    expect([t.gain, t.tile, beadsOn(t)]).toEqual([0, 0, 1])
  })

  it.each([[0, 3], [5, 3], [3, 3]])('Walk With Me: from tile %i they go to tile 3', (from, to) => {
    const t = holding('walk', { tile: from, glasses: 2 }).play('walk')
    expect([t.tile, t.s.glasses, t.phase]).toEqual([to, 2, 'talk'])
  })

  it('One Last Thing: Quick. This string of beads gets 1 longer.', () => {
    const t = holding('thing', { bead: 2 }).play('thing')
    expect([t.s.strings, beadsOn(t)]).toEqual([[4, 3, 3, 3], 2])
  })

  it('Count It Slowly: ×1.15 for every time they have come home. 1 back.', () => {
    const t = table({ hand: ['count', 'whisper', 'count'], tile: 1 }).play('whisper').play('count')
    expect([t.price, t.tile]).toEqual([Math.round(130 * 1.2 * 1.15), 1])
    expect(holding('count').play('count').gain).toBe(0)
  })
})

describe('Doorstep', () => {
  it('Fine. Go.: Quick. 3 back.', () => {
    const t = holding('go').play('go')
    expect([t.tile, beadsOn(t)]).toEqual([3, 0])
    expect(holding('go', { tile: 3 }).play('go').phase).toBe('last')
  })

  it.each([[3, 40], [4, 120], [5, 120]])('I Am Holding the Door: on tile %i +%i', (tile, gain) => {
    const t = holding('holding', { tile }).play('holding')
    expect([t.gain, t.tile, t.phase]).toEqual([gain, tile, 'talk'])
  })

  it('I Am Holding the Door does not make them leave the doorstep, but the next trick does', () => {
    const t = holding('holding', { tile: 5 }).play('holding')
    expect(t.play('nod').phase).toBe('last')
  })

  it.each([[5, 2], [4, 2], [3, 1], [2, 1], [0, 0]])('Halfway Back: from tile %i to %i', (from, to) => {
    expect(holding('halfway', { tile: from }).play('halfway').tile).toBe(to)
  })

  it('Halfway Back from tile 1 is a homecoming', () => {
    expect(holding('halfway', { tile: 1 }).play('halfway').price).toBe(120)
  })

  it('Slam the Counter: +50. 2 back. If they then stand on the doorstep, they cannot leave on this string.', () => {
    const t = table({ hand: ['slam', 'nod', 'silly', 'nod', 'nod'], tile: 3 }).play('slam')
    expect([t.gain, t.tile]).toEqual([50, 5])
    expect(t.play('silly').tile).toBe(5)
    expect(t.play('nod').phase).toBe('talk')
    expect(t.play('nod').phase).toBe('last')
  })

  it('Slam the Counter elsewhere holds nobody, and from tile 4 it is one step too many', () => {
    expect(holding('slam', { tile: 2 }).play('slam').s.marks.stay).toBe(false)
    expect(holding('slam', { tile: 4 }).play('slam').phase).toBe('last')
  })

  it('Run After Them: home. Takes every bead left on this string.', () => {
    const t = holding('run', { tile: 5 }).play('run')
    expect([t.price, t.tile, t.s.string, t.s.bead]).toEqual([250, 0, 1, 0])
    expect(t.all('bead')).toHaveLength(3)
  })

  it('Long Goodbye: on the doorstep ×1.6. Then, wherever they are, 1 closer.', () => {
    const t = holding('goodbye', { tile: 5 }).play('goodbye')
    expect([t.price, t.tile, t.phase]).toEqual([160, 4, 'talk'])
    const early = holding('goodbye', { tile: 4 }).play('goodbye')
    expect([early.price, early.tile]).toEqual([100, 3])
  })

  it('I Will Remember You: Quick. The next homecoming brings the number 1 tile farther, once.', () => {
    const t = table({ hand: ['remember', 'run', 'walk', 'run'], tile: 4 }).play('remember')
    expect(beadsOn(t)).toBe(0)
    expect(t.play('run').price).toBe(250)
    expect(t.play('walk').play('run').price).toBe(Math.round(250 * 1.7))
    expect(table({ hand: ['remember', 'run'], tile: 5 }).play('remember').play('run').price).toBe(300)
  })

  it('The Whole Street Heard: a full-price shout through the door does not sell, they come home and it goes on', () => {
    const t = table({ hand: ['street', 'go', 'go', 'tea'], pile: ['nod', 'nod', 'nod'], tile: 2 }).play('street')
    expect(t.gone).toEqual(['street'])
    t.play('go').play('go')
    expect(t.phase).toBe('last')
    t.stack('tea').full()
    expect([t.price, t.tile, t.phase, t.s.string]).toEqual([250, 0, 'talk', 0])
  })

  it('The Whole Street Heard changes nothing for half price or after a broken grip', () => {
    const half = table({ hand: ['street', 'go', 'go'], tile: 2 }).play('street').play('go').play('go').half()
    expect([half.price, half.phase]).toEqual([50, 'done'])
    const grip = table({ hand: ['street', 'silly', 'tea'], tile: 2, pile: ['nod'] }).play('street').takeHand().stack('silly').shake()
    expect(grip.phase).toBe('last')
    expect(grip.stack('tea').full().phase).toBe('done')
  })

  it('And Don’t Come Back!: out the door, whatever holds them. This last call pays ×2, half price too.', () => {
    const out = () => table({ hand: ['hold', 'out', 'tea'], glasses: 3, pile: ['nod'] }).play('hold').play('out')
    expect([out().phase, out().price]).toEqual(['last', 130])
    expect(out().half().price).toBe(130)
    expect(out().stack('tea').full().price).toBe(130 * 6)
  })
})

describe('signatures', () => {
  it('Come Back, My Friend!: 4 closer.', () => {
    const t = holding('come', { tile: 5 }).play('come')
    expect([t.price, t.tile, beadsOn(t)]).toEqual([100, 1, 1])
  })

  it('On the House: Once. 3 closer. 3 full glasses.', () => {
    const t = holding('onthehouse', { tile: 5 }).play('onthehouse')
    expect([t.tile, t.s.glasses, t.gone]).toEqual([2, 3, ['onthehouse']])
  })

  it('Unroll Another One: Once. The carpet gets one tile longer, and they step onto it.', () => {
    const t = table({ hand: ['unroll', 'run'], tile: 2 }).play('unroll')
    expect([t.numbers, t.tile, t.gone, t.phase]).toEqual([[0, 1.2, 1.4, 1.7, 2, 2.5, 3], 6, ['unroll'], 'talk'])
    expect(t.play('run').price).toBe(300)
  })

  it('Unroll Another One repeated adds a ×4', () => {
    const t = table({ hand: ['unroll', 'again'] }).play('unroll').play('again')
    expect([t.numbers.at(-1), t.tile, t.phase]).toEqual([4, 7, 'talk'])
  })

  it('Absolutely Genuine: Once. ×2. 3 Doubts go into your pile.', () => {
    const t = holding('genuine', { pile: Array<string>(12).fill('nod') }).play('genuine')
    expect([t.price, t.gone]).toEqual([200, ['genuine']])
    expect([...t.pile, ...t.hand].filter((id) => id === 'doubt')).toHaveLength(3)
  })

  it('Intermission: Once. Quick. One more string of 3 beads at the end. A new hand.', () => {
    const t = table({ hand: ['intermission', 'tea', 'sit'] }).play('intermission')
    expect([t.s.strings, beadsOn(t), t.gone]).toEqual([[3, 3, 3, 3, 3], 0, ['intermission']])
    expect([t.hand, t.discard.toSorted()]).toEqual([Array(5).fill('nod'), ['sit', 'tea']])
  })
})

describe('junk', () => {
  it('Really?: does nothing, and takes a bead. Gone after, for good. Flipped: 2 back.', () => {
    const t = holding('doubt', { tile: 2 }).play('doubt')
    expect([t.gain, t.tile, beadsOn(t), t.gone]).toEqual([0, 2, 1, ['doubt']])
    expect(t.run.deck.some((card) => card.id === 'doubt')).toBe(false)
    const shaken = holding('doubt', { played: 1, pile: ['nod'] }).takeHand().stack('doubt').shake()
    expect(shaken.saw({ e: 'walk', from: 1, to: 3, by: 'trick:doubt' })).toBe(true)
  })

  it('Another Plate: 1 closer. Takes 2 beads. Gone after.', () => {
    const t = holding('plate', { tile: 3 }).play('plate')
    expect([t.tile, beadsOn(t), t.gone]).toEqual([2, 2, ['plate']])
  })

  it('Lost Receipt: Quick. −5%. Gone after.', () => {
    const t = holding('lostreceipt').play('lostreceipt')
    expect([t.price, beadsOn(t), t.gone]).toEqual([95, 0, ['lostreceipt']])
  })
})

describe('at strength 2 (Loose Thread) the counted things double as well', () => {
  it('last call ×3, a string of 6 beads', () => {
    expect(table({ hand: ['out+loose'], pile: ['nod'] }).play('out').s.lastPays).toBe(3)
    expect(table({ hand: ['intermission+loose'] }).play('intermission').s.strings.at(-1)).toBe(6)
  })
})

/**
 * One trick in eight situations. They stand on tile 2 and carry ×1.4, they have come home twice, the price is 100.
 * Each entry is the price and the tile afterwards, `out` if they have left.
 */
const situations = {
  once: (id: string) => at2({ hand: [id] }).play(id),
  twice: (id: string) => at2({ hand: [`${id}+gold`] }).play(id),
  half: (id: string) => at2({ hand: [`${id}+faint`] }).play(id),
  mrHalf: (id: string) => at2({ hand: [id], cust: 'half' }).play(id),
  /** Wednesday, and everything they brought so far makes ×3: the price is 300. */
  day3x: (id: string) => at2({ hand: [id], day: 2, mult: 3 }).play(id),
  turned: (id: string) => {
    const t = at2({ hand: [id], cust: 'contra' })
    t.s.actors[0]!.mem.turned = true
    return t.play(id)
  },
  /** Repeated by Say It Again, on a string long enough for both. Nobody is there to hear And Don’t Come Back! twice. */
  again: (id: string) => id === 'out' ? at2({ hand: [id] }).play(id) : look(at2({ hand: [id], pile: ['again', ...Array<string>(8).fill('nod')], strings: [9, 3, 3, 3] }).play(id)).play('again'),
  /** Flipped with one Silly Price in the pile, so a hold pays 100%. They are on tile 1; the pull takes them to 2. */
  flipped: (id: string) => at2({ hand: [id], pile: ['silly'], played: 1, tile: 1 }).takeHand().stack(id).shake(),
}

function at2(setup: Table) {
  const t = table({ tile: 2, coins: 100, ...setup })
  t.s.all.homes = 2
  return t
}

/** Takes the first trick whenever there is something to look at. */
function look(t: ReturnType<typeof table>) {
  while (t.phase === 'look') t.act(t.legal()[0]!)
  return t
}

/** The price, the tile, and what else the trick has left on the table. */
function outcome(t: ReturnType<typeof table>): string {
  const { marks, strings, glasses, runner, lastPays, actors } = t.s
  const doubts = t.s.cards.filter((card) => card.id === 'doubt' && card.deck < 0).length
  const more = marks.more.reduce((sum, mark) => sum + mark.n, 0)
  const rest = {
    skip: marks.skip, stay: marks.stay, more, farther: marks.farther, glasses, doubts, strings: strings.slice(4).join('+'),
    bead: strings[0]! % 3, tiles: runner.length - 6, pays: lastPays - 1 && lastPays, lasting: actors.filter((actor) => actor.by.startsWith('trick:')).length,
  }
  const left = Object.entries(rest).flatMap(([what, n]) => (n === true ? [what] : n ? [`${what} ${n}`] : []))
  return [t.price, t.phase === 'last' ? 'out' : t.tile, ...left].join(' ')
}

/** In the order of `situations`. */
const expected: Record<string, string[]> = {
  //        once, twice, half, Mr. Half-Price, day3x, turned, again, flipped
  special: ['125 3', '150 4', '113 3', '113 3', '769 3', '125 1', '150 4', '100 out'],
  silly: ['160 4', '220 out', '130 3', '130 4', '1425 4', '224 0', '220 out', '100 out'],
  tea: ['140 0', '161 0', '100 1', '140 0', '420 0', '100 4', '161 0', '240 0'],
  sit: ['100 1 skip', '140 0 skip', '100 1 skip', '100 1 skip', '300 1 skip', '100 3 skip', '140 0 skip', '200 1'],
  loss: ['80 1 more 1', '90 0 more 2', '90 1 more 1', '80 1 more 1', '240 1 more 1', '80 3 more 1', '90 0 more 2', '200 1'],
  stitch: ['120 2', '140 2', '110 2', '110 2', '675 2', '120 2', '140 2', '200 2'],
  whisper: ['130 1', '224 0', '115 1', '130 1', '863 1', '130 3', '224 0', '200 1'],
  friend: ['126 0', '113 0', '133 0', '126 0', '378 0', '90 5', '113 0', '240 0'],
  closing: ['190 3', '280 4', '145 3', '145 3', '1988 3', '190 1', '280 4', '100 out'],
  cousin: ['140 3', '200 4', '120 3', '120 3', '1050 3', '140 1', '200 4', '100 out'],
  hold: ['130 2 stay', '160 2 stay', '115 2 stay', '130 2 stay', '863 2 stay', '130 2 stay', '160 2 stay', '200 2'],
  subject: ['100 2', '100 2', '100 2', '100 2', '300 2', '100 2', '100 2', '200 2'],
  grounds: ['100 2', '100 2', '100 2', '100 2', '300 2', '100 2', '100 2', '200 2'],
  last: ['140 4', '196 out', '120 3', '140 4', '420 4', '196 0', '196 out', '100 out'],
  again: ['100 2', '100 2', '100 2', '100 2', '300 2', '100 2', '100 2', '200 2'],
  walk: ['100 3', '100 3', '100 3', '100 3', '300 3', '100 3', '100 3', '100 out'],
  thing: ['100 2 bead 1', '100 2 bead 2', '100 2 bead 1', '100 2 bead 1', '300 2 bead 1', '100 2 bead 1', '100 2 bead 2', '200 2'],
  count: ['132 3', '175 4', '116 3', '132 3', '397 3', '132 1', '175 4', '100 out'],
  go: ['100 5', '100 out', '100 4', '100 5', '300 5', '140 0', '100 out', '100 out'],
  holding: ['140 2', '180 2', '120 2', '120 2', '1050 2', '140 2', '180 2', '200 2'],
  halfway: ['100 1', '140 0', '100 1', '100 1', '300 1', '100 3', '140 0', '200 1'],
  slam: ['150 4', '200 out', '125 3', '125 4', '1238 4', '210 0', '200 out', '100 out'],
  run: ['140 0', '140 0', '140 0', '140 0', '420 0', '140 0', '140 0', '240 0'],
  goodbye: ['100 1', '140 0', '100 1', '100 1', '300 1', '100 3', '140 0', '200 1'],
  remember: ['100 2 farther 1', '100 2 farther 2', '100 2 farther 1', '100 2 farther 1', '300 2 farther 1', '100 2 farther 1', '100 2 farther 2', '200 2'],
  street: ['100 2 lasting 1', '100 2 lasting 2', '100 2 lasting 1', '100 2 lasting 1', '300 2 lasting 1', '100 2 lasting 1', '100 2 lasting 2', '200 2'],
  out: ['100 out pays 2', '100 out pays 2', '100 out pays 1.5', '100 out pays 2', '300 out pays 2', '100 out pays 2', '100 out pays 2', '200 2'],
  come: ['140 0', '140 0', '140 0', '140 0', '420 0', '100 out', '140 0', '240 0'],
  onthehouse: ['140 0 glasses 3', '140 0 glasses 6', '140 0 glasses 2', '140 0 glasses 3', '420 0 glasses 3', '100 5 glasses 3', '140 0 glasses 6', '240 0'],
  unroll: ['100 6 tiles 1', '100 7 tiles 2', '100 6 tiles 1', '100 6 tiles 1', '300 6 tiles 1', '100 6 tiles 1', '100 7 tiles 2', '100 out'],
  genuine: ['200 2 doubts 3', '400 2 doubts 6', '150 2 doubts 2', '200 2 doubts 3', '600 2 doubts 3', '200 2 doubts 3', '400 2 doubts 6', '200 2'],
  intermission: ['100 2 strings 3', '100 2 strings 3+3', '100 2 strings 2', '100 2 strings 3', '300 2 strings 3', '100 2 strings 3', '100 2 strings 3+3', '200 2'],
  doubt: ['100 2', '100 2', '100 2', '100 2', '300 2', '100 2', '100 2', '100 out'],
  plate: ['100 1', '140 0', '100 1', '100 1', '300 1', '100 3', '140 0', '200 1'],
  lostreceipt: ['95 2', '90 2', '98 2', '95 2', '285 2', '95 2', '90 2', '200 2'],
}

describe('every trick in eight situations', () => {
  it('leaves no trick out', () => expect(Object.keys(expected)).toEqual(tricks.map(({ id }) => id)))

  describe.each(tricks.map(({ id, name }) => [name, id] as const))('%s', (_, id) => {
    it.each(Object.entries(situations).map(([situation, play], i) => [situation, play, expected[id]![i]!] as const))('%s', (_, play, after) => {
      expect(outcome(play(id))).toBe(after)
    })
  })
})

describe('with an empty pile', () => {
  it.each(tricks.map(({ id }) => [id]))('%s: the discard comes back, and no trick is lost', (id) => {
    const t = look(at2({ hand: [id, 'nod'], pile: [], discard: ['nod', 'nod', 'nod', 'nod', 'nod'] }).play(id))
    if (t.phase === 'talk') expect(t.hand).toHaveLength(5)
    const { hand, pile, discard, gone, cards } = t.s
    expect([...hand, ...pile, ...discard, ...gone].toSorted((a, b) => a - b)).toEqual(cards.map((card) => card.uid))
  })

  it.each(tricks.map(({ id }) => [id]))('%s as the only trick there is', (id) => {
    const t = look(at2({ hand: [id], pile: [] }).play(id))
    expect(t.legal().length).toBeGreaterThan(0)
  })
})

describe('the printed coins are what the price changes by', () => {
  const tables: Record<string, Table> = {
    'on Monday': {}, 'on Thursday, at ×3': { day: 3, mult: 3 }, 'with Mr. Half-Price': { cust: 'half' }, 'before 4 onlookers': { onlookers: 4 },
    'on a good day for Mr. Half-Price': { cust: 'half', stools: ['half'], onlookers: 2, day: 2, mult: 1.7 },
  }
  /** Where the number counts: most of them anywhere, some only on one tile. */
  const where: Record<string, number> = { 'tea add': 0, 'holding far': 5 }
  const coins = tricks.flatMap((def) => [...def.line.matchAll(/\+\{(\w+)\}/g)].map(([, number]) => [def.id, number!] as const))

  describe.each(coins)('%s: %s', (id, number) => {
    it.each(Object.entries(tables))('%s', (_, setup) => {
      for (const strength of ['', '+faint', '+loose']) {
        const t = table({ tile: where[`${id} ${number}`] ?? 3, coins: 100, ...setup, hand: [id + strength] })
        const said = t.printed(id, number)
        t.play(id)
        const [added] = t.all('price').filter(({ kind }) => kind === 'add') as unknown as { from: number; to: number }[]
        expect(Math.abs(added!.to - added!.from - said)).toBeLessThanOrEqual(1)
      }
    })
  })
})
