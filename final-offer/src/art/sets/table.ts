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
  { id: 'worrybead', art: amber(['#ffc23c', '#e8650f'], { holes: [{ x: -3, y: -3.4, r: 2.6, shape: 'drop', turn: 50 }] }) },
  { id: 'worrybead-silent', art: amber(['#8f7bea', '#4a3aa8'], { holes: [-5, 0, 5].map((x) => ({ x, y: 0, r: 1.7 })) }) },
  { id: 'worrybead-fallen', art: amber(['#6b4038', '#3d1f28'], { edge: 1 }) },
]
