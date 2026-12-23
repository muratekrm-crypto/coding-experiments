import { Matrix, type Container, type Rectangle } from 'pixi.js'

/** A touchable shape in the coordinates of its container: Rectangle, Circle, Ellipse or Polygon. */
export interface Area {
  contains(x: number, y: number): boolean
  getBounds(): Rectangle
}

export interface Box {
  x: number
  y: number
  width: number
  height: number
}

/** The container of `areas` that a finger at (x, y) would touch; things further forward hide things behind. */
export function topmost(root: Container, areas: ReadonlyMap<Container, Area>, x: number, y: number): Container | undefined {
  let best: Container | undefined
  for (const [view, area] of areas) {
    if (!isShown(view, root)) continue
    const point = toLocal(view, x, y)
    if (point && area.contains(point.x, point.y) && (!best || isInFront(view, best))) best = view
  }
  return best
}

/** Upright box around an area, in the coordinates outside of the root. */
export function boxOf(view: Container, area: Area): Box {
  const { x, y, width, height } = area.getBounds()
  const matrix = matrixOf(view)
  const corners = [[x, y], [x + width, y], [x, y + height], [x + width, y + height]] as const
  const xs = corners.map(([cx, cy]) => matrix.a * cx + matrix.c * cy + matrix.tx)
  const ys = corners.map(([cx, cy]) => matrix.b * cx + matrix.d * cy + matrix.ty)
  const left = Math.min(...xs)
  const top = Math.min(...ys)
  return { x: left, y: top, width: Math.max(...xs) - left, height: Math.max(...ys) - top }
}

/**
 * A point inside `screen` where a click reaches `view` and nothing in front of it, near the middle if possible.
 * It lies on a whole pixel of the page, because browsers round some mouse positions.
 */
export function reachablePoint(root: Container, areas: ReadonlyMap<Container, Area>, view: Container, screen: Box): { x: number; y: number } | undefined {
  const area = areas.get(view)
  if (!area || !isShown(view, root)) return undefined
  const box = boxOf(view, area)
  for (const [u, v] of spots) {
    const x = Math.round(screen.x + box.x + box.width * u) - screen.x
    const y = Math.round(screen.y + box.y + box.height * v) - screen.y
    const inside = x >= 0 && y >= 0 && x < screen.width && y < screen.height
    if (inside && topmost(root, areas, x, y) === view) return { x, y }
  }
  return undefined
}

/** A grid of places inside a box, from the middle outwards. */
const spots = Array.from({ length: 99 }, (_, i) => [((i % 11) + 1) / 12, (Math.floor(i / 11) + 1) / 10] as const)
  .sort((a, b) => Math.hypot(a[0] - 0.5, a[1] - 0.5) - Math.hypot(b[0] - 0.5, b[1] - 0.5))

function isShown(view: Container, root: Container): boolean {
  for (let node: Container | null = view; node; node = node.parent) {
    if (!node.visible || !node.renderable || node.alpha <= 0) return false
    if (node === root) return true
  }
  return false
}

/** Worked out fresh, because Pixi's own world transforms are those of the last picture. */
function matrixOf(view: Container): Matrix {
  const matrix = new Matrix()
  for (let node: Container | null = view; node; node = node.parent) {
    node.updateLocalTransform()
    matrix.prepend(node.localTransform)
  }
  return matrix
}

/** A point outside of the root in the coordinates of `view`; undefined if the view has no size. */
export function toLocal(view: Container, x: number, y: number): { x: number; y: number } | undefined {
  const m = matrixOf(view)
  const determinant = m.a * m.d - m.b * m.c
  if (Math.abs(determinant) < 1e-9) return undefined
  const dx = x - m.tx
  const dy = y - m.ty
  return { x: (m.d * dx - m.c * dy) / determinant, y: (m.a * dy - m.b * dx) / determinant }
}

/** Drawing order: children over parents, later children over earlier ones. */
function isInFront(a: Container, b: Container): boolean {
  const pathA = pathOf(a)
  const pathB = pathOf(b)
  let i = 0
  while (pathA[i] && pathA[i] === pathB[i]) i++
  const nextA = pathA[i]
  const nextB = pathB[i]
  if (!nextA) return false
  if (!nextB) return true
  const parent = pathA[i - 1]
  if (!parent) return false
  if (parent.sortableChildren) parent.sortChildren()
  return parent.getChildIndex(nextA) > parent.getChildIndex(nextB)
}

function pathOf(view: Container): Container[] {
  const path: Container[] = []
  for (let node: Container | null = view; node; node = node.parent) path.unshift(node)
  return path
}
