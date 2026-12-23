import { glue, placed } from '../art.ts'
import { curve, limb, loop, oval } from '../path.ts'
import { lightSheet, prop } from '../props.ts'
import type { Art, Dye, Ink, Sheet, SlideDef } from '../types.ts'
import { sweep } from './base.ts'

const hair: Dye = ['#6a2a26', '#33111c']
/** Worn by the shopkeeper, and on busy days by a broom. */
const grandMoustache: Sheet = {
  d: loop('0,-9 14,-14 32,-8 48,2 62,-4 64,-18 56,-26! 71,-29 80,-15 74,4 56,17 32,18 10,12 0,14 -10,12 -32,18 -56,17 -74,4 -80,-15 -71,-29! -56,-26 -64,-18 -62,-4 -48,2 -32,-8 -14,-14'),
  dye: hair, lines: [curve('4,-2 24,2 46,11 64,4'), curve('-4,-2 -24,2 -46,11 -64,4')].map((d): Ink => ({ d, w: 1.7 })),
  rows: [{ d: curve('8,5 28,10 48,13'), gap: 9, r: [1.6, 2.4, 1.4], shape: 'slit', turn: 80 }, { d: curve('-8,5 -28,10 -48,13'), gap: 9, r: [1.6, 2.4, 1.4], shape: 'slit', turn: 100 }],
}
/** Friday's lamp takes the warmth out of a hand; this gives it back. */
const skinAtDawn: Dye = ['#ffbd7c', '#ee9058']
const eyeBall = (x: number, y: number, r: number, look: [number, number]): Sheet[] => [
  { d: oval(x, y, r, r * 1.08), dye: 'steam', ink: 2.2, edge: 0 },
  { d: oval(x + look[0] * r * 0.45, y + look[1] * r * 0.45, r * 0.46), dye: 'ink', ink: 0, edge: 0 },
]

// ---- It Belonged to a Sultan: an old boot, on a cushion, with a crown

const cushion: Sheet[] = [
  ...[-1, 1].map((s): Sheet => ({ d: loop([[74, 12], [84, 8], [90, 16], [96, 34], [84, 32], [76, 36], [76, 20]].map(([x, y]) => `${x! * s},${y}`).join(' ')), dye: 'saffron', ink: 3 })),
  { d: loop('-78,12! -60,0 -30,-6 30,-6 60,0 78,12! 72,30 76,46! 40,40 -40,40 -76,46! -72,30'), dye: 'turquoise', rows: [{ d: curve('-64,24 0,19 64,24'), gap: 12.8, r: 3.6, shape: ['star', 'round'] }, { d: curve('-62,36 0,31 62,36'), gap: 9, r: 1.8 }], lines: [{ d: curve('-22,-4 -4,3 20,-4'), w: 2 }] },
]
const boot: Sheet[] = [
  // what looks out at the front
  { d: loop('36,-6 48,-14 60,-8 60,2 40,4'), dye: 'skin3', ink: 2.8, patches: [{ d: oval(54, -7, 5, 3.6), dye: 'steam', ink: 1.4 }] },
  { d: loop('-36,2! 20,4! 66,-1! 70,8 60,14 -30,14 -38,12!'), dye: hair, ink: 3.4, holes: [44, 52, 60].map((x) => ({ x, y: 1, r: 2.6, shape: 'drop' as const })) },
  {
    d: loop('-32,-78! 14,-80! 14,-44 24,-34 48,-32 64,-20! 40,-12 30,2! -34,4! -36,-20 -30,-44'), dye: 'walnut',
    patches: [{ d: loop('-24,-34! -4,-38! 0,-16! -22,-14!'), dye: 'indigo', ink: 2.2 }],
    lines: [{ d: 'M-26,-38L-23,-31M-15,-40L-13,-33M-27,-22L-20,-22M-4,-24L3,-25M-17,-18L-16,-10', w: 2, taper: 'none' }, { d: curve('14,-44 4,-46 -4,-52'), w: 2 }],
    rows: [{ d: curve('8,-74 8,-46 20,-32'), gap: 9.4, r: 2 }],
  },
  { d: limb([[10, -66, 1.8], [24, -60, 1.8], [30, -46, 1.8], [38, -50, 1.8]]), dye: 'bone', ink: 1.8 },
  { d: limb([[8, -56, 1.8], [22, -56, 1.8], [22, -44, 1.8]]), dye: 'bone', ink: 1.8 },
]
const plume: Sheet = { d: loop('22,-4! 34,-34 58,-54 82,-54! 88,-38 72,-20 50,-8 32,4!'), dye: 'leaf', ink: 3.2, patches: [{ d: oval(74, -43, 9, 8), dye: 'turquoise', ink: 2 }], lines: [{ d: curve('28,-2 44,-24 64,-37'), w: 1.8 }], holes: [{ x: 74, y: -43, r: 3.6 }], rows: [{ d: curve('40,-6 54,-15 66,-24'), gap: 7, r: 1.8, shape: 'slit', turn: 40 }] }
const crown: Sheet[] = [
  {
    d: loop('-34,10! -44,-34! -24,-16! -14,-46! 0,-18! 16,-46! 25,-16! 45,-32! 36,10! 0,16'), dye: 'saffron',
    patches: [{ d: oval(0, -5, 7, 8), dye: 'madder', ink: 2 }, { d: oval(-20, -4, 5), dye: 'indigo', ink: 1.8 }, { d: oval(21, -4, 5), dye: 'indigo', ink: 1.8 }],
    rows: [{ d: curve('-29,6 0,11 31,6'), gap: 7.5, r: 1.8 }],
  },
  ...[[-44, -35], [-14, -48], [16, -48], [45, -33]].map(([x, y]): Sheet => ({ d: oval(x!, y!, 5), dye: 'rose', ink: 2.4 })),
]

// ---- There Is a Certificate: one for everything, inside the coat

const certificate = (dye: Dye, picture: Sheet[] = []): Sheet[] => [
  { d: loop('-25,-31! 0,-33 26,-30! 25,31! 0,33 -26,30!'), dye: 'bone', ink: 3, lines: [{ d: curve('-15,-20 -6,-24 2,-19 14,-22'), w: 2.4 }, ...(picture.length ? [] : [-9, 0, 9].map((y): Ink => ({ d: curve(`-16,${y} -5,${y - 3} 5,${y + 1} 16,${y - 2}`), w: 1.7 })))] },
  { d: loop('6,20! 14,20! 17,36! 11,32! 5,37!'), dye, ink: 2 },
  { d: oval(10, 19, 8), dye, ink: 2.4, holes: [{ x: 10, y: 19, r: 4.2, shape: 'star' }] },
  ...picture,
]
/** Somebody has certified the fish. */
const fishOnPaper: Sheet[] = [{ d: loop('-17,-2 -4,-11 8,-3! 17,-10! 16,6! 8,0! -4,8'), dye: 'saffron', ink: 2.2, holes: [{ x: -9, y: -3, r: 2 }] }]
const openCoat: Sheet[] = [
  // the man himself is on the right
  { d: loop('30,-120! 130,-120! 130,120! 40,120!'), dye: ['#fff6df', '#f2d49c'], lines: [{ d: curve('78,-90 86,-30 82,40'), w: 2 }], rows: [{ d: curve('92,-84 100,-20 96,60'), gap: 19, r: 3 }] },
  { d: loop('30,58! 130,52! 130,84! 34,90!'), dye: 'turquoise', rows: [{ d: 'M54,72L112,69', gap: 13, r: 3.4, shape: 'diamond' }] },
  // the coat, from inside
  { d: loop('22,-120! 62,-120! 66,-40 58,30 66,120! -78,120! -88,60 -84,-10 -64,-60'), dye: 'violet', rows: [{ d: curve('-6,-86 -52,-52 -74,-8 -78,56 -72,92'), gap: 12, r: 2.8, shape: 'drop' }], lines: [{ d: curve('54,-92 58,-30 50,30 56,92'), w: 2.2 }] },
]
const pin = (x: number, y: number): Sheet => ({ d: oval(x, y, 3.6), dye: 'saffron', ink: 2 })

// ---- Would I Lie to You?: his back, his fingers

const crossed: Sheet[] = ((): Sheet[] => {
  const skin: Dye = 'skin2', span: [number, number] = [-52, 48]
  const finger = (points: [number, number, number][], creases: string[], nail?: string): Sheet => ({
    d: limb(points, 'flat'), dye: skin, span, ink: 3.6, melt: [[points[0]![0], points[0]![1], points[0]![2] * 1.6]],
    lines: creases.map((d): Ink => ({ d, w: 1.6 })), ...(nail && { patches: [{ d: nail, dye: 'steam' as const, ink: 1.3 }] }),
  })
  return [
    { d: loop('0,-14 16,-22 38,-26 54,-18 58,0 52,18 38,28 18,25 0,14'), dye: skin, span, lines: [{ d: curve('12,-18 24,-6 26,8 20,20'), w: 1.8 }] },
    finger([[34, -2, 7.4], [62, -10, 7.6], [88, -27, 6.8], [105, -42, 5.4]], [curve('59,-17 63,-10 61,-3'), curve('83,-31 89,-26 88,-20')]),
    finger([[32, -16, 7.4], [58, -27, 7.8], [85, -23, 6.8], [109, -12, 5.4]], [curve('56,-34 60,-27 57,-20'), curve('86,-30 88,-23 84,-17')]),
    finger([[36, 18, 7], [54, 22, 7.8], [44, 12, 6.6]], []),
    finger([[38, 6, 7], [60, 9, 8.2], [48, 0, 6.6]], []),
    finger([[12, 8, 9], [30, 18, 9], [48, 10, 7.6], [58, 2, 6]], [curve('38,20 34,13 36,8')], oval(56, 3.6, 4.6, 3.6)),
  ]
})()
const backOfRifat: Sheet[] = [
  // the moustache does not care from which side you look
  ...[-1, 1].map((s): Sheet => ({ d: loop([[18, -52], [36, -44], [52, -52], [54, -68], [46, -76], [60, -80], [68, -66], [62, -46], [42, -34], [18, -38]].map(([x, y]) => `${x! * s},${y}`).join(' ')), dye: hair, ink: 3 })),
  ...[-1, 1].map((s): Sheet => ({ d: oval(33 * s, -66, 8, 11), dye: 'skin2', ink: 3 })),
  { d: loop('-20,-50! 20,-50! 24,-26 -24,-26'), dye: 'skin2', lines: [{ d: curve('-10,-38 0,-35 10,-38'), w: 1.8 }] },
  { d: loop('-32,-84! 32,-84! 32,-58 20,-42 0,-40 -20,-42 -32,-58'), dye: hair, rows: [{ d: curve('-22,-54 0,-48 22,-54'), gap: 8, r: 2.4, shape: 'slit' }, { d: curve('-24,-66 0,-60 24,-66'), gap: 8, r: 2.4, shape: 'slit' }] },
  { d: loop('-42,-74! -46,-96 -20,-120 20,-120 46,-96 42,-74! 0,-68'), dye: 'saffron', rows: [{ d: curve('-34,-82 0,-76 34,-82'), gap: 9.6, r: 2.6, shape: 'diamond' }], lines: [{ d: curve('-12,-110 -16,-92 -14,-74'), w: 2 }, { d: curve('12,-110 16,-92 14,-74'), w: 2 }] },
  {
    d: loop('-26,-32! 0,-26 26,-32! 54,-22 66,0 66,60 62,120! -62,120! -66,60 -66,0 -54,-22'), dye: 'madder',
    rows: [{ d: curve('-52,-12 -56,30 -54,84'), gap: 11, r: 2.4 }, { d: curve('52,-12 56,30 54,84'), gap: 11, r: 2.4 }, { d: curve('-34,-18 0,-12 34,-18'), gap: 9.6, r: 3, shape: 'drop' }],
    lines: [{ d: 'M0,-24L0,64', w: 2 }],
  },
  { d: loop('-68,66! 0,74 68,66! 68,92! 0,99 -68,92!'), dye: 'turquoise', rows: [{ d: curve('-56,80 0,87 56,80'), gap: 14, r: 3.6, shape: 'diamond' }] },
]
const elbow: Sheet = { d: loop('44,-20! 66,-16 84,8 96,42 92,68 74,78 58,72! 60,54 68,44 60,24 50,6'), dye: ['#fff6df', '#f2d49c'], lines: [{ d: curve('76,72 78,60 72,48'), w: 2 }, { d: curve('88,52 80,46 74,44'), w: 1.8 }] }

// ---- There Is Another Buyer: a broom with money

const broom: Sheet[] = [
  { d: limb([[0, 40, 6], [2, 130, 6.4]], 'flat', 'flat'), dye: 'walnut' },
  {
    d: loop('-22,38! 22,38! 42,14 50,-20 50,-64! 34,-58 22,-66! 0,-58 -20,-66! -34,-58 -50,-64! -50,-20 -42,14'), dye: 'saffron',
    lines: [curve('-6,34 -10,12 -10,2'), curve('6,34 10,12 10,2'), curve('-15,34 -28,10 -40,-8'), curve('15,34 28,10 40,-8'), curve('-44,-20 -45,-34 -42,-48'), curve('44,-20 45,-34 42,-48')].map((d): Ink => ({ d, w: 1.8 })),
    patches: [-31, 31].map((x) => ({ d: oval(x, -12, 8), dye: 'rose' as const, ink: 0 })),
  },
  { d: loop('-25,24! 25,24! 22,36! -22,36!'), dye: 'madder', ink: 3, rows: [{ d: 'M-17,30L17,30', gap: 7.4, r: 1.8 }] },
]
const disguise: Sheet[] = [
  ...[-19, 19].flatMap((x): Sheet[] => [
    { d: oval(x, -34, 15), dye: 'steam', ink: 3, edge: 0.2 },
    // two buttons, sewn on by somebody in a hurry
    { d: oval(x + 3, x < 0 ? -32 : -36, 6.6), dye: 'indigo', ink: 2, holes: [{ x: x + 1, y: x < 0 ? -32 : -36, r: 1.4 }, { x: x + 5, y: x < 0 ? -32 : -36, r: 1.4 }] },
  ]),
  { d: limb([[-5, -36, 1.6], [0, -39, 1.6], [5, -36, 1.6]]), dye: 'ink', ink: 1.4 },
  // it has a carrot for a nose
  { d: loop('-8,-24! 0,-33 11,-30 32,-21 47,-11! 26,-11 6,-13 -7,-16'), dye: ['#ff9a3c', '#e8621c'], ink: 3, lines: [{ d: curve('12,-29 14,-24 12,-19'), w: 1.7 }, { d: curve('24,-24 25,-20 23,-16'), w: 1.6 }] },
]
const hat: Sheet[] = [
  { d: loop('-32,2! -34,-24 -22,-38 0,-34 22,-40 34,-22 32,2!'), dye: 'violet', patches: [{ d: loop('-50,-14! 50,-14! 50,4! -50,4!'), dye: 'rose', ink: 2.2 }], rows: [{ d: 'M-24,-6L24,-6', gap: 9.4, r: 2.4, shape: 'diamond' }], lines: [{ d: curve('-10,-34 -4,-26 4,-34'), w: 2 }] },
  { d: loop('-62,-2! -34,2 34,2 62,-4! 54,12 0,16 -54,14'), dye: 'violet' },
]

// ---- Look, a Bird!: two hands and a lamp; the bird has already found something

const dusk: Dye = ['#3a4a9a', '#27306e']
const feathers = (side: 1 | -1): Sheet => ({
  d: loop([[4, -2], [22, -26], [44, -44], [60, -62, 1], [62, -48], [76, -52, 1], [74, -38], [88, -36, 1], [82, -24], [94, -16, 1], [82, -10], [88, 2, 1], [66, 2], [42, 12], [20, 26], [2, 26]].map(([x, y, sharp]) => `${x! * side},${y}${sharp ? '!' : ''}`).join(' ')),
  dye: dusk, ink: 2.4,
})
const birdOnTheWall: Sheet[] = [
  { d: loop('-10,20! -22,54! -10,48! -2,58! 7,48! 18,54! 10,20!'), dye: dusk, ink: 2.4 },
  feathers(-1), feathers(1),
  { d: loop('-14,24 -15,2 -8,-14 -10,-30 -4,-40! -10,-52! 0,-46! 2,-56! 8,-45 16,-38 32,-31! 16,-26 12,-14 16,4 13,26 0,34'), dye: dusk, ink: 2.4, holes: [{ x: 5, y: -35, r: 3 }] },
]
/** What it holds in its beak; it says “Really?”. */
const stolenDoubt: Sheet = { d: loop('-13,-15! 0,-17 14,-14! 13,15! 0,17 -14,14!'), dye: 'bone', ink: 2.8, lines: [{ d: curve('-5,-6 -1,-11 5,-7 3,-1 0,4'), w: 3 }, { d: 'M0,8L0,9.6', w: 3.4, taper: 'none' }] }

// ---- Swear on My Mother: she has heard it

const pulledEar: Sheet = {
  d: loop('6,26! -8,28 -20,16 -26,0 -34,-22 -42,-36 -36,-46 -24,-42 -8,-30 4,-18 10,-4! 12,12'), dye: 'skin2', span: [-90, 50], ink: 3.6,
  patches: [{ d: loop('0,14 -9,12 -14,0 -20,-16 -26,-29! -12,-20 -2,-8 -7,0 0,6'), dye: ['#b96c42', '#9d5434'], ink: 2 }],
  lines: [{ d: curve('-10,21 -19,6 -25,-12 -33,-34'), w: 1.8 }],
}
const tugs: Sheet[] = [sweep([[-10, -10, 1], [-20, -18, 2.6], [-26, -30, 1]]), sweep([[4, -16, 1], [0, -30, 2.8], [2, -42, 1]]), sweep([[-16, 4, 1], [-30, 2, 2.6], [-42, -4, 1]])]

// ---- Only Two of These Exist: the other one is in the mirror

const rooster = (wink: boolean): Sheet[] => [
  { d: `${loop('-22,-38! -46,-50 -60,-28 -52,0 -28,8!  -26,-4! -42,-8 -48,-26 -40,-38 -24,-28!')}`, dye: 'leaf', ink: 3.4 },
  { d: loop('-2,-66! -6,-82 6,-78! 8,-92 18,-82! 26,-92 28,-76! 24,-62!'), dye: 'madder', ink: 3.2 },
  { d: loop('28,-62! 48,-54! 28,-46!'), dye: 'saffron', ink: 3.2, lines: [{ d: 'M29,-54L44,-54', w: 1.8 }] },
  {
    d: loop('-20,16! 18,16! 24,8! 34,-8 28,-28 26,-44 30,-58 20,-72 4,-70 -4,-56 -12,-40 -30,-28 -34,-6 -24,8!'), dye: 'rose',
    patches: [{ d: loop('-40,-22! -10,-14 10,-18 40,-26! 40,-8! 8,0 -10,2 -40,-6!'), dye: 'indigo', ink: 2.2 }],
    rows: [{ d: curve('-26,-10 -8,-6 8,-9 26,-15'), gap: 10.4, r: 3, shape: ['star', 'round'] }, { d: curve('-4,-40 8,-36 22,-40'), gap: 7, r: 2, shape: 'drop' }],
  },
  { d: loop('26,-46 34,-40 32,-30 25,-34'), dye: 'madder', ink: 2.8 },
  { d: loop('-26,14! 24,14! 28,24! -30,24!'), dye: 'saffron', ink: 3.2, rows: [{ d: 'M-20,19L18,19', gap: 7.6, r: 1.6 }] },
  ...(wink
    ? [{ d: limb([[8, -58, 1.4], [15, -54, 2.2], [22, -58, 1.4]]), dye: 'ink', ink: 0 } satisfies Sheet]
    : eyeBall(15, -58, 6, [0.9, 0])),
]
const mirror: Sheet[] = [
  { d: oval(0, 0, 60, 88), dye: 'saffron', rows: [{ d: oval(0, 0, 53, 81), gap: 13.4, r: 3.2, shape: ['drop', 'round'] }] },
  { d: loop('-20,-82! -24,-98 0,-106 24,-98 20,-82!'), dye: 'copper', holes: [{ x: 0, y: -91, r: 5, shape: 'star' }] },
]
const mirrorGlass: Sheet = { d: oval(0, 0, 45, 72), dye: ['#e9fbff', '#a5dcea'], ink: 3, lines: [{ d: 'M-34,-26L-10,-56M-36,-8L-22,-26', w: 2, colour: '#ffffff' }] }

// ---- A Museum Called: no arms, but a good neck

const marble: Dye = ['#fffdff', '#c9c6e2']
const statue: Sheet[] = [
  { d: loop('-46,62! 46,62! 40,74! 36,120! -36,120! -40,74!'), dye: 'copper', rows: [{ d: 'M-28,86L28,86', gap: 11, r: 3, shape: 'diamond' }] },
  // the shoulder comes up to hold the receiver
  { d: loop('-34,64! -50,48 -58,20! -48,8 -30,10 -14,18 0,12 26,14 50,20 60,40! 50,52 36,64!'), dye: marble, lines: [{ d: curve('-52,28 -46,22 -38,24'), w: 1.8 }, { d: curve('-20,30 0,42 28,34'), w: 2 }, { d: curve('-16,42 4,52 26,46'), w: 1.8 }, { d: 'M46,24L40,34L46,42', w: 1.8, taper: 'end' }] },
  { d: loop('-14,20 -10,-14 24,-18 28,18 8,26'), dye: marble },
]
const statueHead: Sheet[] = [
  {
    d: loop('24,8! 12,14 -8,12 -20,6! -26,0 -22,-6! -28,-10 -24,-17! -38,-20 -36,-26 -26,-46! -24,-62 -6,-76 22,-74 38,-54 36,-20'), dye: marble,
    lines: [{ d: curve('-25,-8 -17,-9 -10,-13'), w: 2.4 }, { d: curve('-27,-46 -18,-49 -8,-45'), w: 2.6 }, { d: curve('-23,-37 -16,-42 -7,-37 -15,-33 -22,-36'), w: 1.8 }, { d: 'M30,-6L22,-14L26,-20', w: 1.8, taper: 'end' }],
  },
  // stone curls
  ...[[-22, -62], [-12, -72], [2, -78], [17, -77], [30, -69], [39, -56], [41, -41], [38, -27], [-8, -60], [7, -64], [22, -60], [29, -46]].map(([x, y]): Sheet => ({ d: oval(x!, y!, 9), dye: marble, ink: 2.6, lines: [{ d: curve(`${x! - 4},${y! + 1} ${x!},${y! - 4} ${x! + 4},${y!} ${x!},${y! + 3}`), w: 1.6 }] })),
]
const plaster: Sheet = { d: limb([[-8, 0, 4.4], [8, 0, 4.4]]), dye: 'skin1', ink: 2.2, holes: [{ x: -2, y: 0, r: 1.1 }, { x: 2.4, y: 0, r: 1.1 }] }
const cordFrom = (points: [number, number][]): Sheet => ({ d: limb(points.map(([x, y]) => [x, y, 2.2])), dye: 'rose', ink: 2.2 })

// ---- The Truth: under the moustache is a moustache

const smallMoustache: Sheet = { d: loop('-26,-2 -20,-10! -12,-5 2,-9 14,-7 24,-12! 28,-3 20,4 8,5 0,3 -14,5'), dye: hair, ink: 3, lines: [{ d: curve('-18,-3 -4,-2 4,-2'), w: 1.5 }] }
const at = (x: number, y: number, art: Art, size = 1, turn = 0) => ({ art, at: [x, y] as const, size, turn })
const armless = ['armA', 'foreA', 'handA', 'armB', 'foreB', 'handB']

export const slides: SlideDef[] = [
  {
    id: 'sultan',
    scene: [
      at(0, 0, lightSheet('#f8d3f3', '#b874cf')),
      at(-4, 62, cushion),
      at(-6, 48, boot, 0.94),
      at(-22, -18, plume, 0.94, 12),
      at(-22, -26, crown, 0.88, -8),
      { hand: 'pinch', skin: 'skin4', sleeve: 'saffron', at: [132, -52], turn: -8, flip: true, size: 0.94 },
    ],
  },
  {
    id: 'paper',
    lamp: 'mon',
    scene: [
      at(0, 0, openCoat),
      at(-18, -56, certificate('leaf'), 0.74, -8),
      at(30, -52, certificate('indigo'), 0.74, 5),
      at(-50, -4, certificate('saffron'), 0.74, 6),
      at(-46, 56, certificate('rose', fishOnPaper), 0.8, -5),
      at(0, 0, [pin(-20, -76), pin(30, -73), pin(-48, -25), pin(-48, 33)]),
      at(10, 26, certificate('madder'), 1.42, 7),
      { hand: 'pinch', at: [118, 26], turn: 6, flip: true, size: 1.02 },
    ],
  },
  {
    id: 'lie',
    lamp: 'mon',
    scene: [
      at(0, 0, lightSheet('#dff3d0', '#9fd2a2')),
      { bust: 'looker', mood: 'offended', at: [-86, 34], size: 0.64, turn: 8, hide: [...armless, 'bag'], pose: { look: [1, 0.6], lid: 0.3 } },
      at(20, -12, backOfRifat, 0.98),
      at(22, -8, elbow, 1.06),
      { art: crossed, at: [76, 78], flip: true, turn: 42, size: 1.12 },
    ],
  },
  {
    id: 'other',
    lamp: 'mon',
    scene: [
      at(0, 0, lightSheet('#bff0ea', '#5dbfc4')),
      at(8, 12, broom),
      at(8, 12, grandMoustache, 0.56),
      at(8, 12, disguise),
      at(6, -52, hat, 1.02, -5),
      { prop: 'scarf', at: [2, 50], size: 0.86, turn: 4, dye: 'violet' },
      { prop: 'purse', at: [62, 84], size: 0.68, turn: -8 },
      { hand: 'grip', at: [-54, 84], turn: -4, size: 0.98 },
    ],
  },
  {
    id: 'bird',
    lamp: 'mon',
    scene: [
      at(0, 0, lightSheet('#ffffff', '#e4dcff')),
      at(-2, -18, birdOnTheWall, 1.02),
      at(42, -34, stolenDoubt, 0.9, 12),
      { hand: 'heart', at: [24, 80], turn: -26, size: 0.62 },
      { hand: 'heart', at: [-24, 80], turn: 26, flip: true, size: 0.62 },
    ],
  },
  {
    id: 'mother',
    lamp: 'mon',
    scene: [
      at(0, 0, lightSheet('#e3ecff', '#a9bdf0')),
      { bust: 'rifat', mood: 'shocked', at: [16, 54], size: 0.88, turn: -10, hide: armless, pose: { show: { jaw: 'flat' }, look: [0.1, -1], turn: { whiskF: 20, whiskB: 10 } } },
      at(-15, 20, pulledEar, 0.96, -4),
      { hand: 'pinch', skin: 'skin1', sleeve: 'rose', at: [-134, -34], turn: 6, size: 0.94 },
      at(-46, 34, tugs, 0.8, -70),
      { hand: 'stop', at: [78, 98], turn: -80, size: 0.9 },
    ],
  },
  {
    id: 'two',
    scene: [
      at(0, 0, lightSheet('#ffd9de', '#f08fa6')),
      at(48, 0, mirror),
      at(48, 0, mirrorGlass),
      { art: rooster(true), at: [54, 26], flip: true, size: 0.72 },
      { hand: 'open', at: [-122, 62], turn: -3, size: 1.04 },
      at(-52, 26, rooster(false), 0.94),
    ],
  },
  {
    id: 'museum',
    lamp: 'fri',
    scene: [
      at(0, 0, lightSheet('#98a2f4', '#4346b0')),
      at(44, 14, statue),
      at(44, 4, statueHead, 1.02, 10),
      at(15, -27, plaster, 0.8, -34),
      at(42, 12, placed(prop('receiver'), { y: 74 }), 0.62, 140),
      { hand: 'open', skin: skinAtDawn, at: [-126, 76], turn: -4, size: 0.94 },
      at(-54, 62, glue(prop('telephone')).slice(0, 3), 0.92),
      at(0, 0, cordFrom([[-20, 56], [-8, 68], [-2, 50], [8, 62], [12, 44], [20, 46], [22, 34]])),
    ],
  },
  {
    id: 'truth',
    lamp: 'mon',
    scene: [
      { bust: 'rifat', mood: 'shocked', at: [-74, 48], size: 1.04, hide: [...armless, 'whiskF', 'whiskB'], pose: { show: { jaw: 'flat' }, look: [0.9, 0.7], pupil: 1 } },
      at(-46, 25, smallMoustache, 1.2, -8),
      at(40, 30, grandMoustache, 0.68, -24),
      { hand: 'pinch', at: [138, -52], turn: -38, flip: true, size: 0.94 },
      at(0, 0, [sweep([[2, -8, 1], [12, -14, 2.6], [24, -16, 1]]), sweep([[6, -24, 1], [14, -30, 2.6], [24, -32, 1]])]),
    ],
  },
]
