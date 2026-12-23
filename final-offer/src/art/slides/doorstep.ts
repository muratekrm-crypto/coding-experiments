import { glue } from '../art.ts'
import { sleeve } from '../hands.ts'
import { curve, limb, loop, oval } from '../path.ts'
import type { Dye, Sheet, SlideDef } from '../types.ts'

const silver: Dye = ['#fdfcff', '#c9cfe6']
const brass: Dye = 'saffron'

/** Other air than the lamp gives; unlike a lamp it leaves the colour of the hands alone. */
const sky = (top: string, bottom: string): Sheet => ({ d: loop('-120,-120! 120,-120! 120,120! -120,120!'), dye: [top, bottom], ink: 0, edge: 0 })

/** A stroke of movement, thin at both ends. */
const stroke = (points: [number, number, number][], dye: Dye = 'saffron'): Sheet => ({ d: limb(points), dye, ink: 2.2 })

// ---- I Am Holding the Door: a hand keeps the heavy door open, and the draught reads the price

const heavyDoor: Sheet[] = [
  { d: loop('0,-86! 14,-82! 14,120! 0,120!'), dye: 'indigo', lines: [{ d: 'M7,-58L7,-40M8,40L8,84', w: 1.6 }] },
  {
    d: loop('0,-86! -24,-70 -66,-50 -120,-34! -120,120! 0,120!'),
    dye: 'turquoise',
    lines: [{ d: 'M-30,-66L-30,120', w: 2.2, taper: 'none' }, { d: 'M-62,-51L-62,120', w: 2.2, taper: 'none' }],
    rows: [
      { d: curve('-9,96 -9,-68! -30,-55 -68,-38 -92,-30'), gap: 12, r: 2.8 },
      { d: 'M-46,-28L-46,84', gap: 24, r: 6, shape: ['diamond', 'star'] },
    ],
  },
  { d: loop('-120,-16! -84,-12 -70,-22 -56,-10! -70,2 -84,-6 -120,0!'), dye: 'indigo', ink: 3.2, holes: [{ x: -71, y: -10, r: 2.6 }] },
]
const ring: Sheet[] = [
  { d: `${oval(0, 15, 18)}${oval(0, 15, 11)}`, dye: brass, ink: 3.2 },
  { d: oval(0, 0, 9), dye: brass, ink: 3.2, holes: [{ x: 0, y: 0, r: 2.8, shape: 'star' }] },
]
/** On its string, flat in the wind; what it says has just gone up. */
const draughtTag: Sheet[] = [
  { d: limb([[0, 0, 1.6], [14, 6, 1.6], [34, 2, 1.6]]), dye: 'madder', ink: 1.8 },
  {
    d: loop('28,2! 42,-14 96,-20! 101,8 94,24! 44,20!'), dye: brass, holes: [{ x: 41, y: 3, r: 3.6 }],
    lines: [
      { d: curve('52,8 55,-4 60,8 64,-4'), w: 2.4 }, { d: 'M50,3L68,1', w: 3.4, colour: '#c2203f' },
      { d: curve('74,13 77,-9 83,13 88,-10'), w: 3.4 },
    ],
  },
]
const gust = (size: number): Sheet => ({
  d: limb([[0, 0, 0.8], [30 * size, -5, 2.2], [64 * size, 1, 2.8], [84 * size, -12 * size, 2.6], [68 * size, -21 * size, 2.2], [61 * size, -11 * size, 1]]),
  dye: silver, ink: 2,
})
const leaf: Sheet = { d: loop('-14,2! -4,-8 8,-7 15,0! 6,8 -5,8'), dye: 'leaf', ink: 2.6, lines: [{ d: curve('-20,5 -6,1 9,0'), w: 1.8 }] }

// ---- Halfway Back: seen from above, slippers on the runner and a line that has been moved

const runner: Sheet = {
  d: loop('-66,-110! 66,-110! 66,110! -66,110!'),
  dye: 'madder',
  patches: [{ d: loop('-48,-120! 48,-120! 48,120! -48,120!'), dye: ['#e2503f', '#a81f3c'] }],
  rows: [
    { d: 'M-57,-104L-57,104', gap: 13, r: 3, shape: 'diamond' },
    { d: 'M57,-104L57,104', gap: 13, r: 3, shape: 'diamond' },
  ],
}
const soleFromAbove = (side: 1 | -1): Sheet[] => {
  const x = (v: number) => v * side
  return [
    { d: loop(`${x(-13)},-40 ${x(2)},-48 ${x(16)},-38 ${x(18)},-12 ${x(23)},14 ${x(12)},36 ${x(2)},48! ${x(-10)},34 ${x(-18)},12 ${x(-14)},-12`), dye: 'leaf', rows: [{ d: curve(`${x(-9)},14 ${x(3)},8 ${x(16)},15`), gap: 7, r: 2.2, shape: 'drop' }, { d: curve(`${x(-7)},25 ${x(3)},21 ${x(13)},25`), gap: 7, r: 1.8 }] },
    { d: loop(`${x(-8)},-34 ${x(2)},-41 ${x(11)},-34 ${x(12)},-12 ${x(13)},2! ${x(2)},-3 ${x(-10)},2! ${x(-9)},-14`), dye: 'bone', ink: 2.8 },
    { d: oval(x(2), 47, 6), dye: brass, ink: 2.8 },
  ]
}
const freshLine: Sheet = { d: limb([[-64, 1, 3.6], [-34, -2, 5], [-6, 2, 4.4], [19, 0, 3.4]]), dye: 'steam', ink: 2.2, edge: 0.2 }
const rubbedLine: Sheet[] = [[-58, 0, 12], [-36, 3, 8], [-18, -1, 14], [10, 2, 7], [28, -1, 12], [50, 2, 7]].map(([x, y, w]): Sheet => ({ d: limb([[x!, y!, 1.6], [x! + w!, y! - 1, 2]]), dye: ['#f7d9cf', '#e9c0ba'], ink: 0, edge: 0 }))

// ---- Slam the Counter: one fist, and everything on the counter is in the air

const struckCounter: Sheet[] = [{
  d: loop('-120,6! -20,0! 0,8! 22,0! 120,4! 120,60! -120,60!'),
  dye: 'walnut',
  lines: [{ d: 'M0,9L-6,22L4,29L-2,42', w: 3, taper: 'end' }, { d: 'M-4,23L-18,31', w: 2.2, taper: 'end' }, { d: 'M4,29L17,35', w: 2.2, taper: 'end' }],
  rows: [{ d: 'M-96,22L-30,20', gap: 14, r: 3.2, shape: 'diamond' }, { d: 'M30,20L96,20', gap: 14, r: 3.2, shape: 'diamond' }],
}]
/** Closed for business: seen from the side of the palm, the thumb on top and the little finger about to land. */
const pounding: Sheet[] = glue(
  sleeve('skin2', 'madder'),
  { d: loop('0,-14 14,-24 34,-29 54,-25 62,-10 61,12 54,28 34,33 14,27 0,14'), dye: 'skin2', span: [-52, 48], lines: [{ d: curve('8,14 18,6 22,-8'), w: 2 }, { d: curve('6,-12 14,-18 22,-19'), w: 1.8 }] },
  ...([[-15, 30, 65], [-1, 27, 69], [13, 27, 67], [25.5, 30, 61]] as const).map(([y, from, to], i): Sheet => ({
    d: limb([[from, y + 1, 7], [(from + to) / 2, y - 1, 8], [to - 7, y, 8 - i * 0.3]]), dye: 'skin2', span: [-52, 48], ink: 3.4,
    patches: [{ d: oval(from, y + 1, 4.4, 3.4), dye: 'steam', ink: 1.3 }],
    lines: [{ d: curve(`${to - 14},${y - 6} ${to - 11},${y} ${to - 14},${y + 5}`), w: 1.6 }],
  })),
  { d: limb([[6, -8, 9], [22, -22, 10], [40, -20, 9], [54, -8, 7.4]], 'flat'), dye: 'skin2', span: [-52, 48], ink: 3.6, melt: [[7, -8, 14]], patches: [{ d: oval(54, -8, 5, 4), dye: 'steam', ink: 1.3 }], lines: [{ d: curve('36,-28 38,-21 35,-14'), w: 1.6 }] },
)
const splash: Sheet[] = [
  { d: loop('0,0! -4,-14 -16,-24 -12,-30 0,-22 4,-34 11,-32 10,-18 22,-22 22,-14 12,-4!'), dye: 'tea', ink: 2.4 },
  { d: loop('-20,-40 -26,-34 -20,-29 -15,-34'), dye: 'tea', ink: 2.2 },
  { d: loop('16,-46 11,-39 17,-35 21,-40'), dye: 'tea', ink: 2.2 },
]
const bang: Sheet[] = [
  stroke([[-40, -2, 1], [-54, -10, 3.4], [-70, -16, 1]]), stroke([[40, -2, 1], [54, -10, 3.4], [70, -16, 1]]),
]

// ---- Run After Them: only the legs; between them, far away, the one who is leaving

const legsRunning: Sheet[] = [
  // far leg, pushing off behind
  { d: limb([[-52, 32, 11], [-70, 44, 10]]), dye: 'bone', lines: [{ d: 'M-55,43L-46,28', w: 1.8 }, { d: 'M-62,48L-53,33', w: 1.8 }] },
  { d: loop('-62,30! -80,38 -88,56 -98,84 -100,96 -86,96! -72,84 -60,66 -56,52!'), dye: 'walnut', rows: [{ d: curve('-80,48 -88,66 -92,84'), gap: 7.4, r: 1.6 }] },
  { d: loop('-34,-110! 34,-110! 30,-66 6,-34 -10,-6 -30,28 -44,46! -56,38 -66,20! -64,-10 -56,-44'), dye: ['#3f49a8', '#232463'], lines: [{ d: curve('-56,26 -46,2 -34,-18'), w: 2.2 }, { d: curve('-46,34 -34,14 -22,-6'), w: 2 }] },
  // near leg, reaching out in front
  { d: limb([[62, 24, 11], [76, 48, 10]]), dye: 'bone', lines: [{ d: 'M58,37L78,28', w: 1.8 }, { d: 'M63,46L84,37', w: 1.8 }] },
  { d: loop('64,50! 78,58 90,50! 104,52 118,40! 122,54 112,68 88,74 66,78! 58,64'), dye: 'walnut', rows: [{ d: curve('68,70 88,66 106,58'), gap: 7.4, r: 1.6 }], lines: [{ d: curve('88,52 92,60 100,60'), w: 1.8 }] },
  {
    d: loop('-40,-110! 40,-110! 62,-74 78,-34 82,4 80,26! 64,38 46,36! 30,14 10,-16 -10,-36 -30,-62'),
    dye: 'indigo',
    patches: [{ d: loop('28,-52! 56,-60! 62,-30! 36,-22!'), dye: 'rose' }],
    lines: [{ d: curve('54,32 48,10 36,-8'), w: 2.2 }, { d: curve('70,26 68,6 60,-12'), w: 2 }, { d: curve('-12,-44 8,-52 20,-70'), w: 2.2 }],
    rows: [{ d: 'M31,-48L54,-55L58,-34L39,-28Z', gap: 8, r: 1.6 }],
  },
]
const road: Sheet[] = [
  sky('#dff6ef', '#8fd8d0'),
  { d: loop('-120,20! -84,20! -84,4 -72,-8 -60,4 -60,20! -42,20! -42,34! 30,34! 30,14! 62,14! 62,-2! 92,-2! 92,18! 120,18! 120,90! -120,90!'), dye: ['#ffd9a8', '#f0a873'], ink: 2, edge: 0.3, holes: [[-72, 14], [-70, 40], [46, 30], [78, 16], [78, 42]].map(([x, y]) => ({ x: x!, y: y!, r: 5, shape: 'slit' as const })) },
  {
    d: loop('-120,78! -60,75 0,78 60,75 120,78! 120,120! -120,120!'), dye: ['#c9793f', '#7a3b2a'],
    lines: [{ d: curve('-90,88 -76,82 -62,88'), w: 1.8 }, { d: curve('-30,88 -14,82 2,88'), w: 1.8 }, { d: curve('34,88 50,82 66,88'), w: 1.8 }],
  },
]

// ---- Long Goodbye: a handkerchief, waved from one metre away

const handkerchief: Sheet = {
  d: loop('-2,4! 14,-26 34,-34 58,-58! 72,-40 94,-34 118,-40! 112,-14 122,6 114,30! 92,24 74,38 52,34! 34,18 16,16'),
  dye: 'bone',
  lines: [{ d: curve('8,2 34,-6 52,-28'), w: 2 }, { d: curve('10,6 44,4 78,-6'), w: 2 }, { d: curve('16,11 42,14 66,24'), w: 1.8 }],
  rows: [{ d: curve('60,-48 74,-31 94,-26 109,-31'), gap: 8, r: 2.4, shape: 'drop' }, { d: curve('110,-30 104,-12 113,6 107,21'), gap: 8, r: 2.4, shape: 'drop' }, { d: curve('106,20 91,15 74,28 56,26'), gap: 8, r: 2.4, shape: 'drop' }],
}

// ---- I Will Remember You: a string round the finger, and on the string a cameo

const bow: Sheet[] = [
  { d: limb([[2, 4, 3.6], [26, 22, 3], [58, -2, 2.4], [88, -30, 2.2], [94, -20, 2.2]]), dye: 'madder', ink: 2.8 },
  { d: limb([[-2, 4, 4], [-12, 16, 3.8], [-10, 30, 3], [-18, 40, 2.4]]), dye: 'madder', ink: 2.8 },
  { d: `${loop('0,0! -14,-20 -36,-24 -44,-8 -30,8')}${loop('-14,-3! -22,-12 -33,-13 -34,-6 -26,0')}`, dye: 'madder', ink: 3.4 },
  { d: `${loop('0,0! 14,-20 36,-24 44,-8 30,8')}${loop('14,-3! 22,-12 33,-13 34,-6 26,0')}`, dye: 'madder', ink: 3.4 },
  { d: loop('-9,-8 9,-8 10,8 -9,9'), dye: 'madder', ink: 3.2, holes: [{ x: 0, y: 0, r: 2.4, shape: 'drop' }] },
]
const stringRound: Sheet = { d: limb([[-13, 0, 4.4], [0, 3, 4.6], [13, -1, 4.4]]), dye: 'madder', ink: 2.8 }
const cameo: Sheet[] = [
  { d: `${oval(0, -47, 9)}${oval(0, -47, 4)}`, dye: brass, ink: 2.6 },
  { d: oval(0, 0, 36, 43), dye: brass, rows: [{ d: oval(0, 0, 30, 37), gap: 10, r: 2.2 }] },
  { d: oval(0, 0, 24, 31), dye: 'steam', ink: 2.8, edge: 0.4 },
  {
    d: loop('-16,27! -14,16 -8,10 -8,3! -14,1 -18,-8 -14,-18 -4,-24 6,-21 9,-13 9,-9! 14,-4 23,1! 13,3 11,5! 13,8 9,11 3,12! 4,18 12,22 15,26! 0,31'),
    dye: 'ink', ink: 1.4,
  },
  { d: limb([[-22, -24, 1], [-4, -14, 1]]), dye: 'ink', ink: 1 },
  { d: oval(-21, -23, 3), dye: 'ink', ink: 1 },
]

// ---- The Whole Street Heard: every window across the street has somebody in it

const pane = (x: number, y: number, w: number, h: number) => loop(`${x - w},${y + h}! ${x - w},${y - h * 0.5} ${x},${y - h}! ${x + w},${y - h * 0.5} ${x + w},${y + h}!`)
const housesOpposite: Sheet = {
  d: loop('-120,-110! 120,-110! 120,110! -120,110!'),
  dye: ['#5a49b4', '#30246e'],
  cuts: [pane(-46, -30, 34, 36), pane(46, -32, 34, 36), pane(-50, 50, 32, 34), pane(46, 48, 36, 34)],
  rows: [{ d: 'M1,-84L1,92', gap: 16, r: 2.6, shape: ['diamond', 'round'] }],
}
const sill = (x: number, y: number, w: number): Sheet => ({ d: loop(`${x - w},${y}! ${x + w},${y}! ${x + w - 4},${y + 10}! ${x - w + 4},${y + 10}!`), dye: brass, ink: 3, rows: [{ d: `M${x - w + 9},${y + 5}L${x + w - 9},${y + 5}`, gap: 9, r: 1.5 }] })
/** A big round eye that has nothing better to look at. */
const eye = (x: number, y: number, toward: number): Sheet[] => [
  { d: oval(x, y, 7.4, 8), dye: 'steam', ink: 2.4, edge: 0 },
  { d: oval(x + toward * 3, y + 2.4, 3.4), dye: 'ink', ink: 0, edge: 0 },
]
const curlers: Sheet[] = [
  { d: loop('-20,34! -18,18 -6,12 12,14 20,34!'), dye: 'rose', ink: 3 },
  { d: loop('-16,-6 -8,-22 10,-20 14,-8 26,-2 24,5 14,6! 13,16 0,20 -12,12'), dye: 'skin1', ink: 3, patches: [{ d: oval(6, 7, 4), dye: 'rose', ink: 0 }], lines: [{ d: curve('8,13 12,13 15,10'), w: 1.8 }, { d: curve('0,-17 6,-20 12,-17'), w: 2.4 }] },
  { d: loop('-9,-6 -3,-8 0,-2 -3,6 -8,8 -12,2'), dye: 'skin1', ink: 2.4, lines: [{ d: curve('-8,-2 -4,-2 -5,3'), w: 1.4 }] },
  ...eye(8, -5, 1),
  ...[[-18, -4], [-19, -16], [-10, -26], [3, -28], [14, -23]].map(([x, y]): Sheet => ({ d: oval(x!, y!, 7), dye: 'turquoise', ink: 2.6, holes: [{ x: x!, y: y!, r: 2 }] })),
]
const earTrumpet: Sheet[] = [
  { d: loop('20,34! 18,20 6,14 -10,16 -18,34!'), dye: 'leaf', ink: 3 },
  { d: loop('16,-8 8,-22 -8,-20 -13,-9 -25,0 -23,7 -13,7! -12,17 0,20 13,12'), dye: 'skin4', ink: 3, patches: [{ d: oval(5, 5, 4), dye: 'rose', ink: 0 }] },
  { d: loop('-27,6 -14,4! -4,8 4,14 -6,16 -14,12 -22,14'), dye: 'steam', ink: 2.4 },
  ...eye(-4, -6, -1),
  { d: limb([[-14, -16, 1.6], [-6, -20, 2.6], [3, -17, 1.8]]), dye: 'steam', ink: 2 },
  { d: loop('18,-10! 14,-26 0,-32 -12,-24! 0,-20'), dye: 'madder', ink: 3, rows: [{ d: curve('-4,-25 6,-24 13,-17'), gap: 6, r: 1.4 }] },
  { d: loop('8,0! 24,-10 34,-30! 46,-22 54,-10! 34,-2 12,7!'), dye: brass, ink: 3, rows: [{ d: curve('35,-26 44,-20 50,-11'), gap: 6, r: 1.5 }] },
]
const cat: Sheet[] = [
  { d: limb([[-18, 24, 6], [-30, 8, 5], [-24, -10, 4.4], [-32, -20, 3]]), dye: 'copper', ink: 3 },
  { d: loop('-22,32! -20,8 -4,-2 14,4 20,32!'), dye: 'copper', ink: 3, lines: [{ d: curve('-14,8 -8,13 -9,20'), w: 2 }, { d: curve('-4,3 0,9 -1,15'), w: 2 }] },
  { d: loop('-8,-24! 0,-18 12,-18 21,-25! 24,-8 18,5 4,7 -8,0'), dye: 'copper', ink: 3, lines: [{ d: curve('17,-1 26,-2 32,-5'), w: 1.4 }, { d: curve('16,2 24,3 31,2'), w: 1.4 }] },
  ...[1, 14].flatMap((x) => [{ d: oval(x, -8, 5.4, 6), dye: 'steam', ink: 2, edge: 0 }, { d: oval(x + 1, -6, 1.7, 4), dye: 'ink', ink: 0, edge: 0 }] satisfies Sheet[]),
]
const spyglass: Sheet[] = [
  { d: loop('22,34! 20,18 8,14 -10,14 -20,34!'), dye: 'madder', ink: 3 },
  { d: loop('17,-4 10,-22 -8,-22 -14,-8 -22,0 -14,5! -12,16 0,20 14,12'), dye: 'skin3', ink: 3, patches: [{ d: oval(-3, 7, 4), dye: 'rose', ink: 0 }], lines: [{ d: curve('-13,11 -8,14 -4,13'), w: 1.8 }, { d: curve('-12,-16 -6,-20 0,-19'), w: 2.4 }] },
  { d: loop('20,16! 24,-8 14,-28 -6,-28 -14,-14! 2,-16 10,-6 12,10!'), dye: 'violet', ink: 3, rows: [{ d: curve('-6,-22 8,-21 17,-8 18,8'), gap: 7, r: 1.7 }] },
  { d: loop('-8,-12! -34,-14! -34,2! -8,-1!'), dye: brass, ink: 3, lines: [{ d: 'M-19,-13L-19,0', w: 2 }], holes: [{ x: -27, y: -6, r: 2.6 }] },
]

// ---- And Don't Come Back!: the slipper follows

const doorpost: Sheet = { d: loop('-14,-120! 40,-120! 40,120! -14,120!'), dye: 'violet', rows: [{ d: 'M-1,-84L-1,92', gap: 14, r: 4, shape: 'diamond' }] }

export const slides: SlideDef[] = [
  {
    id: 'holding',
    lamp: 'mon',
    scene: [
      { art: sky('#c4deff', '#8fb2f0') },
      { art: gust(0.7), at: [18, -52] },
      { art: gust(0.7), at: [16, 74] },
      { art: leaf, at: [60, 74], turn: -24, size: 0.9 },
      { art: heavyDoor, at: [-6, 0] },
      { art: ring, at: [-24, 34] },
      { art: draughtTag, at: [-14, 46], turn: -10, size: 0.98 },
      { hand: 'hold', at: [84, -26], flip: true, turn: -9, size: 1.16 },
    ],
  },
  {
    id: 'halfway',
    scene: [
      { art: runner },
      { art: soleFromAbove(1), at: [-34, -42], turn: 6, size: 1.06 },
      { art: soleFromAbove(-1), at: [10, -52], turn: -5, size: 1.06 },
      { art: rubbedLine, at: [0, 20] },
      { art: freshLine, at: [0, 47] },
      { hand: 'write', at: [115, 7], flip: true, turn: -4, size: 1.04 },
    ],
  },
  {
    id: 'slam',
    lamp: 'wed',
    scene: [
      { art: struckCounter, at: [4, 58] },
      { art: bang, at: [6, 54] },
      { prop: 'glass', at: [62, 38], turn: 20, size: 0.68 },
      { art: splash, at: [72, -28], turn: 14, size: 0.76 },
      { prop: 'bell', at: [20, -34], turn: -16, size: 0.56 },
      { prop: 'coin', at: [44, 8], turn: 20, size: 0.3 },
      { art: pounding, at: [-62, -6], turn: 24, size: 1.36 },
    ],
  },
  {
    id: 'run',
    lamp: 'mon',
    scene: [
      { art: road },
      { bust: 'looker', mood: 'leaving', at: [0, 34], size: 0.23 },
      { art: legsRunning, at: [-4, -1], size: 0.92 },
    ],
  },
  {
    id: 'goodbye',
    lamp: 'wed',
    scene: [
      { bust: 'looker', mood: 'offended', at: [62, 52], size: 0.78, flip: true },
      { art: handkerchief, at: [-62, -18], size: 0.98 },
      { hand: 'pinch', at: [-84, 66], turn: -72, size: 1 },
    ],
  },
  {
    id: 'remember',
    scene: [
      { hand: 'point', at: [-42, 88], turn: -86, size: 1.36 },
      { art: stringRound, at: [-58, 0] },
      { art: cameo, at: [44, 30] },
      { art: bow, at: [-50, 0] },
    ],
  },
  {
    id: 'street',
    scene: [
      { art: sky('#fff3c4', '#ffb93f') },
      { art: housesOpposite },
      { art: curlers, at: [-44, -33], size: 1.28 },
      { hand: 'cover', at: [-75, 2], turn: -64, size: 0.42, sleeve: 'none', skin: 'skin1' },
      { art: spyglass, at: [52, -37], size: 1.26 },
      { art: [sill(-46, 4, 38), sill(48, -2, 38)] },
      { art: cat, at: [-50, 46], size: 1.26 },
      { art: earTrumpet, at: [36, 45], size: 1.24 },
      { art: [sill(-50, 82, 36), sill(46, 78, 40)] },
    ],
  },
  {
    id: 'out',
    lamp: 'mon',
    scene: [
      { art: sky('#8fdcd8', '#d9f5ea') },
      { bust: 'napper', mood: 'shocked', pose: { turn: { tipA: -20, tipB: 10, tipC: 20 } }, at: [-61, 28], size: 0.33, flip: true },
      { art: [stroke([[36, -52, 1], [56, -44, 3.4], [74, -30, 1]]), stroke([[30, 4, 1], [46, 14, 3], [60, 28, 1]])] },
      { prop: 'slipper', at: [9, -21], turn: 26, flip: true, size: 0.92 },
      { art: doorpost, at: [92, 0] },
      { hand: 'spread', at: [104, 66], flip: true, turn: 38, size: 0.84 },
    ],
  },
]
