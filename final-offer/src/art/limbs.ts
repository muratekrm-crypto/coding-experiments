// Arms for figures: upper arm, forearm and a hand from the library, hanging straight down from the shoulder.
import { hand, handNames, type HandName } from './hands.ts'
import type { Art, Dye, Part } from './types.ts'

/** Every hand of the library, hanging from the wrist, for a part called `handA` or `handB`. */
export function handPieces(skin: Dye, size = 0.5, names: readonly HandName[] = handNames): Record<string, Art> {
  return Object.fromEntries(names.map((name) => [name, hand(name, { skin, size, turn: 90 })]))
}

export interface ArmLook {
  /** `A` is the near arm, `B` the far one. */
  side: 'A' | 'B'
  on?: string
  /** The shoulder, on the body. */
  at: readonly [number, number]
  /** Drawn downwards from the shoulder at 0,0; reaches a little past the elbow. */
  upper: Art
  /** Drawn downwards from the elbow at 0,0; reaches a little past the wrist. */
  fore: Art
  elbow: number
  wrist: number
  skin: Dye
  hand?: number
  /** For a second pair: `2` makes `armA2` … */
  mark?: string
  /** Hide the pins under wide sleeves. */
  pin?: boolean
}

export function armParts({ side, on = 'body', at, upper, fore, elbow, wrist, skin, hand: size, mark = '', pin = true }: ArmLook): Part[] {
  const [arm, low, end] = [`arm${side}${mark}`, `fore${side}${mark}`, `hand${side}${mark}`]
  return [
    { id: end, on: low, at: [0, wrist], art: handPieces(skin, size), show: 'open' },
    { id: low, on: arm, at: [0, elbow], art: fore },
    { id: arm, on, at, art: upper, pin },
  ]
}
