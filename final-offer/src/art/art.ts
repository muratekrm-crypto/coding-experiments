// Small tools for descriptions: moving, dyeing and gluing art.
import { mover, moved, type Move } from './path.ts'
import type { Art, Dye, Hole, Row, Sheet } from './types.ts'

export const sheets = (art: Art): Sheet[] => (Array.isArray(art) ? art : [art])

/** Glues pieces together, back to front. */
export const glue = (...arts: Art[]): Sheet[] => arts.flatMap(sheets)

/** Moves, turns, scales or mirrors art. Lines get thinner with it, but never as thin as the scale says. */
export function placed(art: Art, m: Move): Sheet[] {
  const size = m.size ?? 1
  const pen = size >= 1 ? 1 : Math.max(size, 0.55 + size * 0.2)
  const at = mover(m)
  const to = (d: string) => moved(d, m)
  const point = ([x, y, r]: readonly [number, number, number]): [number, number, number] => [...at(x, y), r * size]
  const hole = (h: Hole): Hole => {
    const [x, y, r] = point([h.x, h.y, h.r])
    return { ...h, x, y, r, turn: (h.turn ?? 0) * (m.flip ? -1 : 1) + (m.turn ?? 0) }
  }
  const row = (r: Row): Row => ({ ...r, d: to(r.d), gap: r.gap * size, r: Array.isArray(r.r) ? r.r.map((v) => v * size) : r.r * size })
  return sheets(art).map(({ span, ...s }): Sheet => ({
    ...s,
    d: to(s.d),
    ink: (s.ink ?? 4) * pen,
    // Dye runs from top to bottom on the wall, so a turned sheet has to find its own ends.
    ...(span && !m.turn && { span: [at(0, span[0])[1], at(0, span[1])[1]] }),
    ...(s.patches && { patches: s.patches.map((p) => ({ ...p, d: to(p.d), ink: (p.ink ?? 2.4) * pen })) }),
    ...(s.lines && { lines: s.lines.map((l) => ({ ...l, d: to(l.d), w: (l.w ?? 2.2) * pen })) }),
    ...(s.rows && { rows: s.rows.map(row) }),
    ...(s.holes && { holes: s.holes.map(hole) }),
    ...(s.cuts && { cuts: s.cuts.map(to) }),
    ...(s.melt && { melt: s.melt.map(point) }),
  }))
}

/** The same shapes in another dye. */
export const dyed = (art: Art, dye: Dye): Sheet[] => sheets(art).map((s) => ({ ...s, dye }))
