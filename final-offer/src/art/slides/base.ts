import { curve, limb, loop } from '../path.ts'
import type { Sheet, SlideDef } from '../types.ts'

/** A stroke of movement: thin, thick, thin. */
const sweep = (points: [number, number, number][]): Sheet => ({ d: limb(points), dye: 'saffron', ink: 2.2 })

const stream: Sheet = {
  d: loop('-65,-27! -72,-29! -78,-12 -80,10 -80,32! -70,32! -70,10 -70,-9'),
  dye: 'tea',
  ink: 2.4,
}

/** What it cost before, crossed out. */
const oldTag: Sheet = {
  d: loop('0,20! 13,28 28,42! 27,96! 0,99 -28,95! -28,42! -13,28'), dye: 'bone',
  holes: [{ x: 0, y: 33, r: 3.6 }],
  rows: [{ d: 'M-16,86L16,87', gap: 8, r: 1.6 }],
  lines: [
    { d: curve('-15,58 -8,53 -2,60 6,54 14,59'), w: 2.2 },
    { d: curve('-14,70 -4,66 4,72 13,68'), w: 2.2 },
    { d: 'M-22,46L23,84', w: 4.6, colour: '#c2203f' },
    { d: 'M22,45L-21,85', w: 4.6, colour: '#c2203f' },
  ],
}

export const slides: SlideDef[] = [
  {
    id: 'special',
    scene: [
      { art: oldTag, at: [-20, -72], turn: 54, size: 1.08 },
      { prop: 'tag', at: [-20, -73], turn: -8, size: 1.36 },
      { hand: 'pinch', at: [75, -52], turn: 12, flip: true, size: 1.12 },
    ],
  },
  {
    id: 'tea',
    scene: [
      { art: stream },
      { prop: 'glass', at: [-66, 88], size: 0.86 },
      { prop: 'emptyglass', at: [40, 90], size: 0.8 },
      { prop: 'teapot', at: [12, -2], turn: -24, flip: true, size: 0.76, dye: 'copper' },
      { hand: 'grip', at: [91, -60], turn: -10, flip: true, size: 0.92 },
    ],
  },
  {
    id: 'go',
    lamp: 'wed',
    scene: [
      { prop: 'door', at: [56, 94], size: 1.16 },
      { bust: 'looker', mood: 'offended', at: [58, 8], size: 0.37 },
      { hand: 'away', at: [-78, 56], turn: -36, size: 1.06 },
      { art: [sweep([[-62, -20, 1], [-45, -35, 2.8], [-24, -42, 1]]), sweep([[-68, -40, 1], [-46, -58, 3.2], [-16, -64, 1]])] },
    ],
  },
]
