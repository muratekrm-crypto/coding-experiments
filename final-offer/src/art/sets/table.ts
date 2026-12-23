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

/** A favour: glass, blue, an eye in it that sees everything. */
const eyebead = (r: number): Sheet[] => [
  { d: oval(0, 0, r), dye: ['#4c7dff', '#2440bd'], ink: 2.6, edge: 0.6 },
  { d: oval(0, 0.4, r * 0.56), dye: 'steam', ink: 0, edge: 0 },
  { d: oval(0, 0.4, r * 0.34), dye: ['#2a9fd0', '#1a6fae'], ink: 0, edge: 0 },
  { d: oval(0, 0.4, r * 0.15), dye: 'ink', ink: 0, edge: 0 },
]
const knob: Sheet = { d: `${oval(0, 0, 7.5)}${oval(0, 0, 2.4)}`, dye: 'saffron', ink: 2.6, edge: 0.4 }
const mint: Sheet = { d: oval(0, 0, 9.5), dye: ['#ffd24a', '#f0930f'], ink: 2.4, edge: 0, holes: [{ x: 0, y: 0, r: 3.8, shape: 'diamond' }] }

export const sets: SetDef[] = [
  { id: 'pricetag', art: pricetag },
  { id: 'eyebead', art: eyebead(9.5) },
  { id: 'knob', art: knob },
  { id: 'mint', art: mint },
]
