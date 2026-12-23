import { placed } from '../art.ts'
import { curve, limb, loop, oval } from '../path.ts'
import type { Dye, Hole, HoleShape, Ink, Patch, Sheet, SlideDef, SlideItem } from '../types.ts'

/** A stroke of movement: thin, thick, thin. */
export const sweep = (points: [number, number, number][]): Sheet => ({ d: limb(points), dye: 'saffron', ink: 2.2 })

const stream: Sheet = {
  d: loop('-65,-27! -72,-29! -78,-12 -80,10 -80,32! -70,32! -70,10 -70,-9'),
  dye: 'tea',
  ink: 2.4,
}

/** A stripe of even width along a line. */
const bar = (points: [number, number][], r: number): string => limb(points.map(([x, y]) => [x, y, r]), 'flat', 'flat')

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

// ---- Silly Price: the number does not fit

type End = readonly [x: number, y: number, half: number]
const zero = (x: number, y: number, r: number): Ink => ({ d: oval(x, y - 1, r * 0.4, r * 0.6), w: r * 0.24, taper: 'none' })
/** One run of a folded strip of paper, with zeros from end to end. */
const strip = (a: End, b: End, zeros: number[], more: Ink[] = [], dye: Dye = 'saffron'): Sheet => {
  const at = (t: number) => a.map((v, i) => v + (b[i]! - v) * t) as [number, number, number]
  const [mx, my, mr] = at(0.5)
  return {
    d: loop(`${a[0]},${a[1] - a[2]}! ${mx},${my - mr - 3} ${b[0]},${b[1] - b[2]}! ${b[0]},${b[1] + b[2]}! ${mx},${my + mr - 3} ${a[0]},${a[1] + a[2]}!`),
    dye,
    lines: [...zeros.map((t) => zero(...at(t))), ...more],
  }
}
const nine: Ink = { d: curve('-39,-60 -48,-56 -51,-65 -43,-70 -38,-64 -39,-52 -47,-45'), w: 4.6, taper: 'none' }
const longNumber: Sheet[] = [
  { ...strip([-70, -56, 18], [94, -66, 17], [0.34, 0.49, 0.64, 0.79], [nine]), holes: [{ x: -61, y: -56, r: 3 }] },
  strip([98, -60, 17], [-108, 4, 23], [0.14, 0.27, 0.43, 0.56, 0.69, 0.85], [], ['#ffc83f', '#ea9a18']),
  strip([-108, 14, 25], [112, 66, 35], [0.1, 0.23], [{ d: curve('-20,24 -30,22 -36,34 -34,48 -26,52'), w: 6.6, taper: 'end' }]),
]

// ---- Sit, Sit!

const trousers: Dye = ['#4fae55', '#1f7040']
const sitter: Sheet[] = [
  // the far leg has already given up
  { d: limb([[36, -34, 20], [70, -40, 17], [92, -14, 12]]), dye: ['#3f9048', '#175a34'] },
  { d: loop('78,-16! 96,-28! 108,-20 126,-34 134,-22! 100,8! 88,4'), dye: 'walnut', ink: 3.6 },
  {
    d: loop('-34,-76! -46,-50 -40,-22 -18,-8 14,-8 38,-6! 42,14 38,36 38,64! 64,64! 66,38 72,10 72,-16 58,-34 34,-48 26,-76!'),
    dye: trousers,
    patches: ([[[-20, -84], [-22, -40], [8, -2]], [[4, -84], [14, -44], [48, -20], [52, 70]]] as [number, number][][]).map((line): Patch => ({ d: bar(line, 3.6), dye: 'saffron', ink: 1.4 })),
    lines: [{ d: curve('38,-6 50,-14 56,-24'), w: 2.4 }, { d: curve('-30,-20 -16,-16 -4,-20'), w: 2 }],
  },
  { d: loop('33,60! 69,60! 70,76 90,81 95,93! 33,93!'), dye: 'walnut', rows: [{ d: curve('43,66 46,76 58,84'), gap: 7, r: 1.8 }] },
  { d: loop('-44,-120! 44,-120! 40,-70! 0,-62 -38,-64 -68,-40! -62,-72 -50,-92'), dye: 'indigo', rows: [{ d: curve('-60,-50 -36,-73 0,-71 34,-78'), gap: 9, r: 2.2 }] },
]

// ---- I Sell at a Loss!

/** Somebody's middle, with nothing in the pockets. */
const poorMan: Sheet[] = [
  { d: loop('-44,-120! 44,-120! 52,-52! -52,-52!'), dye: 'rose', rows: [{ d: 'M0,-86L0,-64', gap: 15, r: 3 }], lines: [{ d: curve('-30,-92 -28,-74 -34,-62'), w: 2 }, { d: curve('30,-92 26,-76 34,-60'), w: 2 }] },
  {
    d: loop('-50,-56! 50,-56! 62,-20 66,30 72,120! 10,120! 2,46! -8,120! -72,120! -66,30 -60,-20'),
    dye: 'turquoise',
    lines: [{ d: curve('0,-44 6,-10 2,44'), w: 2.4 }],
    rows: [{ d: curve('-57,34 -60,66 -62,98'), gap: 12, r: 2.4 }, { d: curve('57,34 60,66 62,98'), gap: 12, r: 2.4 }],
  },
  { d: loop('-54,-62! 54,-62! 57,-42! -57,-42!'), dye: 'walnut', rows: [{ d: 'M-44,-52L-20,-52', gap: 12, r: 2.6, shape: 'diamond' }, { d: 'M20,-52L44,-52', gap: 12, r: 2.6, shape: 'diamond' }] },
  { d: `${loop('-14,-66! 14,-66! 14,-38! -14,-38!')}${loop('-7,-59! 7,-59! 7,-45! -7,-45!')}`, dye: 'saffron', ink: 3 },
]
const pocket: Sheet = {
  d: loop('30,-36! 56,-34 80,-22 98,-4! 94,12 80,24 66,22 54,6 48,-8!'),
  dye: 'bone',
  lines: [{ d: curve('40,-28 62,-18 84,0'), w: 2 }, { d: curve('46,-18 60,-4 76,14'), w: 2 }],
  rows: [{ d: curve('91,-2 88,9 79,17 69,15'), gap: 7, r: 1.7, shape: 'slit', turn: 90 }],
}
const wing = (flip: 1 | -1): Sheet[] => [
  { d: loop([[3, 2], [18, 6], [30, 18], [22, 32], [8, 24]].map(([x, y]) => `${x! * flip},${y}`).join(' ')), dye: 'rose', ink: 3, holes: [{ x: 18 * flip, y: 19, r: 3 }] },
  { d: loop([[2, 2], [10, -16], [30, -30], [46, -28], [42, -8], [24, 8]].map(([x, y]) => `${x! * flip},${y}`).join(' ')), dye: 'violet', ink: 3.2, holes: [{ x: 31 * flip, y: -15, r: 6, shape: 'moon' }], rows: [{ d: curve(`${10 * flip},0 ${22 * flip},-6 ${38 * flip},-6`), gap: 7, r: 1.6 }] },
]
const moth: Sheet[] = [
  ...wing(-1), ...wing(1),
  { d: limb([[0, -9, 5], [0, 6, 5.4], [0, 22, 2.6]]), dye: 'walnut', ink: 2.8, lines: [{ d: 'M-5,6L5,6', w: 1.4 }, { d: 'M-4,13L4,13', w: 1.4 }] },
  ...[-1, 1].map((s): Sheet => ({ d: limb([[2 * s, -13, 1.2], [6 * s, -24, 1.2], [14 * s, -29, 1.8]]), dye: 'walnut', ink: 1.8 })),
]
const dust: Sheet = { d: oval(0, 0, 3), dye: 'saffron', ink: 1.8 }

// ---- Look at the Stitching

const cloth: Sheet[] = [
  { d: loop('-120,-110! 34,-110! 6,-10 -36,110! -120,110!'), dye: 'indigo', rows: [0, 1, 2, 3].map((i) => ({ d: `M${-104 + i * 5},${-66 + i * 38}L${26 - i * 16},${-74 + i * 38}`, gap: 21, r: 4, shape: ['star', 'round'] as HoleShape[] })) },
  { d: loop('34,-110! 120,-110! 120,110! -36,110! 6,-10'), dye: 'rose', rows: [0, 1, 2, 3, 4].map((i) => ({ d: `M${50 - i * 14},${-70 + i * 34}L112,${-64 + i * 34}`, gap: 15, r: 3, shape: 'diamond' as const })) },
  ...Array.from({ length: 17 }, (_, i): Sheet => { const y = -92 + i * 12, x = 28 - (y + 92) * 0.33; return { d: limb([[x - 7, y - 3, 1.8], [x + 7, y + 3, 1.8]]), dye: 'saffron', ink: 1.8 } }),
]
const inLens: Sheet[] = [
  { d: oval(0, 0, 54), dye: ['#5a66dc', '#3a3c96'], ink: 0, patches: [{ d: loop('22,-70! 90,-70! 90,70! -22,70! 3,0'), dye: ['#ff9dba', '#d2527f'], ink: 3.4 }] },
  ...[-40, -27, 27, 40].map((y): Sheet => ({ d: limb([[-y * 0.32 - 15, y - 5, 3.6], [-y * 0.32 + 15, y + 5, 3.6]]), dye: 'saffron', ink: 2.6 })),
  // where the stitching ends, the pin begins
  { d: limb([[-36, 8, 2.4], [-6, 13, 2.4], [28, 6, 2.4]]), dye: 'steam', ink: 2.8 },
  { d: limb([[-36, 6, 2.6], [-8, -9, 2.6], [30, -4, 2.6]]), dye: 'steam', ink: 2.8 },
  { d: loop('24,-13! 36,-12 42,0 36,12 24,14! 20,0'), dye: 'turquoise', ink: 3 },
  { d: `${oval(-38, 7, 8)}${oval(-38, 7, 3.6)}`, dye: 'steam', ink: 2.6 },
]

const lens: Sheet[] = [
  { d: limb([[20, 54, 5], [27, 74, 7.6], [44, 124, 9]], 'flat'), dye: 'walnut' },
  { d: `${oval(0, 0, 60)}${oval(0, 0, 51)}`, dye: 'saffron', rows: [{ d: oval(0, 0, 55.6), gap: 11, r: 1.8 }] },
]

// ---- Lower Your Voice

const bigEar: Sheet[] = [
  {
    d: loop('34,-110! 6,-86 -4,-56 0,-20 6,20 10,46 -4,72 -8,110! 130,110! 130,-110!'),
    dye: 'skin5',
    patches: [{ d: loop('20,-120! 130,-120! 130,-30! 98,-34 76,-50 58,-66 30,-68 4,-52 -20,-60!'), dye: 'ink', ink: 3 }],
    rows: [{ d: curve('16,-82 48,-88 92,-66 110,-50'), gap: 10, r: 2.6, shape: 'slit', turn: 60 }],
  },
  {
    d: loop('14,-2! 4,-22 8,-48 32,-60 58,-46 62,-18 48,4 40,24 26,34 14,24'),
    dye: ['#98583a', '#6b3423'],
    lines: [
      { d: curve('16,-20 18,-40 34,-48 50,-36 50,-16 38,0 34,14'), w: 3 },
      { d: curve('18,-10 28,-22 36,-30 30,-12 20,-2'), w: 3 },
      { d: curve('22,8 28,4 30,-2'), w: 2.4 },
    ],
  },
  { d: `${oval(27, 48, 15)}${oval(27, 48, 9.5)}`, dye: 'saffron', ink: 3, rows: [{ d: oval(27, 48, 12.2), gap: 7.6, r: 1.5 }] },
]

// ---- For You, My Friend

/** Somebody from behind who did not expect this. */
const hugged: Sheet[] = [
  {
    d: loop('6,-44! 44,-44! 74,-30 92,2 98,60 96,120! -62,120! -62,60 -52,4 -34,-26'),
    dye: 'turquoise',
    lines: [{ d: curve('24,-30 20,30 24,100'), w: 2.4 }],
    rows: [{ d: curve('-24,-22 24,-14 66,-20'), gap: 11, r: 2.8, shape: 'drop' }, { d: 'M-44,84L84,84', gap: 14, r: 3, shape: 'diamond' }],
  },
  { d: loop('10,-58! 42,-58! 48,-38 26,-32 4,-38'), dye: 'skin4', lines: [{ d: curve('12,-46 26,-42 40,-46'), w: 1.8 }] },
  ...[-1, 1].map((s): Sheet => ({ d: oval(26 + 29 * s, -70, 8, 11), dye: 'skin4', ink: 3 })),
  { d: loop('0,-92 26,-100 52,-92 56,-70 46,-52 26,-46 6,-52 -4,-70'), dye: 'skin4', patches: [{ d: loop('-10,-76! 10,-70 26,-73 42,-70 62,-76! 54,-52 26,-44 -2,-52'), dye: 'ink', ink: 2.4 }], rows: [{ d: curve('4,-62 26,-57 48,-62'), gap: 7.4, r: 2, shape: 'slit' }] },
]

// ---- We Are Closing Early

const blind: Sheet[] = [
  ...[0, 1, 2, 3, 4].map((i): Sheet => ({
    d: loop(`-120,${-104 + i * 24}! 120,${-104 + i * 24}! 120,${-78 + i * 24}! -120,${-78 + i * 24}!`),
    dye: i % 2 ? ['#43a04a', '#1f7040'] : 'leaf',
    rows: i ? [{ d: `M-92,${-91 + i * 24}L92,${-91 + i * 24}`, gap: i % 2 ? 23 : 15.3, r: i % 2 ? 4.4 : 2.8, shape: i % 2 ? 'diamond' : 'round' }] : [],
  })),
  { d: loop('-120,17! 120,17! 120,31! -120,31!'), dye: 'saffron', rows: [{ d: 'M-92,24L92,24', gap: 11.5, r: 2.2 }] },
  { d: `${loop('16,28! 20,46 40,48 44,28!')}${loop('22,28! 25,40 35,41 38,28!')}`, dye: 'madder', ink: 3 },
]

// ---- My Cousin Sells It for Double

export const coinIn = (x: number, y: number, r: number): Sheet => ({
  d: oval(x, y, r), dye: 'saffron', ink: 3, rows: [{ d: oval(x, y, r * 0.72), gap: r * 0.46, r: r * 0.08 }], holes: [{ x, y, r: r * 0.36, shape: 'star' }],
})
const doubleTag: Sheet[] = [
  { d: limb([[0, -76, 2], [-6, -92, 2], [4, -110, 2]]), dye: 'saffron', ink: 2 },
  {
    d: loop('0,-88! 22,-74 46,-54! 47,58! 20,62 -22,61 -47,56! -46,-54! -22,-74'),
    dye: 'violet',
    patches: [{ d: loop('-60,40! 60,42! 60,70! -60,70!'), dye: 'turquoise' }],
    rows: [{ d: 'M-36,51L37,52', gap: 10.4, r: 2.6, shape: 'diamond' }],
    holes: [{ x: 0, y: -70, r: 5 }],
  },
  coinIn(-15, -30, 23), coinIn(15, 13, 23),
]
const singleTag = (dye: Dye): Sheet[] => [
  { d: limb([[0, 0, 1.6], [2, 8, 1.6], [0, 16, 1.6]]), dye: 'saffron', ink: 2 },
  { d: loop('0,8! 22,24! 22,62! -22,61! -22,24!'), dye, ink: 3.4, holes: [{ x: 0, y: 19, r: 2.6 }] },
  coinIn(0, 41, 14),
]

// ---- Change the Subject

const fishTalk: Sheet[] = [
  { d: loop('-46,-52 -8,-64 40,-58 72,-32 74,4 46,30 6,36! -28,64 -74,78! -52,54 -44,28! -72,8 -76,-26'), dye: 'turquoise', rows: [{ d: curve('-42,-42 -8,-53 36,-48 62,-27 63,1 40,20 4,25 -36,18 -61,2 -65,-23 -42,-42'), gap: 13, r: 2.4 }] },
  { d: loop('32,-12! 44,-20 58,-32! 56,-14 60,8! 46,0'), dye: 'madder', ink: 3 },
  { d: loop('-14,-28! -2,-42 16,-38! 14,-28'), dye: 'madder', ink: 3 },
  {
    d: loop('-52,-8 -34,-26 -6,-32 20,-24 38,-12 20,4 -6,12 -34,6'),
    dye: 'saffron',
    lines: [{ d: curve('-24,-24 -18,-10 -25,5'), w: 2.4 }, { d: curve('-50,-4 -44,-3 -40,-5'), w: 2 }],
    rows: [{ d: curve('-10,-22 -6,-10 -11,2'), gap: 7.5, r: 2.6, shape: 'moon' }, { d: curve('4,-22 9,-10 4,2'), gap: 7.5, r: 2.4, shape: 'moon' }, { d: curve('19,-16 22,-10 19,-4'), gap: 6, r: 2, shape: 'moon' }],
    holes: [{ x: -38, y: -13, r: 4.6 }],
  },
  { d: oval(-37, -13, 2), dye: 'ink', ink: 0 },
]
const moneyTalk: Sheet[] = [
  { d: loop('-34,-22 0,-32 34,-20 38,6 14,24! 4,42! -4,25 -32,18 -42,-2'), dye: 'madder' },
  coinIn(-2, -4, 18),
]

// ---- Read the Coffee Grounds

const spokes = (n: number, r: number, size: number): Hole[] => Array.from({ length: n }, (_, i) => {
  const a = (i / n) * 2 * Math.PI
  return { x: Math.cos(a) * r, y: Math.sin(a) * r, r: size, shape: 'drop', turn: (a * 180) / Math.PI + 90 }
})
const cupFromAbove: Sheet[] = [
  { d: oval(0, 0, 92), dye: 'madder', holes: spokes(24, 82, 4.4) },
  { d: loop('54,-16! 78,-24 98,-16 100,4 86,16 56,14! 58,6! 82,6 90,-2 86,-12 74,-14 56,-7!'), dye: 'turquoise' },
  { d: oval(0, 0, 68), dye: 'turquoise', rows: [{ d: oval(0, 0, 62.5), gap: 9.8, r: 2.4, shape: 'diamond' }] },
  {
    d: oval(0, 0, 57), dye: 'steam', ink: 3.4,
    patches: [
      { d: loop('-70,-60! 0,-70! 70,-60! 56,-20 44,-34 30,-26 20,-42 2,-34 -10,-44 -26,-30 -38,-34 -44,-14 -40,4 -48,16 -36,30 -22,28 -14,42 4,34 18,46 34,34 46,36 52,20 70,20! 70,70! -70,70!'), dye: ['#6a3420', '#3a1814'], ink: 2.4 },
      ...[[-26, -8, 3], [38, -14, 2.4], [20, 26, 3]].map(([x, y, r]): Patch => ({ d: oval(x!, y!, r!), dye: ['#6a3420', '#3a1814'], ink: 0 })),
    ],
  },
]
/** Somebody made of coffee, on the way to a coin. */
const walker: Sheet[] = [
  { d: loop('-14,-24! -10,-34 0,-36 8,-30 10,-25! 18,-23! 12,-19 9,-12 14,0 10,8! 20,18 26,16! 25,25! 14,26 4,12! -6,22 -20,24! -22,16! -12,14 -8,4 -8,-10 -10,-20!'), dye: ['#6a3420', '#3a1814'], ink: 0 },
  { d: limb([[4, -8, 3], [16, -2, 2.6], [27, -7, 2.2]]), dye: ['#6a3420', '#3a1814'], ink: 0 },
]

// ---- Last One in the Bazaar

const duck: Sheet[] = [
  { d: loop('30,-66! 44,-68 58,-60! 46,-54 32,-54!'), dye: 'saffron', ink: 3.2, lines: [{ d: curve('34,-61 44,-61 56,-60'), w: 1.8 }] },
  {
    d: loop('-52,-44! -36,-36 -14,-42 4,-46 2,-58 -2,-72 8,-88 26,-88 36,-74 32,-58 26,-48 36,-34 36,-14 20,0! -22,0! -42,-14'),
    dye: 'rose',
    rows: [{ d: curve('5,-48 14,-44 26,-49'), gap: 7, r: 2 }, { d: curve('-16,-7 4,-5 24,-10'), gap: 9, r: 2.4, shape: 'diamond' }],
  },
  { d: loop('-34,-28! -14,-36 8,-32 20,-22! 4,-12 -16,-14'), dye: 'violet', ink: 3, rows: [{ d: curve('-22,-26 -6,-27 10,-23'), gap: 8.5, r: 2.6, shape: 'drop' }] },
  { d: oval(18, -72, 5.6), dye: 'steam', ink: 2.4 }, { d: oval(19.6, -72, 2.4), dye: 'ink', ink: 0 },
]
const shelf: Sheet = { d: loop('-120,0! 120,0! 120,8! -120,8!'), dye: 'walnut', ink: 3 }
const flock: SlideItem[] = [-46, 4, 54].flatMap((y, row): SlideItem[] => [
  ...[0, 1, 2, 3, 4, 5].map((i): SlideItem => ({ art: duck, at: [-92 + i * 37 - (row % 2) * 12, y], size: 0.36 })),
  { art: shelf, at: [0, y] },
])

// ---- Say It Again

const parrot: Sheet[] = [
  { d: loop('-16,-6! 4,-4! 0,30 -10,62 -22,84! -24,58 -34,66! -28,30'), dye: 'madder', rows: [{ d: curve('-9,8 -13,34 -19,58'), gap: 11, r: 2.4, shape: 'drop' }], lines: [{ d: curve('-18,4 -22,30 -25,56'), w: 2 }] },
  { d: loop('26,-92! 46,-98 62,-84 58,-66! 50,-76 34,-74!'), dye: 'saffron' },
  { d: loop('28,-68! 42,-66 48,-56 38,-52 26,-58!'), dye: 'saffron', ink: 3.2 },
  {
    d: loop('-6,-94! -20,-112 -26,-108! -18,-96 -30,-98 -30,-92! -12,-84 -16,-66 -26,-44 -28,-18 -14,2! 12,2! 28,-16 34,-40 32,-60 34,-78 26,-94 10,-100'),
    dye: 'leaf',
    patches: [{ d: loop('8,-96 30,-96! 40,-60! 22,-58 6,-70 2,-84'), dye: 'bone', ink: 2.4 }],
    rows: [{ d: curve('24,-46 24,-28 14,-10'), gap: 9, r: 2.6, shape: 'moon' }, { d: curve('8,-66 18,-60 28,-60'), gap: 6, r: 1.3 }],
  },
  { d: loop('-20,-52! -2,-54 14,-38 12,-14 -6,10 -26,24! -30,-6 -28,-34'), dye: 'turquoise', rows: [{ d: curve('-18,-38 -4,-40 6,-30'), gap: 8, r: 2.6, shape: 'drop' }, { d: curve('-22,-20 -8,-20 6,-14'), gap: 8, r: 2.2, shape: 'drop' }], lines: [{ d: curve('-24,14 -14,-2 6,-8'), w: 2 }] },
  { d: oval(18, -80, 6.4), dye: 'steam', ink: 2.6 }, { d: oval(20.5, -79, 2.8), dye: 'ink', ink: 0 },
  ...[-4, 8].map((x): Sheet => ({ d: limb([[x, -2, 4], [x + 3, 6, 4], [x + 1, 12, 3]]), dye: 'saffron', ink: 2.4 })),
]
const echoTag: Sheet[] = [
  { d: loop('-6,-26! 28,-24! 27,24! -7,25! -26,1!'), dye: 'madder', holes: [{ x: -13, y: 0, r: 3.4 }] },
  coinIn(9, 0, 12),
]

// ---- Walk With Me

/** One arch of the arcade: a wall with a pointed opening. */
const archway = (half: number, top: number, thick: number, dye: Dye, shape: HoleShape): Sheet => {
  const line = (r: number, sharp = '!') => `-${r},100${sharp} -${r},${top + r * 0.8} -${r * 0.72},${top + r * 0.28} 0,${top - (r - half)}! ${r * 0.72},${top + r * 0.28} ${r},${top + r * 0.8} ${r},100${sharp}`
  return { d: loop('-130,-130! 130,-130! 130,100! -130,100!') + loop(line(half)), dye, rows: [{ d: curve(line(half + thick, '')), gap: thick * 1.5, r: thick * 0.32, shape }] }
}
const paving: Sheet = { d: loop('-40,58! 40,58! 130,100! -130,100!'), dye: 'madder', lines: [{ d: 'M-62,68L62,68', w: 2 }, { d: 'M-88,80L88,80', w: 2 }], rows: [{ d: 'M-46,63L46,63', gap: 11.5, r: 2, shape: 'diamond' }, { d: 'M-66,74L66,74', gap: 14.6, r: 2.8, shape: 'diamond' }] }

// ---- One Last Thing

const leafOfDoor = (side: 1 | -1): Sheet => {
  const x = (v: number) => (v * side).toFixed(1)
  return {
    d: loop(`${x(24)},-110! ${x(120)},-110! ${x(120)},110! ${x(24)},110!`),
    dye: side > 0 ? 'violet' : ['#8a5cd0', '#4c2f90'],
    lines: [{ d: `M${x(58)},-110L${x(58)},110`, w: 2 }, { d: `M${x(90)},-110L${x(90)},110`, w: 2 }],
    rows: [{ d: `M${x(34)},-90L${x(34)},90`, gap: 15, r: 3.2, shape: 'diamond' }],
  }
}
/** Iron bands, held by nails. */
const hinge = (side: 1 | -1, y: number): Sheet => ({
  d: loop(`${120 * side},${y - 9}! ${66 * side},${y - 8} ${46 * side},${y}! ${66 * side},${y + 8} ${120 * side},${y + 9}!`),
  dye: 'saffron', rows: [{ d: `M${62 * side},${y}L${92 * side},${y}`, gap: 15, r: 2.6 }],
})

// ---- Count It Slowly

const pile = (x: number, n: number, dy = 0): Sheet[] => Array.from({ length: n }, (_, i): Sheet => {
  const y = 90 - i * 11 + dy, off = [0, 2, -2, 1, -1][(i + n) % 5]!
  return { d: loop(`${x - 22 + off},${y - 10}! ${x + off},${y - 13} ${x + 22 + off},${y - 10}! ${x + 22 + off},${y}! ${x + off},${y + 3} ${x - 22 + off},${y}!`), dye: 'saffron', ink: 3, rows: [{ d: curve(`${x - 17 + off},${y - 5} ${x + off},${y - 3} ${x + 17 + off},${y - 5}`), gap: 6.8, r: 1.4, shape: 'slit' }] }
})
const thread = (points: [number, number][]): Sheet => ({ d: limb(points.map(([x, y]) => [x, y, 0.9])), dye: 'steam', ink: 1.5 })
/** It has had time to grow between the hand and the money. */
const cobweb: Sheet[] = ([
  [[34, -40], [-20, -30], [-92, -4]], [[34, -38], [-12, -14], [-54, 0]], [[34, -36], [6, 2], [-22, 32]], [[-50, -20], [-50, 6]],
  [[-60, -18], [-34, -6], [-10, 18]], [[-28, -28], [-10, -14], [4, 5]], [[2, -34], [8, -24], [15, -14]],
] as [number, number][][]).map(thread)
const spider: Sheet[] = [
  ...[-1, 1].flatMap((s) => [-6, -1, 4, 9].map((y): Sheet => ({ d: limb([[4 * s, y * 0.5, 1], [14 * s, y - 4, 1], [18 * s, y + 5, 0.8]]), dye: 'ink', ink: 1 }))),
  { d: oval(0, 3, 8.4, 9.4), dye: 'violet', ink: 2.6, holes: [{ x: 0, y: 4, r: 3, shape: 'diamond' }] },
  { d: oval(0, -7, 4.6), dye: 'violet', ink: 2.2 },
]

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
    id: 'silly',
    lamp: 'wed',
    scene: [
      { art: longNumber },
      { hand: 'write', at: [84, 20], turn: 4, flip: true, size: 1.14 },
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
    id: 'sit',
    lamp: 'mon',
    scene: [
      { prop: 'stool', at: [-6, 93], turn: 5, size: 0.88 },
      { art: sitter, at: [8, 0] },
      { hand: 'cover', at: [-134, 46], turn: 4, size: 0.98 },
      { art: [sweep([[-92, -16, 1], [-70, -18, 2.8], [-46, -16, 1]]), sweep([[-86, 0, 1], [-66, -3, 3], [-38, 0, 1]])] },
    ],
  },
  {
    id: 'loss',
    scene: [
      { art: poorMan, at: [0, 2], size: 0.76 },
      { art: pocket, at: [2, 6], size: 0.86, turn: 6 },
      { art: pocket, at: [-2, 6], size: 0.86, flip: true, turn: 4 },
      { hand: 'pinch', at: [150, 32], turn: 8, flip: true, size: 0.9 },
      { hand: 'pinch', at: [-148, 48], turn: -22, size: 0.9 },
      { art: moth, at: [-60, -47], turn: -16, size: 0.76 },
      { art: [[-50, -14], [-44, -19], [-52, -24]].flatMap(([x, y]) => placed(dust, { x: x!, y: y! })) },
    ],
  },
  {
    id: 'stitch',
    lamp: 'mon',
    scene: [
      { art: cloth },
      { art: inLens, at: [-10, -20] },
      { art: lens, at: [-10, -20] },
      { hand: 'grip', at: [82, 62], turn: 8, flip: true, size: 1.12 },
    ],
  },
  {
    id: 'whisper',
    scene: [
      { art: bigEar, at: [6, -6] },
      { bust: 'rifat', mood: 'tempted', at: [-82, 34], size: 0.84, hide: ['armA', 'foreA', 'handA', 'armB', 'foreB', 'handB'] },
      { hand: 'cover', at: [-86, 118], turn: -48, size: 0.92 },
    ],
  },
  {
    id: 'friend',
    lamp: 'mon',
    scene: [
      { art: hugged, at: [14, 22] },
      { bust: 'rifat', mood: 'delighted', at: [-46, 8], size: 0.6, flip: true, hide: ['body', 'armA', 'foreA', 'handA', 'armB', 'foreB', 'handB', 'legA', 'legB', 'beltlamp0', 'beltlamp1', 'beltlamp2'], pose: { lid: 1 } },
      { hand: 'heart', at: [-112, 78], turn: -8, size: 0.98 },
      { art: singleTag('madder'), at: [22, 0], turn: -6, size: 1.14 },
      { hand: 'point', at: [124, 60], turn: 6, flip: true, size: 0.94 },
    ],
  },
  {
    id: 'closing',
    lamp: 'mon',
    scene: [
      { bust: 'looker', mood: 'shocked', at: [-74, 78], turn: 34, size: 0.66, hide: ['armA', 'foreA', 'handA', 'bag'] },
      { art: blind },
      { hand: 'grip', at: [96, 52], turn: 14, flip: true, size: 1.05 },
    ],
  },
  {
    id: 'cousin',
    scene: [
      { bust: 'rifat', mood: 'delighted', at: [26, -24], size: 0.5, flip: true },
      { art: doubleTag, at: [38, 46], turn: 5, size: 0.98 },
      { art: singleTag('violet'), at: [-40, 18], turn: -6 },
      { hand: 'point', at: [-132, 26], turn: -4 },
    ],
  },
  {
    id: 'hold',
    lamp: 'mon',
    scene: [
      { hand: 'open', skin: 'skin4', sleeve: 'indigo', at: [-98, 78], turn: -6, size: 1.16 },
      { prop: 'stool', at: [-24, 64], turn: 4, size: 0.66 },
      { prop: 'purse', at: [-22, 4], turn: -6, size: 0.7 },
      { prop: 'slipper', at: [-26, -48], turn: 7, size: 0.68, flip: true, dye: 'indigo' },
      { prop: 'lamp', at: [48, -44], turn: -5, size: 0.72 },
      { hand: 'pinch', at: [124, -42], turn: 2, flip: true, size: 0.92 },
    ],
  },
  {
    id: 'subject',
    lamp: 'wed',
    scene: [
      { art: moneyTalk, at: [58, -40], turn: 24, size: 1.16 },
      { art: fishTalk, at: [-32, 16], size: 0.9 },
      { hand: 'stop', at: [58, 92], turn: -74, size: 0.98 },
    ],
  },
  {
    id: 'grounds',
    scene: [
      { art: cupFromAbove, at: [-20, 0] },
      { art: walker, at: [-34, 4], size: 1.05 },
      { prop: 'coin', at: [12, 4], size: 0.4 },
      { hand: 'pinch', at: [138, 66], turn: 36, flip: true, size: 0.92 },
    ],
  },
  {
    id: 'last',
    lamp: 'mon',
    far: flock,
    scene: [
      { hand: 'open', at: [98, 60], turn: 2, flip: true, size: 1.26 },
      { art: duck, at: [22, 44], size: 1.14, flip: true },
    ],
  },
  {
    id: 'again',
    lamp: 'mon',
    scene: [
      { art: echoTag, at: [60, -50], turn: -16, size: 0.7 },
      { art: echoTag, at: [68, 0], turn: 8, size: 0.95 },
      { art: parrot, at: [-22, 40], size: 1.08 },
      { hand: 'point', at: [-118, 66], turn: -5, size: 1.04 },
    ],
  },
  {
    id: 'walk',
    lamp: 'thu',
    scene: [
      { art: archway(56, -44, 8, 'violet', 'round') },
      { art: paving },
      { art: archway(80, -68, 11, 'indigo', 'diamond') },
      { bust: 'napper', mood: 'leaving', at: [29, 2], size: 0.32, flip: true },
      { bust: 'rifat', mood: 'delighted', at: [-14, -12], size: 0.32, flip: true },
    ],
  },
  {
    id: 'thing',
    lamp: 'mon',
    scene: [
      { art: [leafOfDoor(1), hinge(1, -48), hinge(1, 34)] },
      { hand: 'point', at: [28, 88], turn: -87, size: 1.42 },
      { art: [leafOfDoor(-1), hinge(-1, -48), hinge(-1, 34)] },
    ],
  },
  {
    id: 'count',
    scene: [
      { art: [...pile(-74, 8), ...pile(-24, 5), ...pile(26, 2)] },
      { prop: 'coin', at: [18, 30], size: 0.62 },
      { hand: 'pinch', at: [100, -4], turn: -14, flip: true },
      { art: cobweb },
      { art: spider, at: [-50, 14], size: 0.9 },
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
