import { shuffle } from './chance.ts'
import type { Hand } from './hand.ts'
import { CARPET_STEP, NEXT_TILE, TILES } from './tune.ts'
import type { Haggle, Tile } from './types.ts'

export function newRunner(numbers: readonly number[]): Tile[] {
  return numbers.map((x, i) => ({ x: i ? x : 0, here: i > 0 && x > 0, passed: false }))
}

export const lastTile = (s: Haggle): number => s.runner.length - 1

/** The number of a tile, there or not; past the doorstep it goes on by ones. */
export function valueAt(s: Haggle, tile: number): number {
  return s.runner[tile]?.x ?? tile - TILES.length + NEXT_TILE + s.carpets * CARPET_STEP
}

/** The value of a tile so much farther; never less than their own number, wherever rules have put the others. */
export const fartherValue = (s: Haggle, tile: number, farther: number): number => Math.max(valueAt(s, tile), valueAt(s, tile + farther))

/** They carry the best number they have passed that is still there. */
export function carryBest(h: Hand): void {
  const { s } = h
  let best = 0
  let x = 0
  for (let i = 1; i < s.runner.length; i++) {
    const tile = s.runner[i]!
    if (tile.here && tile.passed && tile.x > x) {
      best = i
      x = tile.x
    }
  }
  const from = s.carried
  if (best === from) return
  s.carried = best
  if (h.emit) h.emit({ e: 'carried', from, to: best, x: best ? x : 1 })
}

/** The numbers that lie there now, 0 where there is none. */
export const numbersOf = (s: Haggle): number[] => s.runner.map((tile) => (tile.here ? tile.x : 0))

/** After a rule has moved, changed or taken away numbers. */
export function runnerChanged(h: Hand): void {
  if (h.emit) h.emit({ e: 'runner', numbers: numbersOf(h.s), by: h.by })
  carryBest(h)
}

/** One tile more at the end. The doorstep moves with it. */
export function lengthen(h: Hand): void {
  const { s } = h
  s.runner.push({ x: valueAt(s, s.runner.length), here: true, passed: false })
  s.sill++
  runnerChanged(h)
}

/** Shifts every number by `by` tiles; what falls off one end comes back at the other. */
export function shiftNumbers(h: Hand, by: number): void {
  const [counter, ...numbers] = h.s.runner
  const n = numbers.length
  h.s.runner = [counter!, ...numbers.map((_, i) => numbers[(((i - by) % n) + n) % n]!)]
  runnerChanged(h)
}

/** Every number goes to any tile but the counter. */
export function shuffleNumbers(h: Hand): void {
  const [counter, ...numbers] = h.s.runner
  // Told as chance, so that no forecast shows the new order before it is there.
  if (h.emit) h.emit({ e: 'dice', n: numbers.length, got: 0, by: h.by })
  h.s.runner = [counter!, ...shuffle(h.run, 'table', numbers)]
  runnerChanged(h)
}

/** When the last number has been brought home: every number is back, and higher. */
export function goodCarpet(h: Hand): void {
  const { s } = h
  if (s.runner.some((tile) => tile.here)) return
  s.carpets++
  for (const tile of s.runner) {
    if (tile.x === 0) continue
    tile.x = Math.round((tile.x + CARPET_STEP) * 100) / 100
    tile.here = true
    tile.passed = false
  }
  if (h.emit) h.emit({ e: 'carpet', n: s.carpets, numbers: numbersOf(s) })
}
