import type { TrickDef } from '../../core/index.ts'

export const tricks: TrickDef[] = [
  {
    id: 'doubt', name: 'Really?', set: 'junk', type: 'SCHEME', rarity: 'C', junk: true,
    n: { back: 2 },
    line: '[flipped] [back] {back}',
    text: 'Does nothing, and takes a bead. Gone after. Flipped: {back} back.',
    play() {},
    flip(t) { t.back('back') },
  },
  {
    id: 'plate', name: 'Another Plate', set: 'junk', type: 'SCHEME', rarity: 'C', junk: true, beads: 2,
    n: { closer: 1 },
    line: '[closer] {closer}  [bead] 2',
    text: '{closer} closer. Takes 2 beads. Gone after. Flipped: {closer} closer.',
    play(t) { t.closer('closer') },
  },
  {
    id: 'lostreceipt', name: 'Lost Receipt', set: 'junk', type: 'SCHEME', rarity: 'C', junk: true, quick: true,
    n: { less: 0.95 },
    line: '×{less}',
    text: 'Quick. ×{less}. Gone after.',
    play(t) { t.mul('less') },
  },
]
