// Ribbons tied to cards. 0,0 lies between the two slits in the upper edge of the card (`cardLayout.ribbon`); what hangs, hangs from there.
// At hand size they are 30 pixels wide, so every one has a colour and an outline of its own.
import { glue, placed } from './art.ts'
import { curve, limb, loop, oval } from './path.ts'
import type { Art, Dye, Hole, RibbonArt, Sheet } from './types.ts'

const slits: Sheet[] = [-13, 13].map((x) => ({ d: limb([[x, -7, 2.4], [x, 8, 2.4]]), dye: 'ink', ink: 1.4, edge: 0 }))
/** The bit of ribbon that shows between the slits. */
const threaded = (dye: Dye): Sheet[] => [...slits, { d: loop('-14,-6! 0,-8 14,-6! 14,7! 0,8 -14,7!'), dye, ink: 3 }]
const corded = (dye: Dye): Sheet[] => [...slits, { d: limb([[-13, 0, 3.4], [0, 2, 3.8], [13, 0, 3.4]]), dye, ink: 2.6 }]

/** Two small feet, one step after the other; `way` is 1 for down the ribbon and -1 for up. */
const steps = (places: [x: number, y: number][], way: 1 | -1): Hole[] => places.flatMap(([x, y]) => [
  { x, y, r: 3.4, shape: 'drop' as const, turn: way > 0 ? 0 : 180 },
  { x, y: y + 6 * way, r: 1.7 },
])

// Red, quick: already gone, only its tails are still here
const red = glue(slits,
  { d: loop('4,-2! 24,12 44,28 66,24 88,36! 76,42 78,56! 54,44 34,42 14,26 -8,8!'), dye: ['#b3203f', '#7d0f30'], ink: 3.4, lines: [{ d: curve('16,16 38,32 62,33'), w: 1.8 }] },
  { d: loop('-14,-8! 14,-12 36,-20 60,-8 82,-10 108,-22! 99,-6 112,7! 84,12 60,15 36,4 14,10 -14,9!'), dye: ['#ff5a63', '#c4213f'], ink: 3.4, lines: [{ d: curve('20,-2 40,-8 62,4 88,1'), w: 1.8 }], rows: [{ d: curve('8,-3 36,-13 60,-1 90,-7'), gap: 11, r: 2.2, shape: 'slit', turn: 90 }] },
)

// Blue, comes back: down, round and up again
const blue = glue(slits,
  { d: loop('13,40! 50,38! 31,8!'), dye: ['#8fa2ff', '#5a66d8'], ink: 3.4 },
  { d: limb([[31, 40, 9], [30, 58, 9], [14, 74, 9.4], [-4, 64, 9.4]], 'flat', 'flat'), dye: ['#8fa2ff', '#5a66d8'], ink: 3.4 },
  { d: limb([[0, -7, 11], [-7, 20, 10.4], [-10, 46, 10], [2, 70, 9.4]], 'flat', 'flat'), dye: 'indigo', ink: 3.4, rows: [{ d: curve('-4,12 -9,40 -4,58'), gap: 11, r: 2.8, shape: 'moon', turn: 90 }] },
)

// Gold, once more: a prize, and the same prize again
const rosette = (r: number): Sheet[] => {
  const pleats = 14
  const rim = Array.from({ length: pleats * 2 }, (_, i) => { const a = (i / (pleats * 2)) * 2 * Math.PI, far = i % 2 ? r * 0.87 : r; return `${(Math.cos(a) * far).toFixed(1)},${(Math.sin(a) * far).toFixed(1)}` }).join(' ')
  return [
    { d: loop(rim), dye: ['#ffcf3f', '#e08d10'], ink: 3.4, lines: Array.from({ length: pleats }, (_, i) => { const a = ((i + 0.5) / pleats) * 2 * Math.PI; return { d: `M${Math.cos(a) * r * 0.5},${Math.sin(a) * r * 0.5}L${Math.cos(a) * r * 0.84},${Math.sin(a) * r * 0.84}`, w: 1.4 } }) },
    { d: oval(0, 0, r * 0.52), dye: 'bone', ink: 2.8, holes: [{ x: 0, y: 0, r: r * 0.36, shape: 'star' }] },
  ]
}
const gold = glue(slits,
  { d: loop('-10,20! 6,20! 2,58 -2,92! -10,82 -20,88! -16,54'), dye: 'saffron', ink: 3.2 },
  { d: loop('6,20! 22,20! 28,54 34,84! 24,82 17,92! 10,58'), dye: 'saffron', ink: 3.2 },
  placed(rosette(18), { x: 7, y: 50 }),
  placed(rosette(26), { x: 0, y: 10 }),
)

// Green, one closer: a bow for a present, and steps that come toward you
const green = glue(slits,
  { d: loop('-2,4! -10,24 -22,46 -26,74! -15,70 -8,82! -4,54 8,8!'), dye: ['#3f9a49', '#1c653a'], ink: 3.4, holes: steps([[-13, 40], [-17, 58]], 1) },
  { d: loop('-2,6! 6,28 12,52 10,86! 20,79 32,84! 32,54 22,26 10,2!'), dye: ['#3f9a49', '#1c653a'], ink: 3.4, holes: steps([[16, 36], [21, 56]], 1) },
  ...([-1, 1] as const).map((s): Sheet => ({
    d: `${loop(`0,0! ${14 * s},-18 ${36 * s},-20 ${42 * s},-2 ${34 * s},14 ${14 * s},11`)}${loop(`${14 * s},-2! ${26 * s},-9 ${33 * s},-7 ${33 * s},2 ${24 * s},5`)}`,
    dye: 'leaf', ink: 3.4,
  })),
  { d: loop('-10,-9! 0,-12 10,-9! 11,10! 0,13 -10,10!'), dye: 'leaf', ink: 3.2, lines: [{ d: 'M-3,-6L-2,7', w: 1.6 }, { d: 'M4,-6L3,7', w: 1.6 }] },
)

// Black, one back: a stiff band, and steps that walk away from you
const night: Dye = ['#5a4a60', '#23142a']
const black = glue(slits,
  { d: loop('-14,-8! 14,-8! 15,30 13,66 15,96! 0,82! -15,97! -13,60 -15,30'), dye: night, ink: 3.4, patches: [-1, 1].map((s) => ({ d: loop(`${8.4 * s},-12! ${20 * s},-12! ${20 * s},110! ${8.4 * s},110!`), dye: 'bone' as const, ink: 1.6 })), holes: steps([[-3.6, 70], [3.6, 55], [-3.6, 40], [3.6, 25], [-3.6, 10]], -1) },
)

// Evil-eye bead: glass that never blinks
const bead = glue(corded('madder'),
  { d: limb([[0, 2, 3], [-1, 12, 3], [0, 22, 3]]), dye: 'madder', ink: 2.4 },
  { d: oval(0, 15, 6), dye: 'saffron', ink: 2.8 },
  { d: limb([[0, 70, 2.4], [0, 92, 2.4]]), dye: 'madder', ink: 2 },
  { d: oval(0, 80, 5), dye: 'saffron', ink: 2.6 }, { d: loop('0,84 7,96 0,104 -7,96'), dye: 'turquoise', ink: 2.8 },
  { d: oval(0, 46, 27), dye: ['#3f62e8', '#1d2f9c'], ink: 3.6 },
  { d: oval(0, 46, 18), dye: 'steam', ink: 0, edge: 0.2 },
  { d: oval(0, 47, 12), dye: ['#49c8ea', '#1f8fc0'], ink: 0, edge: 0.2 },
  { d: oval(0, 48, 6), dye: 'ink', ink: 0, edge: 0, holes: [{ x: 2, y: 46, r: 1.8 }] },
)

// Bell: somebody comes when it rings
const bell = glue(corded('turquoise'),
  { d: limb([[0, 2, 3.4], [2, 12, 3.4], [2, 24, 3.4]]), dye: 'turquoise', ink: 2.6 },
  placed([
    { d: limb([[0, 48, 2.4], [2, 60, 2.6], [4, 66, 6]]), dye: 'walnut', ink: 3 },
    { d: `${oval(0, 2, 7)}${oval(0, 2, 3)}`, dye: 'saffron', ink: 2.8 },
    { d: loop('-9,8! 0,4 9,8! 17,20 19,38 30,52! 0,58 -30,52! -19,38 -17,20'), dye: 'saffron', ink: 3.6, patches: [{ d: loop('-40,40! 0,45 40,40! 40,48! 0,53 -40,48!'), dye: 'copper', ink: 1.8 }], rows: [{ d: curve('-13,30 0,33 13,30'), gap: 8.6, r: 3, shape: 'drop' }] },
  ], { x: 2, y: 22, turn: 13 }),
)

// Coin string: paid by the handful
const coinAt = (x: number, y: number, r: number): Sheet => ({ d: oval(x, y, r), dye: ['#ffcf3f', '#dd8410'], ink: 3, holes: [{ x, y, r: r * 0.46, shape: 'star' }], rows: [{ d: oval(x, y, r * 0.74), gap: r * 0.58, r: 0.9 }] })
const coins = glue(slits, placed(slits, { x: 78, y: 0 }),
  { d: limb([[-13, 0, 3], [6, 16, 3], [39, 25, 3], [72, 16, 3], [91, 0, 3]]), dye: 'walnut', ink: 2.4 },
  coinAt(-4, 16, 10.5), coinAt(82, 16, 10.5), coinAt(15, 30, 12.5), coinAt(63, 30, 12.5), coinAt(39, 38, 15),
)

// Slip knot: a rope that will not leave without this card
const rope: Dye = ['#ffe3ae', '#d9a765']
const strand = (points: [number, number][], r = 6.6): Sheet => {
  const d = curve(points.map(([x, y]) => `${x},${y}`).join(' '))
  return { d: limb(points.map(([x, y]) => [x, y, r])), dye: rope, ink: 3.4, rows: [{ d, gap: 7, r: 3.2, shape: 'slit', turn: 32 }] }
}
const frayed = (x: number, y: number): Sheet[] => [-6, 0, 6].map((off) => ({ d: limb([[x, y - 5, 2.4], [x + off * 0.6, y + 6, 2.2], [x + off * 1.5, y + 14, 1.4]]), dye: rope, ink: 2 }))
const knot = glue(slits,
  strand([[-13, 0], [-12, 14], [2, 30]]), strand([[13, 0], [12, 14], [-2, 30]]),
  frayed(-20, 80), frayed(22, 72),
  strand([[14, 44], [-6, 56], [-20, 80]]), strand([[-14, 44], [8, 54], [22, 72]]),
  strand([[-4, 28], [-24, 28], [-24, 48], [-4, 50], [14, 44]]),
  strand([[-10, 46], [6, 30], [24, 26], [27, 44], [10, 50]]),
)

// Tassel: heavy enough to swing one tile farther
const plum: Dye = ['#a978ee', '#5f34ac']
const tassel = glue(corded('saffron'),
  { d: limb([[0, 2, 3], [0, 18, 3]]), dye: 'saffron', ink: 2.4 },
  { d: loop('-10,40! 10,40! 18,62 23,94! 17,99! 13,93! 8,102! 3,95! -3,103! -8,95! -13,100! -17,93! -23,95! -18,62'), dye: plum, ink: 3.4, lines: ['-6,50 -11,72 -13,88', '0,50 -1,74 -2,92', '6,50 9,72 11,88'].map((d) => ({ d: curve(d), w: 2 })) },
  { d: oval(0, 25, 13), dye: plum, ink: 3.4, rows: [{ d: curve('-9,22 0,27 9,22'), gap: 6.4, r: 2, shape: 'diamond' }] },
  { d: loop('-12,34! 12,34! 13,45! -13,45!'), dye: 'saffron', ink: 3, rows: [{ d: 'M-8,39.5L8,39.5', gap: 5.4, r: 1.4 }] },
)

// Patchwork: one piece of every kind of card, each with its own edge
const stitches = (y: number): Sheet[] => [-12, -4, 4, 12].map((x) => ({ d: limb([[x - 1, y - 6, 1.7], [x + 1, y + 6, 1.7]]), dye: 'bone', ink: 1.6 }))
const patchwork = glue(slits,
  { d: loop('-20,58! 21,56! 23,94! 15,82! 8,96! 0,83! -7,97! -14,84! -22,95!'), dye: 'violet', ink: 3.4, holes: [{ x: 0, y: 72, r: 6, shape: 'diamond' }] },
  { d: loop('-22,28! 19,30! 24,38 19,45! 24,52 19,60! -21,61! -27,54 -22,46! -27,38'), dye: 'turquoise', ink: 3.4, holes: [{ x: -1, y: 45, r: 6.4, shape: 'moon' }] },
  { d: loop('-15,-8! 15,-8! 17,0! 23,0! 23,8! 17,8! 17,15! 23,15! 23,23! 17,23! 17,32! -18,31! -18,23! -24,23! -24,15! -17,15! -17,8! -23,8! -23,0! -16,0!'), dye: 'madder', ink: 3.4, holes: [{ x: 0, y: 13, r: 6, shape: 'star' }] },
  stitches(30), stitches(59),
)

// Loose thread: twice as strong while it lasts, and it does not last
const thread = glue(
  { d: limb([[4, 34, 2], [-16, 50, 2], [-4, 62, 2], [12, 52, 2], [2, 44, 2], [-12, 66, 2], [6, 80, 2], [26, 74, 2], [34, 62, 2]]), dye: 'rose', ink: 2 },
  { d: loop('30,58! 36,50 42,54 40,64 28,104!'), dye: 'steam', ink: 2.8, cuts: [oval(37.4, 57, 1.8, 3)] },
  slits,
  { d: loop('-15,-8! 15,-8! 16,14 17,30! 11,26! 9,38! 3,29! -1,42! -6,30! -11,37! -16,28! -14,12'), dye: 'rose', ink: 3.4, rows: [{ d: 'M-9,3L9,3', gap: 6, r: 1.8 }, { d: 'M-9,13L9,13', gap: 9, r: 3, shape: 'diamond' }] },
)

const pieces: Record<string, Art> = { red, blue, gold, green, black, bead, bell, coins, knot, tassel, patchwork, thread }

export const ribbons: RibbonArt[] = Object.entries(pieces).map(([id, art]) => ({ id, art }))
