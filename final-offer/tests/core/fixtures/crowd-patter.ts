import type { Hand, TrickDef } from '../../../src/core/index.ts'

const onlookers = (t: Hand): number => t.s.onlookers
const onThisString = (t: Hand): number => t.onString.length

/** The Crowd and Patter: onlookers, and many tricks on one string. */
export const crowdPatter: TrickDef[] = [
  { id: 'gather', name: 'Gather Round!', set: 'crowd', type: 'SCHEME', rarity: 'C', n: { more: 3 }, line: '[onlooker] {more}', text: '{more} onlookers.', play(t) { t.onlookers('more') } },
  { id: 'speak', name: 'Speak Up, I Can’t Hear You', set: 'crowd', type: 'PRICE', rarity: 'C', n: { add: 30, back: 1, more: 1 }, line: '+{add}  [back] {back}  [onlooker] {more}', text: '+{add}. {back} back. {more} onlooker(s).', play(t) { t.add('add'); t.back('back'); t.onlookers('more') } },
  { id: 'offer', name: 'Somebody Offered More!', set: 'crowd', type: 'PRICE', rarity: 'C', n: { add: { each: 15, per: onlookers, sign: 'onlooker' }, back: 1 }, line: '+{add}  [back] {back}', text: '+{add.each} for each onlooker (now +{add}). {back} back.', play(t) { t.add('add'); t.back('back') } },
  { id: 'push', name: 'No Pushing, Please', set: 'crowd', type: 'CHARM', rarity: 'C', n: { closer: { each: 1, per: (t) => Math.floor(t.s.onlookers / 2), sign: 'onlooker' } }, line: '[closer] {closer}', text: '1 closer for every 2 onlookers (now {closer}).', play(t) { t.closer('closer') } },
  { id: 'sample', name: 'Free Samples', set: 'crowd', type: 'CHARM', rarity: 'C', n: { closer: 2, more: 2, less: 0.95 }, line: '[closer] {closer}  [onlooker] {more}  ×{less}', text: '{closer} closer. {more} onlookers. ×{less}.', play(t) { t.closer('closer'); t.onlookers('more'); t.mul('less') } },
  { id: 'ooh', name: 'The Crowd Says Ooooh', set: 'crowd', type: 'SCHEME', rarity: 'U', n: { mul: { base: 1, each: 0.05, per: onlookers, sign: 'onlooker' } }, line: '+{mul}%', text: '+{mul.each}% for each onlooker (now +{mul}%).', play(t) { t.mul('mul') } },
  { id: 'argue', name: 'An Argument Breaks Out', set: 'crowd', type: 'SCHEME', rarity: 'U', n: { more: { each: 1, per: onlookers, sign: 'onlooker' } }, line: '[onlooker] ×2', text: 'The onlookers double.', play(t) { t.onlookers('more') } },
  { id: 'faint', name: 'Somebody Faints', set: 'crowd', type: 'SCHEME', rarity: 'U', n: { fewer: 4, times: 2 }, line: '−[onlooker] {fewer}  [price][again] {times}', text: '{fewer} onlookers leave, carrying one of them. Your next PRICE trick happens {times} more times.', play(t) { t.onlookers(-t.n('fewer')); t.more('times', 'PRICE') } },
  {
    id: 'auction', name: 'Auction!', set: 'crowd', type: 'PRICE', rarity: 'R', n: { bid: 1.08, bids: { each: 1.08, per: onlookers, pow: true, sign: 'onlooker' } }, line: '×{bids}',
    text: 'Every onlooker bids: ×{bid} each, one after the other (now ×{bids}). Then half of them leave.',
    play(t) {
      const { onlookers } = t.s
      for (let i = 0; i < onlookers; i++) t.mul('bid')
      t.onlookers(-Math.floor(onlookers / 2))
    },
  },

  {
    id: 'another', name: 'And Another Thing', set: 'patter', type: 'SCHEME', rarity: 'C', quick: true, choose: { of: 2, flipped: 1 }, n: { back: 1, closer: 1 },
    line: '[back] {back} / [closer] {closer}', text: 'Quick. {back} back or {closer} closer, you choose.', play(t) { if (t.pick[0]) t.closer('closer'); else t.back('back') },
  },
  { id: 'dontlet', name: 'Don’t Let Them Speak', set: 'patter', type: 'PRICE', rarity: 'C', quick: true, n: { add: { each: 10, per: onThisString, sign: 'draw' } }, line: '+{add}', text: 'Quick. +{add.each} for each trick played on this string (now +{add}).', play(t) { t.add('add') } },
  { id: 'fast', name: 'Fast Talk', set: 'patter', type: 'SCHEME', rarity: 'C', quick: true, line: '[draw]: [quick]', text: 'Quick. Your next trick is Quick too.', play(t) { t.quick() } },
  { id: 'before', name: 'Before You Answer', set: 'patter', type: 'CHARM', rarity: 'C', quick: true, n: { closer: 1 }, line: '[closer] {closer}', text: 'Quick. {closer} closer.', play(t) { t.closer('closer') } },
  { id: 'finished', name: 'I Am Not Finished', set: 'patter', type: 'CHARM', rarity: 'C', n: { closer: 1, beads: 2 }, line: '[closer] {closer}  [bead] +{beads}', text: '{closer} closer. {beads} more bead(s) on this string.', play(t) { t.closer('closer'); t.beads('beads') } },
  {
    id: 'breath', name: 'In One Breath', set: 'patter', type: 'PRICE', rarity: 'U', n: { add: 30, back: 1, mul: 1.5 }, line: '+{add}  [back] {back}  5: ×{mul}',
    text: '+{add}. {back} back. From the fifth trick of a string on: ×{mul} as well.', play(t) { t.add('add'); t.back('back'); if (t.onString.length >= 5) t.mul('mul') },
  },
  { id: 'soon', name: 'And So On, and So On', set: 'patter', type: 'SCHEME', rarity: 'U', n: { mul: { base: 1, each: 0.05, per: onThisString, sign: 'draw' } }, line: '+{mul}%', text: '+{mul.each}% for each trick played on this string (now +{mul}%).', play(t) { t.mul('mul') } },
  {
    id: 'where', name: 'Where Was I?', set: 'patter', type: 'SCHEME', rarity: 'U', quick: true, repeats: true, line: '[return] [draw]',
    text: 'Quick. Your last trick comes back to your hand.',
    // One that is gone stays gone.
    play(t) { const last = t.last(); if (last && !t.s.gone.includes(last.uid)) t.move(last.uid, 'hand') },
  },
  { id: 'speech', name: 'The Speech', set: 'patter', type: 'SCHEME', rarity: 'R', line: '[again] every trick you hold', text: 'Every other trick in your hand happens too, left to right.', play(t) { for (const { uid } of t.hand) t.happen(uid) } },
]
