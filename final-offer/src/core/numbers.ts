import type { Num } from './defs.ts'
import type { Hand } from './hand.ts'
import { LEAST_FACTOR } from './tune.ts'

/** What a number is worth when it has grown so often, with whatever is counted for it at this table. */
export function valueOf(num: Num, grown: number, t: Hand): number {
  if (typeof num === 'number') return num
  const { base = 0, each = 0, per, grow = 0, pow, when, then = 0 } = num
  if (when?.(t)) return then
  if (pow) return each ** per!(t)
  return base + (per ? each * per(t) : 0) + grow * grown
}

/** Twice as strong, ×1.4 is ×1.8; half as strong, ×1.2. −50% doubled still leaves something. */
export const stronger = (factor: number, strength: number): number => Math.max(LEAST_FACTOR, 1 + (factor - 1) * strength)

/** A number as a factor. Of "×1.15 for each" every single one is bent. */
export function factorOf(num: Num, grown: number, strength: number, t: Hand): number {
  if (typeof num === 'object' && num.pow) return stronger(num.each ?? 1, strength) ** num.per!(t)
  return stronger(valueOf(num, grown, t), strength)
}
