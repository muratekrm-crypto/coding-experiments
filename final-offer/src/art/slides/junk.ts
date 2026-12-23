import { curve, limb, loop, oval } from '../path.ts'
import type { Dye, Sheet, SlideDef } from '../types.ts'

// ---- Another Plate

const dolma = (x: number, y: number, turn: number): Sheet => {
  const a = (turn * Math.PI) / 180, dx = Math.cos(a) * 14, dy = Math.sin(a) * 14
  return { d: limb([[x - dx, y - dy, 9], [x, y, 10], [x + dx, y + dy, 9]]), dye: 'leaf', ink: 3, lines: [{ d: curve(`${x - dx * 0.8},${y - dy * 0.8 - 3} ${x},${y - 1} ${x + dx * 0.8},${y + dy * 0.8 - 3}`), w: 1.6 }] }
}
const kofte = (x: number, y: number): Sheet => ({ d: loop(`${x - 13},${y} ${x - 6},${y - 10} ${x + 8},${y - 9} ${x + 13},${y + 1} ${x + 5},${y + 9} ${x - 7},${y + 9}`), dye: 'walnut', ink: 3, holes: [{ x: x - 4, y: y - 2, r: 1.8 }, { x: x + 5, y: y + 1, r: 1.6 }] })
const plate: Sheet[] = [
  { d: loop('-62,64! -58,34 -36,4 -4,-10 26,2 50,26 62,64!'), dye: 'steam', rows: [{ d: curve('-40,34 -20,12 4,4 26,16 42,34'), gap: 11, r: 2, shape: 'slit', turn: 30 }] },
  { d: loop('18,-8! 30,-14 42,-4 46,16 36,34 24,18'), dye: 'madder', ink: 3, holes: [{ x: 33, y: 6, r: 2.4, shape: 'slit' }] },
  dolma(-34, 32, -34), dolma(-8, 14, 12), kofte(18, 34), kofte(-10, 42), dolma(42, 46, 28), kofte(-42, 56), dolma(6, 56, -8),
  { d: loop('-84,58! 0,64 84,58! 70,76 40,84! -40,84! -70,76'), dye: 'turquoise', rows: [{ d: curve('-66,68 0,73 66,68'), gap: 11, r: 3, shape: 'diamond' }] },
]
const bean = (x: number, y: number, turn: number): Sheet => {
  const a = (turn * Math.PI) / 180, dx = Math.cos(a) * 6, dy = Math.sin(a) * 6
  return { d: limb([[x - dx, y - dy, 5], [x + dy * 0.4, y - dx * 0.4, 4.4], [x + dx, y + dy, 5]]), dye: 'tea', ink: 2.4 }
}
const ladle: Sheet[] = [
  { d: limb([[-84, -14, 5], [-44, -12, 4], [-8, 0, 4.4]]), dye: 'saffron', ink: 3.2 },
  { d: loop('-16,-12! 32,2! 30,18 14,28 -6,22 -18,6'), dye: 'saffron', rows: [{ d: curve('-8,4 6,14 24,12'), gap: 8, r: 2 }] },
  ...[[-6, -13, 10], [8, -11, -30], [22, -4, 30]].map(([x, y, turn]) => bean(x!, y!, turn!)),
]

// ---- Lost Receipt

const strands: Sheet[] = [[-24, -12, -28, 14], [-6, -8, -7, 12], [12, -12, 15, 12]].map(([x0, y0, x1, y1]): Sheet => ({ d: limb([[x0!, y0!, 5], [(x0! + x1!) / 2, (y0! + y1!) / 2, 1.8], [x1!, y1!, 5]]), dye: 'rose', ink: 2.2 }))
const receipt: Sheet = {
  d: loop('-36,4! -10,8 12,2 34,7! 32,30 38,56 34,84! 25,76! 16,86! 7,77! -2,87! -11,78! -20,87! -29,78! -38,85! -33,56 -39,30'),
  dye: 'bone',
  lines: [
    ...[22, 36, 50].flatMap((y) => [{ d: curve(`-26,${y} -18,${y - 3} -10,${y + 1} -2,${y - 2}`), w: 2.8 }, { d: `M12,${y}L26,${y - 1}`, w: 3.4 }]),
    { d: 'M-27,60L26,59', w: 1.8 }, { d: 'M4,69L27,68', w: 5 },
  ],
}
const shin: Dye = 'violet'
const leg: Sheet[] = [
  { d: limb([[-70, -124, 28], [-58, -76, 21], [-44, -36, 18]], 'flat'), dye: shin, rows: [-104, -88, -72, -56].map((y) => ({ d: `M${-80 + (y + 104) * 0.38},${y + 5}L${-50 + (y + 104) * 0.36},${y - 5}`, gap: 9, r: 2.4, shape: 'diamond' as const })) },
]

export const slides: SlideDef[] = [
  {
    id: 'doubt',
    lamp: 'fri',
    scene: [
      { bust: 'looker', mood: 'offended', at: [-44, 28], turn: 6, size: 1.42, hide: ['armA', 'foreA', 'handA', 'armB', 'foreB', 'handB', 'bag'], pose: { show: { jaw: 'grin' }, turn: { brow: 4 }, move: { brow: [0, -6] }, lid: 0.22, under: 0.3, pupil: 0.8, look: [0.9, 0.9] } },
      { prop: 'coin', at: [10, 28], size: 0.8 },
      { hand: 'pinch', skin: 'skin1', sleeve: 'turquoise', at: [104, 50], turn: 8, flip: true, size: 0.98 },
    ],
  },
  {
    id: 'plate',
    lamp: 'mon',
    scene: [
      { art: plate, at: [0, 8] },
      { hand: 'cover', skin: 'skin3', sleeve: 'indigo', at: [96, -2], turn: 4, flip: true, size: 1.05 },
      { art: [bean(2, -26, 20), bean(20, -30, -20), bean(-14, -14, 60), bean(36, -28, 10)] },
      { art: ladle, at: [-14, -56] },
      { hand: 'grip', skin: 'skin4', sleeve: 'rose', at: [-122, -56], turn: -6, size: 0.96 },
    ],
  },
  {
    id: 'lostreceipt',
    lamp: 'wed',
    scene: [
      { art: leg, at: [14, 0] },
      { art: receipt, at: [14, 6], turn: 8 },
      { art: strands, at: [14, 2] },
      { prop: 'slipper', at: [2, -4], turn: -6, size: 1.24, dye: 'turquoise' },
      { hand: 'pinch', at: [-104, 60], turn: 4, size: 0.92 },
    ],
  },
]
