import type { Hand, TrickDef } from '../../../src/core/index.ts'

const extras = (t: Hand): number => t.s.extras

/** Throw It In, The Grip and The Cousin: extras, the handshake, the same again. */
export const extrasGripCousin: TrickDef[] = [
  { id: 'throwin', name: 'And I’ll Throw In This', set: 'throwin', type: 'SCHEME', rarity: 'C', quick: true, n: { extras: 1 }, line: '[extra] {extras}', text: 'Quick. {extras} extra(s).', play(t) { t.extras('extras') } },
  { id: 'gift', name: 'A Little Something for You', set: 'throwin', type: 'CHARM', rarity: 'C', n: { closer: 2, extras: 1 }, line: '[closer] {closer}  [extra] {extras}', text: '{closer} closer. {extras} extra(s).', play(t) { t.closer('closer'); t.extras('extras') } },
  { id: 'three', name: 'Two for the Price of Three', set: 'throwin', type: 'PRICE', rarity: 'C', n: { add: { each: 25, per: extras, sign: 'extra' }, back: 1 }, line: '+{add}  [back] {back}', text: '+{add.each} for each extra (now +{add}). {back} back.', play(t) { t.add('add'); t.back('back') } },
  { id: 'box', name: 'The Box Is Also for Sale', set: 'throwin', type: 'PRICE', rarity: 'C', n: { add: 40, back: 1, extras: 1 }, line: '+{add}  [back] {back}  [extra] {extras}', text: '+{add}. {back} back. {extras} extra(s).', play(t) { t.add('add'); t.back('back'); t.extras('extras') } },
  { id: 'batteries', name: 'Batteries Not Included', set: 'throwin', type: 'SCHEME', rarity: 'C', quick: true, n: { beads: 2 }, line: '−[extra]  [bead] +{beads}', text: 'Quick. Take back an extra: {beads} more beads on this string.', play(t) { if (t.extras(-1)) t.beads('beads') } },
  { id: 'set', name: 'Now It Is a Set', set: 'throwin', type: 'SCHEME', rarity: 'U', n: { mul: { base: 1, each: 0.1, per: extras, sign: 'extra' } }, line: '+{mul}%', text: '+{mul.each}% for each extra (now +{mul}%).', play(t) { t.mul('mul') } },
  { id: 'wrap', name: 'Wrap It All Up', set: 'throwin', type: 'CHARM', rarity: 'U', n: { extras: 2 }, line: '[extra] {extras}  [stay]', text: '{extras} extras. They cannot leave on this string.', play(t) { t.extras('extras'); t.stay() } },
  { id: 'drawer', name: 'Empty the Drawer', set: 'throwin', type: 'SCHEME', rarity: 'U', beads: 2, n: { extras: 5 }, line: '[extra] {extras}', text: '{extras} extras. Takes 2 beads.', play(t) { t.extras('extras') } },
  {
    id: 'everything', name: 'Everything Must Go', set: 'throwin', type: 'SCHEME', rarity: 'R', n: { extras: 2 }, line: '[extra] {extras} for each you hold',
    text: 'Every other trick in your hand becomes {extras} extras and is gone until the next customer.',
    play(t) { for (const { uid } of t.hand) if (t.lose(uid)) t.extras('extras') },
  },

  {
    id: 'firm', name: 'A Firm Handshake', set: 'grip', type: 'SCHEME', rarity: 'C', n: { closer: 1 }, line: '[closer] {closer}  [break]: [shake]', text: '{closer} closer. With this customer, the first break holds.',
    play(t) { t.closer('closer'); t.stays() }, rule: { broke(h) { return !h.mem.used && (h.mem.used = true) } },
  },
  { id: 'pat', name: 'A Pat on the Back', set: 'grip', type: 'CHARM', rarity: 'C', n: { closer: 2, far: 3, add: 40 }, line: '[closer] {closer}  [flipped] {far}, +{add}', text: '{closer} closer. Flipped: {far} closer, +{add}.', play(t) { t.closer('closer') }, flip(t) { t.closer('far'); t.add('add') } },
  { id: 'eye', name: 'Look Them in the Eye', set: 'grip', type: 'PRICE', rarity: 'C', n: { add: 30, back: 1, mul: 1.25 }, line: '+{add}  [back] {back}  [flipped] ×{mul}', text: '+{add}. {back} back. Flipped: ×{mul}, no steps.', play(t) { t.add('add'); t.back('back') }, flip(t) { t.mul('mul') } },
  { id: 'more', name: 'One More Shake', set: 'grip', type: 'SCHEME', rarity: 'C', n: { closer: 1, pays: 2 }, line: '[closer] {closer}  [flipped] [shake] ×{pays}', text: '{closer} closer. Flipped: this shake pays ×{pays}.', play(t) { t.closer('closer') }, flip(t) { t.pays('pays') } },
  { id: 'arms', name: 'Long Arms', set: 'grip', type: 'SCHEME', rarity: 'U', quick: true, once: true, n: { reach: 1 }, line: '[shake] +{reach} [tile]', text: 'Quick. Once. You can reach {reach} tile(s) farther with this customer.', play(t) { t.reach('reach') } },
  {
    id: 'both', name: 'With Both Hands', set: 'grip', type: 'PRICE', rarity: 'U', n: { add: 40, back: 1, more: 0.1 }, line: '+{add}  [back] {back}  [flipped] +{add}',
    text: '+{add}. {back} back. Flipped: +{add}, no steps, and every later shake of this handshake pays 10% more.', play(t) { t.add('add'); t.back('back') }, flip(t) { t.add('add'); t.paysLater('more') },
  },
  { id: 'shakeon', name: 'Shake on It!', set: 'grip', type: 'SCHEME', rarity: 'U', line: '[tile] 2  [shake]', text: 'They come to tile 2, from wherever they are, and you take their hand.', play(t) { t.go(2); t.grab() } },
  {
    id: 'congrats', name: 'Congratulations on Your Purchase', set: 'grip', type: 'PRICE', rarity: 'U', n: { add: 20, mul: { each: 1.1, per: (t) => t.s.shook?.shakes ?? 0, pow: true, sign: 'shake' } },
    line: '+{add}  [flipped] ×{mul.each} [shake]', text: '+{add}. Flipped: ×{mul.each} for each shake so far, no steps.', play(t) { t.add('add') }, flip(t) { t.mul('mul') },
  },
  {
    id: 'neverlet', name: 'Never Let Go', set: 'grip', type: 'SCHEME', rarity: 'R', once: true, line: '[shake]: of the whole price', text: 'Once. In this handshake every shake that holds pays on the whole price, not on the price you shook on.',
    play(t) { t.stays() }, rule: { pay(_, p) { p.whole = true } },
  },

  { id: 'talkto', name: 'Talk to My Cousin', set: 'cousin', type: 'CHARM', rarity: 'C', n: { closer: 1, copies: 1 }, line: '[closer] {closer}  [copy] {copies}', text: '{closer} closer. A copy of your last trick comes to your hand.', play(t) { t.closer('closer'); const last = t.last(); if (last) t.copy(last.uid, 'hand', 'copies') } },
  {
    id: 'same', name: 'Same Thing, Different Shop', set: 'cousin', type: 'PRICE', rarity: 'C', n: { add: { base: 25, each: 25, per: (t) => t.played('same') - 1, sign: 'copy' }, back: 1 },
    line: '+{add}  [back] {back}  [copy]', text: '+{add.base}, and +{add.each} more for each one already played on this customer (now +{add}). {back} back. A copy of it goes into your pile.',
    play(t) { t.add('add'); t.back('back'); t.copy(t.card.uid, 'pile') },
  },
  { id: 'family', name: 'Family Discount', set: 'cousin', type: 'SCHEME', rarity: 'C', n: { less: 0.9, times: 1 }, line: '×{less}  [again] {times}', text: '×{less}. Your next trick happens {times} more time(s).', play(t) { t.mul('less'); t.more('times') } },
  { id: 'uncle', name: 'Ask My Uncle', set: 'cousin', type: 'PRICE', rarity: 'C', repeats: true, line: '[price][again]', text: 'Your last PRICE trick happens again, without steps back.', play(t) { t.repeat(t.last('PRICE'), { noBack: true }) } },
  { id: 'looks', name: 'He Looks Just Like Me', set: 'cousin', type: 'SCHEME', rarity: 'U', quick: true, choose: { hand: 1, min: 1 }, line: '[copy] any one you hold', text: 'Quick. Choose a trick in your hand; you now have two of it.', play(t) { for (const uid of t.pick) t.copy(uid, 'hand') } },
  { id: 'eleven', name: 'I Have Eleven Cousins', set: 'cousin', type: 'SCHEME', rarity: 'U', n: { copies: 3 }, line: '[copy] {copies}', text: '{copies} copies of your last trick go into your pile.', play(t) { const last = t.last(); if (last) t.copy(last.uid, 'pile', 'copies') } },
  {
    id: 'whole', name: 'The Whole Family Is Here', set: 'cousin', type: 'CHARM', rarity: 'U', n: { closer: { base: 1, each: 1, per: (t) => new Set(t.history.map((p) => p.id).filter((id) => t.played(id) >= 2)).size, sign: 'copy' } },
    line: '[closer] {closer}', text: '{closer.base} closer, and {closer.each} more for each trick you have played at least twice on this customer (now {closer}).', play(t) { t.closer('closer') },
  },
  { id: 'wedding', name: 'The Cousin’s Wedding', set: 'cousin', type: 'PRICE', rarity: 'U', n: { add: { each: 25, per: (t) => t.s.all.copies, sign: 'copy' }, back: 1 }, line: '+{add}  [back] {back}', text: '+{add.each} for each copy made with this customer (now +{add}). {back} back.', play(t) { t.add('add'); t.back('back') } },
  {
    id: 'brother', name: 'The Twin Brother', set: 'cousin', type: 'SCHEME', rarity: 'R', once: true, line: '[bead] 1: [again]', text: 'Once. With this customer, the first trick of every string happens one more time.',
    play(t) { t.stays() }, rule: { times(h, p) { if (!p.flipped && h.onString.length === 1) p.times++ } },
  },
]
