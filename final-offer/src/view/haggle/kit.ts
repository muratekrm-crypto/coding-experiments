import { Graphics } from 'pixi.js'
import { colours, type SceneContext } from '../engine/index.ts'

/** What the things on the table take from their scene. */
export type Kit = Pick<SceneContext, 'motion' | 'input' | 'settings' | 'random'>

export interface Point { x: number; y: number }

/** How hard a jump from one price to the next hits, whatever the size of the numbers: 0 is nothing, 1 is ×4 and more. */
export function blow(from: number, to: number): number {
  const jump = Math.abs(Math.log2(Math.max(1, to) / Math.max(1, from)))
  return Math.min(1, Math.sqrt(jump / 2))
}

/** A straight piece of gut cord from one height to another. */
export function cordTo(x: number, from: number, to: number): Graphics {
  const g = new Graphics()
  for (const [width, color] of [[6, colours.ink], [2.4, '#d9a066']] as const) g.moveTo(x, from).lineTo(x, to).stroke({ width, color, cap: 'round' })
  return g
}
