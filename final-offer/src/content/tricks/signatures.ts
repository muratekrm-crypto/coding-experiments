import type { TrickDef } from '../../core/index.ts'

export const tricks: TrickDef[] = [
  {
    id: 'come', name: 'Come Back, My Friend!', set: 'signatures', type: 'CHARM', rarity: 'S',
    n: { closer: 4 },
    line: '[closer] {closer}',
    text: '{closer} closer.',
    play(t) { t.closer('closer') },
  },
  {
    id: 'onthehouse', name: 'On the House', set: 'signatures', type: 'CHARM', rarity: 'S', once: true,
    n: { closer: 3, glasses: 3 },
    line: '[closer] {closer}  [glass] {glasses}',
    text: 'Once. {closer} closer. {glasses} full glasses.',
    play(t) { t.closer('closer'); t.glasses('glasses') },
  },
  {
    id: 'unroll', name: 'Unroll Another One', set: 'signatures', type: 'SCHEME', rarity: 'S', once: true,
    line: 'Onto a new [tile] ×3 or more',
    text: 'Once. The carpet gets one tile longer, and they step onto the last tile. The new one is ×3, and 1 more for every tile added before it and every good carpet.',
    play(t) { t.lengthen(); t.go(t.lastTile) },
  },
  {
    id: 'genuine', name: 'Absolutely Genuine', set: 'signatures', type: 'PRICE', rarity: 'S', once: true,
    n: { mul: 2, doubts: 3 },
    line: '×{mul}  [doubt] {doubts}',
    text: 'Once. ×{mul}. {doubts} Doubts go into your pile.',
    play(t) { t.mul('mul'); t.junk('doubt', 'doubts') },
  },
  {
    id: 'intermission', name: 'Intermission', set: 'signatures', type: 'SCHEME', rarity: 'S', once: true, quick: true,
    n: { beads: 3 },
    line: 'New string [bead] {beads}  New hand',
    text: 'Once. Quick. One more string of {beads} beads at the end. Your other tricks go to the discard, and you draw a new hand.',
    play(t) { t.string('beads'); t.newHand() },
  },
]
