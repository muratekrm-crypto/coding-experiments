import { glue, placed } from '../art.ts'
import { curve, limb, loop, oval, poly } from '../path.ts'
import { bareGlass, lightSheet, prop } from '../props.ts'
import type { Art, Dye, Ink, Patch, Sheet, SlideDef } from '../types.ts'
import { sweep } from './base.ts'

const steam = (x: number, y: number, size = 1): Sheet => ({
  d: limb(([[0, 0, 1], [7, -12, 3.4], [-4, -26, 4], [6, -40, 2.8], [2, -50, 0.8]] as const).map(([dx, dy, r]) => [x + dx * size, y + dy * size, r * size])),
  dye: 'steam', ink: 2.2,
})

// ---- Never an Empty Glass: a fountain, and somebody has brought a boat

const falling: Sheet = { d: limb([[2, -112, 5], [0, -84, 5.6], [1, -52, 6]], 'flat'), dye: 'tea', ink: 2.4 }
/** Over the rim of one saucer into the next two glasses. */
const spilling: Sheet[] = [-1, 1].flatMap((s): Sheet[] => [
  { d: limb([[14 * s, -4, 2.4], [29 * s, -7, 3.6], [38 * s, 0, 4.2], [40 * s, 18, 4], [40 * s, 36, 4.4]]), dye: 'tea', ink: 2.4 },
  { d: loop(`${27 * s},-74 ${32 * s},-68 ${27 * s},-64 ${23 * s},-69`), dye: 'tea', ink: 2 },
  { d: loop(`${20 * s},-88 ${24 * s},-83 ${20 * s},-79 ${16 * s},-84`), dye: 'tea', ink: 2 },
])
const paperBoat: Sheet[] = [
  { d: loop('-20,0! 0,-30! 20,0!'), dye: 'steam', ink: 2.8, lines: [{ d: 'M0,-28L3,-1', w: 1.6 }] },
  { d: loop('-32,-10! -12,0 12,0 32,-10! 20,13! -20,13!'), dye: 'bone', ink: 3, lines: [{ d: curve('-14,5 -6,3 2,6 14,4'), w: 1.6 }] },
]

// ---- Three Sugars: two are in, one is on its way, a fourth one leaves

const cube: Sheet[] = [
  { d: loop('-14,-9! 1,-16! 15,-9! 14,9! 0,17! -14,9!'), dye: 'steam', ink: 3, lines: [{ d: 'M-13,-8L0,-2L14,-8', w: 1.7 }, { d: 'M0,-2L0,15', w: 1.7 }], holes: [{ x: -7, y: 4, r: 1.4 }] },
]
const bubbles = (at: [number, number, number][]): Sheet[] => at.map(([x, y, r]) => ({ d: oval(x, y, r), dye: ['#ffb27a', '#f07a3c'], ink: 1.6 }))
/** Walks to the right. */
const ant: Sheet[] = [
  ...[-11, -2, 6].flatMap((x, i): Sheet[] => [{ d: limb([[x, 0, 1.3], [x - 4 + i * 4, 7, 1.2], [x - 8 + i * 7, 14, 1]]), dye: 'ink', ink: 1 }]),
  { d: oval(-15, -2, 9, 6.6), dye: 'madder', ink: 2.4 }, { d: oval(-1, 0, 5.4, 4.6), dye: 'madder', ink: 2.4 }, { d: oval(11, -4, 7, 6.2), dye: 'madder', ink: 2.4 },
  { d: limb([[14, -9, 1], [19, -15, 1], [25, -15, 1.3]]), dye: 'ink', ink: 1 },
  { d: oval(13, -5, 2.6), dye: 'steam', ink: 1.2, edge: 0 }, { d: oval(14, -5, 1.1), dye: 'ink', ink: 0 },
]

// ---- Apple Tea or Real Tea?: both on the scales, and the worm has made up its mind

const pan = (x: number): Sheet[] => [
  ...[-34, 34].map((dx): Sheet => ({ d: limb([[x, -42, 1.2], [x + dx, 47, 1.2]]), dye: 'saffron', ink: 1.8 })),
  { d: loop(`${x - 40},44! ${x},50 ${x + 40},44! ${x + 30},60 ${x + 10},67 ${x - 10},67 ${x - 30},60`), dye: 'saffron', rows: [{ d: curve(`${x - 27},55 ${x},60 ${x + 27},55`), gap: 9, r: 2.4, shape: 'diamond' }] },
]
const beam: Sheet[] = [
  { d: limb([[0, -44, 3], [0, -68, 3]]), dye: 'copper', ink: 3 },
  { d: loop('-66,-42! -52,-50 -26,-46 0,-54 26,-46 52,-50 66,-42! 52,-38 24,-37 0,-34 -24,-37 -52,-38'), dye: 'copper', ink: 3.4, rows: [{ d: curve('-44,-44 -22,-42 0,-44 22,-42 44,-44'), gap: 11, r: 2.2 }] },
]
const apple: Sheet[] = [
  { d: limb([[0, -26, 2.4], [2, -36, 2.6], [8, -44, 3.4]]), dye: 'walnut', ink: 2.6 },
  { d: loop('3,-32! 14,-46 32,-46! 26,-32 12,-28'), dye: 'leaf', ink: 3, lines: [{ d: curve('6,-32 16,-38 26,-43'), w: 1.6 }] },
  {
    d: loop('0,-26! 14,-34 32,-28 38,-6 30,20 14,33 0,29! -14,33 -30,20 -38,-6 -32,-28 -14,-34'), dye: 'madder',
    rows: [{ d: curve('-29,-10 -26,8 -16,22'), gap: 9, r: [2, 3.2, 2], shape: 'slit', turn: 80 }],
    lines: [{ d: curve('-11,-25 0,-20 11,-25'), w: 2.2 }],
    patches: [{ d: oval(20, -8, 9), dye: ['#7d1030', '#5b0c26'], ink: 2.2 }],
  },
]
const worm: Sheet[] = [
  {
    d: limb([[-26, -2, 7], [-10, -14, 7.6], [2, -36, 7.6], [18, -46, 8], [32, -38, 8.6]]), dye: 'leaf', ink: 3.2,
    lines: [curve('-16,-4 -20,-10 -21,-16'), curve('-1,-20 -7,-24 -13,-25'), curve('6,-34 1,-39 -4,-41'), curve('17,-38 16,-46 15,-53')].map((d): Ink => ({ d, w: 1.7 })),
  },
  { d: oval(33, -43, 4.6), dye: 'steam', ink: 1.8, edge: 0 }, { d: oval(34.6, -41.6, 2), dye: 'ink', ink: 0 },
  { d: limb([[39, -33, 1.7], [48, -26, 1.7], [54, -2, 1.7]]), dye: 'rose', ink: 1.8 },
]

// ---- The Bill for the Tea: it comes out of the glass and does not end

const tinyGlass = (x: number, y: number, size = 1): Patch => ({
  d: poly([[-7, -10], [-3.6, -2], [-5.6, 5], [-3.6, 10], [3.6, 10], [5.6, 5], [3.6, -2], [7, -10]].map(([px, py]) => `${x + px! * size},${y + py! * size}`).join(' ')), dye: 'madder', ink: 2,
})
/** They charge for the weather, too. */
const tinySun: Patch[] = [
  { d: oval(14, -56, 6), dye: 'saffron', ink: 2 },
  ...Array.from({ length: 8 }, (_, i): Patch => { const a = (i / 8) * 2 * Math.PI + 0.3, c = Math.cos(a), n = Math.sin(a); return { d: limb([[14 + c * 10, -56 + n * 10, 1], [14 + c * 13.5, -56 + n * 13.5, 1]]), dye: 'ink', ink: 0.6 } }),
]
const paperDye: Dye = ['#fff6df', '#f3d6a4']
const paperBack: Dye = ['#e8c08c', '#c99a68']
const endlessBill: Sheet[] = [
  // from the fingers down to the left, over and over
  { d: loop('30,-72! 66,-64! 76,-36 74,-4 84,22! 48,30! 38,2 40,-34'), dye: paperBack },
  { d: loop('84,18! 92,34 60,46 14,46! 6,24! 40,28 62,22'), dye: paperBack },
  {
    d: loop('6,22! -4,38 24,50 56,54 72,66 66,100! 104,100! 106,66 88,38 50,30 24,30'), dye: paperDye,
    patches: [tinyGlass(24, 40, 0.9), tinyGlass(46, 43, 0.9), tinyGlass(70, 50, 0.9), tinyGlass(85, 72, 0.9)],
  },
  // from the glass up to the fingers
  {
    d: loop('-58,24! -62,-10 -44,-44 -8,-68 34,-76! 44,-42! 8,-36 -16,-18 -24,2 -22,24!'), dye: paperDye,
    patches: [tinyGlass(-41, 6, 1.15), tinyGlass(-33, -20, 1.15), tinyGlass(-14, -41, 1.15), ...tinySun],
  },
]

// ---- Too Hot to Drink: two oven mitts, and an egg is nearly done

/** Holds something on its right; the wrist is at the lower left. */
const mitt: Sheet[] = [
  { d: limb([[-52, 52, 22], [-96, 86, 26]], 'flat', 'flat'), dye: 'indigo', rows: [{ d: 'M-72,52L-48,82', gap: 8, r: 2 }] },
  {
    d: loop('-62,28! -56,0 -44,-26 -22,-40 4,-38 14,-22 10,2 2,22 -8,42 -34,64! '), dye: 'turquoise',
    lines: [{ d: curve('-50,2 -30,24 -14,44'), w: 1.8 }, { d: curve('-38,-22 -16,0 -2,22'), w: 1.8 }, { d: curve('-18,-38 0,-22 10,-8'), w: 1.8 }, { d: curve('-44,34 -28,4 -4,-34'), w: 1.8 }, { d: curve('-26,52 -8,20 12,-16'), w: 1.8 }],
    holes: [[-44, 14], [-30, -10], [-26, 32], [-12, 8], [-13, -22], [-8, 32]].map(([x, y]) => ({ x: x!, y: y!, r: 3, shape: 'diamond' as const })),
  },
  { d: loop('-30,-2! -26,-20 -12,-26 6,-18 24,-14 30,-2 22,8 4,8 -10,10 -20,20!'), dye: 'turquoise', melt: [[-26, 8, 13]], lines: [{ d: curve('0,-18 4,-8 2,6'), w: 1.8 }], holes: [{ x: 14, y: -4, r: 2.6, shape: 'diamond' }] },
  { d: loop('-76,26! -62,16! -18,60! -28,74!'), dye: 'saffron', rows: [{ d: 'M-65,27L-28,64', gap: 9, r: 2.4, shape: 'drop' }] },
]
const egg: Sheet = { d: loop('0,-22 13,-12 17,6 0,19 -17,6 -13,-12'), dye: 'steam', ink: 3.2, lines: [{ d: curve('-10,-2 -8,-10 -3,-15'), w: 1.8 }] }

// ---- The Tray Arrives: everybody down, the cat stays

const catLoaf: Sheet[] = [
  { d: limb([[-22, -6, 5], [-36, -10, 4.6], [-40, -24, 4], [-33, -33, 3.2]]), dye: 'ink', ink: 2.6 },
  { d: loop('-26,0! -30,-16 -16,-28 4,-28 22,-20 26,0!'), dye: ['#4a2a44', '#2a1428'], ink: 3, rows: [{ d: curve('-20,-10 -8,-14 4,-12'), gap: 8, r: 1.6, shape: 'slit', turn: 20 }] },
  { d: loop('2,-46! 10,-40 20,-40 29,-47! 32,-30 27,-18 15,-14 4,-19 0,-30'), dye: ['#4a2a44', '#2a1428'], ink: 3, patches: [{ d: oval(15, -20, 5, 3.4), dye: 'bone', ink: 0 }] },
  ...[9, 22].flatMap((x): Sheet[] => [{ d: oval(x, -30, 4.6, 3.4), dye: ['#ffe27a', '#f6b01e'], ink: 1.6, edge: 0 }, { d: oval(x + 0.6, -30, 1.1, 3), dye: 'ink', ink: 0 }]),
]
const chainTo = (x: number, y: number): Sheet => ({ d: limb([[0, 8, 1.7], [x, y, 1.7]]), dye: 'saffron', ink: 2 })
const bigTray: Sheet[] = glue(
  chainTo(4, 118),
  { d: `${oval(0, 0, 11)}${oval(0, 0, 5.4)}`, dye: 'saffron', ink: 2.8 },
  ...[-52, -26, 58].map((x) => placed(bareGlass(-66), { x, y: 118, size: 0.52 })),
  placed(catLoaf, { x: 17, y: 118, size: 0.92 }),
  chainTo(-74, 114), chainTo(78, 114),
  { d: loop('-86,112! -44,118 44,118 86,112! 80,128 50,136 -50,136 -80,128'), dye: 'saffron', rows: [{ d: curve('-70,123 0,127 70,123'), gap: 11, r: 3, shape: ['diamond', 'round'] }] },
)

// ---- Refills Are Free: glasses want watering

const can: Sheet[] = [
  { d: `${loop('20,-30! 40,-52 70,-46 78,-14 66,22 38,34!  38,24! 58,14 68,-12 62,-36 42,-41 30,-26!')}`, dye: 'indigo', ink: 3.4 },
  { d: loop('-28,4! -46,-12 -62,-42 -72,-52! -62,-60! -48,-46 -36,-24 -26,-14!'), dye: 'rose' },
  { d: loop('-66,-62! -54,-48! -64,-24! -94,-46!'), dye: 'saffron', ink: 3.4 },
  { d: loop('-32,-30! 36,-30! 42,36! -36,36!'), dye: 'rose', patches: [{ d: loop('-60,10! 60,10! 60,24! -60,24!'), dye: 'indigo', ink: 2.2 }], rows: [{ d: 'M-26,17L34,17', gap: 10, r: 2.6, shape: 'diamond' }, { d: oval(2, -10, 11), gap: 8.6, r: 2.6, shape: 'drop' }], lines: [{ d: curve('-26,-22 0,-19 30,-22'), w: 1.8 }] },
  { d: loop('-32,-28! -20,-40 16,-42 36,-28!'), dye: 'indigo', ink: 3.4 },
]
const shower: Sheet[] = [-80, -61, -40, -20, 0].map((x, i): Sheet => {
  const x0 = -58 + i * 5.4, y0 = -40 + i * 2.6
  return { d: limb([[x0, y0, 1.6], [(x0 + x) / 2 + (x - x0) * 0.16, y0 + 24, 1.9], [x, 28, 1.8], [x + (x - x0) * 0.06, 56, 1]]), dye: 'tea', ink: 1.6 }
})
const leafOn = (x: number, y: number, side: number): Sheet => ({ d: loop(`${x},${y}! ${x + 9 * side},${y - 12} ${x + 24 * side},${y - 13}! ${x + 17 * side},${y - 1} ${x + 6 * side},${y + 3}`), dye: 'leaf', ink: 2.6 })
const sprout: Sheet[] = [
  { d: limb([[0, 0, 2.6], [-3, -26, 2.4], [2, -52, 2.2]]), dye: 'leaf', ink: 2.6 },
  leafOn(-2, -20, -1), leafOn(-2, -30, 1),
]
/** What grows if you water a glass for long enough. */
const bud: Sheet[] = glue(sprout, placed(bareGlass(-64), { x: 2, y: -50, size: 0.34 }), { d: loop('-9,-52! 13,-52! 8,-43 2,-41 -5,-43'), dye: 'leaf', ink: 2.4 })
const flowerbed: Sheet = { d: loop('-120,66! -70,62 0,66 60,62 120,66! 120,120! -120,120!'), dye: ['#8b5230', '#5b2c20'], rows: [{ d: curve('-90,76 0,78 90,75'), gap: 17, r: 2, shape: 'slit', turn: 70 }] }

// ---- The Samovar: larger than everybody, and everybody is in it

const samovar: Sheet[] = [
  // the pot on top keeps warm
  ...placed(prop('teapot', 'madder'), { x: 0, y: -62, size: 0.4 }),
  { d: loop('-20,-66! 20,-66! 26,-54! -26,-54!'), dye: 'copper', rows: [{ d: 'M-16,-60L16,-60', gap: 8, r: 2 }] },
  ...([-1, 1] as const).map((s): Sheet => ({ d: `${loop([[46, -34], [66, -44], [76, -26], [64, -10], [48, -12]].map(([x, y], i) => `${x! * s},${y}${i === 0 || i === 4 ? '!' : ''}`).join(' '))}${loop([[52, -28], [62, -32], [66, -24], [60, -18], [52, -19]].map(([x, y]) => `${x! * s},${y}`).join(' '))}`, dye: 'walnut', ink: 3.4 })),
  { d: loop('-14,44! 14,44! 22,62 44,72 46,84! -46,84! -44,72 -22,62'), dye: 'copper', rows: [{ d: curve('-34,77 0,76 34,77'), gap: 11, r: 2.6, shape: 'drop' }] },
  {
    d: loop('-30,-56! 30,-56! 52,-42 58,-16 46,18 22,42 14,50! -14,50! -22,42 -46,18 -58,-16 -52,-42'), dye: 'saffron',
    rows: [{ d: curve('-42,-41 0,-34 42,-41'), gap: 11, r: 3, shape: 'drop' }, { d: curve('-24,34 0,39 24,34'), gap: 8.6, r: 2.2 }],
    lines: [{ d: curve('-52,-32 0,-25 52,-32'), w: 2 }, { d: curve('-32,29 0,33 32,29'), w: 2 }],
  },
]
/** The next customer, as the belly of the samovar sees them. */
const reflection: Sheet[] = [
  { d: oval(4, 2, 41, 25), dye: ['#ffe28a', '#ffc13d'], ink: 2.6, edge: 0.3 },
  { d: loop('-30,2 -26,-14 -4,-20 22,-17 37,-6 38,8 24,21 -2,23 -24,17'), dye: 'skin3', ink: 2.6 },
  { d: loop('-28,-6 -20,-20 4,-23 30,-15 37,-4! 20,-12 -4,-13!'), dye: 'violet', ink: 2.4, rows: [{ d: curve('-18,-13 2,-18 24,-13'), gap: 8, r: 1.8 }] },
  ...[-17, 25].flatMap((x): Sheet[] => [{ d: oval(x, -2, 6, 6.6), dye: 'steam', ink: 2, edge: 0 }, { d: oval(x + (x < 0 ? 2 : -2), -1, 2.8), dye: 'ink', ink: 0 }]),
  { d: loop('-12,4 -4,-8 12,-9 21,3 14,14 -4,15'), dye: ['#e79a68', '#c06a45'], ink: 2.6, holes: [{ x: 0, y: -1, r: 2 }] },
  { d: limb([[-14, 17, 1], [4, 20, 1.8], [24, 14, 1]]), dye: 'ink', ink: 0 },
]
const tap: Sheet[] = [
  { d: loop('24,-6! 0,-6! -14,-4 -16,18! -4,18! -2,8 24,7!'), dye: 'copper', ink: 3.4 },
  { d: limb([[-2, -4, 3], [-2, -16, 3]]), dye: 'copper', ink: 2.8 },
  { d: loop('-18,-22! -8,-26 4,-26 14,-22! 12,-14 -14,-14'), dye: 'madder', ink: 3, holes: [{ x: -2, y: -20, r: 2.4, shape: 'star' }] },
]

const glassesInABed: [x: number, tea: number][] = [[-76, -70], [-38, -52], [0, -20]]
const at = (x: number, y: number, art: Art, size = 1, turn = 0) => ({ art, at: [x, y] as const, size, turn })

export const slides: SlideDef[] = [
  // a hand over the glass says no, thank you, and makes a very good table
  {
    id: 'second',
    lamp: 'mon',
    scene: [
      at(0, 0, lightSheet('#f0e8ff', '#b7a4f8')),
      { prop: 'emptyglass', at: [-14, 90], size: 0.86 },
      { hand: 'cover', skin: 'skin1', sleeve: 'turquoise', at: [-76, 20], turn: 2, size: 1.12 },
      { prop: 'glass', at: [-14, -2], size: 0.8, turn: -2 },
      { hand: 'pinch', skin: 'skin3', at: [102, -16], turn: 4, flip: true, size: 0.94 },
    ],
  },
  {
    id: 'never',
    lamp: 'mon',
    scene: [
      at(0, 0, lightSheet('#cfe6ff', '#7f9cf5')),
      ...[-58, 26].map((x) => ({ prop: 'glass' as const, at: [x, 88] as const, size: 0.78 })),
      at(-16, 0, falling),
      at(-16, -5, [prop('glass')].flat().slice(0, 1), 0.8),
      at(-16, -5, bareGlass(-82), 0.8),
      at(-16, 0, spilling),
      at(38, 16, paperBoat, 1.06, 6),
      { hand: 'point', skin: 'skin4', sleeve: 'saffron', at: [146, 2], turn: -6, flip: true, size: 0.94 },
    ],
  },
  {
    id: 'sugar',
    scene: [
      at(0, 0, lightSheet('#5cc9c4', '#127a90')),
      { prop: 'glass', at: [-24, 82], size: 1.2 },
      at(-26, 58, cube, 0.95, 14),
      at(-20, 10, cube, 1.02, -20),
      at(0, 0, bubbles([[-34, 28, 3], [-24, 34, 2.2], [-14, 42, 2.6]])),
      { hand: 'pinch', at: [70, -50], turn: -4, flip: true, size: 0.98 },
      at(-18, -42, cube, 1.12, 8),
      at(62, 76, ant, 1.15),
      at(56, 54, cube, 0.98, 10),
    ],
  },
  {
    id: 'apple',
    scene: [
      at(0, 0, lightSheet('#f4f8cf', '#b4d983')),
      at(0, 14, [...pan(-52), ...pan(52)]),
      at(-52, 32, apple, 1),
      at(52, 62, bareGlass(-66), 0.76),
      at(0, 20, worm),
      at(0, 14, beam),
      { hand: 'pinch', at: [82, -62], turn: -4, flip: true, size: 0.96 },
    ],
  },
  {
    id: 'bill',
    lamp: 'wed',
    scene: [
      at(-4, 10, endlessBill, 0.96),
      { prop: 'emptyglass', at: [-40, 86], size: 0.98 },
      { hand: 'pinch', skin: 'skin3', sleeve: 'indigo', at: [114, -48], turn: -4, flip: true, size: 0.94 },
    ],
  },
  {
    id: 'hot',
    scene: [
      at(0, 0, lightSheet('#ffd9a0', '#f2603f')),
      at(0, 0, [steam(-26, -26, 1.1), steam(28, -24, 1.1), steam(2, -44, 1)]),
      at(0, -18, egg, 0.95, 8),
      at(0, 84, bareGlass(-74), 1.24),
      at(0, 0, bubbles([[-12, 4, 3.4], [6, 0, 2.6], [12, 12, 3.2], [-4, 18, 2.6]])),
      at(-38, 38, mitt),
      { art: mitt, at: [38, 38], flip: true },
    ],
  },
  {
    id: 'tray',
    scene: [
      at(0, 0, lightSheet('#e2f8e6', '#86cfae')),
      { bust: 'looker', mood: 'shocked', at: [-70, 90], size: 0.74, turn: -4, hide: ['armA', 'foreA', 'handA', 'armB', 'foreB', 'handB'], pose: { look: [0.8, -0.8] } },
      at(-20, -72, bigTray, 0.88, -24),
      { hand: 'grip', at: [46, -74], turn: -2, flip: true, size: 0.9 },
      at(0, 0, [sweep([[-20, 78, 1], [6, 82, 3], [34, 80, 1]]), sweep([[-6, 66, 1], [8, 68, 2.6], [24, 67, 1]])]),
    ],
  },
  {
    id: 'refill',
    lamp: 'mon',
    scene: [
      at(0, 0, lightSheet('#c8e8ff', '#7fc0ff')),
      at(0, 0, flowerbed),
      ...glassesInABed.map(([x, tea]) => at(x, 80, bareGlass(tea), 0.6)),
      at(56, 80, bud, 1),
      at(0, 0, shower),
      at(24, -26, can, 0.84, -14),
      { hand: 'grip', at: [130, -44], turn: 2, flip: true, size: 0.92 },
    ],
  },
  {
    id: 'samovar',
    scene: [
      at(0, 0, lightSheet('#5a55b8', '#23205c')),
      at(26, 6, samovar),
      at(26, 6, reflection),
      at(-40, 24, tap),
      at(-50, 86, bareGlass(-40), 0.56),
      { hand: 'pinch', at: [-134, 2], turn: 2, size: 0.96 },
    ],
  },
]
