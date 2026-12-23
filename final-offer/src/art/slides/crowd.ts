import { placed } from '../art.ts'
import { curve, limb, loop, oval } from '../path.ts'
import type { Dye, Placed, Pose, Sheet, SlideDef, SlideItem } from '../types.ts'

const brass: Dye = 'saffron'

/** Other air than the lamp gives; unlike a lamp it leaves the colour of the skin alone. */
const air = (top: string, bottom: string): Sheet => ({ d: loop('-120,-120! 120,-120! 120,120! -120,120!'), dye: [top, bottom], ink: 0, edge: 0 })
const stroke = (points: [number, number, number][], dye: Dye = brass): Sheet => ({ d: limb(points), dye, ink: 2.2 })

// ---- faces in the crowd: people we know, only from the neck up

const arms = ['armA', 'foreA', 'handA', 'armB', 'foreB', 'handB']
const below: Record<string, string[]> = {
  rifat: [...arms, 'body', 'legA', 'legB', 'beltlamp0', 'beltlamp1', 'beltlamp2'],
  half: [...arms, 'body', 'legA', 'legB', 'coin', 'stick'],
  gambler: [...arms, 'body', 'legA', 'legB', 'coin'],
  contra: [...arms, 'body', 'legA', 'legB'],
  critic: [...arms, 'legA', 'legB', 'card', 'glass', 'white2', 'pupil2', 'under2', 'lid2', 'brow2'],
  looker: [...arms, 'body', 'legA', 'legB', 'footA', 'footB', 'bag', 'neck'],
  phone: [...arms, 'body', 'legA', 'legB', 'phone', 'voice', 'list', 'tie', ...[0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => `cord${i}`)],
  kid: [...arms, 'body', 'legA', 'legB', 'footA', 'footB', 'coin'],
  napper: [...arms, 'body', 'legA', 'legB', 'footA', 'footB', 'pillow'],
}
type Who = keyof typeof below
const face = (bust: Who, mood: 'curious' | 'tempted' | 'offended' | 'shocked' | 'delighted', where: Placed, pose?: Pose): SlideItem =>
  ({ bust, mood, hide: below[bust]!, ...where, ...(pose && { pose }) })

// ---- Speak Up, I Can't Hear You: no wonder

const chick = (dye: Dye): Sheet[] => [
  { d: loop('-13,16! -16,0 -8,-15 6,-16 14,-4 13,16!'), dye, ink: 3, lines: [{ d: curve('-6,-14 -9,-22 -14,-23'), w: 2 }, { d: curve('-2,-15 -2,-24 -5,-28'), w: 2 }] },
  { d: loop('8,-10! 22,-20 26,-12! 14,-3!'), dye: 'madder', ink: 2.4 },
  { d: loop('10,-2! 24,-2 22,6! 9,6!'), dye: 'madder', ink: 2.4 },
  { d: oval(2, -5, 4.6), dye: 'steam', ink: 2, edge: 0 }, { d: oval(3.4, -5, 2), dye: 'ink', ink: 0, edge: 0 },
]
const twigs: Sheet[] = ([
  [[-34, 4], [0, 12], [36, 2]], [[-38, 12], [0, 6], [38, 14]], [[-30, 18], [4, 14], [42, 8]], [[-42, 6], [-8, 18], [32, 20]],
] as [number, number][][]).map((line) => ({ d: limb(line.map(([x, y]) => [x, y, 3])), dye: 'walnut', ink: 2.4 }))

// ---- Somebody Offered More!: every hand a little higher than the last

const paw: Sheet[] = [
  { d: limb([[0, 120, 24], [2, 50, 19], [0, 8, 19]], 'flat'), dye: 'copper', lines: [{ d: curve('-18,60 -6,66 4,62'), w: 2.4 }, { d: curve('-18,78 -6,84 4,80'), w: 2.4 }] },
  ...[[-15, -6], [0, -13], [15, -7]].map(([x, y]): Sheet => ({ d: oval(x!, y!, 9, 11), dye: 'copper', ink: 3 })),
]
const fish: Sheet[] = [
  { d: loop('-20,0! -36,-14 -40,-10! -34,0 -40,11! -36,14'), dye: 'madder', ink: 3 },
  { d: loop('-24,0! -6,-15 18,-14 36,0! 18,13 -6,13'), dye: 'turquoise', ink: 3.2, rows: [{ d: curve('-6,-10 -2,0 -6,9'), gap: 6.6, r: 2, shape: 'moon' }, { d: curve('5,-11 9,0 5,10'), gap: 6.6, r: 2, shape: 'moon' }], lines: [{ d: curve('17,-11 13,0 17,10'), w: 2 }] },
  { d: oval(24, -4, 3.6), dye: 'steam', ink: 1.8, edge: 0 }, { d: oval(24.6, -4, 1.6), dye: 'ink', ink: 0, edge: 0 },
]
const banknote: Sheet[] = [
  { d: loop('-34,-18! 0,-22 34,-17! 36,16! 0,12 -33,17!'), dye: 'leaf', lines: [{ d: loop('-28,-12! 0,-16 28,-11! 29,10! 0,7 -27,11!'), w: 1.6, taper: 'none' }], holes: [{ x: 0, y: -4, r: 7, shape: 'star' }], rows: [{ d: 'M-20,-3L-14,-3', gap: 6, r: 2 }, { d: 'M14,-3L20,-3', gap: 6, r: 2 }] },
]

// ---- No Pushing, Please: all of them, held up by a thread

const cordLine: [number, number][] = [[14, -120], [34, -72], [52, -28], [46, 0], [60, 32], [50, 62], [58, 84]]
const cord: Sheet = {
  d: limb(cordLine.map(([x, y]) => [x, y, 5.4])), dye: 'madder', ink: 3.2,
  rows: [{ d: curve(cordLine.map((p) => p.join(',')).join(' ')), gap: 9, r: 3, shape: 'slit', turn: 30 }],
}
const snail: Sheet[] = [
  { d: loop('-34,0! -20,-8 0,-8 16,-12 22,-26 32,-26 34,-14 28,-2 18,0!'), dye: 'leaf', ink: 3.2 },
  ...[24, 32].map((x): Sheet => ({ d: limb([[x, -22, 1.4], [x + 3, -34, 1.4], [x + 5, -39, 2.8]]), dye: 'leaf', ink: 2 })),
  { d: loop('-24,-8 -26,-26 -10,-38 10,-32 14,-16 6,-6!  -14,-5!'), dye: 'violet', ink: 3.4, lines: [{ d: curve('12,-14 4,-30 -12,-30 -18,-18 -8,-11 1,-17 -4,-23 -9,-20'), w: 2.2 }] },
]

// ---- Free Samples: the carpet pays for them

const bitten = [[-46, -52], [-6, -52], [-46, -14], [-46, 24], [-6, 24]] as const
const square = (x: number, y: number, r = 13): string => loop(`${x - r},${y - r + 1}! ${x + r - 1},${y - r}! ${x + r},${y + r}! ${x - r + 1},${y + r - 1}!`)
const carpet: Sheet = {
  d: loop('-82,-120! 54,-120! 56,-40 54,74! -82,76! -84,-20'),
  dye: 'madder',
  cuts: bitten.map(([x, y]) => square(x, y)),
  patches: [{ d: `${loop('-74,-130! 46,-130! 46,66! -74,66!')}${loop('-66,-130! 38,-130! 38,57! -66,57!')}`, dye: 'turquoise', ink: 2 }],
  rows: [{ d: 'M-26,-88L-26,50', gap: 19, r: 4.4, shape: ['diamond', 'round'] }, { d: 'M-60,-33L32,-33', gap: 13, r: 2.4 }, { d: 'M-60,5L32,5', gap: 13, r: 2.4 }],
}
const fringe: Sheet[] = Array.from({ length: 11 }, (_, i): Sheet => ({ d: limb([[-76 + i * 12.4, 72, 2], [-77 + i * 12.4, 84, 2.4], [-75 + i * 12.4, 92, 1.6]]), dye: 'bone', ink: 2 }))
const peeper = (x: number, y: number, skin: Dye, toward: number): Sheet[] => [
  { d: oval(x, y, 24), dye: skin, ink: 0 },
  { d: oval(x, y, 9.4, 8.4), dye: 'steam', ink: 2.8, edge: 0 },
  { d: oval(x + toward, y + 1, 4.2), dye: 'ink', ink: 0, edge: 0 },
  { d: limb([[x - 10, y - 12, 1.4], [x, y - 14, 2.6], [x + 10, y - 11, 1.4]]), dye: 'ink', ink: 1 },
]
const sampleOf: Sheet = { d: square(0, 0, 14), dye: 'madder', holes: [{ x: 0, y: 0, r: 7, shape: 'diamond' }], ink: 3.4 }

// ---- The Crowd Says Ooooh: a cloth is lifted, and it is an egg

const burst = Array.from({ length: 32 }, (_, i) => { const a = (i / 32) * 2 * Math.PI, r = i % 2 ? 46 : 62; return `${(Math.cos(a) * r).toFixed(1)},${(Math.sin(a) * r - 26).toFixed(1)}!` }).join(' ')
const dark: Sheet = { d: loop('-120,-120! 120,-120! 120,120! -120,120!'), dye: ['#3c3a92', '#241c5c'], cuts: [loop(burst)], rows: [{ d: oval(0, -26, 74), gap: 14.5, r: [3], shape: ['drop', 'round'] }] }
const egg: Sheet[] = [
  { d: loop('-34,8! -28,-2 0,2 28,-2 34,8! 30,22 0,26 -30,22'), dye: 'madder', rows: [{ d: curve('-24,13 0,17 24,13'), gap: 8, r: 2 }] },
  { d: loop('0,-32 13,-20 17,-4 10,8 -10,8 -17,-4 -13,-20'), dye: 'steam', ink: 3.4, lines: [{ d: curve('-9,-8 -8,-17 -3,-23'), w: 1.8 }] },
]
const veil: Sheet = {
  d: loop('0,0! 16,12 40,20 52,42! 40,40 34,48! 22,38 12,46! 2,34 -12,42! -18,26 -34,30! -22,12'),
  dye: 'rose', lines: [{ d: curve('2,4 12,20 14,36'), w: 2 }, { d: curve('4,4 26,18 36,38'), w: 2 }, { d: curve('-2,6 -8,18 -10,32'), w: 2 }],
}

// ---- An Argument Breaks Out: two noses, and between them the thing it is about

const profile = '-120,-110! -34,-110! -28,-84 -19,-62 -15,-50 -24,-40 -21,-26 -10,-10 -2,0 -6,9 -20,11! -18,19 -10,26 -21,32! -12,38 -17,47 -9,58 -18,71 -36,75! -42,86 -44,110! -120,110!'
const angry = (skin: Dye, on: Sheet[]): Sheet[] => [
  {
    d: loop(profile), dye: skin,
    patches: [{ d: oval(-56, 22, 10), dye: 'rose', ink: 0 }],
    lines: [{ d: curve('-24,8 -30,4 -26,-4'), w: 2 }, { d: curve('-20,32 -34,30 -42,38'), w: 3 }, { d: curve('-24,-52 -20,-45 -24,-40'), w: 2 }],
  },
  { d: loop('-56,-34! -40,-40 -27,-34! -30,-24 -44,-20 -54,-25'), dye: 'steam', ink: 3, edge: 0 },
  { d: oval(-34, -30, 5), dye: 'ink', ink: 0, edge: 0 },
  { d: loop('-66,-52! -42,-50 -20,-36! -26,-32 -44,-39 -64,-42!'), dye: 'ink', ink: 2.4 },
  ...on,
]
const ear = (skin: Dye): Sheet => ({ d: loop('-78,-20 -88,-26 -98,-14 -94,6 -82,12 -76,0'), dye: skin, ink: 3, lines: [{ d: curve('-81,-14 -90,-14 -87,2'), w: 2 }] })
const curls: Sheet = { d: loop('-120,-110! -34,-110! -38,-92 -50,-84 -50,-70 -64,-66 -66,-50 -78,-46 -76,-30 -90,-22 -120,-20!'), dye: 'walnut', ink: 3.4, rows: [{ d: curve('-52,-94 -66,-80 -78,-62 -88,-40'), gap: 10, r: 3, shape: 'moon' }] }
const headscarf: Sheet = { d: loop('-120,-110! -30,-110! -26,-82 -48,-68 -72,-50 -84,-20 -78,20 -84,60 -100,110! -120,110!'), dye: 'madder', ink: 3.4, rows: [{ d: curve('-34,-84 -56,-72 -80,-52 -92,-20 -88,20 -94,60'), gap: 10, r: 2.6, shape: 'drop' }, { d: curve('-60,-88 -84,-68'), gap: 13, r: 3.6, shape: 'star' }] }
/** Only its light and its paint show; the outline is theirs. */
const vase: Sheet = {
  d: loop('-60,-120! 60,-120! 60,120! -60,120!'), dye: ['#ffffff', '#f4fbff'], ink: 0, edge: 0,
  patches: [
    { d: loop('-60,37! 0,42 60,37! 60,56! 0,61 -60,56!'), dye: 'turquoise', ink: 2 },
    { d: loop('-60,82! 60,82! 60,120! -60,120!'), dye: 'turquoise', ink: 2 },
    { d: loop('-60,-51! 0,-46 60,-51! 60,-41! 0,-36 -60,-41!'), dye: 'turquoise', ink: 2 },
  ],
  rows: [{ d: curve('-24,47 0,51 24,47'), gap: 8, r: 2.4, shape: 'diamond' }, { d: 'M-28,71L28,71', gap: 9.4, r: 1 }],
}
const flower = (x: number, y: number, turn: number, dye: Dye): Sheet[] => placed([
  { d: limb([[0, 26, 1.8], [0, 0, 1.8]]), dye: 'leaf', ink: 2 },
  { d: loop('-9,-16! -4,-10 0,-18! 4,-10 9,-16! 11,-2 0,6 -11,-2'), dye, ink: 2.6 },
], { x, y, turn })

// ---- Somebody Faints: fanned with the price that did it

const star: Sheet = { d: loop('0,-10! 3,-3! 10,-2! 4,3! 6,10! 0,6! -6,10! -4,3! -10,-2! -3,-3!'), dye: brass, ink: 2.4 }

// ---- Auction!: the hammer, and a wall of paddles

const paddle = (dye: Dye, bids: number): Sheet[] => [
  { d: limb([[0, 28, 5], [0, 100, 6]]), dye: 'walnut', ink: 3 },
  { d: oval(0, 0, 32), dye, rows: [{ d: oval(0, 0, 26), gap: 8.2, r: 1.6 }], holes: Array.from({ length: bids }, (_, i) => ({ x: (i - (bids - 1) / 2) * 15, y: 0, r: 6.4, shape: 'star' as const })) },
]
const pan: Sheet[] = [
  { d: limb([[0, 28, 5], [0, 100, 6.4]]), dye: 'ink', ink: 3 },
  { d: oval(0, 0, 33), dye: ['#6a5674', '#3d2c48'], lines: [{ d: oval(0, 0, 26), w: 2, taper: 'none' }] },
  { d: loop('-18,-6 -8,-18 6,-14 18,-12 20,4 10,16 -6,12 -16,14 -22,4'), dye: 'steam', ink: 2.4, edge: 0.3 },
  { d: oval(0, -1, 8), dye: brass, ink: 2.4 },
]

export const slides: SlideDef[] = [
  {
    id: 'gather',
    lamp: 'mon',
    scene: [
      { art: air('#e6dbff', '#b9a0f2') },
      face('critic', 'curious', { at: [-84, 60], size: 1 }),
      face('napper', 'curious', { at: [84, 84], size: 0.92, flip: true }, { lid: 1 }),
      { art: [stroke([[-28, -66, 1], [-40, -52, 3], [-46, -34, 1]]), stroke([[-44, -74, 1], [-60, -56, 3.4], [-68, -32, 1]])] },
      { prop: 'handbell', at: [4, -58], turn: 10, size: 0.96 },
      { hand: 'grip', at: [66, -80], turn: -14, flip: true, size: 0.94 },
    ],
  },
  {
    id: 'speak',
    lamp: 'wed',
    scene: [
      face('rifat', 'curious', { at: [74, 30], size: 0.88 }),
      { prop: 'horn', at: [50, -12], turn: 160, size: 0.82 },
      { art: placed(chick('saffron'), { x: -72, y: 4, turn: 16, size: 1.05, flip: true }) },
      { art: placed(chick('turquoise'), { x: -66, y: 34, turn: 0, size: 1.15, flip: true }) },
      { art: placed(twigs, { x: -58, y: 60, turn: 6, size: 0.84 }) },
      { hand: 'grip', at: [16, 60], turn: -98, size: 1.04 },
    ],
  },
  {
    id: 'offer',
    scene: [
      { art: air('#5a3f9c', '#a06fd0') },
      { prop: 'purse', at: [74, -2], size: 0.78, dye: 'turquoise' },
      { hand: 'hold', at: [74, 72], turn: -90, size: 0.84, skin: 'skin1', sleeve: 'leaf' },
      { prop: 'coin', at: [-28, 6], size: 0.66 },
      { hand: 'pinch', at: [-30, 92], turn: -90, size: 0.84, skin: 'skin4', sleeve: 'rose' },
      { art: placed(paw, { x: -76, y: 60, size: 0.84 }) },
      { art: placed(fish, { x: -64, y: 34, turn: -14, size: 0.96 }) },
      { art: banknote, at: [8, -56], turn: -5, size: 1.1 },
      { hand: 'pinch', at: [8, 34], turn: 90, size: 1, sleeve: 'madder', flip: true },
    ],
  },
  {
    id: 'push',
    lamp: 'mon',
    far: [face('half', 'tempted', { at: [-98, -4], size: 0.7 }), face('gambler', 'tempted', { at: [-104, 80], size: 0.76 })],
    scene: [
      { art: air('#def8e6', '#93dcb4') },
      face('phone', 'offended', { at: [-10, 80], size: 0.9 }),
      face('looker', 'curious', { at: [-12, 0], size: 0.76 }),
      { art: cord },
      { hand: 'pinch', at: [148, 24], turn: -4, flip: true, size: 1.06 },
      { art: snail, at: [62, 90], size: 0.84 },
    ],
  },
  {
    id: 'sample',
    lamp: 'mon',
    scene: [
      { art: [...peeper(-6, -52, 'skin4', 2), ...peeper(-46, 24, 'skin1', 3)] },
      { art: fringe },
      { art: carpet },
      { prop: 'scissors', at: [54, -14], turn: 180, size: 0.86 },
      { hand: 'grip', at: [128, -30], turn: 4, flip: true, size: 1 },
      { art: sampleOf, at: [20, 66], turn: 14, size: 1.1 },
      { hand: 'pinch', at: [104, 84], turn: 10, flip: true, size: 0.9 },
    ],
  },
  {
    id: 'ooh',
    scene: [
      { art: dark, at: [0, -14], size: 1.04 },
      { art: egg, at: [0, -26] },
      { art: veil, at: [32, -80], turn: 26, size: 0.86 },
      { hand: 'pinch', at: [100, -66], turn: 8, flip: true, size: 0.8 },
      face('phone', 'shocked', { at: [-78, 72], size: 0.82, turn: -34 }),
      face('contra', 'shocked', { at: [74, 82], size: 0.84, turn: 34, flip: true }),
      face('kid', 'shocked', { at: [-4, 106], size: 0.66, turn: -40 }),
    ],
  },
  {
    id: 'argue',
    lamp: 'mon',
    scene: [
      { art: vase },
      { art: [...flower(-9, -64, -10, 'rose'), ...flower(9, -62, 12, 'saffron'), ...flower(0, -72, 0, 'madder')] },
      { art: angry('skin1', [ear('skin1'), curls]) },
      { art: angry('skin4', [ear('skin4'), headscarf]), flip: true },
    ],
  },
  {
    id: 'faint',
    lamp: 'mon',
    scene: [
      { art: air('#ffe9f2', '#f3a9c6') },
      { bust: 'half', mood: 'shocked', hide: [...arms, 'legA', 'legB', 'coin', 'stick'], at: [52, 58], turn: -84, size: 0.98, pose: { lid: 0.45, pupil: 1.1, look: [1, 0.5] } },
      { prop: 'tag', at: [46, -76], turn: 52, size: 0.72 },
      { hand: 'pinch', at: [122, -66], flip: true, turn: 4, size: 0.9 },
      { art: [stroke([[62, -36, 1], [58, -20, 3], [46, -8, 1]]), stroke([[78, -30, 1], [74, -12, 3], [60, 4, 1]])] },
      { art: star, at: [-72, -6], size: 1.2 }, { art: star, at: [-52, -30] }, { art: star, at: [-84, 22], size: 0.8 },
    ],
  },
  {
    id: 'auction',
    lamp: 'mon',
    scene: [
      { art: air('#2f95a0', '#14566e') },
      { art: placed(paddle('madder', 1), { x: -74, y: 34, turn: -14, size: 0.86 }) },
      { art: placed(pan, { x: 62, y: 50, turn: 14, size: 0.8 }) },
      { art: placed(paddle('bone', 3), { x: 10, y: 48, turn: 4, size: 0.94 }) },
      { art: placed(paddle('leaf', 2), { x: -34, y: 6, turn: -6, size: 0.92 }) },
      { prop: 'gavel', at: [70, -34], turn: 192, size: 0.92 },
      { hand: 'grip', at: [120, -26], flip: true, turn: 8, size: 1 },
    ],
  },
]
