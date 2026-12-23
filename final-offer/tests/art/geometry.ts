import type { Run } from '../../src/art/path.ts'

/** Even-odd test, as the knife sees it: holes in the outline are outside. */
export function inside(runs: Run[], x: number, y: number): boolean {
  let odd = false
  for (const { pts } of runs) for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i]!, [xj, yj] = pts[j]!
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) odd = !odd
  }
  return odd
}

/** Distance from a point to the nearest edge. */
export function toEdge(runs: Run[], x: number, y: number): number {
  let best = Infinity
  for (const { pts, closed } of runs) for (let i = closed ? 0 : 1; i < pts.length; i++) {
    const a = pts[(i + pts.length - 1) % pts.length]!, b = pts[i]!
    const dx = b[0] - a[0], dy = b[1] - a[1]
    const t = Math.min(1, Math.max(0, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1)))
    best = Math.min(best, Math.hypot(a[0] + dx * t - x, a[1] + dy * t - y))
  }
  return best
}
