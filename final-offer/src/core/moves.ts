import type { Move } from './defs.ts'

/** The moves most customers make. `n` may depend on the table: `closer((h) => Math.ceil(h.tile / 2))`. */
export const back = (n: Move['n'], say?: string): Move => walk('back', n, say)
export const closer = (n: Move['n'], say?: string): Move => walk('closer', n, say)

/** Stays where they are. */
export const rest = (sign = 'rest', say?: string): Move => ({ sign, ...(say && { say }), do() {} })

export const goTo = (tile: number, say?: string): Move => ({ sign: 'tile', n: tile, ...(say && { say }), do: (h) => h.go(tile) })

function walk(sign: 'back' | 'closer', n: Move['n'], say?: string): Move {
  return { sign, n: n ?? 1, ...(say && { say }), do: (h) => h[sign](typeof n === 'function' ? n(h) : n ?? 1) }
}
