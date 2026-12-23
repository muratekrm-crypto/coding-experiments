import type { Hand, TrickDef } from '../../../src/core/index.ts'

const doubts = (t: Hand): number => t.around('doubt').length

/** Tea House and Tall Tales: glasses and Doubts. */
export const teaTales: TrickDef[] = [
  { id: 'second', name: 'Second Glass', set: 'teahouse', type: 'CHARM', rarity: 'C', quick: true, n: { closer: 1, glasses: 1 }, line: '[closer] {closer}  [glass] {glasses}', text: 'Quick. {closer} closer. {glasses} glass(es).', play(t) { t.closer('closer'); t.glasses('glasses') } },
  { id: 'never', name: 'Never an Empty Glass', set: 'teahouse', type: 'CHARM', rarity: 'C', n: { glasses: 3 }, line: '[glass] {glasses}', text: '{glasses} glasses.', play(t) { t.glasses('glasses') } },
  { id: 'sugar', name: 'Three Sugars', set: 'teahouse', type: 'PRICE', rarity: 'C', n: { add: { each: 25, per: (t) => t.s.glasses, sign: 'glass' } }, line: '+{add}', text: '+{add.each} for each full glass (now +{add}).', play(t) { t.add('add') } },
  {
    id: 'apple', name: 'Apple Tea or Real Tea?', set: 'teahouse', type: 'CHARM', rarity: 'C', choose: { of: 2, flipped: 0 }, n: { closer: 2, glasses: 2 },
    line: '[closer] {closer} / [glass] {glasses}', text: 'Choose: {closer} closer, or {glasses} glasses.', play(t) { if (t.pick[0]) t.glasses('glasses'); else t.closer('closer') },
  },
  { id: 'bill', name: 'The Bill for the Tea', set: 'teahouse', type: 'PRICE', rarity: 'U', n: { add: { each: 35, per: (t) => t.s.empties, sign: 'glass-empty' }, back: 1 }, line: '+{add}  [back] {back}', text: '+{add.each} for each empty glass (now +{add}). {back} back.', play(t) { t.add('add'); t.back('back') } },
  {
    id: 'hot', name: 'Too Hot to Drink', set: 'teahouse', type: 'SCHEME', rarity: 'U', n: { glasses: 1 }, line: '[glass] {glasses}  [glass]: [stay]',
    text: '{glasses} glass(es). Full glasses hold and do not empty on this string.', play(t) { t.glasses('glasses'); t.stays('string') }, rule: { glassStays: () => true },
  },
  { id: 'tray', name: 'The Tray Arrives', set: 'teahouse', type: 'SCHEME', rarity: 'U', n: { glasses: { each: 1, per: (t) => t.onString.length, sign: 'scheme' } }, line: '[glass] {glasses}', text: '1 glass for every trick played on this string (now {glasses}).', play(t) { t.glasses('glasses') } },
  { id: 'refill', name: 'Refills Are Free', set: 'teahouse', type: 'CHARM', rarity: 'U', line: '[glass-empty] = [glass]', text: 'Every empty glass is full again.', play(t) { t.refill() } },
  {
    id: 'samovar', name: 'The Samovar', set: 'teahouse', type: 'SCHEME', rarity: 'R', once: true, line: '[glass-empty]: ×1.1',
    text: 'Once. With this customer: 1 glass at the start of every string, and ×1.1 whenever a glass is emptied.', play(t) { t.stays() },
    rule: { stringStart(h) { h.acts(); h.glasses(1) }, glass(h) { h.acts(); h.mul(1.1) } },
  },

  { id: 'sultan', name: 'It Belonged to a Sultan', set: 'talltales', type: 'PRICE', rarity: 'C', n: { add: 120, back: 2, doubts: 1 }, line: '+{add}  [back] {back}  [doubt] {doubts}', text: '+{add}. {back} back. {doubts} Doubt(s).', play(t) { t.add('add'); t.back('back'); t.junk('doubt', 'doubts') } },
  {
    id: 'paper', name: 'There Is a Certificate', set: 'talltales', type: 'SCHEME', rarity: 'C', quick: true, n: { add: { each: 40, per: (t) => Math.min(2, doubts(t)), sign: 'doubt' } },
    line: '−[doubt] 2  +{add}', text: 'Quick. Up to 2 Doubts are gone; +{add.each} for each (now +{add}).',
    play(t) {
      // Those in your hand first: they are the ones in the way.
      const inHand = t.hand.filter((card) => card.id === 'doubt')
      const gone = [...inHand, ...t.around('doubt').filter((card) => !inHand.includes(card))].slice(0, 2)
      t.add('add')
      for (const { uid } of gone) t.lose(uid)
    },
  },
  { id: 'lie', name: 'Would I Lie to You?', set: 'talltales', type: 'CHARM', rarity: 'C', n: { closer: { base: 1, each: 1, per: doubts, sign: 'doubt' } }, line: '[closer] {closer}', text: '{closer.base} closer, and {closer.each} more for each Doubt around (now {closer}).', play(t) { t.closer('closer') } },
  {
    id: 'other', name: 'There Is Another Buyer', set: 'talltales', type: 'PRICE', rarity: 'C', n: { add: 35, times: 2 }, line: '+{add}  [doubt]: [again] {times}',
    text: '+{add}. If you hold a Doubt, it is gone and this happens {times} more times.',
    play(t) {
      t.add('add')
      const doubt = t.hand.find((card) => card.id === 'doubt')
      if (doubt && t.lose(doubt.uid)) t.again('times')
    },
  },
  {
    id: 'bird', name: 'Look, a Bird!', set: 'talltales', type: 'SCHEME', rarity: 'C', quick: true, choose: { hand: 2 }, line: '[draw] up to 2',
    text: 'Quick. Throw away up to 2 tricks from your hand. Doubts thrown this way are gone.', play(t) { for (const uid of t.pick) t.move(uid, t.s.cards[uid]!.id === 'doubt' ? 'gone' : 'discard') },
  },
  { id: 'mother', name: 'Swear on My Mother', set: 'talltales', type: 'SCHEME', rarity: 'U', n: { times: 2, doubts: 1 }, line: '[price][again] {times}  [doubt] {doubts}', text: 'Your next PRICE trick happens {times} more times. {doubts} Doubt(s).', play(t) { t.more('times', 'PRICE'); t.junk('doubt', 'doubts') } },
  { id: 'two', name: 'Only Two of These Exist', set: 'talltales', type: 'PRICE', rarity: 'U', n: { mul: 1.5, back: 1, doubts: 2 }, line: '×{mul}  [back] {back}  [doubt] {doubts}', text: '×{mul}. {back} back. {doubts} Doubts.', play(t) { t.mul('mul'); t.back('back'); t.junk('doubt', 'doubts') } },
  { id: 'museum', name: 'A Museum Called', set: 'talltales', type: 'PRICE', rarity: 'U', n: { add: { each: 30, per: doubts, sign: 'doubt' }, back: 1 }, line: '+{add}  [back] {back}', text: '+{add.each} for each Doubt around (now +{add}). {back} back.', play(t) { t.add('add'); t.back('back') } },
  {
    id: 'truth', name: 'The Truth', set: 'talltales', type: 'SCHEME', rarity: 'R', once: true, n: { mul: { each: 1.25, per: doubts, pow: true, sign: 'doubt' } }, line: '−[doubt]  ×{mul}',
    text: 'Once. Every Doubt is gone; ×{mul.each} for each (now ×{mul}).', play(t) { t.mul('mul'); for (const { uid } of t.around('doubt')) t.lose(uid) },
  },
]
