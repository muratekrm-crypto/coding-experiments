// What stands, hangs and lies around a haggle: the price tag and its ladder, beads, hooks, the glass, the slot of the receipt.
import { curve, limb, loop, oval, poly } from '../path.ts'
import type { Art, Dye, SetDef, Sheet } from '../types.ts'

const both = <T>(make: (side: 1 | -1) => T): T[] => [make(-1), make(1)]

// ---- the price tag. 0, 0 is the hole its cord goes through.

export const tagSize = { width: 312, height: 108 }

/** A slab of two hides sewn together: dark sole leather below, dyed leather on top, a brass eye for the cord. */
const tagOutline = (grow: number): string => {
  const x = tagSize.width / 2 + grow
  const top = -14 - grow
  const bottom = tagSize.height - 16 + grow
  return loop(`-34,${top}! 0,${top - 1.5} 34,${top}! 52,${top + 9} ${x - 34},${top + 13}! ${x - 8},${top + 17} ${x},${top + 36}! ${x + 1.5},${top + 66} ${x - 2},${bottom - 12}! ${x - 5},${bottom - 2} ${x - 16},${bottom}!
    0,${bottom + 3} ${-x + 16},${bottom}! ${-x + 5},${bottom - 2} ${-x + 2},${bottom - 12}! ${-x - 1.5},${top + 66} ${-x},${top + 36}! ${-x + 8},${top + 17} ${-x + 34},${top + 13}! -52,${top + 9}`)
}
const pricetag: Sheet[] = [
  { d: tagOutline(0), dye: ['#8d4a2a', '#4d2116'], ink: 5, rows: [{ d: tagOutline(-5), gap: 13, r: 1.5 }] },
  {
    d: tagOutline(-9.5), dye: ['#b01f41', '#6d0f33'], ink: 2.6, edge: 1.2,
    holes: both((side) => ({ x: side * 134, y: 38, r: 5.5, shape: 'diamond' })),
  },
  { d: `${oval(0, 1, 13, 12)}${oval(0, 1, 5.5, 5)}`, dye: 'saffron', ink: 2.8, edge: 0.5 },
]

// ---- what is threaded on cords. The cord runs through 0, 0.

/** A small plate on the cord, with a bite out of every corner; the words stand on 0, 0. */
export function cordPlate(width: number, dye: Dye, height = 27): Art {
  const x = width / 2, y = height / 2
  return {
    d: loop(`${-x + 6},${-y}! 0,${-y - 0.8} ${x - 6},${-y}! ${x - 4.5},${-y + 4.5} ${x},${-y + 6}! ${x + 0.8},0 ${x},${y - 6}! ${x - 4.5},${y - 4.5} ${x - 6},${y}! 0,${y + 0.8} ${-x + 6},${y}! ${-x + 4.5},${y - 4.5} ${-x},${y - 6}! ${-x - 0.8},0 ${-x},${-y + 6}! ${-x + 4.5},${-y + 4.5}`),
    dye, ink: 3, edge: 0.5,
  }
}

/** The same, with a silk fringe below: where a string of beads ends and the customer moves. */
export function tassel(width: number, dye: Dye): Art {
  const x = width / 2 - 6
  const count = Math.max(4, Math.round(width / 6))
  const step = (2 * x) / count
  const threads = Array.from({ length: count }, (_, i) => `${-x + step * i},17 ${-x + step * (i + 0.2)},${25 + (i % 3)} ${-x + step * (i + 0.8)},${25 + (i % 3)}`).join(' ')
  return [
    { d: poly(`${x},8 ${-x},8 ${threads} ${x},17`), dye: ['#ffc43a', '#d9780c'], ink: 2, edge: 0.2 },
    cordPlate(width, dye, 29) as Sheet,
  ]
}

/** The sign that says who is here: a bone board with a carved frame. 0, 0 is the middle of its upper edge. */
export function signboard(width: number, height: number): Art {
  const x = width / 2
  const outline = (inset: number, bite: number): string => {
    const r = x - inset, top = inset, bottom = height - inset, near = bite * 0.75
    return loop(`${-r + bite},${top}! 0,${top - 1.6} ${r - bite},${top}! ${r - near},${top + near} ${r},${top + bite}! ${r + 1.2},${height / 2} ${r},${bottom - bite}! ${r - near},${bottom - near} ${r - bite},${bottom}! 0,${bottom + 1.6} ${-r + bite},${bottom}! ${-r + near},${bottom - near} ${-r},${bottom - bite}! ${-r - 1.2},${height / 2} ${-r},${top + bite}! ${-r + near},${top + near}`)
  }
  return [
    { d: outline(0, 13), dye: ['#a8633a', '#6b3220'], ink: 4.4, holes: both((side) => ({ x: side * (x - 25), y: 6, r: 1.8 })) },
    { d: outline(6.5, 11), dye: ['#fff3d8', '#f0cd97'], ink: 2, edge: 0.5 },
  ]
}

/** A slip of paper with something somebody says, its middle at 0, 0: folded once, torn off by hand at both ends. */
export function speechPaper(width: number, height: number): Art {
  const x = width / 2, y = height / 2
  const count = Math.round(height / 8)
  const end = (side: 1 | -1): string => Array.from({ length: count + 1 }, (_, i) => `${side * (x - (i % 2 ? 4 : 0))},${side * (-y + (2 * y * i) / count)}!`).join(' ')
  return {
    d: loop(`0,${-y - 1} ${end(1)} 0,${y + 1} ${end(-1)}`),
    dye: ['#fffaea', '#f7dfae'], ink: 3, edge: 0.35,
    lines: [{ d: `M${-x * 0.34},${-y}L${-x * 0.31},${y}`, w: 1.1, colour: '#b0763a40', taper: 'none' }],
  }
}

/** Thoughts are cooler than paper. */
export const thoughtDye: Dye = ['#ffffff', '#d2ccf6']

/** A thought: a cloud with room for words of this size, its middle at 0, 0. */
export function cloud(width: number, height: number, dye: Dye): Art {
  const a = width / 2 + 13, b = height / 2 + 9
  // Points on something between an ellipse and a box, one puff between two of them.
  const point = (t: number): [number, number] => {
    const [c, s] = [Math.cos(t), Math.sin(t)]
    const r = (Math.abs(c) ** 3.6 + Math.abs(s) ** 3.6) ** (-1 / 3.6)
    return [a * c * r, b * s * r]
  }
  const around = Array.from({ length: 121 }, (_, i) => point((i / 120) * Math.PI * 2 + 0.3))
  const far = around.map(() => 0)
  for (let i = 1; i < around.length; i++) far[i] = far[i - 1]! + Math.hypot(around[i]![0] - around[i - 1]![0], around[i]![1] - around[i - 1]![1])
  const count = Math.round(far[120]! / 27)
  const at = (i: number): [number, number] => around[far.findIndex((way) => way >= (i / count) * far[120]! - 0.01)]!
  let d = `M${at(0).join()}`
  for (let i = 0; i < count; i++) {
    const [x, y] = at(i), [u, v] = at((i + 1) % count)
    const r = Math.hypot(u - x, v - y) * (i % 3 ? 0.56 : 0.62)
    d += `A${r},${r} 0 0 1 ${u},${v}`
  }
  return { d: `${d}Z`, dye, ink: 3.4, edge: 0.45 }
}

// ---- what the price would be at home

/** A flag of leather that points to the counter. 0, 0 is the ring at its right end, where it is tied to the number they carry. */
export function homeFlag(width: number, height: number): Sheet[] {
  const y = height / 2
  const outline = (inset: number): string => {
    const [right, top, left] = [2 - inset, y - inset, -width + inset * 1.5]
    return loop(`${right},${-top + 5}! ${right - 1},${-top + 1} ${right - 6},${-top}! ${left / 2},${-top - 1} ${left + 17},${-top}! ${left + 11},${-top * 0.6} ${left},0! ${left + 11},${top * 0.6} ${left + 17},${top}! ${left / 2},${top + 1} ${right - 6},${top}! ${right - 1},${top - 1} ${right},${top - 5}! ${right + 0.8},0`)
  }
  return [
    { d: outline(0), dye: ['#9a5a26', '#5a2a18'], ink: 3.6, edge: 0.6 },
    { d: outline(3.6), dye: ['#ffdc66', '#ff9d1e'], ink: 1.8, edge: 0.35 },
  ]
}

// ---- the receipt

/** Everything of the receipt is this wide; one entry is this high. */
export const receiptSize = { width: 140, row: 42 }

const receiptDye: Dye = ['#fff8e4', '#fbeccb']
const margin = 7.5

/** The paper of one entry, 0, 0 in its left upper corner; entries lie edge to edge. */
export const receiptPaper: Sheet = {
  d: `M0,-0.5H${receiptSize.width}V${receiptSize.row + 0.5}H0Z`, dye: receiptDye, ink: 0, edge: 0,
  lines: [
    ...[0, receiptSize.width].map((x) => ({ d: `M${x},-1V${receiptSize.row + 1}`, w: 3, taper: 'none' as const })),
    { d: `M16,${receiptSize.row - 1}H${receiptSize.width - 16}`, w: 1, colour: '#b0763a55', taper: 'none' },
  ],
  rows: [margin, receiptSize.width - margin].map((x) => ({ d: `M${x},7V${receiptSize.row}`, gap: 14, r: 1.9 })),
}

/** Blank paper with one end torn along the holes: the upper one of a strip (1) or the lower one (−1). 0, 0 is where it joins the entries. */
export function receiptEnd(side: 1 | -1, height: number): Sheet {
  const { width } = receiptSize
  const count = Math.round(width / 9)
  const teeth = Array.from({ length: count + 1 }, (_, i) => `L${(i * width) / count},${side * (-height + (i % 2 ? 4 : 0))}`).join('')
  return {
    d: `M0,${side * 0.5}${teeth}L${width},${side * 0.5}Z`, dye: receiptDye, ink: 0, edge: 0,
    lines: [{ d: `M0,${side}${teeth}L${width},${side}`, w: 3, taper: 'none' }],
  }
}

/** Paper wound round a stick; the more, the thicker. 0, 0 is its middle. */
export function paperRoll(thickness: number): Art {
  const x = receiptSize.width / 2 + 1, y = thickness / 2
  return {
    d: loop(`${-x},${-y}! 0,${-y - 0.6} ${x},${-y}! ${x + 2},0 ${x},${y}! 0,${y + 0.6} ${-x},${y}! ${-x - 2},0`), dye: ['#fffdf2', '#dcb983'], ink: 3, edge: 0.3,
    lines: [0.3, 0.62].map((t) => ({ d: `M${-x + 3},${-y + thickness * t}H${x - 3}`, w: 1, colour: '#8a552f50', taper: 'none' })),
  }
}

/** The stick, with a turned knob at both ends. */
const stick: Sheet[] = [
  { d: limb([[-75, 0, 5], [75, 0, 5]]), dye: ['#8d5230', '#4d2620'], ink: 3, edge: 0.6 },
  ...both((side): Sheet => ({ d: `${oval(side * 76, 0, 6.5, 9.5)}`, dye: ['#ffc43a', '#d9780c'], ink: 3, edge: 0.5, holes: [{ x: side * 76, y: 0, r: 2.3 }] })),
]

/** The box the paper comes out of. 0, 0 is the middle of its mouth. */
const till: Sheet[] = [
  { d: loop('-77,-9! 0,-10 77,-9! 80,0 78,26! 74,32 66,32! 0,33 -66,32! -74,32 -78,26! -80,0'), dye: ['#7c4030', '#401a24'], ink: 4, edge: 0.9, rows: [{ d: 'M-63,24L63,24', gap: 14, r: 1.6 }], holes: both((side) => ({ x: side * 56, y: 13, r: 3.6, shape: 'diamond' })) },
  { d: loop('-73,-5! 0,-5.5 73,-5! 75,0 73,5! 0,5.5 -73,5! -75,0'), dye: ['#ffc43a', '#d9780c'], ink: 2.6, edge: 0.4 },
  { d: 'M-71,-1.6H71V1.8H-71Z', dye: 'ink', ink: 0, edge: 0 },
]

/** The frame of a rubber stamp for a word of this width, its middle at 0, 0: red ink that did not take everywhere. */
export function stampFrame(width: number, height: number, dye: Dye): Sheet {
  const x = width / 2, y = height / 2
  const frame = (inset: number): string => loop(`${-x + inset + 4},${-y + inset}! 0,${-y + inset - 0.7} ${x - inset - 4},${-y + inset}! ${x - inset},${-y + inset + 4}! ${x - inset + 0.6},0 ${x - inset},${y - inset - 4}! ${x - inset - 4},${y - inset}! 0,${y - inset + 0.6} ${-x + inset + 4},${y - inset}! ${-x + inset},${y - inset - 4}! ${-x + inset - 0.6},0 ${-x + inset},${-y + inset + 4}!`)
  return { d: `${frame(0)}${frame(4.5)}`, dye, ink: 0, edge: 0 }
}

// ---- the shelf at the right

/** The big tag for the end of the talking. 0, 0 is the nail. */
export const handsSize = { width: 108, height: 86 }
const handsOutline = (grow: number): string => {
  const x = handsSize.width / 2 + grow, bottom = handsSize.height + grow
  return loop(`-13,${-9 - grow}! 0,${-11 - grow} 13,${-9 - grow}! 22,${4 - grow} ${x - 9},${9 - grow}! ${x - 1},${12 - grow} ${x},${22 - grow}! ${x + 1},50 ${x - 1},${bottom - 9}! ${x - 3},${bottom - 1} ${x - 11},${bottom}! 0,${bottom + 1.5} ${-x + 11},${bottom}! ${-x + 3},${bottom - 1} ${-x + 1},${bottom - 9}! ${-x - 1},50 ${-x},${22 - grow}! ${-x + 1},${12 - grow} ${-x + 9},${9 - grow}! -22,${4 - grow}`)
}
const handstag: Sheet[] = [
  { d: handsOutline(0), dye: ['#8d4a2a', '#4d2116'], ink: 4, edge: 0.7 },
  { d: handsOutline(-4.5), dye: ['#ffcb45', '#ee7d10'], ink: 2.2, edge: 0.6, rows: [{ d: handsOutline(-9.5), gap: 10, r: 1.1 }] },
  { d: `${oval(0, 0, 8)}${oval(0, 0, 3)}`, dye: ['#fff0c4', '#d9a24a'], ink: 2.4, edge: 0.4 },
]

/** The pile from the front: backs of tricks, the lower ones a little farther down. 0, 0 is the middle of its foot. */
export function pileOf(layers: number): Art {
  const x = 23, high = 50
  const back = (y: number): string => loop(`${-x + 4},${y - high}! 0,${y - high - 0.6} ${x - 4},${y - high}! ${x - 1},${y - high + 1} ${x},${y - high + 5}! ${x},${y - 4}! ${x - 1},${y - 1} ${x - 4},${y}! ${-x + 4},${y}! ${-x + 1},${y - 1} ${-x},${y - 4}! ${-x},${y - high + 5}! ${-x + 1},${y - high + 1}`)
  const under = Array.from({ length: Math.max(0, layers - 1) }, (_, i): Sheet => ({ d: back(-i * 2), dye: i % 2 ? ['#c98a4e', '#8a5230'] : ['#a5633a', '#6d3a28'], ink: 1.8, edge: 0.2 }))
  const y = -Math.max(0, layers - 1) * 2
  return [...under, {
    d: back(y), dye: ['#8c2049', '#4f1238'], ink: 3, edge: 0.6,
    rows: [{ d: loop(`${-x + 5},${y - high + 5}! ${x - 5},${y - high + 5}! ${x - 5},${y - 5}! ${-x + 5},${y - 5}!`), gap: 6.5, r: 1.1 }],
  }]
}

/** A tea glass, thick at the foot. 0, 0 is the middle of its foot. The water is a piece of its own, so that it can be drunk. */
const tumbler: Sheet[] = [
  { d: loop('-15,-44! 0,-42.5 15,-44! 11,-30 11,-24 14.5,-9! 12,-1 0,0 -12,-1 -14.5,-9! -11,-24 -11,-30'), dye: ['#a9b9d6', '#5f6d92'], ink: 3, edge: 0.2, lines: [{ d: curve('-9.5,-38 -6.6,-28 -8.8,-13'), w: 2.4, colour: '#ffffff' }] },
]
const water: Sheet = { d: loop('-13,-36! 0,-34.6 13,-36! 9.6,-28 10,-22 12.6,-9! 10,-3.5 0,-3 -10,-3.5 -12.6,-9! -10,-22 -9.6,-28'), dye: ['#7fe0ff', '#2a96dc'], ink: 0, edge: 0.3, holes: [{ x: 4, y: -13, r: 1.4 }, { x: -3, y: -20, r: 1.1 }] }

/** The board they stand on. 0, 0 is the middle of its upper edge. */
const board: Sheet = {
  d: loop('-49,0! 0,-1 49,0! 52,5 50,20! 0,22 -50,20! -52,5'), dye: ['#7c4030', '#401a24'], ink: 3.6, edge: 0.8,
  lines: [{ d: 'M-44,5L43,4', w: 1.2, colour: '#1a0b1260' }],
}

/** The lath on the front edge of the stage in which the beads run, its middle at 0, 0. */
export function lath(width: number): Art {
  const x = width / 2
  return {
    d: loop(`${-x + 14},-17! 0,-18 ${x - 14},-17! ${x - 11},-9 ${x},0! ${x - 11},9 ${x - 14},17! 0,18 ${-x + 14},17! ${-x + 11},9 ${-x},0! ${-x + 11},-9`),
    dye: ['#5d2f2a', '#341520'], ink: 4, edge: 0.8,
    patches: [{ d: poly(`${-x + 24},-9 ${x - 24},-9 ${x - 18},0 ${x - 24},9 ${-x + 24},9 ${-x + 18},0`), dye: ['#200d18', '#2c1320'], ink: 1.6 }],
    rows: both((side) => ({ d: `M${-x + 26},${side * 13}L${x - 26},${side * 13}`, gap: 15, r: 1.1 })),
  }
}

/** A worry bead of amber. The cord runs through 0, 0. */
const amber = (dye: Dye, marks: Partial<Sheet>): Sheet => ({
  d: loop('-10.5,0 -8,-8.5 0,-11 8,-8.5 10.5,0 8,8.5 0,11 -8,8.5'), dye, ink: 2.8, edge: 0.7, ...marks,
})

/** A favour: glass, blue, an eye in it that sees everything. */
const eyebead = (r: number): Sheet[] => [
  { d: oval(0, 0, r), dye: ['#4c7dff', '#2440bd'], ink: 2.6, edge: 0.6 },
  { d: oval(0, 0.4, r * 0.56), dye: 'steam', ink: 0, edge: 0 },
  { d: oval(0, 0.4, r * 0.34), dye: ['#2a9fd0', '#1a6fae'], ink: 0, edge: 0 },
  { d: oval(0, 0.4, r * 0.15), dye: 'ink', ink: 0, edge: 0 },
]
const knob: Sheet = { d: `${oval(0, 0, 7.5)}${oval(0, 0, 2.4)}`, dye: 'saffron', ink: 2.6, edge: 0.4 }
const puff = (r: number): Sheet => ({ d: oval(0, 0, r * 1.1, r), dye: thoughtDye, ink: 2.8, edge: 0.3 })
const mint: Sheet = { d: oval(0, 0, 9.5), dye: ['#ffd24a', '#f0930f'], ink: 2.4, edge: 0, holes: [{ x: 0, y: 0, r: 3.8, shape: 'diamond' }] }

export const sets: SetDef[] = [
  { id: 'pricetag', art: pricetag },
  { id: 'eyebead', art: eyebead(9.5) },
  { id: 'knob', art: knob },
  { id: 'mint', art: mint },
  { id: 'puff', art: puff(8) },
  { id: 'stick', art: stick },
  { id: 'till', art: till },
  { id: 'handstag', art: handstag },
  { id: 'tumbler', art: tumbler },
  { id: 'water', art: water },
  { id: 'board', art: board },
  { id: 'worrybead', art: amber(['#ffc23c', '#e8650f'], { holes: [{ x: -3, y: -3.4, r: 2.6, shape: 'drop', turn: 50 }] }) },
  { id: 'worrybead-silent', art: amber(['#8f7bea', '#4a3aa8'], { holes: [-5, 0, 5].map((x) => ({ x, y: 0, r: 1.7 })) }) },
  { id: 'worrybead-fallen', art: amber(['#6b4038', '#3d1f28'], { edge: 1 }) },
]
