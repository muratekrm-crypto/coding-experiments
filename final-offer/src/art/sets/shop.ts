// Rıfat's shop: everything that is made of hide and does not walk. Coordinates are those of the stage unless a comment says otherwise.
import { glue, placed } from '../art.ts'
import { curve, limb, loop, oval, poly } from '../path.ts'
import { signs } from '../signs.ts'
import type { Art, Dye, HoleShape, SetDef, Sheet } from '../types.ts'
import { house } from './house.ts'
import { people } from './people.ts'

const numbers = (n: number): number[] => Array.from({ length: n }, (_, i) => i)

// ---- the arcade behind the regulars

/** A bay is 180 wide and stands on 0,0. Its arch has seven lobes, like the edge of a leaf. */
const bayWidth = 180
const lobes = (w: number, spring: number, top: number): string => {
  const half = w / 2
  return loop([
    `${-half},0!`, `${-half},${spring}!`, `${-half - 7},${spring - 17} ${-half + 3},${spring - 33}!`,
    `${-half * 0.98},${spring - 54} ${-half * 0.62},${(spring + top) / 2 - 16}!`, `${-half * 0.62},${(spring + top) / 2 - 36} ${-half * 0.24},${top + 25}!`,
    `${-half * 0.16},${top + 10} 0,${top}!`, `${half * 0.16},${top + 10} ${half * 0.24},${top + 25}!`,
    `${half * 0.62},${(spring + top) / 2 - 36} ${half * 0.62},${(spring + top) / 2 - 16}!`, `${half * 0.98},${spring - 54} ${half - 3},${spring - 33}!`,
    `${half + 7},${spring - 17} ${half},${spring}!`, `${half},0!`,
  ].join(' '))
}
const bayDye: Dye = ['#e9ab86', '#b8607c']
const bay: Sheet[] = [
  {
    d: `${poly(`-90,0 -90,-386 90,-386 90,0`)}${lobes(128, -186, -318)}`,
    dye: bayDye, ink: 2.6, edge: 0.5,
    rows: [
      { d: 'M-80,-372L80,-372', gap: 16, r: 3.4, shape: 'diamond' },
      { d: oval(-66, -322, 15), gap: 11.8, r: 3, shape: 'drop' },
      { d: oval(66, -322, 15), gap: 11.8, r: 3, shape: 'drop' },
      { d: curve('-73,-184 -80,-210 -70,-236 -62,-262 -36,-288 -14,-308 0,-332 14,-308 36,-288 62,-262 70,-236 80,-210 73,-184'), gap: 13, r: 2 },
    ],
    holes: [{ x: -66, y: -322, r: 4, shape: 'star' }, { x: 66, y: -322, r: 4, shape: 'star' }],
  },
  ...[-1, 1].flatMap((side): Sheet[] => [
    { d: loop(`${side * 90 - 27},-196! ${side * 90 - 24},-180 ${side * 90 - 15},-168! ${side * 90 + 15},-168! ${side * 90 + 24},-180 ${side * 90 + 27},-196!`), dye: ['#cf7a66', '#92476b'], ink: 2.4, edge: 0.5, rows: [{ d: `M${side * 90 - 16},-184L${side * 90 + 16},-184`, gap: 8, r: 2, shape: 'drop' }] },
    { d: loop(`${side * 90 - 24},0! ${side * 90 - 20},-16 ${side * 90 - 13},-24! ${side * 90 + 13},-24! ${side * 90 + 20},-16 ${side * 90 + 24},0!`), dye: ['#cf7a66', '#92476b'], ink: 2.4, edge: 0.5 },
  ]),
]

/** What hangs in the street behind the arches: carpets, pots, cages, all of it for sale. Hangs from 0,0. */
const farDye: Dye = ['#d79a94', '#b9788c']
const plainly = (d: string, more: Partial<Sheet> = {}): Sheet => ({ d, dye: farDye, ink: 0, edge: 0.3, ...more })
const wares: Art[] = [
  [plainly(loop('-34,0! 34,2! 32,60 35,118! -33,116! -30,60')), ...numbers(9).map((i) => plainly(limb([[-31 + i * 7.7, 114, 1.6], [-31 + i * 7.7, 128, 1.2]])))],
  [0, 1, 2, 3].flatMap((i) => placed([plainly('M-1.4,0L1.4,0L1.4,22L-1.4,22Z'), plainly(loop('-12,20! 12,20! 9,30 20,44 14,62 -14,62 -20,44 -9,30'))], { x: (i % 2) * 22 - 11, y: i * 34, size: 0.8 })),
  [plainly('M-1.4,0L1.4,0L1.4,30L-1.4,30Z'), plainly(`${loop('-24,96! -26,54 -14,34 0,28 14,34 26,54 24,96!')}${numbers(5).map((i) => poly(`${-20 + i * 8.6},50 ${-15 + i * 8.6},50 ${-15 + i * 8.6},90 ${-20 + i * 8.6},90`)).join('')}`), plainly(loop('-8,72 0,62 9,66 14,64 9,72 2,80'))],
  numbers(7).map((i) => plainly(loop(`${-60 + i * 20 - 9},${Math.sin((i / 6) * Math.PI) * 26}! ${-60 + i * 20 + 9},${Math.sin((i / 6) * Math.PI) * 26}! ${-60 + i * 20},${Math.sin((i / 6) * Math.PI) * 26 + 24}!`))),
]

// ---- above the stage

/** Runs along the upper edge, 1300 wide, hangs from 0,0 in its middle. */
const rail: Sheet[] = [
  { d: poly('-652,-20 652,-20 652,17 -652,17'), dye: ['#8a2249', '#5a153a'], rows: [{ d: 'M-640,5L640,5', gap: 20, r: [4.2, 4.2], shape: ['diamond', 'round'] }] },
  { d: poly('-652,14 652,14 652,24 -652,24'), dye: ['#f0a52a', '#c4711c'], ink: 3, rows: [{ d: 'M-645,19L645,19', gap: 11, r: 1.7 }] },
]
/** Tongues of hide under the rail, each on its own nail. */
const lappet = (dye: Dye, long: number, shape: 'moon' | 'drop' | 'star'): Sheet[] => [
  { d: loop(`-5,${long + 6} 0,${long + 1} 5,${long + 6} 4,${long + 15} -4,${long + 15}`), dye: 'saffron', ink: 2.4 },
  {
    d: loop(`-31,-4! 31,-4! 32,${long * 0.42} 20,${long * 0.72} 6,${long * 0.86} 0,${long + 3}! -6,${long * 0.86} -20,${long * 0.72} -32,${long * 0.42}`),
    dye, ink: 3.4,
    rows: [{ d: curve(`-23,4 -24,${long * 0.4} -13,${long * 0.63} 0,${long * 0.78} 13,${long * 0.63} 24,${long * 0.4} 23,4`), gap: 8, r: 1.8 }],
    holes: [{ x: 0, y: long * 0.32, r: 6.4, shape }],
  },
]
const lappets: Art[] = [lappet(['#b52b52', '#7a1840'], 44, 'drop'), lappet(['#3f4aa6', '#25265f'], 32, 'moon'), lappet(['#1f8d98', '#0e5168'], 40, 'star'), lappet(['#6b41a6', '#3b2370'], 32, 'drop')]

const chain = (length: number): Sheet[] => numbers(Math.floor(length / 9)).map((i): Sheet => ({ d: oval(0, 4 + i * 9, 2.6, 4.6), dye: 'saffron', ink: 1.8, edge: 0 }))
/** Hanging lamps; each hangs from 0,0 on a chain of its own length. */
const lampOn = (length: number, body: Sheet[]): Sheet[] => glue(chain(length), placed(body, { y: length }))
const lanterns: Art[] = [
  lampOn(48, [
    { d: loop('-8,-4! 8,-4! 13,10! -13,10!'), dye: 'saffron', ink: 3 },
    {
      d: loop('-12,8! 12,8! 30,22 39,44 31,66 12,80! -12,80! -31,66 -39,44 -30,22'), dye: 'turquoise',
      rows: [{ d: curve('-34,44 0,49 34,44'), gap: 11.4, r: 4.6, shape: 'diamond' }, { d: curve('-25,24 0,29 25,24'), gap: 9, r: 2.8, shape: 'drop' }, { d: curve('-25,64 0,69 25,64'), gap: 8.6, r: 2.4 }],
      patches: [{ d: loop('-46,34! 0,40 46,34! 46,54! 0,60 -46,54!'), dye: 'madder', ink: 2.2 }],
    },
    { d: loop('-11,79! 11,79! 6,90 0,106! -6,90'), dye: 'saffron', ink: 3 },
  ]),
  lampOn(92, [
    { d: loop('0,-6! 9,8 30,2! 26,22 46,32! 29,42 38,62! 17,60 9,78 0,92! -9,78 -17,60 -38,62! -29,42 -46,32! -26,22 -30,2! -9,8'), dye: 'saffron', rows: [{ d: oval(0, 34, 19), gap: 11.9, r: 4, shape: 'drop' }], holes: [{ x: 0, y: 34, r: 7, shape: 'star' }, { x: 0, y: 8, r: 2.4 }, { x: 0, y: 68, r: 3 }, { x: -31, y: 33, r: 2.6 }, { x: 31, y: 33, r: 2.6 }, { x: -22, y: 13, r: 2.2 }, { x: 22, y: 13, r: 2.2 }, { x: -25, y: 52, r: 2.2 }, { x: 25, y: 52, r: 2.2 }] },
  ]),
  lampOn(34, [
    { d: loop('-7,-3! 7,-3! 10,8! -10,8!'), dye: 'saffron', ink: 2.8 },
    { d: loop('-9,7! 9,7! 13,20 27,32 25,50 12,60! -12,60! -25,50 -27,32 -13,20'), dye: 'madder', rows: [{ d: curve('-20,40 0,45 20,40'), gap: 9.6, r: 3.6, shape: 'drop' }, { d: curve('-14,24 0,27 14,24'), gap: 7, r: 1.8 }, { d: curve('-15,53 0,55 15,53'), gap: 7, r: 1.8 }] },
    { d: loop('-10,59! 10,59! 0,74!'), dye: 'saffron', ink: 2.8 },
  ]),
  lampOn(66, [
    { d: loop('0,-6! 12,5 15,12! -15,12! -12,5'), dye: 'saffron', ink: 3 },
    { d: poly('-14,11 14,11 26,28 20,72 -20,72 -26,28'), dye: 'violet', rows: [{ d: 'M-17,30L17,30', gap: 8.5, r: 2 }, { d: 'M-15,64L15,64', gap: 7.5, r: 2 }], holes: [{ x: 0, y: 47, r: 10, shape: 'diamond' }, { x: -13, y: 47, r: 3.6 }, { x: 13, y: 47, r: 3.6 }], lines: [{ d: 'M-26,28L26,28', w: 2 }] },
    { d: loop('-22,71! 22,71! 12,82 0,86 -12,82'), dye: 'saffron', ink: 3, rows: [{ d: 'M-11,77L11,77', gap: 7, r: 1.5 }] },
  ]),
  lampOn(52, [
    { d: loop('-7,-3! 7,-3! 9,7! -9,7!'), dye: 'saffron', ink: 2.8 },
    { d: loop('-9,6! 9,6! 22,22 18,36 0,41! -18,36 -22,22'), dye: 'leaf', rows: [{ d: curve('-14,25 0,29 14,25'), gap: 9, r: 3.4, shape: 'drop' }] },
    { d: loop('-13,40! 13,40! 22,54 10,70 0,84! -10,70 -22,54'), dye: 'rose', rows: [{ d: curve('-14,54 0,58 14,54'), gap: 9, r: 3, shape: 'diamond' }], holes: [{ x: 0, y: 69, r: 2.4 }] },
  ]),
]

// ---- the front edge

/** The board along the front of the stage, and the shells of its small lights. */
const board: Sheet[] = [
  { d: poly('-8,449 1288,449 1288,474 -8,474'), dye: ['#4a2146', '#2a1230'], ink: 3, edge: 0.6, lines: [{ d: 'M-4,455L1284,455', w: 1.4, taper: 'none' }, { d: 'M-4,469L1284,469', w: 1.4, taper: 'none' }] },
]
const shell: Sheet = { d: loop('-11,-1! -9,6 0,10 9,6 11,-1! 6,-4 0,-2 -6,-4'), dye: ['#f3a92b', '#a8541c'], ink: 2.2, edge: 0.5, lines: [{ d: 'M0,0L0,8M-5,0L-3.4,7M5,0L3.4,7', w: 1.2 }] }

// ---- the counter

/** Ten arched niches for tea glasses, in two rows; the light stands in them. */
const niches = numbers(10).map((i) => ({ x: 48 + (i % 5) * 41, y: 387 + Math.floor(i / 5) * 53 }))
const niche = ({ x, y }: { x: number; y: number }): string => loop(`${x - 16},${y}! ${x - 16},${y - 25} ${x - 11},${y - 36} ${x},${y - 43}! ${x + 11},${y - 36} ${x + 16},${y - 25} ${x + 16},${y}!`)
const counter: Sheet[] = [
  {
    d: loop('20,330! 244,330! 243,390 246,454! 18,454! 21,390'), dye: ['#b72a47', '#7c1b3d'], span: [330, 454],
    cuts: niches.map(niche),
    rows: [{ d: 'M27.5,342L27.5,448', gap: 15, r: 3, shape: 'diamond' }, { d: 'M236.5,342L236.5,448', gap: 15, r: 3, shape: 'diamond' }],
    holes: numbers(8).map((i) => ({ x: 68.5 + (i % 4) * 41, y: 350 + Math.floor(i / 4) * 53, r: 2.4 })),
  },
  { d: loop('12,316! 252,316! 249,325 246,334! 18,334! 15,325'), dye: ['#f3a92b', '#c9731a'], rows: [{ d: 'M26,325L238,325', gap: 11.8, r: [2.6, 2.6], shape: ['drop', 'round'] }] },
]

// ---- the door

const opening = '1158,404! 1158,214 1150,182 1166,146 1186,124 1208,98! 1230,124 1250,146 1266,182 1258,214 1258,404!'
const wall: Sheet[] = [
  {
    d: `${poly('1128,-10 1290,-10 1290,406 1128,406')}${loop(opening)}`, dye: ['#74305f', '#4a1b4c'], span: [-10, 406],
    rows: [
      { d: 'M1139,30L1139,400', gap: 18.5, r: 4, shape: 'diamond' },
      { d: 'M1276,30L1276,400', gap: 18.5, r: 4, shape: 'diamond' },
      { d: oval(1208, 56, 20), gap: 12.5, r: 4.2, shape: 'drop' },
      { d: oval(1208, 56, 9), gap: 9.4, r: 1.8 },
    ],
    holes: [{ x: 1208, y: 56, r: 5, shape: 'star' }, { x: 1160, y: 84, r: 7, shape: 'moon' }, { x: 1254, y: 84, r: 6, shape: 'star' }],
  },
  {
    d: `${loop('1149,406! 1149,214 1139,180 1156,140 1179,115 1208,80! 1237,115 1260,140 1277,180 1267,214 1267,406!')}${loop(opening)}`, dye: 'saffron', ink: 3,
    rows: [{ d: curve('1153.5,396 1153.5,214 1145,181 1161,143 1182,120 1208,90 1234,120 1255,143 1271,181 1262.5,214 1262.5,396'), gap: 10, r: 1.9 }],
  },
]
const steps: Sheet[] = [
  { d: loop('1122,403! 1292,403! 1292,430! 1120,430!'), dye: ['#c98a5c', '#8f4f4a'], ink: 3.4, rows: [{ d: 'M1132,417L1284,417', gap: 19, r: 2.6, shape: 'slit', turn: 90 }] },
  { d: loop('1112,428! 1292,428! 1292,456! 1110,456!'), dye: ['#b0705a', '#74374a'], ink: 3.4, rows: [{ d: 'M1124,441L1284,441', gap: 16, r: 3, shape: 'diamond' }] },
]
/** One leaf, hinged at 0,0 on its right side; the light of the street comes through its cuts. */
const leaf: Sheet[] = [
  {
    d: loop('0,4! 0,-190 6,-222 -8,-258 -28,-280 -50,-306! -72,-280 -92,-258 -106,-222 -100,-190 -100,4!'), dye: ['#1c8c98', '#0c4a63'],
    patches: [{ d: poly('-120,-70 10,-70 10,-54 -120,-54'), dye: 'saffron' }, { d: poly('-120,-196 10,-196 10,-180 -120,-180'), dye: 'saffron' }],
    rows: [
      { d: oval(-50, -126, 30), gap: 15.7, r: 5.4, shape: 'drop' }, { d: oval(-50, -126, 15), gap: 11.8, r: 2.4 },
      { d: oval(-50, -228, 17), gap: 13.3, r: 4.4, shape: 'drop' },
      { d: 'M-90,-62L-10,-62', gap: 10, r: 2.2 }, { d: 'M-90,-188L-10,-188', gap: 10, r: 2.2 },
      { d: 'M-82,-14L-18,-14', gap: 16, r: 5, shape: 'diamond' }, { d: 'M-82,-38L-18,-38', gap: 16, r: 5, shape: 'diamond' },
    ],
    holes: [{ x: -50, y: -126, r: 7, shape: 'star' }, { x: -50, y: -228, r: 4 }],
  },
  { d: `${oval(-88, -112, 7)}${oval(-88, -112, 3.6)}`, dye: 'saffron', ink: 2.4 },
]
/** The other side of the street, through the door. */
const street: Sheet[] = [
  { d: loop('1140,410! 1140,322! 1152,322! 1152,300! 1170,282! 1188,300! 1188,316! 1206,316! 1206,410!'), dye: ['#c79aa0', '#94627e'], ink: 1.6, edge: 0.4, holes: [{ x: 1170, y: 316, r: 5, shape: 'drop' }, { x: 1192, y: 344, r: 4.4, shape: 'drop' }, { x: 1168, y: 348, r: 4.4, shape: 'drop' }] },
  { d: loop('1204,410! 1204,338! 1216,338! 1216,268! 1222,252 1231,246! 1240,252 1246,268! 1246,330! 1280,330! 1280,410!'), dye: ['#b98a98', '#845472'], ink: 1.6, edge: 0.4, holes: [{ x: 1231, y: 282, r: 5, shape: 'drop' }, { x: 1231, y: 312, r: 5, shape: 'drop' }, { x: 1262, y: 356, r: 5, shape: 'drop' }] },
  { d: loop('1150,410! 1150,392 1180,386 1212,392 1240,387 1270,392 1270,410!'), dye: ['#a9788e', '#7a4a68'], ink: 1.6, edge: 0.4 },
]

// ---- the runner

/** From everyday stripes to the one the museum thinks is a copy: every better carpet is finer and brighter. */
interface Weave { dyes: [Dye, Dye]; last: Dye; trim: Dye; /** Cut into both sides of every field. */ side: HoleShape; fine: number }
const weaves: Weave[] = [
  { dyes: [['#a5303f', '#6b1c33'], ['#1f6c78', '#10394d']], last: ['#bd7620', '#7d410f'], trim: ['#d9a768', '#a06c3e'], side: 'slit', fine: 0 },
  { dyes: [['#c42745', '#8a1537'], ['#167f90', '#0b4a63']], last: ['#e08c1a', '#ab540f'], trim: ['#f3cf92', '#cf9a58'], side: 'diamond', fine: 1 },
  { dyes: [['#6f3dab', '#43207a'], ['#2550ae', '#182a70']], last: ['#e08c1a', '#ab540f'], trim: 'saffron', side: 'drop', fine: 2 },
  { dyes: [['#a31c4c', '#5f0f38'], ['#1d6f57', '#0d4038']], last: ['#eb9a1a', '#b0560c'], trim: ['#ffcf6b', '#e0862a'], side: 'star', fine: 3 },
  { dyes: [['#2b2f86', '#161747'], ['#5b1f63', '#331040']], last: ['#f6ab1c', '#c4650a'], trim: ['#ffdf7e', '#f0a52a'], side: 'moon', fine: 4 },
]
const finest = weaves.length - 1
const tileCache = new Map<string, Art>()

/** All fields are cut from the same skin, so that a longer runner is not a darker one. */
const carpetSeed = 1414915568

/** One field of a carpet, from 0,0 to w,h. Its middle stays calm: there lies the number. */
export function tileArt(w: number, h: number, carpet: number, place: 'home' | 'odd' | 'even' | 'last'): Art {
  const level = Math.min(carpet, finest)
  const key = [w, h, level, place].join()
  let art = tileCache.get(key)
  if (!art) tileCache.set(key, (art = place === 'home' ? doormat(w, h, weaves[level]!) : drawTile(w, h, weaves[level]!, place)))
  return art
}

const band = (w: number, from: number, to: number): string => poly(`-4,${from} ${w + 4},${from} ${w + 4},${to} -4,${to}`)

function drawTile(w: number, h: number, { dyes, last, trim, side, fine }: Weave, place: 'odd' | 'even' | 'last'): Sheet[] {
  const teeth = Math.floor((w - 12) / 8)
  const zigzag = (y: number, up: number): string => `M6,${y}${numbers(teeth).map((i) => `L${6 + ((i + 1) * (w - 12)) / teeth},${y + (i % 2 ? 0 : up)}`).join('')}`
  const x = fine > 1 ? 21 : 17
  const gap = [0, 9, 6.8, 6.4, 5.2][fine]!
  const other = dyes[place === 'even' ? 0 : 1]
  return [{
    d: poly(`0,0 ${w},0 ${w},${h} 0,${h}`), dye: place === 'last' ? last : dyes[place === 'even' ? 1 : 0], ink: 3, edge: 0.7, seed: carpetSeed,
    patches: [
      { d: band(w, -4, 7.4), dye: trim, ink: 1.8 },
      { d: band(w, h - 7.4, h + 4), dye: trim, ink: 1.8 },
      ...(fine ? [] : [{ d: band(w, 10, 13), dye: other, ink: 1.2 }, { d: band(w, h - 13, h - 10), dye: other, ink: 1.2 }]),
    ],
    lines: fine ? [{ d: zigzag(5.6, -3), w: 1.5, taper: 'none' }, { d: zigzag(h - 5.6, 3), w: 1.5, taper: 'none' }] : [],
    rows: fine ? [12.6, h - 12.6].flatMap((y) => [[8, x + 13], [w - x - 13, w - 8]].map(([from, to]) => ({ d: `M${from},${y}L${to},${y}`, gap, r: 0.17 * gap }))) : [],
    holes: [[x, 0], [w - x, 180]].map(([at, turn]) => ({ x: at!, y: h / 2, r: fine ? 6 + fine * 0.6 : 5, shape: side, turn: side === 'slit' ? 90 : side === 'star' ? 0 : turn! })),
  }]
}

/** In front of the counter lies no number, but a mat of straw that says where home is. */
function doormat(w: number, h: number, { trim }: Weave): Sheet[] {
  const straw = numbers(Math.floor((w - 16) / 6)).map((i) => 9 + i * 6)
  return [
    {
      d: poly(`0,0 ${w},0 ${w},${h} 0,${h}`), dye: ['#94592f', '#5b301f'], ink: 3, edge: 0.8, seed: carpetSeed,
      patches: [{ d: band(w, -4, 5), dye: trim, ink: 1.8 }, { d: band(w, h - 5, h + 4), dye: trim, ink: 1.8 }],
      lines: [{ d: straw.map((x, i) => `M${x},7.5L${x + (i % 2 ? 1 : -1)},14M${x},${h - 14}L${x + (i % 2 ? -1 : 1)},${h - 7.5}`).join(''), w: 1.3 }],
      holes: [{ x: w / 2 - 34, y: h / 2, r: 5.4, shape: 'diamond' }, { x: w / 2 + 34, y: h / 2, r: 5.4, shape: 'diamond' }, { x: w / 2 - 50, y: h / 2, r: 3, shape: 'diamond' }, { x: w / 2 + 50, y: h / 2, r: 3, shape: 'diamond' }],
    },
    ...placed(signs.find(({ id }) => id === 'home')!.art, { x: w / 2, y: h / 2 + 0.5, size: 0.36 }).map((sheet): Sheet => ({ ...sheet, dye: 'bone', ink: 2 })),
  ]
}

/** A number is a piece of cloth of its own, 70 × 35 around 0,0, pulled tight at its corners. */
const patch: Sheet = { d: loop('-35,-17.5! 0,-14.5 35,-17! 32.6,0 34.5,17.5! 0,15 -34.5,17! -32.6,0'), dye: ['#fff3d6', '#f2c98c'], ink: 3, edge: 0.45 }
/** The threads that hold it on the carpet. */
const stitches: Sheet[] = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => ({ d: limb([[x! * 28, y! * 11.5, 1.5], [x! * 38, y! * 19, 1.5]]), dye: 'saffron', ink: 1.6, edge: 0 }))
const thread = (points: [number, number][]): Sheet => ({ d: limb(points.map(([x, y], i): [number, number, number] => [x, y, i === points.length - 1 ? 0.7 : 1.1])), dye: ['#ffcf7a', '#d98f3a'], ink: 1, edge: 0 })
/** The threads it leaves while somebody carries it: not much, for it may come back. */
const vacant: Sheet[] = [
  thread([[-30, -13], [-35, -17], [-33, -21]]), thread([[31, -13], [36, -16], [39, -14]]), thread([[31, 13], [35, 17]]), thread([[-31, 13], [-36, 15], [-38, 19]]),
]
/** Its place when it is gone for good: the warp of the carpet, and loose ends. */
const bare: Sheet[] = [
  { d: loop('-36,-15! -27,-18 -20,-15! -9,-18 2,-15.5 12,-18.5! 24,-16 36,-17! 33,-6 36,3! 33,10 35,17! 20,15 9,18.5! -4,15.5 -16,18 -25,15.5! -36,17.5! -33,7 -36,-3! -33,-9'), dye: ['#38162a', '#220c1a'], ink: 2, edge: 0 },
  ...numbers(11).map((i): Sheet => ({ d: limb([[-29 + i * 5.8, -14 + (i % 3), 0.85], [-28.6 + i * 5.8, 0, 0.85], [-29 + i * 5.8, 13.5 - ((i * 2) % 3), 0.85]]), dye: ['#c0905c', '#94643e'], ink: 0, edge: 0 })),
  thread([[-22, 13], [-25, 20], [-20, 24], [-22, 28]]), thread([[8, 14], [11, 21], [6, 25]]), thread([[27, 12], [32, 19], [30, 25]]), thread([[-34, -12], [-40, -16], [-42, -11]]), thread([[33, -12], [39, -17], [43, -14]]),
]

/** The end of the runner: a fringe. Hangs to the left of 0,0. */
const fringe: Sheet[] = numbers(6).map((i) => ({ d: limb([[1, 5 + i * 7.4, 2], [-9, 6 + i * 7.4, 1.7], [-15, 7.4 + i * 7.4, 1.5]]), dye: 'bone', ink: 1.8, edge: 0.3 }))
/** A rolled carpet from its end; its middle is 0,0. */
const roll: Sheet[] = [
  { d: loop('0,-26 18,-19 26,0 19,18 0,26 -18,19 -26,0 -19,-18'), dye: ['#f3b04a', '#a8431f'], ink: 3.6 },
  { d: loop('0,-19 13,-14 19,0 13,13 0,19 -13,14 -19,0 -14,-13'), dye: ['#c42c4a', '#7c1434'], ink: 2.4 },
  { d: loop('0,-12 9,-8 12,0 8,8 0,12 -8,9 -12,0 -8,-8'), dye: 'saffron', ink: 2.2, rows: [{ d: oval(0, 0, 8.4), gap: 6.6, r: 1.3 }] },
  { d: loop('0,-5 5,0 0,5 -5,0'), dye: 'ink', ink: 1.6 },
]

export const shop = {
  bay, bayWidth, wares, rail, lappets, lanterns, counter, niches, wall, steps, leaf, street, board, shell, patch, stitches, vacant, bare, fringe, roll,
}

const listed = (name: string, arts: readonly Art[]): SetDef[] => arts.map((art, i) => ({ id: `${name}${i + 1}`, art }))
export const sets: SetDef[] = [
  ...(['drape', 'panel', 'pelmet', 'balcony'] as const).map((id) => ({ id, art: house[id] })),
  ...(['bay', 'counter', 'wall', 'steps', 'leaf', 'street', 'fringe', 'roll', 'patch', 'stitches', 'vacant', 'bare'] as const).map((id) => ({ id, art: shop[id] })),
  ...listed('ware', wares), ...listed('lappet', lappets), ...listed('lantern', lanterns),
  ...listed('extra', people.extras), ...listed('passer', people.passers), ...listed('onlooker', people.onlookers), ...listed('head', people.hallHeads.map(({ art, hat }) => glue(art, hat ?? []))),
  ...weaves.flatMap((_, i) => (['home', 'even', 'odd', 'last'] as const).map((place) => ({ id: `carpet${i + 1}-${place}`, art: tileArt(144, 47, i, place) }))),
]
