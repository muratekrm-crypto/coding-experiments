// Dyed, scraped, pierced hide: turns a description of cut sheets into a picture.
import { sheets } from './art.ts'
import { makeCanvas, type Canvas, type Ctx } from './canvas.ts'
import { hash, random, wander } from './noise.ts'
import { coloursOf, ink, light, mix, veil } from './palette.ts'
import { alongOf, boxOf, flatten, joinBoxes, normalAt, placesAlong, type Box, type Pt, type Run } from './path.ts'
import type { Art, Dye, HoleShape, Ink, Patch, Sheet } from './types.ts'

export interface Look {
  /** No light comes through: solid black, no holes. For the Buyer and for silhouettes. */
  dark?: boolean | undefined
  /** With `dark`: black hide, but light in its holes. */
  pierced?: boolean
}

/** A painted piece. Draw it at `x, y, w, h` (stage pixels) and its pivot lands on 0,0. */
export interface Painted extends Box { canvas: Canvas; scale: number }

/** Room the art needs, ink included. */
export function boxOfArt(art: Art): Box {
  return joinBoxes(sheets(art).map((s) => boxOf(flatten(s.d, 6), (s.ink ?? 4) / 2 + 1.5)))
}

const cache = new WeakMap<object, Map<string, Painted>>()

/** The picture of a piece at a device scale, painted once and kept. */
export function painted(art: Art, scale: number, look: Look = {}, pin = false): Painted {
  const key = `${scale}${look.dark ? 'd' : ''}${look.pierced ? 'h' : ''}${pin ? 'p' : ''}`
  let known = cache.get(art)
  if (!known) cache.set(art, (known = new Map()))
  let result = known.get(key)
  if (!result) known.set(key, (result = paint(art, scale, look, pin)))
  return result
}

function paint(art: Art, scale: number, look: Look, pin: boolean): Painted {
  const box = boxOfArt(art)
  const { canvas, ctx } = makeCanvas(box.w * scale, box.h * scale)
  for (const sheet of sheets(art)) {
    if (!sheet.melt) { onto(ctx, box, scale, () => paintSheet(ctx, sheet, scale, look)); continue }
    // What melts must not melt the sheets below it.
    const own = makeCanvas(canvas.width, canvas.height)
    onto(own.ctx, box, scale, () => {
      paintSheet(own.ctx, sheet, scale, look)
      for (const [x, y, r] of sheet.melt!) melt(own.ctx, x, y, r)
    })
    ctx.drawImage(own.canvas, 0, 0)
  }
  if (pin) onto(ctx, box, scale, () => paintPin(ctx, look))
  return { canvas, scale, x: box.x, y: box.y, w: canvas.width / scale, h: canvas.height / scale }
}

function onto(ctx: Ctx, box: Box, scale: number, work: () => void): void {
  ctx.save()
  ctx.scale(scale, scale)
  ctx.translate(-box.x, -box.y)
  work()
  ctx.restore()
}

/** Paints one sheet at the current transform. `scale` is the device scale, for blur and smoothness. */
function paintSheet(ctx: Ctx, s: Sheet, scale: number, look: Look): void {
  const seed = s.seed ?? hash(s.d)
  const step = Math.min(3, Math.max(0.8, 2.4 / scale))
  const runs = flatten(s.d, step).map((run, i) => unsteady(run, seed + i))
  const shape = trace(runs)
  const box = boxOf(runs)
  const weight = s.ink ?? 4

  if (look.dark && !s.lit) {
    ctx.fillStyle = ctx.strokeStyle = '#140810'
    ctx.fill(shape, 'evenodd')
    if (weight) for (const run of runs) ctx.fill(contour(run, weight, seed))
    if (look.pierced) pierce(ctx, s, scale)
    return
  }

  ctx.save()
  ctx.clip(shape, 'evenodd')
  ctx.fillStyle = dyeing(ctx, s.dye, s.span ?? [box.y, box.y + box.h])
  ctx.fillRect(box.x, box.y, box.w, box.h)
  for (const patch of s.patches ?? []) paintPatch(ctx, patch, seed)
  const edge = s.edge ?? 1
  if (edge) {
    glow(ctx, box)
    grain(ctx, box, seed)
    gather(ctx, shape, box, coloursOf(s.dye)[1], scale, edge)
  }
  for (const line of s.lines ?? []) paintInk(ctx, line, seed)
  ctx.restore()

  ctx.fillStyle = ink
  if (weight) for (const run of runs) ctx.fill(contour(run, weight, seed, s.melt))
  pierce(ctx, s)
  for (const cut of s.cuts ?? []) {
    const cutRuns = flatten(cut, step)
    const window = trace(cutRuns)
    ctx.globalCompositeOperation = 'destination-out'
    ctx.fill(window, 'evenodd')
    ctx.globalCompositeOperation = 'source-over'
    for (const run of cutRuns) ctx.fill(contour(run, 2.6, seed))
  }
}

function dyeing(ctx: Ctx, dye: Dye, [from, to]: readonly [number, number]): CanvasGradient {
  const [top, bottom] = coloursOf(dye)
  const g = ctx.createLinearGradient(0, from, 0, to)
  g.addColorStop(0, top)
  g.addColorStop(0.45, mix(top, bottom, 0.3))
  g.addColorStop(1, bottom)
  return g
}

function paintPatch(ctx: Ctx, patch: Patch, seed: number): void {
  const runs = flatten(patch.d)
  const box = boxOf(runs)
  ctx.fillStyle = dyeing(ctx, patch.dye, [box.y, box.y + box.h])
  ctx.fill(trace(runs), 'evenodd')
  const weight = patch.ink ?? 2.4
  ctx.fillStyle = ink
  if (weight) for (const run of runs) ctx.fill(contour(run, weight, seed))
}

/** The lamp stands behind the middle of the sheet. */
function glow(ctx: Ctx, box: Box): void {
  const x = box.x + box.w * 0.5, y = box.y + box.h * 0.4, r = Math.max(box.w, box.h) * 0.62
  const g = ctx.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, 'rgba(255,246,214,.62)')
  g.addColorStop(0.55, 'rgba(255,238,200,.22)')
  g.addColorStop(1, 'rgba(255,230,190,0)')
  ctx.globalCompositeOperation = 'soft-light'
  ctx.fillStyle = g
  ctx.fillRect(box.x, box.y, box.w, box.h)
  ctx.globalCompositeOperation = 'source-over'
}

/** Dye gathers where the knife went. */
function gather(ctx: Ctx, shape: Path2D, box: Box, dye: string, scale: number, strength: number): void {
  const wide = Math.min(11, 3 + Math.min(box.w, box.h) * 0.11)
  const rest = new Path2D()
  rest.rect(box.x - 60, box.y - 60, box.w + 120, box.h + 120)
  rest.addPath(shape)
  ctx.save()
  ctx.globalCompositeOperation = 'multiply'
  ctx.shadowColor = veil(mix(dye, '#5a1030', 0.3), 0.75 * strength)
  ctx.shadowBlur = wide * 2 * scale
  ctx.fillStyle = '#000'
  ctx.fill(rest, 'evenodd')
  ctx.restore()
}

function paintInk(ctx: Ctx, line: Ink, seed: number): void {
  ctx.fillStyle = line.colour ?? ink
  for (const run of flatten(line.d, 2)) ctx.fill(brush(run, line.w ?? 2.2, line.taper ?? 'both', seed))
}

// ---- lines

/** A hand with a knife is never quite steady. */
function unsteady(run: Run, seed: number): Run {
  const along = alongOf(run.pts, run.closed)
  const total = along[along.length - 1]!
  const bends = Math.max(3, Math.round(total / 26))
  const drift = wander(seed, run.closed ? bends : 0)
  const reach = Math.min(0.7, total / 260)
  const pts = run.pts.map(([x, y], i): Pt => {
    const [nx, ny] = normalAt(run.pts, i, run.closed)
    const off = drift((along[i]! / total) * bends) * reach
    return [x + nx * off, y + ny * off]
  })
  return { ...run, pts }
}

function trace(runs: Run[]): Path2D {
  const path = new Path2D()
  for (const { pts, closed } of runs) {
    pts.forEach(([x, y], i) => (i ? path.lineTo(x, y) : path.moveTo(x, y)))
    if (closed) path.closePath()
  }
  return path
}

function contour(run: Run, weight: number, seed: number, melts: Sheet['melt'] = []): Path2D {
  const { pts, closed } = run
  const along = alongOf(pts, closed)
  const total = along[along.length - 1]!
  const bends = Math.max(2, Math.round(total / 44))
  const press = wander(seed + 7, closed ? bends : 0)
  const turning = area(pts) > 0 ? -1 : 1
  return ribbon(run, (i) => {
    const heavy = normalAt(pts, i, closed)[1] * turning // the underside carries more ink
    let w = weight * (0.94 + 0.2 * press((along[i]! / total) * bends) + 0.17 * heavy)
    const [x, y] = pts[i]!
    for (const [mx, my, r] of melts) w *= Math.min(1, Math.max(0, Math.hypot(x - mx, y - my) / r - 0.45))
    return w
  })
}

function brush(run: Run, weight: number, taper: NonNullable<Ink['taper']>, seed: number): Path2D {
  const along = alongOf(run.pts, run.closed)
  const total = along[along.length - 1]! || 1
  const press = wander(seed + Math.round(total))
  const thin = (far: number) => Math.min(1, 0.28 + (far / Math.min(26, total * 0.45)) * 0.72)
  return ribbon(run, (i) => {
    const s = along[i]!
    let w = weight * (1 + 0.16 * press(s / 18))
    if (!run.closed && (taper === 'both' || taper === 'start')) w *= thin(s)
    if (!run.closed && (taper === 'both' || taper === 'end')) w *= thin(total - s)
    return w
  })
}

/** A line of changing width as one filled path: a quad for every step, a disc wherever the line bends. */
function ribbon({ pts, closed, sharp }: Run, width: (i: number) => number): Path2D {
  const path = new Path2D()
  const n = pts.length
  const sides = pts.map((p, i): [Pt, Pt, number] => {
    const [nx, ny] = normalAt(pts, i, closed)
    const w = width(i) / 2
    return [[p[0] + nx * w, p[1] + ny * w], [p[0] - nx * w, p[1] - ny * w], w]
  })
  const disc = (i: number) => {
    const [x, y] = pts[i]!, w = sides[i]![2]
    path.moveTo(x + w, y)
    path.arc(x, y, w, 0, Math.PI * 2)
  }
  for (let i = closed ? 0 : 1; i < n; i++) {
    const [a, b] = sides[(i + n - 1) % n]!, [d, c] = sides[i]!
    const quad = [a, b, c, d]
    if (area(quad) < 0) quad.reverse()
    quad.forEach(([x, y], k) => (k ? path.lineTo(x, y) : path.moveTo(x, y)))
    path.closePath()
    if (sharp[i] || bend(pts, i, closed) > 0.16) disc(i)
  }
  if (!closed) { disc(0); disc(n - 1) }
  return path
}

function bend(pts: Pt[], i: number, closed: boolean): number {
  const n = pts.length
  if (!closed && (i === 0 || i === n - 1)) return 0
  const a = pts[(i + n - 1) % n]!, b = pts[i]!, c = pts[(i + 1) % n]!
  const turn = Math.atan2(c[1] - b[1], c[0] - b[0]) - Math.atan2(b[1] - a[1], b[0] - a[0])
  return Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn)))
}

/** Signed area; positive runs clockwise on screen. */
function area(pts: Pt[]): number {
  let sum = 0
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) sum += pts[j]![0] * pts[i]![1] - pts[i]![0] * pts[j]![1]
  return sum
}

// ---- holes

/** With a scale, the hide is black and only the light behind it is seen: no burr, and a warm shine around every hole. */
function pierce(ctx: Ctx, s: Sheet, black?: number): void {
  const path = new Path2D()
  let count = 0
  const punch = (x: number, y: number, r: number, shape: HoleShape, angle: number) => {
    holeShapes[shape](path, x, y, r, angle)
    count++
  }
  for (const row of s.rows ?? []) {
    const radii = Array.isArray(row.r) ? row.r : [row.r]
    const shapes = Array.isArray(row.shape) ? row.shape : [row.shape ?? 'round']
    for (const run of flatten(row.d, 2)) placesAlong(run, row.gap).forEach((p, i) => {
      const f = p.t * (radii.length - 1), k = Math.min(radii.length - 1, Math.floor(f))
      const r = radii[k]! + ((radii[k + 1] ?? radii[k]!) - radii[k]!) * (f - k)
      punch(p.x, p.y, r, shapes[i % shapes.length]!, p.heading + ((row.turn ?? 0) * Math.PI) / 180)
    })
  }
  for (const h of s.holes ?? []) punch(h.x, h.y, h.r, h.shape ?? 'round', ((h.turn ?? 0) * Math.PI) / 180)
  if (!count) return

  // Light spills into the hide around a hole, then the hole itself, then its burr of ink. Holes are not cut through but
  // filled with lamp light: the picture is multiplied onto the cloth later, and a hole must shine even with a part behind it.
  ctx.save()
  ctx.lineJoin = 'round'
  ctx.globalCompositeOperation = 'source-atop'
  if (black) {
    ctx.shadowColor = '#ffb545'
    ctx.fillStyle = ctx.strokeStyle = light
    ctx.lineWidth = 0.9
    for (const blur of [9, 4]) { ctx.shadowBlur = blur * black; ctx.fill(path) }
    ctx.stroke(path)
    ctx.restore()
    return
  }
  ctx.strokeStyle = 'rgba(255,226,150,.2)'
  for (const w of [5.5, 3.4]) { ctx.lineWidth = w; ctx.stroke(path) }
  ctx.globalCompositeOperation = 'source-over'
  ctx.fillStyle = light
  ctx.fill(path)
  ctx.strokeStyle = veil(ink, 0.8)
  ctx.lineWidth = 1.1
  ctx.stroke(path)
  ctx.restore()
}

/** Shapes stand upright on a row that runs to the right. */
const holeShapes: Record<HoleShape, (path: Path2D, x: number, y: number, r: number, angle: number) => void> = {
  round(path, x, y, r) {
    path.moveTo(x + r, y)
    path.arc(x, y, r, 0, Math.PI * 2)
  },
  drop: shapeOf((to) => {
    to.move(0, -1.9)
    to.curve(0.35, -0.9, 0.95, -0.35, 0.95, 0.3)
    to.curve(0.95, 0.85, 0.5, 1.2, 0, 1.2)
    to.curve(-0.5, 1.2, -0.95, 0.85, -0.95, 0.3)
    to.curve(-0.95, -0.35, -0.35, -0.9, 0, -1.9)
  }),
  diamond: shapeOf((to) => {
    to.move(0, -1.55)
    to.line(1, 0)
    to.line(0, 1.55)
    to.line(-1, 0)
  }),
  slit: shapeOf((to) => {
    to.move(0, -1.9)
    to.curve(0.75, -0.7, 0.75, 0.7, 0, 1.9)
    to.curve(-0.75, 0.7, -0.75, -0.7, 0, -1.9)
  }),
  star: shapeOf((to) => {
    to.move(0, -1.7)
    for (let i = 1; i <= 5; i++) {
      const a = ((i * 72 - 90) * Math.PI) / 180, b = ((i * 72 - 126) * Math.PI) / 180
      to.line(Math.cos(b) * 0.72, Math.sin(b) * 0.72)
      if (i < 5) to.line(Math.cos(a) * 1.7, Math.sin(a) * 1.7)
    }
  }),
  moon: shapeOf((to) => {
    to.move(0.45, -1.25)
    to.curve(-0.6, -1.5, -1.45, -0.8, -1.4, 0.1)
    to.curve(-1.35, 1.1, -0.35, 1.7, 0.75, 1.2)
    to.curve(-0.1, 1.05, -0.6, 0.55, -0.6, -0.1)
    to.curve(-0.6, -0.65, -0.2, -1.1, 0.45, -1.25)
  }),
}

interface Pen { move(x: number, y: number): void; line(x: number, y: number): void; curve(a: number, b: number, c: number, d: number, x: number, y: number): void }

function shapeOf(draw: (to: Pen) => void) {
  return (path: Path2D, x: number, y: number, r: number, angle: number) => {
    const cos = Math.cos(angle) * r, sin = Math.sin(angle) * r
    const X = (px: number, py: number) => x + px * cos - py * sin
    const Y = (px: number, py: number) => y + px * sin + py * cos
    draw({
      move: (px, py) => path.moveTo(X(px, py), Y(px, py)),
      line: (px, py) => path.lineTo(X(px, py), Y(px, py)),
      curve: (a, b, c, d, px, py) => path.bezierCurveTo(X(a, b), Y(a, b), X(c, d), Y(c, d), X(px, py), Y(px, py)),
    })
    path.closePath()
  }
}

// ---- small things

function melt(ctx: Ctx, x: number, y: number, r: number): void {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r)
  g.addColorStop(0, '#000')
  g.addColorStop(0.45, '#000')
  g.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.globalCompositeOperation = 'destination-out'
  ctx.fillStyle = g
  ctx.fillRect(x - r, y - r, r * 2, r * 2)
  ctx.globalCompositeOperation = 'source-over'
}

/** The knot of gut that holds two parts together. */
function paintPin(ctx: Ctx, look: Look): void {
  if (look.dark) return
  const disc = (r: number, colour: string) => {
    ctx.fillStyle = colour
    ctx.beginPath()
    ctx.arc(0, 0, r, 0, Math.PI * 2)
    ctx.fill()
  }
  disc(5.2, ink)
  disc(3.6, '#ffe3a0')
  disc(1.9, ink)
}

// ---- grain

const grainSize = 512
let grainTile: Canvas | undefined

function grain(ctx: Ctx, box: Box, seed: number): void {
  const pattern = ctx.createPattern((grainTile ??= makeGrain()), 'repeat')
  if (!pattern) return
  const x = seed % grainSize, y = (seed >>> 9) % grainSize
  ctx.save()
  ctx.globalCompositeOperation = 'overlay'
  ctx.translate(-x, -y)
  ctx.fillStyle = pattern
  ctx.fillRect(box.x + x, box.y + y, box.w, box.h)
  ctx.restore()
}

/** Clouds, veins and pores of a scraped skin, as grey around the middle. Repeats without a seam. */
function makeGrain(): Canvas {
  const { canvas, ctx } = makeCanvas(grainSize, grainSize)
  const picture = ctx.createImageData(grainSize, grainSize)
  const octaves = ([[4, 36], [9, 34], [21, 25], [64, 12]] as const).map(([cells, height], i) => ({ cloud: clouds(cells, i + 1), height }))
  for (let y = 0, k = 0; y < grainSize; y++) for (let x = 0; x < grainSize; x++, k += 4) {
    let v = 134
    for (const { cloud, height } of octaves) v += cloud(x / grainSize, y / grainSize) * height
    picture.data[k] = v + 3
    picture.data[k + 1] = v
    picture.data[k + 2] = v - 5
    picture.data[k + 3] = 255
  }
  ctx.putImageData(picture, 0, 0)
  const next = random(5)
  ctx.lineCap = 'round'
  for (let i = 0; i < 26; i++) vein(ctx, next, next() * grainSize, next() * grainSize, next() * 6.3, 1.7, 14)
  ctx.fillStyle = 'rgba(70,40,40,.28)'
  for (let i = 0; i < 700; i++) ctx.fillRect(next() * grainSize, next() * grainSize, 1, 1)
  return canvas
}

function vein(ctx: Ctx, next: () => number, x: number, y: number, heading: number, w: number, steps: number): void {
  for (let i = 0; i < steps && w > 0.4; i++) {
    heading += (next() - 0.5) * 0.9
    const nx = x + Math.cos(heading) * 13, ny = y + Math.sin(heading) * 13
    ctx.lineWidth = w
    ctx.strokeStyle = 'rgba(60,35,45,.3)'
    for (const dx of [0, -grainSize, grainSize]) for (const dy of [0, -grainSize, grainSize]) {
      ctx.beginPath()
      ctx.moveTo(x + dx, y + dy)
      ctx.lineTo(nx + dx, ny + dy)
      ctx.stroke()
    }
    if (next() < 0.16) vein(ctx, next, nx, ny, heading + (next() < 0.5 ? -0.8 : 0.8), w * 0.7, steps - i)
    x = nx; y = ny
    w *= 0.95
  }
}

function clouds(cells: number, seed: number): (u: number, v: number) => number {
  const next = random(seed * 977)
  const grid = Float32Array.from({ length: cells * cells }, () => next() * 2 - 1)
  const at = (i: number, j: number) => grid[(j % cells) * cells + (i % cells)]!
  return (u, v) => {
    const x = u * cells, y = v * cells, i = Math.floor(x), j = Math.floor(y)
    const fx = x - i, fy = y - j, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy)
    const top = at(i, j) * (1 - sx) + at(i + 1, j) * sx, low = at(i, j + 1) * (1 - sx) + at(i + 1, j + 1) * sx
    return top * (1 - sy) + low * sy
  }
}
