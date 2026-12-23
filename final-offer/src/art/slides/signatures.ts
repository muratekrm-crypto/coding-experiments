import { curve, limb, loop, oval } from '../path.ts'
import type { Dye, Patch, Row, Sheet, SlideDef } from '../types.ts'
import { sweep } from './base.ts'

// ---- Rıfat: Come Back, My Friend!

const sock = (stripe: Dye): Sheet[] => [
  {
    d: loop('-13,-6! 13,-6! 13,14 20,24 40,28 46,36 40,44 4,44 -12,40 -15,18'),
    dye: 'bone',
    patches: [[-1, 7], [14, 22]].map(([a, b]): Patch => ({ d: loop(`-30,${a}! 30,${a}! 30,${b}! -30,${b}!`), dye: stripe, ink: 1.6 })),
    lines: [{ d: curve('28,30 32,36 28,43'), w: 1.8 }],
  },
  { d: oval(43, 35, 6.4), dye: 'skin2', ink: 2.4 },
]
const trousers: Dye = ['#4a55c4', '#2f3590']
const runningLegs: Sheet[] = [
  { d: limb([[0, 0, 19], [-32, 22, 15], [-66, 12, 11]]), dye: ['#3f49b0', '#28296f'] },
  { d: limb([[4, 0, 21], [40, 6, 16], [44, 40, 11]]), dye: trousers, lines: [{ d: curve('28,-8 40,0 46,12') }] },
]

// ---- Nazlı: On the House

const house: Sheet[] = [
  {
    d: loop('-62,0! 62,0! 60,90! -60,90!'),
    dye: 'copper',
    patches: [{ d: loop('-17,96! -17,46 0,26! 17,46 17,96!'), dye: 'turquoise' }],
    cuts: [-40, 40].map((x) => loop(`${x - 11},58! ${x - 11},36 ${x},24! ${x + 11},36 ${x + 11},58!`)),
    lines: [-40, 40].flatMap((x) => [{ d: `M${x},27L${x},58`, w: 2 }, { d: `M${x - 11},42L${x + 11},42`, w: 2 }]),
    rows: [{ d: curve('-23,86 -23,46 0,17 23,46 23,86'), gap: 9, r: 2.2 }, { d: 'M-52,9L52,9', gap: 13, r: 3, shape: 'drop' }],
    holes: [{ x: 10, y: 66, r: 2.6 }],
  },
  { d: loop('-74,-14! 74,-14! 66,2! -66,2!'), dye: 'turquoise', rows: [{ d: 'M-62,-6L62,-6', gap: 11.3, r: 3, shape: 'diamond' }] },
]
const steam = (x: number, y: number): Sheet => ({ d: limb([[x, y, 1], [x + 6, y - 9, 2.6], [x - 2, y - 19, 2.8], [x + 5, y - 30, 1]]), dye: 'steam', ink: 2 })

// ---- Feride: Unroll Another One

/** The carpet runs away from us: `half` its width at a height of the picture. */
const half = (y: number) => 34 + (y - 24) * 0.62
const across = (y: number, by: number): string => `M${-half(y) * by},${y}L${half(y) * by},${y}`
const along = (by: number): string => `M${half(34) * by},34L${half(104) * by},104`
const field = (top: number, end: number, by: number): string => loop(`${-half(top) * by},${top}! ${half(top) * by},${top}! ${half(end) * by},${end}! ${-half(end) * by},${end}!`)
const runway: Sheet = {
  d: field(24, 110, 1),
  dye: 'madder',
  patches: [{ d: field(24, 110, 0.74), dye: 'turquoise' }, { d: field(56, 74, 0.74), dye: 'saffron' }],
  rows: [
    { d: across(46, 0.5), gap: 12, r: 4.6, shape: 'star' }, { d: across(65, 0.56), gap: 14, r: 5.4, shape: 'diamond' }, { d: across(86, 0.52), gap: 19, r: 7, shape: 'star' },
    ...[-0.87, 0.87].map((by): Row => ({ d: along(by), gap: 10, r: [1.8, 3.8], shape: 'drop' })),
  ],
}
const roll: Sheet[] = [
  { d: loop('-38,-13! 38,-13! 38,13! -38,13!'), dye: 'madder', rows: [{ d: 'M-26,-4L26,-4', gap: 9, r: 2.6, shape: 'diamond' }, { d: 'M-26,6L26,6', gap: 7, r: 1.5 }] },
  ...[-38, 38].map((x): Sheet => ({ d: oval(x, 0, 8, 14), dye: 'saffron', ink: 3, lines: [{ d: curve(`${x},9 ${x - 4},0 ${x},-7 ${x + 4},0 ${x},4`), w: 1.8 }] })),
]

// ---- Mümtaz: Absolutely Genuine

const clay: Dye = ['#9a5ad0', '#4d2a86']
const oldJar: Sheet[] = [
  {
    d: loop('-22,-78! 22,-78! 17,-62 20,-50 42,-34 50,-6 40,26 20,42! 24,56! -24,56! -20,42! -40,26 -50,-6 -42,-34 -20,-50 -17,-62'),
    dye: clay,
    patches: [{ d: loop('-60,-14! 0,-6 60,-14! 60,14! 0,22 -60,14!'), dye: 'walnut' }],
    rows: [{ d: curve('-38,2 0,9 38,2'), gap: 15, r: 5, shape: ['drop', 'diamond'] }, { d: curve('-32,-26 0,-20 32,-26'), gap: 9, r: 2 }, { d: curve('-30,28 0,34 30,28'), gap: 9, r: 2 }],
    lines: [
      { d: curve('-10,-78 -4,-66! -12,-54! -2,-42! -10,-30'), w: 2.6, taper: 'end' },
      { d: curve('48,2 34,6! 30,18! 16,22! 12,34'), w: 2.8, taper: 'end' }, { d: curve('30,18! 34,28! 28,36'), w: 2.2, taper: 'end' },
    ],
  },
  { d: loop('-28,-88! 28,-88! 26,-74! -26,-74!'), dye: 'walnut', rows: [{ d: 'M-18,-81L18,-81', gap: 9, r: 1.8 }] },
]
const brokenHandle: Sheet = { d: loop('-14,-20! 10,-24 20,-4 12,16 -6,24! -10,16! 2,8 8,-4 2,-14 -10,-11!'), dye: 'walnut' }
const crumbs: Sheet[] = ['-8,-6! 6,-8! 8,4! -3,8!', '18,12! 27,10! 25,20!', '-22,14! -14,11! -13,20! -20,22!'].map((d): Sheet => ({ d: loop(d), dye: clay, ink: 2.6 }))
const seal: Sheet = {
  d: loop(Array.from({ length: 20 }, (_, i) => { const a = (i / 20) * 2 * Math.PI, r = i % 2 ? 17 : 20; return `${(Math.cos(a) * r).toFixed(1)},${(Math.sin(a) * r).toFixed(1)}` }).join(' ')),
  dye: 'madder', ink: 3, holes: [{ x: 0, y: 0, r: 7.4, shape: 'star' }], rows: [{ d: oval(0, 0, 12.4), gap: 7.8, r: 1.4 }],
}
const stamp: Sheet[] = [
  { d: limb([[10, 0, 6], [26, 0, 5], [42, 0, 9], [80, 0, 9]]), dye: 'saffron' },
  { d: loop('0,-20! 12,-17! 16,-8 16,8 12,17! 0,20!'), dye: 'madder', rows: [{ d: 'M8,-10L8,10', gap: 6.6, r: 1.6 }] },
]

// ---- The Prompter: Intermission

const folds = [-104, -80, -58, -36, -16, 0, 16, 36, 58, 80, 104]
const curtain: Sheet[] = [
  ...folds.slice(0, -1).map((x, i): Sheet => {
    const next = folds[i + 1]!, lift = i % 2 ? 4 : 0
    return { d: loop(`${x - 2},-110! ${next + 2},-110! ${next + 4},${40 + lift}! ${(x + next) / 2},${46 + lift} ${x - 4},${40 + lift}!`), dye: i % 2 ? ['#e23c56', '#a5173f'] : 'madder', ink: 3, rows: [{ d: `M${(x + next) / 2 - 7},${32 + lift}L${(x + next) / 2 + 7},${32 + lift}`, gap: 7, r: 2.2, shape: 'drop' }] }
  }),
  { d: loop('-120,-110! 120,-110! 120,-62! 90,-44 60,-58! 30,-38 0,-54! -30,-38 -60,-58! -90,-44 -120,-62!'), dye: 'saffron', rows: [{ d: curve('-112,-66 -90,-54 -60,-68! -30,-49 0,-64! 30,-49 60,-68! 90,-54 112,-66'), gap: 10, r: 2.8, shape: 'diamond' }] },
  { d: loop('-120,50! 120,50! 120,64! -120,64!'), dye: 'walnut', rows: [{ d: 'M-90,57L90,57', gap: 15, r: 3.6 }] },
]
const dark: Dye = ['#2e1430', '#1a0b12']
/** The audience, seen from the last row. */
const audience: Sheet[] = [
  { d: loop('-112,110! -110,84 -92,76 -88,62 -76,54 -64,62 -61,76 -44,84 -40,110!'), dye: dark },
  { d: oval(-76, 45, 13), dye: dark, holes: [{ x: -76, y: 45, r: 3.4 }] },
  { d: loop('48,110! 50,88 66,80 68,66 80,58 92,66 95,80 112,88 114,110!'), dye: dark },
  { d: loop('66,66! 68,44! 92,44! 95,66!'), dye: dark, rows: [{ d: 'M71,60L91,60', gap: 6.6, r: 1.6 }] },
  // this one has sat for too long
  { d: limb([[-22, 88, 11], [-42, 52, 8.5], [-30, 14, 6.4]]), dye: dark },
  { d: limb([[22, 88, 11], [46, 56, 8.5], [40, 16, 6.4]]), dye: dark },
  { d: loop('-36,22 -40,10 -34,-2 -24,-6 -18,2 -20,14 -26,22'), dye: dark },
  { d: loop('34,24 29,12 32,0 42,-4 50,4 49,16 44,24'), dye: dark },
  { d: loop('-34,110! -32,86 -14,76 -18,56 -8,40 8,40 18,56 14,76 32,86 34,110!'), dye: dark },
]

export const slides: SlideDef[] = [
  {
    id: 'come',
    lamp: 'tue',
    scene: [
      { art: sock('leaf'), at: [-66, 52], turn: 84, size: 0.62 },
      { art: runningLegs, at: [-18, 44], size: 0.7 },
      { art: sock('leaf'), at: [14, 72], turn: -18, size: 0.6 },
      { bust: 'rifat', mood: 'shocked', at: [4, -14], size: 0.54, hide: ['legA', 'legB'], pose: { turn: { stand: 14, armA: -70, foreA: -20, armB: -96, foreB: -20, whiskF: -40, whiskB: 30 }, show: { handA: 'spread', handB: 'spread' } } },
      { prop: 'slipper', at: [-62, 14], turn: -38, size: 0.5 },
      { art: [sweep([[-96, -36, 1], [-78, -38, 2.8], [-56, -36, 1]]), sweep([[-90, -54, 1], [-74, -56, 2.6], [-54, -54, 1]])] },
    ],
  },
  {
    id: 'onthehouse',
    lamp: 'wed',
    scene: [
      { art: house, at: [30, 16], size: 0.96 },
      { prop: 'glass', at: [68, 0], size: 0.6 },
      { prop: 'glass', at: [14, 0], size: 0.6 },
      { art: [steam(66, -58), steam(12, -58), steam(-52, -72)] },
      { hand: 'open', skin: 'skin3', sleeve: 'turquoise', at: [-104, 4], turn: -5, size: 1.02 },
      { prop: 'glass', at: [-54, -10], size: 0.6, turn: -4 },
    ],
  },
  {
    id: 'unroll',
    scene: [
      { art: runway },
      { bust: 'looker', mood: 'shocked', at: [2, -46], size: 0.26, pose: { turn: { stand: 8, armA: -60 } } },
      { art: roll, at: [0, 24], turn: -3 },
      { hand: 'spread', skin: 'skin3', sleeve: 'indigo', at: [-112, 90], turn: -40, size: 0.86 },
      { hand: 'spread', skin: 'skin3', sleeve: 'indigo', at: [112, 90], turn: 34, flip: true, size: 0.86 },
    ],
  },
  {
    id: 'genuine',
    lamp: 'fri',
    scene: [
      { art: oldJar, at: [-28, 26], turn: -5 },
      { art: seal, at: [-36, 26], turn: -8, size: 1.1 },
      { art: brokenHandle, at: [-80, 64], turn: 40 },
      { art: crumbs, at: [-58, 74] },
      { art: stamp, at: [16, 6], size: 1.4 },
      { hand: 'fist', skin: 'skin1', sleeve: 'violet', at: [126, 8], turn: -2, flip: true, size: 1.1 },
      { art: [sweep([[26, -34, 1], [35, -43, 2.6], [46, -50, 1]]), sweep([[24, 48, 1], [33, 57, 2.6], [44, 62, 1]])] },
    ],
  },
  { id: 'intermission', scene: [{ art: curtain }, { art: audience }] },
]
