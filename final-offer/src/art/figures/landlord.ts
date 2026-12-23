import { placed } from '../art.ts'
import { eyeCut, eyeParts, type Eye } from '../figure.ts'
import { hand, handNames, type HandName } from '../hands.ts'
import { armParts } from '../limbs.ts'
import { curve, limb, loop, moved, oval } from '../path.ts'
import { box, key } from '../sets/box.ts'
import type { Art, Dye, FigureDef, Part, Pose, Sheet } from '../types.ts'

type Spot = readonly [x: number, y: number]

const skin: Dye = 'skin1'
const rosy: Dye = ['#f08a80', '#d8606a']
const cloth: Dye = 'walnut'
const night: Dye = ['#4a2350', '#2a1236']

// ---- the head: small on top, and more of it the further down one looks

const eye: Eye = { shape: loop('-17,2! -10,-10 4,-13 18,0! 9,10 -8,10'), at: [17, -46], lid: ['#eeb089', '#d48f68'], pupil: 7.8 }

const head: Sheet[] = [
  {
    d: loop('-36,14 -49,-4 -50,-24 -40,-42 -30,-54 -26,-70 -10,-82 12,-81 28,-70 34,-58 37,-47! 44,-53 54,-51 58,-42 54,-33 45,-30! 47,-22 51,-10! 46,0 38,4! 26,14 0,22 -22,20'),
    dye: skin,
    span: [-84, 44],
    cuts: [eyeCut(eye)],
    patches: [
      { d: oval(51, -42, 10, 11), dye: rosy, ink: 0 },
      { d: oval(16, -18, 13, 11), dye: rosy, ink: 0 },
      { d: loop('-54,-8! -54,-44 -34,-58 -26,-60! -25,-46 -33,-36 -36,-20 -42,-6!'), dye: ['#8f7b86', '#5e4a5c'], ink: 2.2 },
    ],
    rows: [
      { d: curve('-46,-14 -44,-30 -34,-46'), gap: 7.5, r: [1.4, 2, 1.4], shape: 'slit', turn: 60 },
      { d: oval(16, -18, 7), gap: 7.4, r: 1.4 },
    ],
    holes: [{ x: 51, y: -45, r: 1.9 }],
    lines: [
      { d: curve('46,-37 50,-34 53,-36'), w: 2 },
      { d: curve('3,-32 14,-28 28,-31'), w: 1.9 },
      { d: curve('7,-27 16,-24 25,-26'), w: 1.5 },
      { d: curve('38,-26 41,-22 40,-17'), w: 1.6 },
    ],
  },
  { // ear
    d: loop('-28,-46 -16,-51 -8,-42 -11,-30 -18,-20 -28,-21 -32,-33'),
    dye: skin, ink: 3.2,
    lines: [{ d: curve('-25,-39 -18,-44 -14,-38 -17,-30 -23,-32'), w: 2 }],
  },
]

const jawBase = { dye: skin, edge: 0.35, span: [-78, 50] as [number, number], melt: [[-26, 2, 20], [-2, -6, 18]] as [number, number, number][] }
const chins = (y: number) => ({
  lines: [{ d: curve(`38,${26 + y} 22,${32 + y} 2,${30 + y}`), w: 2 }, { d: curve(`-2,${41 + y} -16,${40 + y} -28,${32 + y}`), w: 1.8 }],
  rows: [{ d: curve(`40,${19 + y} 24,${22 + y} 6,${19 + y} -10,${22 + y}`), gap: 6.6, r: [1.2, 1.5, 1.1], shape: 'slit' as const, turn: 25 }],
})
/** `lip` runs from the corner of the mouth to the chin. */
const jawOf = (lip: string, y = 0): Sheet => ({ ...jawBase, ...chins(y), d: loop(`-38,8 -34,-6 -8,-6 16,-4! ${lip} 42,${33 + y} 30,${40 + y} 26,${47 + y} 4,${52 + y} -24,${44 + y} -40,${28 + y}`) })
const mouth = (d: string): Sheet => ({ d: loop(d), dye: ['#6e1230', '#3a0a1c'], ink: 2.4 })
const jaw = {
  flat: jawOf('40,1! 53,3 54,10 47,15! 50,24'),
  smile: jawOf('30,4 46,-6! 54,2 48,12! 50,24'),
  frown: jawOf('34,-4 47,6! 56,11 48,17! 50,26'),
  grin: [
    { d: loop('10,-12! 48,-12! 50,8 22,12'), dye: ['#fffdf2', '#ffeecb'], ink: 2.4, edge: 0.3, lines: [20, 28, 36, 43].map((x) => ({ d: `M${x},-12L${x + 1},12`, w: 1.4 })) },
    jawOf('26,10 48,-3! 55,6 49,14! 51,25', 2),
  ],
  open: [mouth('4,-14! 46,-14! 52,18! 24,22 6,10!'), { d: oval(32, 19, 13, 8), dye: ['#f0637a', '#c93a58'], ink: 1.8 }, jawOf('24,19 48,12! 55,20 49,26! 50,34', 10)],
  /** Both cheeks full. */
  full: [jawOf('38,0! 50,2 51,9 45,13! 50,23'), { d: loop('-16,-8 4,-22 30,-20 45,-4 38,14 12,22 -12,14'), dye: skin, ink: 3, edge: 0.5, span: [-60, 40], melt: [[-12, 2, 17]], patches: [{ d: oval(24, -2, 11, 9), dye: rosy, ink: 0 }] }],
} satisfies Record<string, Art>

/** Three hairs, each of them combed. */
const strands: Sheet[] = [
  { d: limb([[-22, 6, 1.6], [-12, -8, 2], [6, -12, 1.8], [22, -5, 1.2]]), dye: ['#6d5868', '#4a3848'], ink: 1.8 },
  { d: limb([[-23, 9, 1.6], [-16, -3, 2], [0, -8, 1.8], [15, -4, 1.2]]), dye: ['#6d5868', '#4a3848'], ink: 1.8 },
  { d: limb([[-20, 3, 1.6], [-10, -13, 1.8], [2, -19, 1.6], [12, -17, 1.1]]), dye: ['#6d5868', '#4a3848'], ink: 1.6 },
]

const lens = (x: number, y: number, r: number): Sheet[] => [
  { d: `${oval(x, y, r + 3.4)}${oval(x, y, r)}`, dye: 'saffron', ink: 2.4 },
  { d: loop(`${x - r * 0.75},${y + r * 0.1} ${x - r * 0.3},${y - r * 0.75} ${x - r * 0.05},${y - r * 0.68} ${x - r * 0.5},${y + r * 0.1}`), dye: ['#ffffff', '#ffffff'], ink: 0, edge: 0 },
]
/** Turns around the ear. On the forehead it waits; on the nose it means business. */
const glasses: Sheet[] = [
  ...lens(58, -22, 10),
  { d: limb([[-2, 2, 2.2], [0, -6, 2.2], [20, -20, 2]]), dye: 'saffron', ink: 2.2 },
  ...lens(34, -26, 15.5),
]

const brow: Sheet = {
  d: loop('-22,7! -17,-4 -4,-10 12,-10 24,-4 26,4! 20,3 16,8! 10,3 4,8! -2,4 -8,9! -13,5'),
  dye: ['#8f7b86', '#5e4a5c'], ink: 3,
  rows: [{ d: curve('-13,0 2,-4 18,-2'), gap: 7, r: 1.7, shape: 'slit', turn: 20 }],
}

const match: Sheet[] = [
  { d: limb([[-8, 0, 1.6], [26, 0, 1.5]]), dye: 'bone', ink: 2 },
  { d: oval(28, 0, 4.4, 3.4), dye: 'madder', ink: 2.2 },
]

/** The head with everything that moves in it, on a neck at `at`. */
function headParts(at: Spot, size = 1): Part[] {
  const spot = ([x, y]: Spot): Spot => [x * size, y * size]
  const sized = (art: Art): Art => placed(art, { size })
  const small: Eye = { ...eye, shape: moved(eye.shape, { size }), at: spot(eye.at), pupil: eye.pupil! * size }
  return [
    ...eyeParts(small),
    { id: 'jaw', on: 'head', at: [0, -2], art: Object.fromEntries(Object.entries(jaw).map(([name, art]) => [name, sized(art)])) },
    { id: 'head', on: 'body', at, art: sized(head) },
    { id: 'hair', on: 'head', at: spot([-4, -75]), art: sized(strands), loose: 0.8 },
    { id: 'glasses', on: 'head', at: spot([-20, -41]), turn: -16, art: sized(glasses), loose: 0.3 },
    { id: 'brow', on: 'head', at: spot([18, -62]), art: sized(brow) },
  ]
}

// ---- arms

const upper: Sheet = {
  d: limb([[0, -2, 15], [-1, 16, 15.5], [0, 34, 13], [0, 40, 12]], 'round', 'round'),
  dye: cloth, lines: [{ d: curve('-13,16 -5,21 0,29'), w: 1.8 }, { d: curve('11,19 4,25 2,34'), w: 1.8 }],
  rows: [{ d: oval(0, 0, 9), gap: 8, r: 1.5 }],
}
const fore: Sheet[] = [
  { d: limb([[0, 12, 11], [1, 32, 9.4], [0, 46, 8.2]]), dye: skin, lines: [curve('-6,33 -3,38'), curve('5,30 7,35')].map((d) => ({ d, w: 1.5 })) },
  { d: limb([[0, -2, 12.5], [0, 10, 13.5], [0, 22, 14]], 'round', 'flat'), dye: cloth, lines: [{ d: curve('-12,-2 -4,2 0,10'), w: 1.8 }] },
  { d: loop('-15,14! 0,17 15,14! 17,21 15,28! 0,31 -15,28! -17,21'), dye: night, ink: 3, rows: [{ d: curve('-12,21 0,23 12,21'), gap: 8, r: 2, shape: 'diamond' }] },
]
/** Close up his hands keep their nails and every crease. */
const bigHands = (size: number, names: readonly HandName[]): Record<string, Art> =>
  Object.fromEntries(names.map((name) => [name, placed(hand(name, { skin, size: 1 }), { size, turn: 90 })]))

// ---- things he holds

/** The number stands around 0,0. What is not paid yet has his thumb on it. */
const slip = (paid: boolean): Sheet[] => [
  {
    d: loop('-42,-21! -20,-23 0,-21 20,-23 38,-21! 36,0 38,21! 18,20 -4,22 -22,20 -43,21! -41,0'),
    dye: paid ? ['#f3d9a4', '#d9a964'] : ['#fffaf0', '#ffeac4'],
    ink: 3.2, edge: 0.5,
    rows: [{ d: curve('-30,-17 0,-17 32,-17'), gap: 7.2, r: 1.2 }, { d: curve('-30,16.5 0,17 32,16.5'), gap: 7.2, r: 1.2 }],
  },
  ...(paid
    ? [{ d: oval(-34, -14, 4.6), dye: 'madder' as const, ink: 2.4 }]
    : [{ d: limb([[-56, 17, 6.5], [-46, 13, 6.4], [-37, 10, 5]], 'flat'), dye: skin, ink: 3, patches: [{ d: oval(-36.5, 9, 3.6, 2.8), dye: 'steam' as const, ink: 1.2 }] }]),
]

const line = (x: number, y: number, long: number): Sheet['rows'] => [{ d: `M${x},${y}L${x + long},${y}`, gap: 5.2, r: 1.5, shape: 'slit', turn: 90 }]
const newspaper: Sheet[] = placed([
  // the page behind
  { d: loop('-56,-90! 0,-95 60,-92! 63,-40 60,2! 0,4 -54,2!'), dye: ['#cdbba6', '#a58d7c'], ink: 3 },
  {
    d: loop('-60,-92! -30,-90 0,-86! 30,-91 57,-93! 59,-40 56,0! 30,2 0,8! -30,3 -60,0! -63,-46'),
    dye: ['#efe2cb', '#cdb596'], ink: 3.4,
    patches: [{ d: loop('-52,-58! -10,-56! -10,-24! -52,-25!'), dye: ['#b9a08c', '#8d7263'], ink: 2 }],
    lines: [{ d: 'M0,-85L0,7', w: 2, taper: 'none' }, { d: 'M-53,-79L-7,-76', w: 5, taper: 'none' }, { d: 'M-53,-69L-22,-67', w: 3.4, taper: 'none' }],
    rows: [...line(-51, -16, 40)!, ...line(-51, -8, 34)!, ...line(9, -32, 42)!, ...line(9, -24, 42)!, ...line(9, -16, 36)!, ...line(9, -8, 42)!],
  },
  // the news: a biscuit
  ...placed(box.biscuit.bitten, { x: -31, y: -41 }),
  // the other hand, or as much as one sees of it
  ...[0, 1, 2, 3].map((i): Sheet => ({ d: limb([[62, -66 + i * 9.5, 4.8], [52, -65 + i * 9.5, 4.8], [47 + (i % 2), -64 + i * 9.5, 4.2]], 'flat'), dye: skin, ink: 2.6 })),
], { size: 1.14 })

const heap = (count: number): Sheet[] => ([[0, 0], [15, 1], [7, -7], [-9, 2], [20, -9], [-2, -10], [10, -17]] as const).slice(0, count)
  .map(([x, y]) => placed(box.coin, { x: 28 + x, y: -8 + y }))
  .flat().map((s) => placed(s, { turn: 90 })).flat()

const bunch: Sheet[] = [
  ...[[-24, 'round', 50], [16, 'round', 46], [-5, 'heart', 58]].map(([turn, bow, long]) => placed(key(bow as 'round' | 'heart', long as number), { y: 14, turn: turn as number })).flat(),
  { d: `${oval(0, 8, 13)}${oval(0, 8, 9.4)}`, dye: ['#8f7b86', '#5e4a5c'], ink: 2.6 },
]

const slipper = (dye: Dye): Sheet[] => [
  { d: limb([[-4, -10, 9], [-18, -26, 13], [-42, -48, 18]], 'round', 'flat'), dye: 'bone', ink: 3.2, lines: [{ d: curve('-13,-10 -7,-16 -1,-21'), w: 2.6 }, { d: curve('-19,-18 -13,-24 -6,-28'), w: 2.6 }] },
  { d: limb([[-24, -31, 16], [-46, -52, 22], [-104, -100, 27]], 'flat', 'flat'), dye: cloth, ink: 3.6, rows: [{ d: curve('-37,-23 -26,-32 -17,-45'), gap: 7, r: 1.7 }] },
  {
    d: loop('-14,-9! -12,1 4,1 26,0 47,1 57,-8 52,-22 36,-30 18,-24 10,-12! -2,-7'),
    dye,
    lines: [{ d: curve('-10,-4 14,-5 34,-5 54,-7'), w: 1.8 }],
    rows: [{ d: curve('15,-13 22,-21 33,-25'), gap: 7, r: 1.8, shape: 'drop' }],
  },
  { d: loop('28,-26 33,-34 41,-33 45,-26 41,-19 32,-19'), dye: 'saffron', ink: 2.6, rows: [{ d: oval(36.5, -26, 4), gap: 6, r: 1 }] },
]

const chair: Sheet[] = [{
  d: loop('-16,6! -20,-40 -28,-104 -20,-114 -6,-108 0,-60 6,6!') + loop('-14,-60! -20,-96 -10,-98 -6,-62!'),
  dye: ['#c5273f', '#6d1033'],
  rows: [{ d: curve('-12,-50 -9,-26 -6,-4'), gap: 9, r: 2.2, shape: 'diamond' }],
}]

// ---- in the box: everything around the middle of the ledge, which is 0,0

const lap: Build = { at: [-56, 12], shoulders: { A: [0, -62], B: [16, -80] }, elbow: 38, wrist: 44 }
const sitting: Sheet[] = [
  { // shirt, and buttons that do what they can
    d: loop('-20,-100! 16,-98 36,-84 56,-58 65,-28 60,4 50,48! -40,48! -48,-30 -40,-80'),
    dye: 'bone',
    lines: [{ d: curve('22,-92 40,-68 50,-38 48,-4 40,20'), w: 2 }, { d: curve('50,-42 44,-46 38,-46'), w: 1.6 }, { d: curve('50,-34 43,-32 37,-34'), w: 1.6 }, { d: curve('49,-10 42,-13 36,-12'), w: 1.6 }],
    rows: [{ d: curve('34,-78 50,-52 57,-24 54,6'), gap: 18, r: 2.8 }],
  },
  { // dressing gown
    d: loop('-22,-102! -40,-86 -54,-50 -56,-10 -50,48! 28,48! 34,-6 32,-38 20,-72 8,-100!'),
    dye: cloth,
    patches: [{ d: loop('-8,-106! 12,-106! 24,-74 38,-40 40,-6 34,54! 18,54! 24,-6 21,-36 9,-70'), dye: night, ink: 2.2 }],
    rows: [
      { d: curve('6,-92 22,-60 31,-34 32,-6'), gap: 9, r: [1.8, 2.4, 1.8], shape: 'diamond' },
      { d: oval(-20, -34, 13), gap: 10.2, r: 2.4, shape: 'drop' },
      { d: oval(-20, -34, 5.5), gap: 5.8, r: 1.2 },
    ],
    lines: [{ d: curve('-52,-46 -42,-42 -36,-46'), w: 1.8 }],
  },
]

const inBox: FigureDef = {
  id: 'landlordbox',
  name: 'The Landlord, close up',
  tall: 175,
  breath: [0.2, 1.3],
  parts: [
    { id: 'chair', on: 'body', at: [-34, 6], art: { back: chair }, show: 'back', loose: 0 },
    { id: 'biscuitB', on: 'handB', at: [-1, 55], turn: 90, art: { bigger: box.biscuit.bigger }, show: '', loose: 0.2 },
    { id: 'handB', on: 'foreB', at: [0, lap.wrist], art: bigHands(0.56, ['cover', 'open', 'hold', 'grip', 'fist', 'pinch']), show: 'cover', loose: 0.4 },
    { id: 'foreB', on: 'armB', at: [0, lap.elbow], art: fore },
    { id: 'slip', on: 'handB', at: [0, 76], turn: 100, art: { due: slip(false) }, show: 'due', loose: 0.5 },
    { id: 'armB', on: 'body', at: lap.shoulders.B, art: upper },
    { id: 'body', at: lap.at, art: sitting, loose: 0.35 },
    { id: 'match', on: 'jaw', at: [40, 6], turn: 14, art: { in: placed(match, { size: 0.86 }) }, show: 'in', loose: 0.35 },
    ...headParts([0, -101], 0.86),
    { id: 'paper', at: [8, 118], art: newspaper, loose: 0.3 },
    { id: 'paidslip', on: 'paper', at: [24, -84], turn: 4, art: { paid: slip(true) }, show: '', loose: 0.6 },
    { id: 'legB', role: 'legs', at: [-38, -3], turn: -26, art: slipper('leaf'), loose: 0.4 },
    { id: 'legA', role: 'legs', at: [-62, 0], turn: -14, art: slipper('leaf'), loose: 0.4 },
    { id: 'keys', at: [-101, -132], art: { hung: bunch }, show: 'hung', hang: true, loose: 0.9 },
    { id: 'coins', on: 'handA', at: [0, 0], art: { one: heap(1), some: heap(3), many: heap(5), heap: heap(7) }, show: '' },
    { id: 'taken', on: 'handA', at: [0, 44], art: { taken: bunch }, show: '', hang: true, loose: 0.9 },
    { id: 'biscuit', on: 'handA', at: [-2, 62], turn: 90, art: { ...box.biscuit }, show: '', loose: 0.2 },
    { id: 'handA', on: 'foreA', at: [0, lap.wrist], art: bigHands(0.64, ['open', 'rub', 'pinch', 'fist', 'grip', 'hold', 'cover', 'away', 'point', 'stop', 'heart', 'measure']), show: 'open', loose: 0.4 },
    { id: 'foreA', on: 'armA', at: [0, lap.elbow], art: fore, loose: 0.45 },
    { id: 'armA', on: 'body', at: lap.shoulders.A, art: upper, loose: 0.4 },
  ],
  // Pushes only: they work on top of any way to sit.
  acts: {
    chew: { length: 0.42, beats: [{ at: 0, push: { jaw: 330, match: -300, hair: 90 } }, { at: 0.2, push: { jaw: -300 } }] },
    bite: { length: 0.5, beats: [{ at: 0, push: { head: 420, body: 90, hair: -500, jaw: -160, brow: 90, glasses: 120, keys: 160 } }] },
    rub: { length: 0.6, beats: [0, 0.11, 0.22, 0.33, 0.44].map((when, i) => ({ at: when, push: { handA: i % 2 ? 260 : -260 } })) },
    beckon: { length: 0.6, beats: [{ at: 0, push: { handA: -420 } }, { at: 0.26, push: { handA: -360 } }] },
    tap: { length: 0.5, beats: [{ at: 0, push: { slip: 260, handB: -120 } }, { at: 0.2, push: { slip: -240 } }] },
    toes: { length: 0.8, beats: [{ at: 0, push: { legA: -260 } }, { at: 0.24, push: { legB: -260 } }, { at: 0.5, push: { legA: -200, legB: -160 } }] },
    jingle: { length: 0.5, beats: [{ at: 0, push: { keys: 520, taken: 520 } }] },
    turnpage: { length: 0.6, beats: [{ at: 0, push: { paper: -70, paidslip: 300 } }, { at: 0.18, push: { paper: 60 } }] },
    heavy: { length: 0.4, beats: [{ at: 0, push: { armA: 60, foreA: 90, head: 50 } }] },
    nod: { length: 0.6, beats: [{ at: 0, push: { head: 260, hair: -200 } }, { at: 0.3, push: { head: 150 } }] },
    rattle: { length: 0.7, beats: [0, 0.12, 0.24, 0.36, 0.48].map((when, i) => ({ at: when, push: { handA: i % 2 ? 330 : -330, foreA: i % 2 ? 120 : -120, head: 40 } })) },
    /** The same again, for something smaller. */
    nibble: { length: 0.4, beats: [{ at: 0, push: { head: 170, jaw: -200, brow: 60 } }] },
    snap: { length: 0.4, beats: [{ at: 0, push: { handA: 240, handB: -240, head: -130, brow: -160, match: -200 } }] },
    pat: { length: 0.5, beats: [{ at: 0, push: { foreA: 150, handA: 90 } }, { at: 0.2, push: { foreA: 130, handA: 70, head: 40 } }] },
    start: { length: 0.5, beats: [{ at: 0, push: { head: -260, hair: 700, glasses: 100, match: -400, keys: 260, body: -60 } }] },
  },
}

// ---- how he sits, looks and reaches; all places are measured from the middle of the ledge

interface Reach {
  wrist: Spot
  /** Where the fingers point: 0 is forward, 90 down, -90 up. */
  aim: number
  show: string
  /** Points the elbow up instead of down. */
  high?: boolean
}
interface Sitting extends Omit<Pose, 'turn' | 'move'> {
  /** Degrees he leans forward, and where that takes him. */
  lean?: number
  shift?: Spot
  near: Reach
  far: Reach
  turn?: Pose['turn']
  move?: Pose['move']
}

const rad = Math.PI / 180

/** Where a body is tied to the ground, its shoulders, and how long its arms are. */
interface Build { at: Spot; shoulders: { A: Spot; B: Spot }; elbow: number; wrist: number }

/** Angles for an arm whose wrist has to be somewhere. */
function arm(build: Build, side: 'A' | 'B', { wrist, aim, high }: Reach, lean: number, shift: Spot): Record<string, number> {
  const [sx, sy] = build.shoulders[side]
  const cos = Math.cos(lean * rad), sin = Math.sin(lean * rad)
  const dx = wrist[0] - (build.at[0] + shift[0] + sx * cos - sy * sin), dy = wrist[1] - (build.at[1] + shift[1] + sx * sin + sy * cos)
  const { elbow: a, wrist: b } = build
  const far = Math.min(a + b - 1, Math.max(Math.abs(a - b) + 1, Math.hypot(dx, dy)))
  const bend = Math.acos((a * a + far * far - b * b) / (2 * a * far)) * (high ? -1 : 1)
  // Limbs hang straight down at 0 and turn clockwise.
  const toWrist = Math.atan2(-dx, dy)
  const upper = toWrist + bend
  const fore = Math.atan2(Math.sin(toWrist) * far - Math.sin(upper) * a, Math.cos(toWrist) * far - Math.cos(upper) * a)
  const round = (v: number) => ((((v % 360) + 540) % 360) - 180)
  return { [`arm${side}`]: upper / rad - lean, [`fore${side}`]: round((fore - upper) / rad), [`hand${side}`]: round(aim - 90 - fore / rad) }
}

function hold(build: Build, { lean = 0, shift = [0, 0], near, far, turn, move, show, ...face }: Sitting): Pose {
  return {
    ...face,
    turn: { stand: 0, body: lean, head: 0, brow: 0, jaw: 0, ...arm(build, 'A', near, lean, shift), ...arm(build, 'B', far, lean, shift), ...turn },
    move: { body: shift, brow: [0, 0], ...move },
    show: { jaw: 'flat', handA: near.show, handB: far.show, ...show },
  }
}

/** Lays one pose over another. */
export function merge(under: Pose, over: Pose): Pose {
  return {
    ...under, ...over,
    turn: { ...under.turn, ...over.turn }, move: { ...under.move, ...over.move }, show: { ...under.show, ...over.show },
  }
}

const sit = (sitting: Sitting): Pose =>
  hold(lap, { ...sitting, turn: { match: 0, glasses: 0, slip: 0, ...sitting.turn }, show: { match: 'in', ...sitting.show } })

/** Where he looks. */
export const at = {
  you: [0.05, 0.12],
  hand: [0.85, 0.85],
  plate: [0.75, 1],
  price: [0.75, -0.9],
  shop: [0.95, -0.35],
  back: [-0.9, -0.2],
} satisfies Record<string, Spot>

/** The middle of the slip hangs where the lamp is brightest, clear of his nose. */
const withSlip: Reach = { wrist: [-26, -112], aim: -8, show: 'cover', high: true }
const atRest: Reach = { wrist: [-34, -20], aim: 60, show: 'open' }
const onKnee: Reach = { wrist: [-88, -26], aim: 4, show: 'cover' }
/** Slippers on the floor, newspaper out of sight. */
const onFoot: NonNullable<Pose['move']> = { legs: [0, 120], paper: [0, 90] }
const noSlip = { slip: '', paidslip: '' }
const paperUp = (y: number, turn = 0): Pick<Pose, 'move' | 'turn' | 'show'> =>
  ({ move: { paper: [0, y - 118] }, turn: { paper: turn }, show: { slip: '', paidslip: 'paid' } })

/** The near hand comes from above and closes its fingers at this point. */
const fingersAt = ([x, y]: Spot, aim: number, show = 'pinch'): Reach =>
  ({ wrist: [x - Math.cos(aim * rad) * fingers, y - Math.sin(aim * rad) * fingers], aim, show })
const fingers = 54
/** So that what he holds has its middle at this point. */
const piece = ([x, y]: Spot, aim: number): Reach => fingersAt([x - Math.cos(aim * rad) * 8, y - Math.sin(aim * rad) * 8], aim)
const pieceB = ([x, y]: Spot, aim: number): Reach => ({ wrist: [x - Math.cos(aim * rad) * 55, y - Math.sin(aim * rad) * 55], aim, show: 'pinch' })
/** Things look bigger from close up. */
const bigPiece = 1.5
/** Steeper for the biscuits right in front of him. */
const from = (x: number) => 102 - x * 0.52

/** How he sits in his box, by what is on his mind. */
export const seat = {
  /** Between two customers. */
  idle: sit({ near: onKnee, far: atRest, show: noSlip, turn: { brow: 2 }, lid: 0.42, under: 0.1, pupil: 0.95, look: at.shop }),
  /** Hand out, slip up, eyes on you. */
  waiting: sit({ near: { wrist: [25, -49], aim: -3, show: 'open' }, far: withSlip, turn: { brow: 4 }, lid: 0.36, under: 0.12, pupil: 0.95, look: at.you }),
  /** Perhaps you have not seen the hand. */
  insisting: sit({
    lean: 5, shift: [-3, 0], near: { wrist: [31, -60], aim: -16, show: 'open' }, far: { ...withSlip, wrist: [-27, -117], aim: -12 },
    turn: { head: -7, brow: -12 }, move: { brow: [0, -5] }, lid: 0.16, under: 0.1, pupil: 0.9, look: at.you,
  }),
  /** The hand is heavy. So is the head. */
  dozing: sit({
    lean: 3, near: { wrist: [17, -42], aim: 13, show: 'open' }, far: { ...withSlip, wrist: [-27, -106], aim: -1 },
    turn: { head: 11, brow: 6, match: 16 }, lid: 0.86, under: 0.1, pupil: 0.95, look: at.hand,
  }),
  /** Almost enough: he comes closer and forgets to chew. */
  nearly: sit({
    lean: 5, shift: [-4, -3], near: { wrist: [32, -52], aim: -8, show: 'open' }, far: withSlip,
    turn: { head: -4, brow: -8, match: -34 }, move: { brow: [1, -6] }, show: { jaw: 'smile' }, lid: 0, under: 0.1, pupil: 1.35, look: at.price,
  }),
  reading: merge(sit({ near: onKnee, far: atRest, lid: 0.5, under: 0.1, pupil: 0.95, look: [0.5, 0.7] }), paperUp(-34)),
  /** One eye comes over the edge. */
  peeking: merge(sit({ near: onKnee, far: atRest, lid: 0.05, under: 0, pupil: 1.2, look: at.price, turn: { head: -3, brow: -10 }, move: { brow: [0, -5] } }), paperUp(-7, 5)),
  /** This cannot be. He puts his glasses on. */
  agog: merge(sit({ lean: 4, near: onKnee, far: atRest, lid: 0, under: 0, pupil: 1.45, look: at.price, turn: { head: -6, brow: -14, glasses: 44 }, move: { brow: [0, -8], glasses: [1, 0] }, show: { jaw: 'open' } }), paperUp(16, 9)),
  /** The palm with what fell into it; the more, the deeper. */
  taking: (weight: number) => sit({
    lean: 2, near: { wrist: [20, -56 + weight * 2.6], aim: 2 + weight * 1.6, show: 'open' }, far: atRest, show: { ...noSlip, jaw: 'smile' },
    turn: { head: 4 + weight, brow: -5 }, move: { brow: [0, -3] }, lid: 0.3, under: 0.2, pupil: 1.2, look: at.hand,
  }),
  /** Into the slipper with it. */
  pocketing: sit({
    lean: 3, near: fingersAt([26, -52], 72, 'away'), far: atRest, move: { legA: [92, -20] },
    turn: { head: -7, brow: -4, legA: -28 }, show: { ...noSlip, jaw: 'smile' }, lid: 0.45, under: 0.35, pupil: 1.1, look: at.you,
  }),
  /** Nothing in it. He looks again. */
  empty: sit({
    lean: 3, near: { wrist: [18, -66], aim: -14, show: 'open' }, far: withSlip, turn: { head: 13, brow: -13, match: 18 },
    move: { brow: [0, -4] }, show: { jaw: 'frown' }, lid: 0.12, under: 0, pupil: 0.85, look: at.hand,
  }),
  eyeing: sit({
    lean: 3, near: { wrist: [12, -58], aim: 24, show: 'away' }, far: withSlip, turn: { head: 17, brow: -4 }, lid: 0.22, under: 0, pupil: 1.2, look: at.plate,
  }),
  /** The hand has gone ahead and waits over the biscuit. */
  threat: (x: number) => sit({
    lean: 2, near: fingersAt([x, -34], from(x)), far: withSlip, turn: { head: 3, brow: -12 }, move: { brow: [1, -5] }, show: { jaw: 'smile' },
    lid: 0.5, under: 0.3, pupil: 0.9, look: at.you,
  }),
  /** The same for half of it: thumb and finger say how much. */
  sizing: (x: number) => sit({
    lean: 2, near: { wrist: [x + 6 - Math.cos(from(x) * rad) * 58, -26 - Math.sin(from(x) * rad) * 58], aim: from(x), show: 'measure' }, far: withSlip,
    turn: { head: 8, brow: 7 }, show: { jaw: 'smile' }, lid: 0.3, under: 0.42, pupil: 0.85, look: at.you,
  }),
  taken: (x: number) => sit({
    lean: 4, near: piece([x, -20], from(x)), far: withSlip, turn: { head: 6, brow: 6, biscuit: -from(x) }, lid: 0.45, under: 0.2, pupil: 0.9, look: at.you, show: { biscuit: 'whole' },
  }),
  /** In front of the open mouth, eyes on you, no hurry. */
  before: sit({
    lean: -2, near: fingersAt([17, -74], -106), far: atRest, turn: { head: -7, brow: 8, jaw: 7, biscuit: 106 }, size: { biscuit: 1.35 },
    show: { ...noSlip, jaw: 'open', match: '', biscuit: 'whole' }, lid: 0.34, under: 0.1, pupil: 0.8, look: at.you,
  }),
  bitten: sit({
    lean: 1, near: fingersAt([9, -75], -104), far: atRest, turn: { head: 6, brow: 14, biscuit: 104 }, move: { brow: [1, 2] }, size: { biscuit: 1.35 },
    show: { ...noSlip, jaw: 'full', match: '', biscuit: 'bitten' }, lid: 0.5, under: 0.4, pupil: 0.8, look: at.you,
  }),
  chewing: sit({
    near: fingersAt([28, -66], -80), far: atRest, turn: { head: -2, brow: 5, biscuit: 170 }, size: { biscuit: 1.35 },
    show: { ...noSlip, jaw: 'full', match: '', biscuit: 'rest' }, lid: 0.46, under: 0.3, pupil: 0.85, look: at.you,
  }),
  /** Between both hands, thumbs ready. */
  holding: sit({
    lean: 3, near: piece([48, -72], -60), far: pieceB([48, -72], 0), turn: { head: 11, brow: -4, biscuit: 60, biscuitB: 0 }, size: { biscuit: bigPiece, biscuitB: bigPiece },
    show: { ...noSlip, biscuit: 'whole' }, lid: 0.16, under: 0.1, pupil: 1, look: [0.7, 0.75],
  }),
  /** One is always the bigger one. `up` is the hand he weighs it with. */
  comparing: (up: 'A' | 'B') => sit({
    lean: 2, near: piece([62, up === 'A' ? -78 : -58], -42), far: pieceB([26, up === 'B' ? -108 : -90], up === 'B' ? -24 : -4),
    turn: { head: up === 'A' ? 5 : 11, brow: up === 'A' ? -9 : 5, biscuit: 42, biscuitB: up === 'B' ? 24 : 4 }, size: { biscuit: bigPiece, biscuitB: bigPiece },
    show: { ...noSlip, jaw: up === 'A' ? 'flat' : 'smile', match: '', biscuit: 'half', biscuitB: 'bigger' }, lid: 0.12, under: 0.22, pupil: 1,
    look: up === 'A' ? [0.9, 0.65] : [0.55, 0.75],
  }),
  /** The bigger one it is. The other waits. */
  nibbling: sit({
    lean: 1, near: piece([58, -56], -42), far: pieceB([10, -78], -24), turn: { head: 4, brow: 2, jaw: 5, biscuit: 42, biscuitB: 24 }, size: { biscuit: bigPiece, biscuitB: bigPiece },
    show: { ...noSlip, jaw: 'open', match: '', biscuit: 'half', biscuitB: 'bigger' }, lid: 0.3, under: 0.2, pupil: 0.9, look: at.you,
  }),
  nibbled: sit({
    near: piece([54, -84], -8), far: atRest, turn: { head: 3, brow: -4, biscuit: 8 }, size: { biscuit: bigPiece },
    show: { ...noSlip, jaw: 'full', match: '', biscuit: 'half' }, lid: 0.36, under: 0.4, pupil: 0.95, look: [0.85, 0.5],
  }),
  /** Back where it was, to the hair. */
  laying: (x: number, above = 0) => sit({
    lean: 4, near: piece([x, -21 - above], from(x)), far: atRest, turn: { head: 13, brow: 5, biscuit: -from(x) },
    show: { ...noSlip, jaw: 'full', match: '', biscuit: 'half' }, lid: 0.26, under: 0.16, pupil: 1, look: at.plate,
  }),
  patting: (x: number) => sit({
    lean: 4, near: { wrist: [x - 44, -52], aim: 22, show: 'cover' }, far: atRest, turn: { head: 6, brow: -5 },
    show: { ...noSlip, jaw: 'full', match: '' }, lid: 0.4, under: 0.42, pupil: 0.95, look: at.you,
  }),
  /** A hand under the plate, and up with it. */
  lifting: sit({ lean: 6, near: { wrist: [-4, -12], aim: 0, show: 'open' }, far: atRest, turn: { head: 14 }, show: { ...noSlip, jaw: 'full' }, lid: 0.3, under: 0.1, pupil: 1, look: at.plate }),
  shaking: sit({
    lean: 2, near: { wrist: [-22, -42], aim: 2, show: 'open' }, far: atRest, turn: { head: 15, brow: -10 }, move: { brow: [0, -5] },
    show: { ...noSlip, jaw: 'flat' }, lid: 0.05, under: 0, pupil: 0.9, look: at.plate,
  }),
  /** A shop is also something. */
  measuring: (to: Spot, head: number) => sit({
    lean: 1, shift: [4, 0], near: onKnee, far: atRest, turn: { head, brow: -9 }, move: { brow: [0, -6] },
    show: { ...noSlip, jaw: 'smile' }, lid: 0.1, under: 0.25, pupil: 1.1, look: to,
  }),
  /** Friday: no newspaper, no hand, both feet on the floor. */
  watching: sit({ lean: -1, near: { wrist: [-74, -34], aim: 12, show: 'cover' }, far: atRest, move: onFoot, show: noSlip, turn: { brow: -5 }, lid: 0.14, under: 0, pupil: 1, look: at.shop }),
  standing: sit({ lean: 2, shift: [0, -14], near: { wrist: [-58, -46], aim: 12, show: 'cover' }, far: atRest, move: onFoot, show: noSlip, lid: 0.3, under: 0.1, pupil: 1, look: at.shop }),
  /** Sit. Have a biscuit. */
  offering: sit({
    lean: 7, shift: [-2, -8], near: { wrist: [-10, -58], aim: -4, show: 'open' }, far: atRest, move: { ...onFoot, brow: [0, -7] },
    turn: { head: -5, brow: -13 }, show: { ...noSlip, jaw: 'smile' }, lid: 0.2, under: 0.35, pupil: 1.3, look: at.shop,
  }),
  fetching: sit({ shift: [0, -14], near: { wrist: [-88, -70], aim: -110, show: 'grip' }, far: atRest, move: onFoot, show: noSlip, turn: { head: -8 }, lid: 0.4, under: 0.1, pupil: 1, look: at.back }),
  /** Keys in one hand, and good night. */
  going: sit({ lean: 6, shift: [0, -14], near: { wrist: [-14, -92], aim: 24, show: 'grip' }, far: atRest, move: onFoot, show: { ...noSlip, keys: '', taken: 'taken' }, lid: 0.55, under: 0.1, pupil: 0.95, look: at.shop }),
}

// ---- on his feet, when he comes in to buy something

const build: Build = { at: [0, -102], shoulders: { A: [-10, -100], B: [22, -106] }, elbow: 47, wrist: 54 }

const standing: Sheet[] = [
  { // the shirt is older than the belly
    d: loop('-20,-130! 18,-128 44,-110 68,-78 84,-36 82,4 66,36 38,54! -36,54! -50,-20 -44,-100'),
    dye: 'bone',
    lines: [
      { d: curve('26,-120 50,-90 66,-48 64,-6 46,40'), w: 2 },
      { d: curve('66,-56 58,-61 50,-61'), w: 1.7 }, { d: curve('66,-46 57,-44 49,-47'), w: 1.7 }, { d: curve('64,-14 56,-18 48,-17'), w: 1.7 },
    ],
    rows: [{ d: curve('42,-102 64,-70 75,-34 72,4 58,34'), gap: 21, r: 3.2 }],
  },
  { // trousers show below the belly
    d: loop('-40,30! 0,38 48,34! 56,50 50,66! -40,66!'), dye: 'indigo', rows: [{ d: curve('0,48 24,50 46,47'), gap: 9, r: 2, shape: 'moon' }],
  },
  { // dressing gown
    d: loop('-22,-132! -42,-116 -58,-72 -64,-20 -64,30 -70,74! -36,80 0,76 34,79! 44,30 42,-14 34,-58 20,-100 8,-131!'),
    dye: cloth,
    patches: [{ d: loop('-10,-138! 12,-138! 26,-100 42,-58 50,-14 50,30 42,86! 20,86! 30,30 30,-10 20,-52 6,-94'), dye: night, ink: 2.4 }],
    rows: [
      { d: curve('6,-120 20,-88 34,-50 40,-12 38,34 32,70'), gap: 11, r: [2, 3, 2], shape: 'diamond' },
      { d: curve('-62,66 -34,71 -2,67 16,69'), gap: 9, r: 2.2 },
      { d: oval(-26, 28, 15), gap: 11.8, r: 2.7, shape: 'drop' },
      { d: oval(-26, 28, 6.5), gap: 6.8, r: 1.4 },
    ],
    lines: [{ d: curve('-60,-26 -48,-20 -40,-25'), w: 1.9 }, { d: curve('-8,74 -10,50 -4,30'), w: 1.9 }],
  },
  { // the cord knows its limits
    d: loop('-66,-16! -30,-6 6,-8 40,-20! 43,-10 38,-5! 4,5 -30,7 -66,-3!'), dye: 'madder', ink: 3.2, rows: [{ d: curve('-58,-7 -28,0 6,-2 34,-11'), gap: 9, r: 1.9 }],
  },
]

const step: Sheet[] = [
  { d: limb([[0, -6, 17], [1, 18, 15], [0, 36, 12]], 'round', 'flat'), dye: 'indigo', lines: [{ d: curve('-6,30 -9,16 -6,4'), w: 1.8 }], rows: [{ d: curve('-9,28 0,30 9,28'), gap: 6, r: 1.4 }] },
  ...placed(slipper('leaf').slice(2), { x: -2, y: 50, size: 1.12 }),
]

/** Yesterday's paper, or the day before's. */
const roll: Sheet[] = [
  {
    d: loop('-52,-13! -10,-15 46,-14! 52,0 46,14! -10,13 -52,14! -56,0'), dye: ['#efe2cb', '#c9b090'], ink: 3.2,
    lines: [{ d: 'M-40,-6L-8,-7', w: 3.6, taper: 'none' }],
    rows: [{ d: 'M-40,1L-10,0', gap: 5.2, r: 1.5, shape: 'slit', turn: 90 }, { d: 'M4,-5L38,-5', gap: 5.2, r: 1.5, shape: 'slit', turn: 90 }, { d: 'M4,3L34,3', gap: 5.2, r: 1.5, shape: 'slit', turn: 90 }],
  },
  { d: oval(48, 0, 6, 13.5), dye: ['#cdbba6', '#a58d7c'], ink: 2.8, lines: [{ d: oval(48, 0, 2.6, 7), w: 1.6 }] },
]

const bigArms = { upper: placed(upper, { size: 1.22 }), fore: placed(fore, { size: 1.22 }), elbow: build.elbow, wrist: build.wrist, skin, hand: 0.62 }
const pinched = 84 * 0.62
/** The far hand with a biscuit at this point. */
const bite = ([x, y]: Spot, aim: number): Reach => ({ wrist: [x - Math.cos(aim * rad) * pinched, y - Math.sin(aim * rad) * pinched], aim, show: 'pinch' })
const under: Reach = { wrist: [22, -128], aim: 26, show: 'fist' }
const stand = (sitting: Sitting): Pose => hold(build, { ...sitting, turn: { biscuit: 0, ...sitting.turn }, show: { biscuit: 'bitten', ...sitting.show } })

const onFeet: FigureDef = {
  id: 'landlord',
  name: 'The Landlord',
  tall: 318,
  breath: [0.22, 1.2],
  parts: [
    { id: 'biscuit', on: 'handB', at: [0, 62], turn: 100, art: { bitten: placed(box.biscuit.bitten, { size: 1.15 }) }, show: 'bitten', loose: 0.2 },
    ...armParts({ side: 'B', at: build.shoulders.B, ...bigArms }),
    { id: 'legB', at: [26, -52], art: step },
    { id: 'legA', at: [-22, -52], art: step },
    { id: 'body', at: build.at, art: standing },
    { id: 'jaw2', role: 'chin', on: 'body', at: [14, -112], art: { d: loop('-34,-14 0,-20 30,-12 38,4 22,16 -8,18 -32,10'), dye: skin, span: [-150, 60], ink: 3.4, lines: [{ d: curve('30,0 14,8 -6,8'), w: 1.8 }] } },
    ...headParts([4, -128]),
    { id: 'keys', on: 'body', at: [-38, -12], art: placed(bunch, { size: 1.42 }), hang: true, loose: 0.85 },
    { id: 'roll', on: 'body', at: [-6, -62], turn: -16, art: roll, loose: 0.15 },
    ...armParts({ side: 'A', at: build.shoulders.A, ...bigArms }),
  ],
  moods: {
    curious: stand({ near: under, far: bite([74, -208], -104), lid: 0.34, under: 0.1, turn: { brow: 2 }, look: [0.7, 0.05] }),
    tempted: stand({
      lean: 6, near: { wrist: [66, -142], aim: -6, show: 'rub' }, far: bite([98, -186], -70), lid: 0.18, under: 0.16,
      turn: { head: 6, brow: -9, roll: -4 }, move: { brow: [2, -7] }, show: { jaw: 'smile' }, look: [0.95, 0.5],
    }),
    offended: stand({
      lean: -5, near: { wrist: [62, -148], aim: -38, show: 'stop' }, far: bite([92, -122], 24), lid: 0.46, under: 0.24,
      turn: { head: -11, brow: 17 }, move: { brow: [3, 5] }, show: { jaw: 'frown' }, look: [0.5, 0.25],
    }),
    shocked: stand({
      lean: -5, near: { wrist: [44, -150], aim: -40, show: 'spread' }, far: { wrist: [92, -236], aim: -70, show: 'spread' }, lid: 0, under: 0,
      turn: { head: -7, brow: -14, jaw: 8, glasses: 44, roll: 34 }, move: { brow: [0, -12], glasses: [1, 0], roll: [6, 14] }, show: { jaw: 'open', biscuit: '' }, look: [0.4, 0],
    }),
    leaving: stand({
      lean: -4, near: { wrist: [-40, -100], aim: 70, show: 'grip' }, far: bite([72, -206], -108), lid: 0.56, under: 0.05,
      turn: { stand: -8, head: 8, brow: -8, keys: 14 }, move: { brow: [0, -1] }, look: [0.85, 0.3],
    }),
    delighted: stand({
      lean: -4, near: { wrist: [62, -146], aim: -12, show: 'open' }, far: bite([106, -250], -76), lid: 0.12, under: 0.48,
      turn: { head: -10, brow: -9, jaw: 6 }, move: { brow: [0, -8] }, show: { jaw: 'grin' }, look: [0.6, -0.15],
    }),
  },
  acts: {
    /** Customer or not, the hand goes out by itself. */
    own: {
      length: 1.7,
      beats: [
        { at: 0, pose: { turn: { armA: -50, foreA: -34, handA: 0, head: 5, brow: -8 }, show: { handA: 'open' }, look: [0.8, 0.5] } },
        ...[0.45, 0.6, 0.75, 0.9].map((at, i) => ({
          at, pose: { turn: { armA: -50, foreA: -34, handA: 0, head: 5, brow: -8 }, show: { handA: 'rub' }, look: [0.8, 0.5] as const }, push: { handA: i % 2 ? 240 : -240 },
        })),
        { at: 1.2, pose: { turn: { head: -6, brow: 8 }, lid: 0.5 }, push: { keys: 260 } },
      ],
    },
  },
}

/** The six moods of the close-up are for the sheets: in the game he strikes a `seat`. */
const boxMoods: NonNullable<FigureDef['moods']> = {
  curious: seat.waiting, tempted: seat.nearly, offended: seat.threat(80), shocked: seat.agog, leaving: seat.reading, delighted: seat.offering,
}

export const figures: FigureDef[] = [onFeet, { ...inBox, moods: boxMoods }]
