// Outlines as SVG path data, flattened by ourselves: works in a worker and in plain node, and gives us points to
// wobble, to widen and to pierce.

export type Pt = [number, number]
/** One run of points. `sharp[i]` marks a corner of the drawing, which the knife must not round off. */
export interface Run { pts: Pt[]; closed: boolean; sharp: boolean[] }
export interface Box { x: number; y: number; w: number; h: number }

const tokens = /([MmLlHhVvCcSsQqTtAaZz])|(-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?)/g
const arity: Record<string, number> = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 }

/** Turns path data into runs of points about `step` apart. */
export function flatten(d: string, step = 3): Run[] {
  const runs: Run[] = []
  let run: Run | undefined
  let x = 0, y = 0, x0 = 0, y0 = 0, cx = 0, cy = 0, last = ''

  const add = (px: number, py: number, sharp: boolean) => {
    if (!run) runs.push((run = { pts: [[x, y]], closed: false, sharp: [true] }))
    const [qx, qy] = run.pts[run.pts.length - 1]!
    if (Math.hypot(px - qx, py - qy) < 1e-3) {
      if (sharp) run.sharp[run.sharp.length - 1] = true
      return
    }
    run.pts.push([px, py])
    run.sharp.push(sharp)
  }
  const cubic = (x1: number, y1: number, x2: number, y2: number, x3: number, y3: number) => {
    const length = Math.hypot(x1 - x, y1 - y) + Math.hypot(x2 - x1, y2 - y1) + Math.hypot(x3 - x2, y3 - y2)
    const n = Math.max(2, Math.ceil(length / step))
    const [sx, sy] = [x, y]
    for (let i = 1; i <= n; i++) {
      const t = i / n, u = 1 - t
      const a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, e = t * t * t
      add(a * sx + b * x1 + c * x2 + e * x3, a * sy + b * y1 + c * y2 + e * y3, i === n)
    }
    x = x3; y = y3
  }

  for (const [name, n] of commands(d)) {
    const rel = name === name.toLowerCase()
    const op = name.toUpperCase()
    const ox = rel ? x : 0, oy = rel ? y : 0
    const v = (i: number) => n[i] ?? 0
    if (op === 'M') {
      run = undefined
      x = x0 = ox + v(0); y = y0 = oy + v(1)
    } else if (op === 'L' || op === 'H' || op === 'V') {
      const tx = op === 'V' ? x : ox + v(0)
      const ty = op === 'H' ? y : oy + v(op === 'V' ? 0 : 1)
      const parts = Math.max(1, Math.ceil(Math.hypot(tx - x, ty - y) / (step * 2)))
      const [sx, sy] = [x, y]
      for (let i = 1; i <= parts; i++) add(sx + ((tx - sx) * i) / parts, sy + ((ty - sy) * i) / parts, i === parts)
      x = tx; y = ty
    } else if (op === 'C') {
      cx = ox + v(2); cy = oy + v(3)
      cubic(ox + v(0), oy + v(1), cx, cy, ox + v(4), oy + v(5))
    } else if (op === 'S') {
      const [rx, ry] = 'CS'.includes(last) ? [2 * x - cx, 2 * y - cy] : [x, y]
      cx = ox + v(0); cy = oy + v(1)
      cubic(rx, ry, cx, cy, ox + v(2), oy + v(3))
    } else if (op === 'Q' || op === 'T') {
      if (op === 'Q') { cx = ox + v(0); cy = oy + v(1) }
      else [cx, cy] = 'QT'.includes(last) ? [2 * x - cx, 2 * y - cy] : [x, y]
      const tx = ox + v(op === 'Q' ? 2 : 0), ty = oy + v(op === 'Q' ? 3 : 1)
      cubic(x + (2 / 3) * (cx - x), y + (2 / 3) * (cy - y), tx + (2 / 3) * (cx - tx), ty + (2 / 3) * (cy - ty), tx, ty)
    } else if (op === 'A') {
      const tx = ox + v(5), ty = oy + v(6)
      for (const [px, py] of arc(x, y, v(0), v(1), v(2), v(3) !== 0, v(4) !== 0, tx, ty, step)) add(px, py, false)
      add(tx, ty, true)
      x = tx; y = ty
    } else if (op === 'Z') {
      if (run) closeRun(run)
      run = undefined
      x = x0; y = y0
    }
    last = op
  }
  for (const each of runs) softenJoins(each)
  return runs.filter((each) => each.pts.length > 1)
}

function* commands(d: string): Generator<[string, number[]]> {
  let name = ''
  let numbers: number[] = []
  let fresh = false
  for (const [text, letter] of d.matchAll(tokens)) {
    if (letter) {
      if (fresh && arity[name.toUpperCase()] !== 0 && numbers.length) throw new Error(`path: "${name}" lacks numbers in ${d.slice(0, 60)}`)
      name = letter
      numbers = []
      fresh = true
      if (letter === 'Z' || letter === 'z') yield [letter, []]
      continue
    }
    numbers.push(Number(text))
    if (numbers.length === arity[name.toUpperCase()]) {
      yield [name, numbers]
      numbers = []
      fresh = false
      if (name === 'M') name = 'L'
      if (name === 'm') name = 'l'
    }
  }
}

function closeRun(run: Run): void {
  const first = run.pts[0]!, last = run.pts[run.pts.length - 1]!
  if (run.pts.length > 2 && Math.hypot(first[0] - last[0], first[1] - last[1]) < 1e-2) {
    run.pts.pop()
    run.sharp.pop()
  }
  run.closed = true
}

/** Joins of curves that go straight on are not corners. */
function softenJoins(run: Run): void {
  const { pts, closed, sharp } = run
  const n = pts.length
  for (let i = 0; i < n; i++) {
    if (!sharp[i]) continue
    if (!closed && (i === 0 || i === n - 1)) continue
    const a = pts[(i + n - 1) % n]!, b = pts[i]!, c = pts[(i + 1) % n]!
    const turn = Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0])
    if (Math.cos(turn) > 0.86) sharp[i] = false
  }
}

function arc(x1: number, y1: number, rx: number, ry: number, rotation: number, large: boolean, sweep: boolean, x2: number, y2: number, step: number): Pt[] {
  rx = Math.abs(rx); ry = Math.abs(ry)
  if (!rx || !ry) return []
  const phi = (rotation * Math.PI) / 180, cos = Math.cos(phi), sin = Math.sin(phi)
  const dx = (x1 - x2) / 2, dy = (y1 - y2) / 2
  const px = cos * dx + sin * dy, py = cos * dy - sin * dx
  const grow = Math.sqrt(Math.max(1, (px * px) / (rx * rx) + (py * py) / (ry * ry)))
  rx *= grow; ry *= grow
  const k = rx * rx * py * py + ry * ry * px * px
  const f = Math.sqrt(Math.max(0, (rx * rx * ry * ry - k) / (k || 1))) * (large === sweep ? -1 : 1)
  const ux = (f * rx * py) / ry, uy = (-f * ry * px) / rx
  const mx = cos * ux - sin * uy + (x1 + x2) / 2, my = sin * ux + cos * uy + (y1 + y2) / 2
  const from = Math.atan2((py - uy) / ry, (px - ux) / rx)
  let span = Math.atan2((-py - uy) / ry, (-px - ux) / rx) - from
  if (sweep && span < 0) span += 2 * Math.PI
  if (!sweep && span > 0) span -= 2 * Math.PI
  const n = Math.max(4, Math.ceil((Math.abs(span) * Math.max(rx, ry)) / step))
  return Array.from({ length: n - 1 }, (_, i) => {
    const t = from + (span * (i + 1)) / n
    return [mx + rx * Math.cos(t) * cos - ry * Math.sin(t) * sin, my + rx * Math.cos(t) * sin + ry * Math.sin(t) * cos]
  })
}

// ---- drawing through points

interface Knot { x: number; y: number; corner: boolean }

function knots(spec: string): Knot[] {
  return spec.trim().split(/\s+/).map((word) => {
    const corner = word.endsWith('!')
    const [x, y] = (corner ? word.slice(0, -1) : word).split(',').map(Number)
    if (x === undefined || y === undefined || Number.isNaN(x + y)) throw new Error(`path: bad point "${word}"`)
    return { x, y, corner }
  })
}

const num = (v: number) => String(Math.round(v * 100) / 100)

/** Closed outline through the points `'x,y x,y! …'`; `!` makes a corner. The easiest way to draw anything organic. */
export function loop(spec: string): string {
  return through(knots(spec), true)
}

/** Open line through the points; the ends are free. */
export function curve(spec: string): string {
  return through(knots(spec), false)
}

function through(k: Knot[], closed: boolean): string {
  const n = k.length
  const at = (i: number) => k[(i + n) % n]!
  const tangent = (i: number): Pt | undefined => {
    if (at(i).corner || (!closed && (i === 0 || i === n - 1))) return undefined
    const a = at(i - 1), b = at(i), c = at(i + 1)
    const before = Math.hypot(b.x - a.x, b.y - a.y) || 1, after = Math.hypot(c.x - b.x, c.y - b.y) || 1
    const tx = ((b.x - a.x) / before) * after + ((c.x - b.x) / after) * before
    const ty = ((b.y - a.y) / before) * after + ((c.y - b.y) / after) * before
    const size = Math.hypot(tx, ty) || 1
    return [tx / size, ty / size]
  }
  let d = `M${num(at(0).x)},${num(at(0).y)}`
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const p = at(i), q = at(i + 1)
    const reach = Math.hypot(q.x - p.x, q.y - p.y) * 0.36
    const out = tangent(i), into = tangent(closed ? (i + 1) % n : i + 1)
    let a: Pt = out ? [p.x + out[0] * reach, p.y + out[1] * reach] : [p.x, p.y]
    let b: Pt = into ? [q.x - into[0] * reach, q.y - into[1] * reach] : [q.x, q.y]
    if (!out) a = [p.x + (b[0] - p.x) * 0.4, p.y + (b[1] - p.y) * 0.4]
    if (!into) b = [q.x + (a[0] - q.x) * 0.4, q.y + (a[1] - q.y) * 0.4]
    d += `C${num(a[0])},${num(a[1])} ${num(b[0])},${num(b[1])} ${num(q.x)},${num(q.y)}`
  }
  return closed ? `${d}Z` : d
}

export type LimbEnd = 'round' | 'flat'

/** A limb around a bone: points `[x, y, radius]`. For arms, fingers, necks, legs, handles, tails. */
export function limb(bone: [number, number, number][], start: LimbEnd = 'round', end: LimbEnd = 'round'): string {
  const spine = flatten(through(bone.map(([x, y]) => ({ x, y, corner: false })), false), 3)[0]!.pts
  const lengths = alongOf(spine, false)
  const stations = bone.map(([x, y]) => nearest(spine, lengths, x, y))
  const radius = (s: number) => {
    let i = 1
    while (i < bone.length - 1 && s > stations[i]!) i++
    const a = stations[i - 1]!, b = stations[i]!
    const t = Math.min(1, Math.max(0, (s - a) / (b - a || 1)))
    const smooth = t * t * (3 - 2 * t)
    return bone[i - 1]![2] + (bone[i]![2] - bone[i - 1]![2]) * smooth
  }
  const left: Pt[] = [], right: Pt[] = []
  spine.forEach((p, i) => {
    const [nx, ny] = normalAt(spine, i, false)
    const r = radius(lengths[i]!)
    left.push([p[0] + nx * r, p[1] + ny * r])
    right.push([p[0] - nx * r, p[1] - ny * r])
  })
  const cap = (i: number, away: 1 | -1, style: LimbEnd): Pt[] => {
    if (style === 'flat') return []
    const p = spine[i]!, [nx, ny] = normalAt(spine, i, false), r = radius(lengths[i]!)
    const from = Math.atan2(ny, nx) + (away === 1 ? 0 : Math.PI)
    return Array.from({ length: 7 }, (_, k) => {
      const t = from + (Math.PI * (k + 1)) / 8
      return [p[0] + Math.cos(t) * r, p[1] + Math.sin(t) * r]
    })
  }
  const outline = [...left, ...cap(spine.length - 1, 1, end), ...right.reverse(), ...cap(0, -1, start)]
  return `M${outline.map(([x, y]) => `${num(x)},${num(y)}`).join('L')}Z`
}

/** Ellipse as path data. */
export function oval(x: number, y: number, rx: number, ry = rx): string {
  return `M${num(x - rx)},${num(y)}A${num(rx)},${num(ry)} 0 1 1 ${num(x + rx)},${num(y)}A${num(rx)},${num(ry)} 0 1 1 ${num(x - rx)},${num(y)}Z`
}

/** Straight-sided shape. */
export function poly(spec: string): string {
  return `M${spec.trim().split(/\s+/).join('L')}Z`
}

// ---- measuring

export interface Move { x?: number; y?: number; turn?: number; size?: number; flip?: boolean }

/** Moves path data: first mirrored (left and right), then scaled, turned (degrees) and shifted. */
export function moved(d: string, m: Move): string {
  const map = mover(m)
  return flatten(d, 2.5 / Math.max(0.2, m.size ?? 1)).map((run) => {
    const pts = run.pts.map(([x, y]) => map(x, y).map(num).join(','))
    return `M${pts.join('L')}${run.closed ? 'Z' : ''}`
  }).join('')
}

export function mover({ x = 0, y = 0, turn = 0, size = 1, flip = false }: Move): (px: number, py: number) => Pt {
  const a = (turn * Math.PI) / 180, cos = Math.cos(a) * size, sin = Math.sin(a) * size
  return (px, py) => {
    const fx = flip ? -px : px
    return [x + fx * cos - py * sin, y + fx * sin + py * cos]
  }
}

export function boxOf(runs: Run[], grow = 0): Box {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (const { pts } of runs) for (const [x, y] of pts) {
    x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y)
  }
  return { x: x0 - grow, y: y0 - grow, w: x1 - x0 + 2 * grow, h: y1 - y0 + 2 * grow }
}

export function joinBoxes(boxes: Box[]): Box {
  const x = Math.min(...boxes.map((b) => b.x)), y = Math.min(...boxes.map((b) => b.y))
  return { x, y, w: Math.max(...boxes.map((b) => b.x + b.w)) - x, h: Math.max(...boxes.map((b) => b.y + b.h)) - y }
}

/** Distance from the start for every point. */
export function alongOf(pts: Pt[], closed: boolean): number[] {
  const out = [0]
  for (let i = 1; i < pts.length + (closed ? 1 : 0); i++) {
    const a = pts[i - 1]!, b = pts[i % pts.length]!
    out.push(out[i - 1]! + Math.hypot(b[0] - a[0], b[1] - a[1]))
  }
  return out
}

/** Unit normal, to the left when walking along the run (upwards when walking to the right). */
export function normalAt(pts: Pt[], i: number, closed: boolean): Pt {
  const n = pts.length
  const a = pts[closed ? (i + n - 1) % n : Math.max(0, i - 1)]!, b = pts[closed ? (i + 1) % n : Math.min(n - 1, i + 1)]!
  const dx = b[0] - a[0], dy = b[1] - a[1], size = Math.hypot(dx, dy) || 1
  return [dy / size, -dx / size]
}

function nearest(pts: Pt[], along: number[], x: number, y: number): number {
  let best = Infinity, at = 0
  pts.forEach((p, i) => {
    const far = Math.hypot(p[0] - x, p[1] - y)
    if (far < best) { best = far; at = along[i]! }
  })
  return at
}

/** Evenly spaced places along a run: position, heading and how far along (0 to 1). */
export function placesAlong(run: Run, gap: number): { x: number; y: number; heading: number; t: number }[] {
  const { pts, closed } = run
  const along = alongOf(pts, closed)
  const total = along[along.length - 1]!
  const count = Math.max(1, Math.round(total / gap))
  const places = []
  let i = 1
  for (let k = 0; k < (closed ? count : count + 1); k++) {
    const s = (total * k) / count
    while (i < along.length - 1 && along[i]! < s) i++
    const a = pts[i - 1]!, b = pts[i % pts.length]!
    const t = (s - along[i - 1]!) / (along[i]! - along[i - 1]! || 1)
    places.push({ x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t, heading: Math.atan2(b[1] - a[1], b[0] - a[0]), t: count ? k / count : 0 })
  }
  return places
}
