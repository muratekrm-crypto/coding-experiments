import type { TrickDef } from '../../../src/core/index.ts'

/** What the base set has beyond `everyday.ts`, Doorstep, signatures and junk. */
export const doorstep: TrickDef[] = [
  { id: 'whisper', name: 'Lower Your Voice', set: 'base', type: 'CHARM', rarity: 'C', n: { closer: 1, add: 30 }, line: '[closer] {closer}  +{add}', text: '{closer} closer. +{add}.', play(t) { t.closer('closer'); t.add('add') } },
  { id: 'closing', name: 'We Are Closing Early', set: 'base', type: 'PRICE', rarity: 'C', beads: 2, n: { add: 90, back: 1 }, line: '+{add}  [back] {back}', text: '+{add}. {back} back. Takes 2 beads.', play(t) { t.add('add'); t.back('back') } },
  {
    id: 'cousin', name: 'My Cousin Sells It for Double', set: 'base', type: 'PRICE', rarity: 'C', n: { add: { each: 20, per: (t) => t.tile, sign: 'tile' }, back: 1 },
    line: '+{add}  [back] {back}', text: '+{add.each} for each tile they are away (now +{add}). {back} back.',
    play(t) { t.add('add'); t.back('back') },
  },
  { id: 'hold', name: 'Hold This for a Second', set: 'base', type: 'CHARM', rarity: 'C', n: { add: 30 }, line: '+{add}  [stay]', text: '+{add}. They cannot leave on this string, not even from the doorstep.', play(t) { t.add('add'); t.stay() } },
  { id: 'subject', name: 'Change the Subject', set: 'base', type: 'SCHEME', rarity: 'C', quick: true, line: '[draw] [draw] [draw]', text: 'Quick. A new hand.', play(t) { t.newHand() } },
  { id: 'grounds', name: 'Read the Coffee Grounds', set: 'base', type: 'SCHEME', rarity: 'C', quick: true, n: { look: 3 }, line: '[eye] {look}  [draw] 1', text: 'Quick. Look at the next {look} tricks in your pile and take one.', play(t) { t.look('look') } },
  { id: 'last', name: 'Last One in the Bazaar', set: 'base', type: 'PRICE', rarity: 'U', n: { mul: 1.4, back: 2 }, line: '×{mul}  [back] {back}', text: '×{mul}. {back} back.', play(t) { t.mul('mul'); t.back('back') } },
  { id: 'thing', name: 'One Last Thing', set: 'base', type: 'SCHEME', rarity: 'U', quick: true, n: { beads: 1 }, line: '[bead] +{beads}', text: 'Quick. {beads} more bead(s) on this string.', play(t) { t.beads('beads') } },
  {
    id: 'count', name: 'Count It Slowly', set: 'base', type: 'PRICE', rarity: 'R', n: { mul: { each: 1.15, per: (t) => t.s.all.homes, pow: true, sign: 'home' }, back: 1 },
    line: '×{mul}  [back] {back}', text: '×{mul.each} for every time they have come home (now ×{mul}). {back} back.',
    play(t) { t.mul('mul'); t.back('back') },
  },

  {
    id: 'holding', name: 'I Am Holding the Door', set: 'doorstep', type: 'PRICE', rarity: 'C', n: { add: { base: 40, when: (t) => t.tile === 4 || t.tile === 5, then: 120 } },
    line: '+{add}', text: '+{add.base}. On tile 4 or 5: +{add.then} instead, and they wait one more trick.',
    play(t) { t.add('add'); if (t.tile === 4 || t.tile === 5) t.wait() },
  },
  {
    id: 'halfway', name: 'Halfway Back', set: 'doorstep', type: 'CHARM', rarity: 'C', n: { closer: { each: 0.5, per: (t) => t.tile, sign: 'tile' } },
    line: '[closer] {closer}', text: 'They come half the way home, rounded up (now {closer}).', play(t) { t.closer('closer') },
  },
  {
    id: 'slam', name: 'Slam the Counter', set: 'doorstep', type: 'PRICE', rarity: 'C', n: { add: 50, back: 2 },
    line: '+{add}  [back] {back}  [door]: [stay]', text: '+{add}. {back} back. If they land on the doorstep, they cannot leave on this string.',
    play(t) { t.add('add'); t.back('back'); if (t.onDoorstep) t.stay() },
  },
  { id: 'run', name: 'Run After Them', set: 'doorstep', type: 'CHARM', rarity: 'C', beads: 'string', line: '[home]', text: 'Home. Takes every bead left on this string.', play(t) { t.home() } },
  {
    id: 'goodbye', name: 'Long Goodbye', set: 'doorstep', type: 'SCHEME', rarity: 'U', n: { mul: 1.6, closer: 1 },
    line: '[door]: ×{mul}  [closer] {closer}', text: 'On the doorstep: ×{mul}. Then {closer} closer.',
    play(t) { if (t.onDoorstep) t.mul('mul'); t.closer('closer') },
  },
  { id: 'remember', name: 'I Will Remember You', set: 'doorstep', type: 'SCHEME', rarity: 'U', quick: true, n: { farther: 1 }, line: '[number] +{farther} [tile]', text: 'Quick. The next homecoming counts {farther} tile(s) farther.', play(t) { t.farther('farther') } },
  {
    id: 'street', name: 'The Whole Street Heard', set: 'doorstep', type: 'SCHEME', rarity: 'U', once: true, line: '[door]: [home]',
    text: 'Once. With this customer, a shout that brings them back through the door does not end the haggle: they come home and it goes on.',
    play(t) { t.stays() }, rule: { back: () => true },
  },
  {
    id: 'out', name: 'And Don’t Come Back!', set: 'doorstep', type: 'SCHEME', rarity: 'R', n: { twice: 2 }, line: '[door]  [sold] ×{twice}',
    text: 'They go out the door. This last call pays ×{twice}, half price too.', play(t) { t.callPays('twice'); t.out() },
  },

  { id: 'onthehouse', name: 'On the House', set: 'signatures', type: 'CHARM', rarity: 'S', once: true, n: { closer: 3, glasses: 3 }, line: '[closer] {closer}  [glass] {glasses}', text: 'Once. {closer} closer. {glasses} glasses.', play(t) { t.closer('closer'); t.glasses('glasses') } },
  { id: 'unroll', name: 'Unroll Another One', set: 'signatures', type: 'SCHEME', rarity: 'S', once: true, line: '[tile] +1  [door]', text: 'Once. The carpet gets one tile longer (×3), and they step onto the last tile.', play(t) { t.lengthen(); t.go(t.lastTile) } },
  { id: 'genuine', name: 'Absolutely Genuine', set: 'signatures', type: 'PRICE', rarity: 'S', once: true, n: { mul: 2, doubts: 3 }, line: '×{mul}  [doubt] {doubts}', text: 'Once. ×{mul}. {doubts} Doubts.', play(t) { t.mul('mul'); t.junk('doubt', 'doubts') } },
  { id: 'intermission', name: 'Intermission', set: 'signatures', type: 'SCHEME', rarity: 'S', once: true, quick: true, n: { beads: 3 }, line: '[bead][bead][bead]  [draw]', text: 'Once. Quick. One more string of {beads} beads at the end, and a new hand.', play(t) { t.string('beads'); t.newHand() } },
  { id: 'plate', name: 'Another Plate', set: 'junk', type: 'SCHEME', rarity: 'C', junk: true, beads: 2, n: { closer: 1 }, line: '[closer] {closer}', text: '{closer} closer. Takes 2 beads. Gone after. Flipped: {closer} closer.', play(t) { t.closer('closer') } },
  { id: 'lostreceipt', name: 'Lost Receipt', set: 'junk', type: 'SCHEME', rarity: 'C', junk: true, quick: true, n: { less: 0.95 }, line: '×{less}', text: 'Quick. ×{less}. Gone after.', play(t) { t.mul('less') } },
]
