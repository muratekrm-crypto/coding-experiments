import type { Hand, TrickDef } from '../../../src/core/index.ts'

const silent = (t: Hand): number => t.s.all.silent

/** Sob Story and Long Silence: the price falls first, and nothing is worth something. */
export const sobSilence: TrickDef[] = [
  { id: 'packaging', name: 'My Children Eat the Packaging', set: 'sobstory', type: 'SCHEME', rarity: 'C', quick: true, n: { less: 0.9, beads: 1 }, line: '×{less}  [bead] +{beads}', text: 'Quick. ×{less}. {beads} more bead(s) on this string.', play(t) { t.mul('less'); t.beads('beads') } },
  { id: 'tear', name: 'Wipe a Tear', set: 'sobstory', type: 'CHARM', rarity: 'C', n: { closer: 2, add: 40 }, line: '[closer] {closer}  [falls]: +{add}', text: '{closer} closer. If the price has fallen with this customer: +{add}.', play(t) { t.closer('closer'); if (t.s.all.falls) t.add('add') } },
  { id: 'landlord', name: 'The Landlord Is Watching', set: 'sobstory', type: 'PRICE', rarity: 'C', n: { add: { base: 50, when: (t) => t.price < t.s.rent, then: 100 }, back: 2 }, line: '+{add}  [back] {back}', text: '+{add.base}. {back} back. While the rent is not paid: +{add.then} instead.', play(t) { t.add('add'); t.back('back') } },
  { id: 'shoes', name: 'Look at My Shoes', set: 'sobstory', type: 'CHARM', rarity: 'C', quick: true, n: { closer: 1, less: 0.95 }, line: '[closer] {closer}  ×{less}', text: 'Quick. {closer} closer. ×{less}.', play(t) { t.closer('closer'); t.mul('less') } },
  { id: 'grandfather', name: 'My Grandfather Made This', set: 'sobstory', type: 'PRICE', rarity: 'C', n: { add: 80, back: { base: 2, when: (t) => t.s.on.falls > 0, then: 0 } }, line: '+{add}  [back] {back}', text: '+{add}. {back.base} back. No steps if the price fell on this string.', play(t) { t.add('add'); t.back('back') } },
  { id: 'after', name: 'After All I Lost on This', set: 'sobstory', type: 'PRICE', rarity: 'U', n: { add: { each: 40, per: (t) => t.s.all.falls, sign: 'falls' }, back: 1 }, line: '+{add}  [back] {back}', text: '+{add.each} for each time the price has fallen with this customer (now +{add}). {back} back.', play(t) { t.add('add'); t.back('back') } },
  { id: 'free', name: 'Take It, It’s Free!', set: 'sobstory', type: 'SCHEME', rarity: 'U', n: { less: 0.5 }, line: '×{less}  [home][again]', text: '×{less}. The next homecoming multiplies twice.', play(t) { t.mul('less'); t.twice() } },
  { id: 'bottom', name: 'Rock Bottom', set: 'sobstory', type: 'SCHEME', rarity: 'U', n: { mul: 4 }, line: '[falls]: ×{mul}', text: 'If the price is below what the goods are worth: ×{mul}.', play(t) { if (t.price < t.s.worth) t.mul('mul') } },
  {
    id: 'broken', name: 'A Broken Man', set: 'sobstory', type: 'SCHEME', rarity: 'R', once: true, line: '[falls]: [multiplied] 3',
    text: 'Once. With this customer, whenever the price falls, it then rises by three times as much.', play(t) { t.stays() },
    rule: { fell(h, from, to) { h.acts(); h.set(h.price + 3 * (from - to)) } },
  },

  { id: 'eyebrow', name: 'Raise One Eyebrow', set: 'silence', type: 'PRICE', rarity: 'C', n: { add: { base: 20, grow: 30 } }, line: '+{add}', text: '+{add}. Grows by {add.grow}.', play(t) { t.add('add') } },
  { id: 'sip', name: 'A Long Sip', set: 'silence', type: 'CHARM', rarity: 'C', n: { closer: { base: 1, grow: 1 } }, line: '[closer] {closer}', text: '{closer} closer. Grows by {closer.grow}.', play(t) { t.closer('closer') } },
  {
    id: 'window', name: 'Look Out of the Window', set: 'silence', type: 'SCHEME', rarity: 'C', beads: 'string', silent: true, n: { add: { each: 35, per: (t) => t.beadsLeft, sign: 'silent' } },
    line: '+{add}', text: 'Every bead left on this string passes in silence; +{add.each} for each (now +{add}).', play(t) { t.add('add') },
  },
  { id: 'polish', name: 'Polish Something', set: 'silence', type: 'SCHEME', rarity: 'C', quick: true, line: '[grows] all you hold', text: 'Quick. Every trick in your hand that grows, grows now.', play(t) { t.grow() } },
  { id: 'hm', name: 'Hm.', set: 'silence', type: 'SCHEME', rarity: 'U', n: { mul: { base: 1.1, grow: 0.15 } }, line: '×{mul}', text: '×{mul}. Grows by {mul.grow}.', play(t) { t.mul('mul') } },
  { id: 'stare', name: 'The Stare', set: 'silence', type: 'PRICE', rarity: 'U', n: { add: { each: 30, per: silent, sign: 'silent' }, back: 1 }, line: '+{add}  [back] {back}', text: '+{add.each} for each silent bead with this customer (now +{add}). {back} back.', play(t) { t.add('add'); t.back('back') } },
  { id: 'sink', name: 'Let It Sink In', set: 'silence', type: 'SCHEME', rarity: 'U', quick: true, line: '[silent]: ×1.15', text: 'Quick. On this string, every silent bead is ×1.15.', play(t) { t.stays('string') }, rule: { silent(h) { h.acts(); h.mul(1.15) } } },
  { id: 'whoever', name: 'Whoever Speaks First Loses', set: 'silence', type: 'CHARM', rarity: 'U', n: { closer: { each: 1, per: silent, sign: 'silent' } }, line: '[closer] {closer}', text: '1 closer for each silent bead with this customer (now {closer}).', play(t) { t.closer('closer') } },
  {
    id: 'between', name: 'A Silence Between Friends', set: 'silence', type: 'SCHEME', rarity: 'R', once: true, line: '[silent]: [again]', text: 'Once. With this customer, a silent bead repeats the last trick you played.',
    play(t) { t.stays() }, rule: { silent(h) { h.acts(); h.repeat(h.last()) } },
  },
]
