import { eyeCut, eyeParts, type Eye } from '../figure.ts'
import { armParts } from '../limbs.ts'
import { curve, limb, loop, oval } from '../path.ts'
import type { Dye, FigureDef, Part, Sheet } from '../types.ts'

const skin: Dye = 'skin2'
const hair: Dye = ['#6a2a26', '#33111c']

const eye: Eye = { shape: loop('-20,3! -11,-12 6,-15 22,-2! 10,12 -9,13'), at: [12, -58], lid: ['#dc935e', '#c47a4c'], pupil: 9.4 }

const head: Sheet[] = [
  {
    d: loop('-34,-98 -8,-114 20,-110 36,-96 36,-70 46,-56 62,-45 70,-32 64,-20 50,-17 40,-15! 44,-8 36,0! 22,10 16,24 -20,24 -28,8 -40,-4 -46,-26 -44,-58'),
    dye: skin,
    span: [-114, 30],
    cuts: [eyeCut(eye)],
    patches: [
      { d: loop('-50,-110! -20,-114! -18,-74 -24,-58 -20,-48 -28,-30 -34,-14 -50,-10!'), dye: hair, ink: 2.4 },
      { d: oval(11, -31, 13), dye: ['#ef7f78', '#e0606a'], ink: 0 },
    ],
    rows: [
      { d: oval(11, -31, 9), gap: 8.1, r: 1.7 },
      { d: curve('-38,-80 -34,-58 -38,-36 -40,-20'), gap: 9, r: [1.6, 2.2, 1.4], shape: 'slit', turn: 70 },
    ],
    holes: [{ x: 11, y: -31, r: 2.6 }],
    lines: [
      { d: curve('58,-22 51,-28 47,-22 50,-17'), w: 2.4 },
      { d: curve('36,-64 32,-60 34,-55'), w: 2 },
      { d: curve('-8,-42 -4,-40 0,-36'), w: 1.6 },
      { d: curve('-26,6 -14,12 0,10'), w: 2, taper: 'end' },
    ],
  },
  {
    d: loop('-24,-58 -13,-63 -5,-54 -8,-41 -14,-31 -24,-30 -29,-42'),
    dye: skin,
    ink: 3.2,
    lines: [{ d: curve('-22,-50 -15,-56 -10,-50 -13,-42 -19,-44'), w: 2 }, { d: curve('-19,-37 -16,-34'), w: 1.8 }],
  },
]

const jawBase = { dye: skin, edge: 0.3, span: [-40, 34] as [number, number], melt: [[-14, 6, 17], [2, -4, 14]] as [number, number, number][] }
const jaw = {
  flat: { ...jawBase, d: loop('46,2! 50,9 44,15 47,24 36,36 14,38 -10,30 -18,12 -8,-2 20,2') },
  grin: [
    { d: loop('6,-10! 46,-8! 50,10! 22,14 8,8!'), dye: ['#fffdf2', '#ffeecb'], ink: 2.6, edge: 0.3, lines: [16, 24, 32, 40].map((x) => ({ d: `M${x},-10L${x + 1},14`, w: 1.4 })) },
    { ...jawBase, d: loop('49,6! 52,13 45,18 48,27 36,39 14,40 -10,30 -18,12 -8,-2 4,2! 22,12') },
  ],
  open: [
    { d: loop('4,-14! 46,-14! 52,20! 26,24 8,14!'), dye: ['#6e1230', '#3a0a1c'], ink: 2.6, patches: [{ d: oval(30, 20, 15, 9), dye: ['#f0637a', '#c93a58'], ink: 1.8 }] },
    { ...jawBase, d: loop('49,14! 52,21 45,26 48,35 36,46 14,46 -10,34 -18,14 -8,0 4,6! 22,20') },
  ],
} satisfies Record<string, Sheet | Sheet[]>

const whisker = (d: string, combs: string[]): Sheet => ({ d, dye: hair, ink: 3, lines: combs.map((c) => ({ d: c, w: 1.5, colour: '#1a0b12' })) })
const front: Sheet = {
  ...whisker(loop('-8,-7 8,-11 24,-6 40,2 52,-4 54,-16 47,-22! 60,-24 68,-12 62,4 46,14 24,14 4,9 -9,4'), [curve('2,-4 20,1 38,8 54,3')]),
  rows: [{ d: curve('6,3 22,7 38,11'), gap: 8, r: [1.5, 2, 1.3], shape: 'slit', turn: 80 }],
}
const back: Sheet = {
  ...whisker(loop('8,-7 -8,-11 -26,-6 -44,3 -58,-2 -61,-15 -54,-22! -68,-25 -77,-12 -71,6 -52,16 -26,15 -4,9 9,4'), [curve('-2,-4 -22,1 -44,10 -62,4')]),
  rows: [{ d: curve('-6,3 -24,8 -44,12'), gap: 8, r: [1.5, 2, 1.3], shape: 'slit', turn: 100 }],
}

const cap: Sheet[] = [
  {
    d: loop('-46,12! -54,-6 -44,-28 -14,-40 20,-36 44,-20 50,2! 20,6 -14,7'),
    dye: 'saffron',
    lines: [
      { d: curve('0,-38 -20,-24 -30,8'), w: 2.2 },
      { d: curve('0,-38 6,-18 4,6'), w: 2.2 },
      { d: curve('0,-38 28,-22 34,4'), w: 2.2 },
    ],
    rows: [
      { d: curve('-42,-10 -30,-22 -18,-28'), gap: 9, r: 2.3, shape: 'diamond' },
      { d: curve('-14,-6 -6,-18 0,-26'), gap: 9, r: 2.3, shape: 'diamond' },
      { d: curve('16,-22 20,-12 20,-2'), gap: 9, r: 2.3, shape: 'diamond' },
      { d: curve('30,-22 38,-12 42,-2'), gap: 9, r: 2.3, shape: 'diamond' },
    ],
  },
  { d: loop('10,-2! 42,-12 66,-10 80,2! 60,4 38,8 14,12!'), dye: ['#e0850f', '#b85c0c'], rows: [{ d: curve('24,2 46,-3 68,-2'), gap: 7, r: 1.5 }] },
  { d: oval(0, -40, 7, 5), dye: 'madder', ink: 3 },
]

const torso: Sheet[] = [
  {
    // shirt and belly
    d: loop('-16,-146! -34,-132 -48,-100 -52,-60 -48,-22 -46,16! -10,26 32,22! 58,6 72,-24 72,-54 58,-86 38,-114 28,-132 22,-146!'),
    dye: 'bone',
    lines: [{ d: curve('26,-130 42,-100 58,-66 58,-30 44,6'), w: 2 }],
    rows: [{ d: curve('36,-112 52,-82 64,-50 63,-24'), gap: 15, r: 2.2 }],
  },
  {
    // waistcoat, open over the belly
    d: loop('-18,-146! -35,-132 -49,-100 -53,-60 -49,-22 -47,18! -14,26 24,24! 30,-10 34,-46 26,-84 14,-116 10,-146!'),
    dye: 'madder',
    patches: [{ d: loop('-2,-150! 14,-150! 20,-116 32,-84 40,-46 36,-8 30,28! 18,28! 24,-10 27,-46 19,-82 7,-114'), dye: 'saffron', ink: 2.2 }],
    rows: [
      { d: curve('6,-138 14,-108 27,-76 33,-44 28,-6'), gap: 8.5, r: 1.8 },
      { d: curve('-6,-134 0,-106 12,-78 18,-46 14,-10'), gap: 11, r: [2, 2.8, 2], shape: 'drop', turn: 90 },
      { d: oval(-24, -66, 15), gap: 11.8, r: 2.6, shape: 'drop' },
      { d: oval(-24, -66, 6.5), gap: 6.8, r: 1.4 },
      { d: curve('-44,-104 -36,-122 -24,-134'), gap: 8, r: 1.7 },
    ],
    lines: [{ d: curve('-49,-58 -40,-54 -34,-58'), w: 1.8 }, { d: curve('-46,-96 -37,-90 -32,-94'), w: 1.8 }],
  },
  {
    // watch pocket and chain
    d: loop('-30,-40! -4,-36! -5,-12 -16,-8 -29,-13!'),
    dye: ['#c5273f', '#8a1033'],
    ink: 3,
    patches: [{ d: loop('-33,-44! 0,-38! -1,-30! -34,-35!'), dye: 'saffron', ink: 2 }],
    rows: [{ d: curve('-28,-37 -4,-33'), gap: 6, r: 1.4 }],
    holes: [{ x: -17, y: -21, r: 3.4, shape: 'drop' }],
  },
  { d: limb([[-9, -37, 1.5], [6, -24, 1.5], [22, -38, 1.5]]), dye: 'saffron', ink: 1.8 },
  { d: oval(24, -40, 4), dye: 'saffron', ink: 2 },
  {
    // sash
    d: loop('-51,-14! -20,-4 14,-4 48,-12! 52,-2 48,12! 12,20 -20,20 -50,10! -53,-2'),
    dye: 'turquoise',
    rows: [{ d: curve('-44,-2 -18,7 14,8 44,0'), gap: 11, r: 3, shape: 'diamond' }],
    lines: [{ d: curve('-50,-6 -20,2 14,2 48,-6'), w: 1.6 }, { d: curve('-50,4 -20,13 14,14 48,6'), w: 1.6 }],
  },
]

const leg: Sheet[] = [
  { d: limb([[2, 52, 9], [3, 76, 8]]), dye: 'bone', lines: [{ d: 'M-8,64L14,62', w: 1.8 }, { d: 'M-8,70L14,68', w: 1.8 }] },
  {
    d: loop('-12,70! 14,70! 22,76 34,76 46,66! 50,78 40,88! 12,90 -14,89! -17,78'),
    dye: 'walnut',
    lines: [{ d: curve('12,71 16,80 28,82'), w: 1.8 }],
    rows: [{ d: curve('-10,84 10,85 30,83'), gap: 6.5, r: 1.1 }],
  },
  {
    d: loop('-24,-20! 22,-20! 31,10 30,40 18,60! 2,64 -13,61! -30,42 -31,10'),
    dye: 'indigo',
    lines: [{ d: curve('-10,56 -14,34 -10,12'), w: 2 }, { d: curve('6,59 8,38 4,22'), w: 2 }, { d: curve('19,50 23,32 21,18'), w: 1.8 }],
    rows: [{ d: curve('-24,44 -27,22 -25,2'), gap: 8, r: [1.3, 2.2, 1.3], shape: 'diamond' }],
  },
]

const upper: Sheet[] = [
  { d: limb([[0, -2, 17], [-2, 20, 18], [0, 44, 15]]), dye: 'bone', lines: [{ d: curve('-14,14 -6,20 0,30'), w: 1.8 }, { d: curve('12,26 4,32 2,40'), w: 1.8 }], rows: [{ d: curve('-12,2 -1,8 11,2'), gap: 7, r: 1.7 }, { d: curve('-13,9 -1,16 12,9'), gap: 8, r: 2, shape: 'diamond' }] },
  { d: loop('-18,38! -8,42 8,42 17,37! 19,48 16,58! 6,62 -8,62 -17,58! -20,48'), dye: ['#fff6df', '#f2d49c'], lines: [{ d: curve('-18,48 0,53 18,47'), w: 1.8 }] },
]
const fore: Sheet = {
  d: limb([[0, -4, 12], [1, 14, 13], [1, 30, 10.5], [0, 46, 8.5]]),
  dye: skin,
  lines: [curve('-7,12 -4,17'), curve('-6,22 -3,27'), curve('4,8 6,13'), curve('5,20 7,24')].map((d) => ({ d, w: 1.5 })),
}

const chain = (length: number): Sheet => ({ d: limb([[0, 0, 1.5], [0, length, 1.5]]), dye: 'saffron', ink: 1.6 })
const lamps: Part[] = ([
  [[-36, 6], 0.86, [
    chain(8),
    { d: loop('-4,6! 4,6! 5,10 14,18 14,30 6,38! -6,38! -14,30 -14,18 -5,10'), dye: 'rose', ink: 3, rows: [{ d: 'M-9,24L9,24', gap: 6, r: 2.2 }], lines: [{ d: 'M-13,17L13,17', w: 1.6 }, { d: 'M-13,31L13,31', w: 1.6 }] },
  ]],
  [[-6, 13], 0.8, [
    chain(17),
    { d: loop('-5,15! 5,15! 6,19 12,25 12,33 5,43! 2,51! -2,51! -5,43! -12,33 -12,25 -6,19'), dye: 'leaf', ink: 3, rows: [{ d: 'M-7,29L7,29', gap: 7, r: 2.4, shape: 'diamond' }], lines: [{ d: 'M-11,22L11,22', w: 1.6 }, { d: 'M-10,37L10,37', w: 1.6 }] },
  ]],
  [[24, 12], 0.88, [
    chain(9),
    { d: loop('-5,8! 5,8! 13,20! 8,34! -8,34! -13,20!'), dye: 'saffron', ink: 3, holes: [{ x: 0, y: 21, r: 4.4, shape: 'star' }], lines: [{ d: 'M-9,30L9,30', w: 1.4 }] },
  ]],
] as [[number, number], number, Sheet[]][]).map(([at, loose, art], i) => ({ id: `beltlamp${i}`, on: 'body', at, art, hang: true, loose }))

const rifat: FigureDef = {
  id: 'rifat',
  name: 'Rıfat',
  tall: 335,
  parts: [
    ...armParts({ side: 'B', at: [14, -116], upper, fore, elbow: 50, wrist: 44, skin, hand: 0.56 }),
    { id: 'legB', at: [18, -90], art: leg },
    { id: 'legA', at: [-14, -90], art: leg },
    { id: 'body', at: [0, -92], art: torso },
    ...lamps,
    ...eyeParts(eye),
    { id: 'jaw', on: 'head', at: [0, -14], art: jaw },
    { id: 'head', on: 'body', at: [8, -130], art: head },
    { id: 'whiskB', on: 'head', at: [45, -11], art: back, loose: 0.7 },
    { id: 'whiskF', on: 'head', at: [45, -11], art: front, loose: 0.7 },
    { id: 'hat', on: 'head', at: [-6, -106], art: cap },
    { id: 'brow', on: 'head', at: [16, -80], art: { ...whisker(loop('-24,6! -14,-7 6,-11 24,-5 30,3! 12,3 -6,4'), []), rows: [{ d: curve('-12,0 4,-4 20,-2'), gap: 7, r: 1.7, shape: 'slit', turn: 20 }] } },
    ...armParts({ side: 'A', at: [-10, -112], upper, fore, elbow: 50, wrist: 44, skin, hand: 0.56 }),
  ],
  moods: {
    curious: { turn: { whiskF: -8, whiskB: -4, armA: -22, foreA: -78, handA: 4, armB: -46, foreB: -54 }, show: { handB: 'open' } },
    tempted: { turn: { stand: 3, body: 8, whiskF: -24, whiskB: 10, armA: -10, foreA: -112, handA: -14, armB: -40, foreB: -98, handB: -4 }, show: { handA: 'rub', handB: 'rub', jaw: 'grin' } },
    offended: { turn: { whiskF: 24, whiskB: -20, armA: 46, foreA: -138, handA: -22, armB: -34, foreB: -66, handB: 6 }, show: { handA: 'heart', handB: 'stop', jaw: 'flat' } },
    shocked: { turn: { whiskF: -20, whiskB: 16, armA: -8, foreA: -98, handA: -14, armB: -142, foreB: -22 } },
    leaving: { turn: { whiskF: 12, whiskB: -10, armA: 18, foreA: -26, armB: -74, foreB: -60 }, show: { handB: 'away' } },
    delighted: { turn: { whiskF: -28, whiskB: 13, jaw: 14, armA: -54, foreA: -40, handA: -10, armB: -138, foreB: -14 }, move: { whiskF: [0, -5], whiskB: [0, -5] }, show: { handA: 'open', handB: 'spread' } },
  },
}

export const figures: FigureDef[] = [rifat]
