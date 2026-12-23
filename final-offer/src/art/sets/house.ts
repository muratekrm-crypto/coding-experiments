// The house around the stage: the curtain, and the wood that fills windows of another shape.
import { curve, loop, oval, poly } from '../path.ts'
import type { Dye, Hole, Sheet } from '../types.ts'

const numbers = (n: number): number[] => Array.from({ length: n }, (_, i) => i)

/** The left half of the curtain, from 0,0 to 700,752. Its free edge is on the right; half a sun is cut into it. */
const drapeSize = { w: 700, h: 752, sunX: 700, sunY: 296 }
const folds = numbers(12).map((i) => 32 + i * 54)

const half = (r: number, n: number, size: number, shape: NonNullable<Hole['shape']>): Hole[] => numbers(n).map((i) => {
  const angle = Math.PI / 2 + ((i + 0.5) / n) * Math.PI
  return { x: drapeSize.sunX + Math.cos(angle) * r, y: drapeSize.sunY - Math.sin(angle) * r, r: size, shape, turn: 90 - (angle * 180) / Math.PI }
})

const drape: Sheet[] = [
  {
    d: loop(`0,-6! 700,-6! 700,744! ${numbers(12).map((i) => `${670 - i * 54 + 20},748 ${670 - i * 54 - 7},738!`).join(' ')} 0,744!`),
    dye: ['#c4274b', '#741238'], edge: 0.8,
    lines: folds.map((x, i) => ({ d: `M${x},0C${x + 5},230 ${x - 7},480 ${x + (i % 2 ? 4 : -4)},742`, w: 3.2, taper: 'end' as const })),
    patches: [
      { d: poly('-4,694 704,694 704,722 -4,722'), dye: 'saffron', ink: 3 },
      { d: poly('678,-10 704,-10 704,760 678,760'), dye: 'saffron', ink: 3 },
    ],
    rows: [
      { d: 'M14,708L672,708', gap: 18, r: [5, 2.6], shape: ['diamond', 'round'] },
      { d: 'M690,16L690,700', gap: 17, r: [4.4, 2.4], shape: ['diamond', 'round'] },
      { d: 'M8,684L668,684', gap: 12, r: 1.8 },
    ],
    holes: [...half(44, 3, 11, 'drop'), ...half(78, 6, 6, 'round'), ...half(112, 8, 15, 'drop'), ...half(148, 12, 5.4, 'diamond'), ...half(180, 14, 9, 'star')],
  },
]

const wood: Dye = ['#4b2147', '#2a1130']
/** A field of the dark panelling, 160 × 160, its upper left corner on 0,0. */
const panel: Sheet[] = [
  {
    d: poly('-1,-1 161,-1 161,161 -1,161'), dye: wood, ink: 3, edge: 0.8,
    rows: [{ d: oval(80, 80, 34), gap: 17.7, r: 6.4, shape: 'drop' }, { d: oval(80, 80, 54), gap: 16.9, r: 2.6 }, { d: oval(80, 80, 17), gap: 13.3, r: 2.2 }],
    holes: [{ x: 80, y: 80, r: 8, shape: 'star' }, ...[[22, 22], [138, 22], [22, 138], [138, 138]].map(([x, y]) => ({ x: x!, y: y!, r: 6.4, shape: 'diamond' as const }))],
    lines: [{ d: 'M10,10L150,10L150,150L10,150Z', w: 1.8, taper: 'none' }],
  },
]
/** A piece of the pelmet, 160 wide; hangs from 0,0 and overlaps the stage by a little. */
const pelmet: Sheet[] = [
  { d: loop('-2,0! 162,0! 162,40 150,62 122,80 80,88 38,80 10,62 -2,40'), dye: ['#c4274b', '#741238'], edge: 0.8, lines: [{ d: 'M30,2C34,30 44,60 62,84M80,2L80,86M130,2C126,30 116,60 98,84', w: 2.6, taper: 'end' }], rows: [{ d: curve('5,46 16,60 42,72 80,79 118,72 144,60 155,46'), gap: 10.6, r: [3.4, 1.9], shape: ['drop', 'round'] }] },
  { d: poly('-2,-10 162,-10 162,12 -2,12'), dye: 'saffron', ink: 3, rows: [{ d: 'M8,1L156,1', gap: 14.8, r: [4, 2.2], shape: ['diamond', 'round'] }] },
]
/** The rail in front of the first row, 160 wide: a velvet cushion, and arches cut into the wood below. */
const balcony: Sheet[] = [
  {
    d: poly('-1,20 161,20 161,190 -1,190'), dye: wood, edge: 0.8,
    cuts: [], rows: [{ d: 'M8,40L152,40', gap: 12, r: 2.2 }, { d: 'M8,176L152,176', gap: 12, r: 2.2 }],
    holes: numbers(3).map((i) => ({ x: 27 + i * 53, y: 108, r: 26, shape: 'drop' as const })),
  },
  { d: loop('-6,4! 80,-3 166,4! 166,24! 80,30 -6,24!'), dye: ['#c4274b', '#741238'], lines: [{ d: 'M0,17Q80,23 160,17', w: 1.8 }] },
  ...numbers(2).map((i): Sheet => ({ d: oval(40 + i * 80, 14, 4.4), dye: 'saffron', ink: 2 })),
]

export const house = { drape, drapeSize, panel, pelmet, balcony }
