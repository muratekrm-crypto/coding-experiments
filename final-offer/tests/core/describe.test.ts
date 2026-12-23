import { describe as group, expect, it } from 'vitest'
import { describe, describeTrick, describeWords, register } from '../../src/core/index.ts'
import { table } from '../kit.ts'
import { everyday } from './fixtures/everyday.ts'
import { customer, regular, ribbon, season, trick } from './fixtures/probe.ts'

register(everyday)
const money = (n: number): string => n.toLocaleString('en-GB')

trick('perTile', { type: 'PRICE', n: { add: { each: 20, per: (t) => t.tile, sign: 'tile' }, back: 1 }, line: '+{add}  [back] {back}', text: '+{add.each} for each tile they are away (now +{add}). {back} back.', play(t) { t.add('add'); t.back('back') } })
trick('eachHome', { type: 'PRICE', n: { mul: { each: 1.15, per: (t) => t.s.all.homes, pow: true, sign: 'home' } }, line: '×{mul}', text: '×{mul.each} for every time they have come home (now ×{mul}).', play(t) { t.mul('mul') } })
trick('share', { n: { mul: { base: 1, each: 0.1, per: (t) => t.s.extras, sign: 'extra' } }, line: '×{mul}', text: '+{mul.each}% for each extra (now +{mul}%).', play(t) { t.mul('mul') } })
trick('brow', { type: 'PRICE', n: { add: { base: 20, grow: 30 } }, line: '+{add}', text: '+{add}. Grows: +{add.grow}.', play(t) { t.add('add') } })
trick('hum', { n: { mul: { base: 1.1, grow: 0.15 } }, line: '×{mul}', text: '×{mul}. Grows by {mul.grow}.', play(t) { t.mul('mul') } })
trick('lied', { type: 'CHARM', n: { closer: { base: 1, each: 1, per: (t) => t.around('doubt').length, sign: 'doubt' } }, line: '[closer] {closer}', text: '{closer.base} closer, and {closer.each} more for each Doubt around (now {closer}).', play(t) { t.closer('closer') } })
trick('onString', { type: 'PRICE', n: { add: { each: 10, per: (t) => t.onString.length, sign: 'again' } }, line: '+{add}', text: '+{add.each} for each trick played on this string (now +{add}).', play(t) { t.add('add') } })
trick('twoBeads', { beads: 2, once: true, n: { add: 90 }, line: '+{add}', text: '+{add}. Takes 2 beads.', play(t) { t.add('add') } })
trick('allBeads', { beads: 'string', line: '[silent]', text: 'Takes every bead left on this string.', play() {} })
ribbon('loose', { text: 'Every number on it is doubled. Once.', strength: 2, once: true })
ribbon('string', { text: '+{add} as well.', n: { add: 30 }, play(t: import('../../src/core/index.ts').Hand) { t.add('add') } })
ribbon('patches', { text: 'Counts as all three types.', all: true })

const on = (setup: Parameters<typeof table>[0], name: string) => {
  const t = table({ hand: [name], ...setup })
  return describe(t.run, t.s.hand[0]!, money)
}

group('the words of a trick at a table', () => {
  it('numbers and signs on the card, sentences for whoever looks closer', () => {
    expect(on({}, 'silly')).toEqual({ line: '+60  [back] 2', text: '+60. 2 back.', badges: [], types: ['PRICE'] })
  })

  it('coins are those of today, times everything so far', () => {
    expect(on({ day: 1 }, 'silly').line).toBe('+150  [back] 2')
    expect(on({ day: 3, mult: 3 }, 'silly').line).toBe('+2,813  [back] 2')
  })

  it('every rule that bends coins has bent them: half price, onlookers, half as much again', () => {
    expect(on({ cust: 'half' }, 'silly').line).toBe('+30  [back] 2')
    expect(on({ onlookers: 3 }, 'silly').line).toBe('+75  [back] 2')
    expect(on({ cust: 'half', stools: ['half'], onlookers: 2 }, 'silly').line).toBe('+55  [back] 2')
  })

  it('a factor is ×1.4, below one it is a share that is lost', () => {
    expect(on({}, 'loss').line).toBe('−20%  [closer] 1  [price][again]')
    expect(on({}, 'loss').text).toBe('−20%. 1 closer. Your next PRICE trick happens 1 more time.')
  })

  it('counted numbers stand there with their value now, as if the trick were played now', () => {
    expect(on({ tile: 3 }, 'perTile')).toMatchObject({ line: '+60  [back] 1', text: '+20 for each tile they are away (now +60). 1 back.' })
    expect(on({}, 'onString').text).toBe('+10 for each trick played on this string (now +10).')
    expect(on({ extras: 3 }, 'share').text).toBe('+10% for each extra (now +30%).')
    expect(on({ pile: ['doubt', 'doubt'] }, 'lied').text).toBe('1 closer, and 1 more for each Doubt around (now 3).')
    const t = table({ hand: ['eachHome'] })
    t.s.all.homes = 3
    expect(describe(t.run, 0, money).text).toBe('×1.15 for every time they have come home (now ×1.52).')
  })

  it('“for each” is one more of them, without the onlookers, who join in only once', () => {
    expect(on({ tile: 3, onlookers: 2 }, 'perTile').text).toBe('+20 for each tile they are away (now +70). 1 back.')
    expect(on({ tile: 3, day: 1, mult: 2, cust: 'half' }, 'perTile').text).toBe('+50 for each tile they are away (now +150). 1 back.')
  })

  it('steps that a rule makes longer or shorter are so on the card', () => {
    expect(on({ cust: 'shy' }, 'silly').line).toBe('+60  [back] 3')
    regular('pillows', { steps(_, s) { if (s.dir === 1 && s.n >= 3) s.n-- } })
    expect(on({ cust: 'shy', stools: ['pillows'] }, 'silly').line).toBe('+60  [back] 2')
  })

  it('a number that is another one here says so, and both can be named', () => {
    trick('atDoor', { type: 'PRICE', n: { add: { base: 40, when: (t) => t.tile >= 4, then: 120 } }, line: '+{add}', text: '+{add.base}. On tile 4 or 5: +{add.then} instead.', play(t) { t.add('add') } })
    expect(on({ tile: 4, day: 1 }, 'atDoor')).toMatchObject({ line: '+300', text: '+100. On tile 4 or 5: +300 instead.' })
    expect(on({ tile: 3 }, 'atDoor').line).toBe('+40')
    expect(describeTrick('atDoor', {}, money).line).toBe('+40')
  })

  it('one bead, two beads', () => {
    trick('longer', { n: { beads: 1 }, line: '[bead] {beads}', text: 'This string gets {beads} more bead(s).', play(t) { t.beads('beads') } })
    expect(on({}, 'longer').text).toBe('This string gets 1 more bead.')
    expect(on({}, 'longer+loose').text).toMatch(/^This string gets 2 more beads\./)
  })

  it('what has grown', () => {
    const t = table({ hand: ['brow', 'hum'] })
    t.s.cards[0]!.grown = 2
    t.s.cards[1]!.grown = 2
    expect(describe(t.run, 0, money)).toMatchObject({ line: '+80', text: '+80. Grows: +30.', badges: ['[grows] 2'] })
    expect(describe(t.run, 1, money)).toMatchObject({ line: '×1.4', text: '×1.4. Grows by 0.15.' })
    expect(on({}, 'brow').badges).toEqual(['[grows]'])
  })

  it('a Loose Thread doubles every number, and every single one of “for each”', () => {
    expect(on({}, 'silly+loose')).toMatchObject({ line: '+120  [back] 4', text: '+120. 4 back. Every number on it is doubled. Once.', badges: ['[once]'] })
    expect(on({}, 'loss+loose').line).toBe('−40%  [closer] 2  [price][again]')
    const t = table({ hand: ['eachHome+loose'] })
    t.s.all.homes = 2
    expect(describe(t.run, 0, money).text).toMatch(/^×1.3 for every time they have come home \(now ×1.69\)\./)
    t.play('eachHome')
    expect(t.price).toBe(169)
  })

  it('the ribbon adds its own sentence, with its own numbers', () => {
    expect(on({ day: 1 }, 'silly+string').text).toBe('+150. 2 back. +75 as well.')
    expect(on({ day: 1, onlookers: 2 }, 'silly+string').text).toBe('+175. 2 back. +75 as well.')
    expect(on({ cust: 'half' }, 'silly+string').text).toBe('+30. 2 back. +15 as well.')
    // Onlookers join the first coin number of a PRICE trick, whoever brings it.
    trick('noCoins', { type: 'PRICE', n: { mul: 1.4 }, line: '×{mul}', text: '×{mul}.', play(t) { t.mul('mul') } })
    expect(on({ onlookers: 2 }, 'noCoins+string').text).toBe('×1.4. +40 as well.')
  })
})

group('badges', () => {
  it('quick now, whoever makes it so', () => {
    expect(on({}, 'stitch').badges).toEqual(['[quick]'])
    expect(on({}, 'silly+red')).toMatchObject({ badges: ['[quick]'], text: '+60. 2 back. Quick.' })
    expect(on({ marks: { quick: 1 } }, 'silly').badges).toEqual(['[quick]'])
    expect(on({}, 'silly').badges).toEqual([])
  })

  it('more than one bead', () => {
    expect(on({}, 'twoBeads').badges).toEqual(['[bead] 2', '[once]'])
    expect(on({}, 'allBeads').badges).toEqual(['[bead] 3'])
    expect(on({ bead: 2 }, 'allBeads').badges).toEqual([])
    season('slow', { beads(_, b) { if (b.card.id === 'stitch') b.n++ } })
    expect(on({ seasons: ['slow'] }, 'stitch').badges).toEqual([])
  })

  it('junk and copies, one more time', () => {
    expect(on({}, 'doubt').badges).toEqual(['[once]'])
    trick('copies', { quick: true, play(t) { t.copy(t.hand[0]!.uid, 'hand') } })
    const t = table({ hand: ['copies', 'silly'] }).play('copies')
    expect(describe(t.run, t.s.cards.at(-1)!.uid, money).badges).toEqual(['[copy]'])
    expect(on({ marks: { more: [{ type: 'PRICE', n: 1 }] } }, 'silly').badges).toEqual(['[again] 2'])
    expect(on({ marks: { more: [{ type: 'PRICE', n: 1 }] } }, 'tea').badges).toEqual([])
  })

  it('what a patchwork trick counts as', () => {
    expect(on({}, 'silly+patches').types).toEqual(['PRICE', 'CHARM', 'SCHEME'])
    expect(describeTrick('silly', { ribbon: 'patches' }, money).types).toHaveLength(3)
    expect(describeTrick('silly', { also: 'CHARM' }, money).types).toEqual(['PRICE', 'CHARM'])
  })
})

group('where there is no table', () => {
  it('plain numbers, with the money of the day', () => {
    expect(describeTrick('silly', {}, money)).toEqual({ line: '+60  [back] 2', text: '+60. 2 back.', badges: [], types: ['PRICE'] })
    expect(describeTrick('silly', { day: 2, ribbon: 'loose' }, money)).toMatchObject({ line: '+750  [back] 4', badges: ['[once]'] })
    expect(describeTrick('silly', { day: 1, ribbon: 'string' }, money).text).toBe('+150. 2 back. +75 as well.')
    expect(describeTrick('stitch', {}, money).badges).toEqual(['[quick]'])
    expect(describeTrick('twoBeads', {}, money).badges).toEqual(['[bead] 2', '[once]'])
  })

  it('“now” is left out, and what is counted stands there as a sign', () => {
    expect(describeTrick('perTile', { day: 1 }, money)).toMatchObject({ line: '+50 × [tile]  [back] 1', text: '+50 for each tile they are away. 1 back.' })
    expect(describeTrick('eachHome', {}, money)).toMatchObject({ line: '×1.15 each [home]', text: '×1.15 for every time they have come home.' })
    expect(describeTrick('share', {}, money)).toMatchObject({ line: '+10% × [extra]', text: '+10% for each extra.' })
    expect(describeTrick('lied', {}, money)).toMatchObject({ line: '[closer] 1 + [doubt]', text: '1 closer, and 1 more for each Doubt around.' })
    expect(describeTrick('brow', {}, money)).toMatchObject({ line: '+20', text: '+20. Grows: +30.', badges: ['[grows]'] })
    trick('sameAgain', { type: 'PRICE', n: { add: { base: 25, each: 25, per: (t) => t.played('sameAgain') - 1, sign: 'copy' } }, line: '+{add}', text: '', play(t) { t.add('add') } })
    expect(describeTrick('sameAgain', {}, money).line).toBe('+25 + 25 × [copy]')
    trick('half way', { type: 'CHARM', n: { closer: { each: 0.5, per: (t) => t.tile, sign: 'tile' } }, line: '[closer] {closer}', text: '', play(t) { t.closer('closer') } })
    expect(describeTrick('half way', {}, money).line).toBe('[closer] 0.5 × [tile]')
    ribbon('two', { strength: 2 })
    ribbon('half', { strength: 0.5 })
    expect(describeTrick('half way', { ribbon: 'two' }, money).line).toBe('[closer] [tile]')
    trick('each step', { type: 'CHARM', n: { closer: { base: 1, each: 1, per: (t) => t.tile, sign: 'tile' } }, line: '[closer] {closer}', text: '', play(t) { t.closer('closer') } })
    expect(describeTrick('each step', { ribbon: 'two' }, money).line).toBe('[closer] 2 + 2 × [tile]')
    expect(describeTrick('each step', { ribbon: 'half' }, money).line).toBe('[closer] 0.5 + 0.5 × [tile]')
    expect(on({ tile: 5 }, 'half way').line).toBe('[closer] 3')
  })
})

group('the words of a rule', () => {
  it('coin numbers are typed in as Monday’s coins and come out as those of now', () => {
    const words = { line: 'Three types: +{30}', text: 'Three different types in a row: +{30}.' }
    expect(describeWords(null, words, money).line).toBe('Three types: +30')
    const t = table({ day: 1, mult: 2 })
    expect(describeWords(t.run, words, money)).toEqual({ line: 'Three types: +150', text: 'Three different types in a row: +150.' })
  })
})

group('it only looks', () => {
  it('and nothing changes, whatever the rules remember', () => {
    customer('counts', { times(h, p) { h.mem.n = (h.mem.n ?? 0) + 1; if (h.mem.n === 1) p.times++ }, beads(h) { h.mem.asked = true } })
    const t = table({ cust: 'counts', hand: ['silly', 'silly'], marks: { quick: 1, more: [{ type: '', n: 1 }] } })
    const before = JSON.stringify(t.run)
    for (const uid of t.s.hand) expect(describe(t.run, uid, money).badges).toEqual(['[quick]', '[again] 3'])
    expect(JSON.stringify(t.run)).toBe(before)
  })

  it('works for a trick that lies anywhere', () => {
    const t = table({ hand: ['nod'], pile: ['silly', 'nod'], discard: ['tea'] })
    for (const { uid } of t.s.cards) expect(describe(t.run, uid, money).line).not.toContain('{')
    expect(t.hand).toEqual(['nod'])
  })
})
