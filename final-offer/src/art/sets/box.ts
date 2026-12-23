// The landlord's box: a small stage beside the big one. The middle of the ledge is 0,0 for every piece; the box is 216 wide
// and reaches from 188 above the ledge to 28 below it.
import { curve, limb, loop, oval } from '../path.ts'
import type { Art, SetDef, Sheet } from '../types.ts'

const places = [2, 28, 54, 80] as const
const biscuitSize = { r: 13, y: -17 } as const

const wood = ['#9c1f42', '#4d102f'] as const

const frame: Sheet[] = [
  {
    d: loop('-108,28! -108,-166! -104,-178 -92,-183 -52,-184! -32,-186 -20,-196 0,-201 20,-196 32,-186 52,-184! 92,-183 104,-178 108,-166! 108,28!')
      + loop('-95,28! -95,-136! -91,-154 -76,-164 -30,-167! -12,-169 0,-175 12,-169 30,-167! 76,-164 91,-154 95,-136! 95,28!'),
    dye: wood,
    ink: 3.6,
    rows: [
      { d: 'M-101.5,14L-101.5,-146', gap: 20, r: 2, shape: 'diamond' },
      { d: 'M101.5,14L101.5,-146', gap: 20, r: 2, shape: 'diamond' },
      { d: curve('-94,-168 -80,-175 -34,-177'), gap: 11, r: 2.1 },
      { d: curve('34,-177 80,-175 94,-168'), gap: 11, r: 2.1 },
    ],
    holes: [{ x: 0, y: -188, r: 4.6 }],
    lines: [{ d: curve('-30,-178 -14,-184 -8,-191'), w: 1.8 }, { d: curve('30,-178 14,-184 8,-191'), w: 1.8 }],
  },
  // the lower half of the keyhole
  { d: loop('-2.4,-187! 2.4,-187! 5,-178! -5,-178!'), dye: ['#fffdf3', '#fffdf3'], ink: 1, edge: 0 },
]

const ledge: Sheet[] = [
  {
    d: loop('-104,4! 104,4! 104,28! -104,28!'),
    dye: ['#b8274b', '#5c1234'],
    ink: 3.4,
    rows: [{ d: 'M-84,17L84,17', gap: 14, r: [3.2, 3.2], shape: ['diamond', 'round'] }],
  },
  { d: loop('-108,-2! 0,-4 108,-2! 108,7! 0,8 -108,7!'), dye: ['#f0a428', '#b8640f'], ink: 3.4, lines: [{ d: curve('-90,3 -52,1 -20,3'), w: 1.4 }, { d: curve('22,2 60,4 92,2'), w: 1.4 }] },
]

/** Edge of a biscuit or a coin: a ring of small waves. */
const waves = (r: number, count: number, deep: number, from = 0, to = count * 2 - 1): string => Array.from({ length: to - from + 1 }, (_, i) => {
  const a = ((from + i) / (count * 2)) * 2 * Math.PI, at = (from + i) % 2 ? r : r - deep
  return `${(Math.cos(a) * at).toFixed(1)},${(Math.sin(a) * at).toFixed(1)}`
}).join(' ')

/** A paper mat for every place: where nothing lies any more, one sees that something did. */
const mats = places.map((x): Sheet => ({
  d: oval(x, biscuitSize.y, 10.5), dye: ['#e9d3b4', '#c9a47c'], ink: 1.8, edge: 0.4,
  rows: [{ d: oval(x, biscuitSize.y, 6.6), gap: 5.9, r: 1.1 }],
}))

const plate: Sheet = {
  d: loop('-15,-12! 20,-9 62,-9 97,-12! 92,-4 78,1! 4,1! -10,-4'),
  dye: 'turquoise', ink: 3.2,
  rows: [{ d: curve('-4,-5.5 41,-3.6 86,-5.5'), gap: 9, r: 1.9, shape: ['round', 'diamond'] }],
}

const dough = ['#f5b552', '#b9682a'] as const
const biscuitOf = (d: string, holes: Sheet['holes']): Sheet => ({ d, dye: dough, ink: 3, ...(holes && { holes }) })
const dots = [[0, 0, 2.6], [6, 0, 1.4], [-6, 0, 1.4], [3, 5.2, 1.4], [-3, 5.2, 1.4], [3, -5.2, 1.4], [-3, -5.2, 1.4]] as const
const pricked = (keep: (x: number, y: number) => boolean) => dots.filter(([x, y]) => keep(x, y)).map(([x, y, r]) => ({ x, y, r }))

const crust = [biscuitSize.r, 12, 1.7] as const
/** Where it breaks, from top to bottom, this far to the right of the middle. */
const broken = (x: number): string[] => [[0.4, -7], [-1.6, -2.4], [1.2, 2.8], [-0.6, 7.6]].map(([dx, y]) => `${(x + dx!).toFixed(1)},${y}`)

/** Whole, after one bite, and what is left before the last. The bite comes from the left. */
const biscuit = {
  whole: biscuitOf(loop(waves(...crust)), pricked(() => true)),
  bitten: biscuitOf(loop('-1,-12.6! 5,-11.8 10,-8 12.8,-2 11.6,5 7,10.6 1,12.8 -4,11.6! -6.4,8! -2,6! -4.6,1! 0,-1! -3.4,-6!'), pricked((x) => x > 1)),
  rest: biscuitOf(loop('-5,-5! 0,-7.4 5.6,-5.4 7.4,0 5.6,5.4 1,7.2! -0.8,3.6! -4.2,3.2! -2.8,-0.8!'), [{ x: 2.6, y: -1.4, r: 1.3 }]),
  /** The two halves, each around the middle of the whole. The bigger one is on the left. */
  half: biscuitOf(loop(`${broken(-0.6).reverse().join(' ')} ${waves(...crust, -6, 6).replace(' ', '! ')}!`), pricked((x) => x > 2)),
  bigger: biscuitOf(loop(`${broken(5.6).join(' ')} ${waves(...crust, 4, 20).replace(' ', '! ')}!`), pricked((x) => x < 2)),
} satisfies Record<string, Art>

/** Crumbs, by size. */
const crumbs: Sheet[] = [
  { d: loop('-3.4,0! -1,-3.4 3,-1.8! 2.6,2 -1.4,2.6!'), dye: dough, ink: 1.5 },
  { d: loop('-2.2,1! -1,-2 2.4,-0.6! 1,2!'), dye: dough, ink: 1.2 },
  { d: loop('-4.4,1! -2,-3 1.6,-3.8! 4.4,-0.6 2.6,3 -1.6,2.8!'), dye: dough, ink: 1.6, holes: [{ x: 0, y: -0.4, r: 0.9 }] },
]

const smallCoin: Sheet = {
  d: loop(waves(7.4, 11, 0.8)), dye: 'saffron', ink: 2.4, holes: [{ x: 0, y: 0, r: 2, shape: 'diamond' }],
}

const ringOf = (x: number, y: number, r: number, thick: number) => `${oval(x, y, r)}${oval(x, y, r - thick)}`
const teeth = (d: string): Sheet => ({ d: loop(d), dye: 'saffron', ink: 2.8 })
/** One key of the bunch, hanging down from its ring at 0,0: bow, shaft and bit. */
export const key = (bow: 'round' | 'heart', long: number): Sheet[] => [
  teeth(`2,${long - 15}! 13,${long - 16}! 13,${long - 11}! 8,${long - 10}! 8,${long - 7}! 13,${long - 6}! 12,${long - 1}! 2,${long}!`),
  { d: limb([[0, 14, 3], [0, long, 2.8]]), dye: 'saffron', ink: 2.8, lines: [{ d: `M-3,${long - 22}L3,${long - 22}`, w: 1.4 }] },
  bow === 'round'
    ? { d: ringOf(0, 8, 9.5, 4.4), dye: 'saffron', ink: 2.8 }
    : { d: loop('0,20! -10,9 -9,-1 -3,-2 0,2! 3,-2 9,-1 10,9'), dye: 'saffron', ink: 2.8, holes: [{ x: -4, y: 6, r: 2.2 }, { x: 4, y: 6, r: 2.2 }] },
]

/** What the box is made of besides its set pieces. */
export const box = {
  /** Middle of the four places on the plate, and of a biscuit that stands there. */
  places, biscuitY: biscuitSize.y,
  biscuit, crumbs, coin: smallCoin,
}

export const sets: SetDef[] = [
  { id: 'boxframe', art: frame },
  { id: 'boxledge', art: ledge },
  { id: 'boxmats', art: mats },
  { id: 'boxplate', art: plate },
  { id: 'biscuit', art: biscuit.whole },
]
