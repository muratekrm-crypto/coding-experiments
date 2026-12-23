import { Container, FillGradient, Graphics } from 'pixi.js'
import { createRandom, type Random } from './random.ts'

/**
 * How our controls look: one plain function per thing, from sizes to a picture, no behaviour.
 * The art kit and the sheet of signs (`src/art`) take these over one by one; the controls do not notice.
 */

export const colours = {
  ink: '#1a0b12', bone: '#fff0cf', saffron: '#f6b01e', madder: '#b5193f', turquoise: '#1fa3ae',
  lamp: '#fff6d8', house: '#1c0d1f', houseLight: '#341a35',
} as const

/** Top and bottom of a dyed piece (art.md, section 2). `bare` is hide that nobody has dyed. */
const dyes = {
  madder: ['#d8304a', '#941338'], saffron: ['#f6b01e', '#d87a0c'], turquoise: ['#1fa3ae', '#0c5d78'],
  indigo: ['#4a55c4', '#28296f'], violet: ['#7a4cc2', '#452a83'], leaf: ['#4fae55', '#1f7040'],
  rose: ['#ee7fa0', '#b93a6b'], walnut: ['#a8633a', '#6b3220'], bone: ['#fff0cf', '#efc98d'], bare: ['#77667a', '#4a3a50'],
} as const

export type Dye = keyof typeof dyes

type Point = readonly [number, number]

export interface HangingShape {
  width: number
  height: number
  /** From the nail to the hole in the leather. */
  cord: number
  seed: number
}

/** A leather tag on a cord. The nail is at 0, 0. `lit` is the same tag with the lamp right behind it. */
export function tag({ width, height, cord, seed, dye, lit }: HangingShape & { dye: Dye; lit: boolean }): Container {
  const random = createRandom(seed)
  const right = width / 2
  const top = cord - 10
  const bottom = top + height
  const outline = knife([
    [-9, top - 1], [10, top], [right - 12, top + 15], [right, top + 26], [right - 1, bottom - 9], [right - 10, bottom],
    [-right + 9, bottom - 1], [-right, bottom - 11], [-right + 1, top + 25], [-right + 13, top + 15],
  ], random, 0.7)
  const leather = hide(outline, dye, lit, random)

  const bright = lit && dye !== 'bare'
  const holes = Math.max(3, Math.round((width - 50) / 14))
  for (let i = 0; i < holes; i++) hole(leather, -right + 25 + (i * (width - 50)) / (holes - 1), bottom - 8, 1.8, bright)
  for (const side of [-1, 1]) diamond(leather, side * (right - 13), top + height * 0.56, 4.4, bright)

  leather.circle(0, cord, 6).fill(colours.ink)
  leather.circle(0, cord, 3).fill(dye === 'bare' ? colours.houseLight : colours.lamp)
  return new Container({ children: [leather, knot(cord)] })
}

/** Where the words stand on a tag of this size. */
export function tagMiddle({ height, cord }: Pick<HangingShape, 'height' | 'cord'>): number {
  return cord + height / 2 - 8
}

/** The gut cord from the nail through the hole. */
function knot(length: number): Graphics {
  return new Graphics()
    .moveTo(0, 0).quadraticCurveTo(1.5, length / 2, 0, length + 1).stroke({ width: 5, color: colours.ink, cap: 'round' })
    .moveTo(0, 0).quadraticCurveTo(1.5, length / 2, 0, length + 1).stroke({ width: 2, color: '#d9a066', cap: 'round' })
    .circle(0, 0, 5).fill(colours.ink)
    .circle(-0.8, -0.8, 2.6).fill('#c98f3a')
}

/** A string between two nails, pulled down at `at` by the weight of a bead. */
export function string(g: Graphics, width: number, at: number, sag: number, lit: boolean): void {
  g.clear()
  const path = (): Graphics => g.moveTo(0, 0).quadraticCurveTo(at * 0.55, sag * 0.8, at, sag).quadraticCurveTo(at + (width - at) * 0.45, sag * 0.8, width, 0)
  path().stroke({ width: 6, color: colours.ink, cap: 'round' })
  path().stroke({ width: 2.4, color: '#d9a066', cap: 'round' })
  if (at > 1) g.moveTo(0, 0).quadraticCurveTo(at * 0.55, sag * 0.8, at, sag).stroke({ width: 2.8, color: lit ? '#ffe08a' : colours.saffron, cap: 'round' })
  for (const x of [0, width]) g.circle(x, 0, 6).fill(colours.ink).circle(x - 0.8, -0.8, 3).fill('#c98f3a')
}

/** A wooden bead with its hole, 15 pixels in radius. */
export function bead(dye: Dye, lit: boolean, seed: number): Container {
  const random = createRandom(seed)
  const g = hide(knife(ring(15, 13, 13), random, 0.7), dye, lit, random)
  g.ellipse(0, 0, 15, 5).stroke({ width: 1.6, color: colours.ink, alpha: 0.45 })
  for (const x of [-8, 0, 8]) hole(g, x, 0, x ? 1.6 : 2.2, lit)
  return g
}

/** A small hanging lantern: lit for on, cold for off. The nail is at 0, 0. */
export function lantern(on: boolean, lit: boolean, seed: number): Container {
  const random = createRandom(seed)
  const back = new Graphics()
  if (on) back.circle(0, 40, 34).fill(glow('#ffd36a', 0.55))
  const body = hide(knife([
    [-6, 16], [6, 16], [9, 22], [17, 29], [20, 41], [15, 53], [7, 60], [2, 70], [-2, 70], [-7, 60], [-15, 53], [-20, 41], [-17, 29], [-9, 22],
  ], random, 0.6), on ? 'saffron' : 'bare', on, random, lit)
  for (const y of [32, 50]) body.moveTo(-17, y).quadraticCurveTo(0, y + 3, 17, y).stroke({ width: 2, color: colours.ink })
  for (const x of [-12, -4, 4, 12]) diamond(body, x, 41 + Math.abs(x) * -0.05, 3.4, on)
  return new Container({ children: [back, body, knot(17)] })
}

/** A slip of paper with a hole at its top, 0, 0 in its left upper corner. */
export function paper(width: number, height: number, hangAt: number, seed: number): Container {
  const random = createRandom(seed)
  const teeth: Point[] = []
  const count = Math.round(width / 11)
  for (let i = 0; i <= count; i++) teeth.push([width - (i * width) / count, height - (i % 2 ? 5 : 0)])
  const outline = knife([[7, 0], [width - 6, 1], [width, 8], ...teeth, [1, 7]], random, 0.5)
  const g = new Graphics()
  g.poly(outline).fill(vertical('#fff8e2', '#f3d9a4'))
  for (let i = 0; i < 9; i++) {
    const y = 8 + random() * (height - 20)
    g.moveTo(8 + random() * width * 0.4, y).lineTo(width * (0.5 + random() * 0.45), y + random() * 3 - 1.5)
  }
  g.stroke({ width: 1, color: '#c08a4a', alpha: 0.16 })
  g.poly(outline).stroke({ width: 3, color: colours.ink, join: 'round' })
  g.circle(hangAt, 9, 4.6).fill(colours.ink).circle(hangAt, 9, 2.2).fill(colours.saffron)
  return g
}

/** The thread from a note to the thing it talks about. */
export function thread(g: Graphics, from: Point, to: Point): void {
  g.clear()
  const bend = [(from[0] + to[0]) / 2 + (to[1] - from[1]) * 0.12, (from[1] + to[1]) / 2 + 5] as const
  const path = (): Graphics => g.moveTo(...from).quadraticCurveTo(...bend, ...to)
  path().stroke({ width: 4.5, color: colours.ink, cap: 'round' })
  path().stroke({ width: 1.8, color: '#d9a066', cap: 'round' })
}

/** The little bone plate that names a key, centred on 0, 0. */
export function keyPlate(width: number, seed: number): Container {
  const random = createRandom(seed)
  const x = width / 2
  const outline = knife([[-x + 5, -11], [x - 4, -12], [x, -6], [x - 1, 7], [x - 6, 12], [-x + 4, 11], [-x, 5], [-x + 1, -7]], random, 0.5)
  const g = new Graphics()
  g.poly(outline.map((value, i) => (i % 2 ? value + 2.5 : value))).fill(colours.ink)
  g.poly(outline).fill(vertical('#fff8e2', '#efc98d')).stroke({ width: 2.5, color: colours.ink, join: 'round' })
  return g
}

/**
 * STAND-IN: the cut signs come from `src/art/signs.ts` (task 03b). Until then this file knows a handful of them.
 * Centred on 0, 0, `size` pixels high, with an ink outline as wide as that of the words around it.
 */
export function sign(id: string, size: number, fill: string, outline = 0): Container {
  const { shape, detail } = signs[id] ?? unknownSign
  const g = new Graphics()
  if (outline) shape(g).stroke({ width: (outline * 20) / size, color: colours.ink, join: 'round' })
  shape(g).fill(fill)
  detail?.(g).fill(colours.ink)
  g.scale.set(size / 20)
  return g
}

interface SignShape {
  shape(g: Graphics): Graphics
  detail?(g: Graphics): Graphics
}

const signs: Record<string, SignShape> = {
  back: { shape: (g) => g.poly([8, -9.5, 5.5, 0, 8.5, 9, -9, 0.5]) },
  closer: { shape: (g) => g.poly([-8, -9.5, -5.5, 0, -8.5, 9, 9, 0.5]) },
  bead: { shape: (g) => g.circle(0, 0, 9), detail: (g) => g.circle(0, 0, 3.2) },
  glass: { shape: (g) => g.poly([-7, -10, 7, -10, 4, -2, 6.5, 5, 4, 10, -4, 10, -6.5, 5, -4, -2]) },
  eye: {
    shape: (g) => g.moveTo(-10, 0).quadraticCurveTo(0, -13, 10, 0).quadraticCurveTo(0, 12, -10, 0).closePath(),
    detail: (g) => g.circle(1.5, -0.5, 3.6),
  },
}

const unknownSign: SignShape = { shape: (g) => g.poly([0, -10, 8, 0, 0, 10, -8, 0]) }

export interface Bounds { x: number; y: number; width: number; height: number }

/** What surrounds the stage in windows of another shape. The theatre brings its own. */
export function houseFrame(visible: Bounds, stage: Bounds): Container {
  const g = new Graphics()
  const right = visible.x + visible.width
  const bottom = visible.y + visible.height
  const bars: Bounds[] = [
    { x: visible.x, y: visible.y, width: visible.width, height: stage.y - visible.y },
    { x: visible.x, y: stage.height, width: visible.width, height: bottom - stage.height },
    { x: visible.x, y: stage.y, width: stage.x - visible.x, height: stage.height },
    { x: stage.width, y: stage.y, width: right - stage.width, height: stage.height },
  ]
  bars.forEach((bar, side) => {
    if (bar.width < 1 || bar.height < 1) return
    g.rect(bar.x - 1, bar.y - 1, bar.width + 2, bar.height + 2).fill(colours.house)
    if (side < 2) cutBar(g, bar, false, side === 0 ? stage.y - 11 : stage.height + 11)
    else cutBar(g, bar, true, side === 2 ? stage.x - 11 : stage.width + 11)
  })
  return g
}

/** Diamonds cut into the dark wood, and one row of small lights next to the stage. */
function cutBar(g: Graphics, bar: Bounds, upright: boolean, lights: number): void {
  const step = 38
  const [length, depth] = upright ? [bar.height, bar.width] : [bar.width, bar.height]
  const middle = upright ? bar.y + bar.height / 2 : bar.x + bar.width / 2
  const inwards = upright ? Math.sign(lights - bar.x - bar.width / 2) : Math.sign(lights - bar.y - bar.height / 2)
  const at = (along: number, across: number): Point => (upright ? [across, along] : [along, across])
  const count = Math.ceil(length / step / 2)
  for (let row = 1; row * 30 + 14 < depth; row++) {
    for (let i = -count; i <= count; i++) {
      const [x, y] = at(middle + (i + (row % 2) / 2) * step, lights - inwards * (row * 30 + 2))
      g.poly([x, y - 9, x + 5.5, y, x, y + 9, x - 5.5, y]).fill({ color: colours.houseLight, alpha: Math.max(0.25, 1 - row * 0.12) })
    }
  }
  if (depth < 20) return
  if (upright) g.rect(lights - 9, bar.y, 18, bar.height)
  else g.rect(bar.x, lights - 9, bar.width, 18)
  g.fill(colours.houseLight).stroke({ width: 3, color: colours.ink })
  for (let i = -count * 2; i <= count * 2; i++) {
    const [x, y] = at(middle + (i * step) / 2, lights)
    g.circle(x, y, 5).fill({ color: colours.saffron, alpha: 0.22 }).circle(x, y, 2.3).fill('#ffc65c')
  }
}

/** A dyed piece of hide: gradient, spots, darker rim, uneven ink line. The halo marks what is chosen. */
function hide(outline: number[], dye: Dye, lit: boolean, random: Random, halo = lit): Graphics {
  const [top, bottom] = dyes[dye]
  const g = new Graphics()
  if (halo) g.poly(outline).stroke({ width: 9, color: colours.lamp, join: 'round' })
  g.poly(outline).fill(vertical(top, bottom))
  const { minX, maxX, minY, maxY } = extent(outline)
  const width = maxX - minX
  const height = maxY - minY
  for (let i = 0; i < width / 9; i++) {
    const r = 3 + random() * 6
    const x = minX + 13 + random() * (width - 26)
    const y = minY + height * 0.3 + random() * height * 0.42
    g.ellipse(x, y, r * 1.6, r).fill({ color: i % 2 ? '#ffffff' : '#000000', alpha: 0.035 })
  }
  if (lit) g.poly(outline).fill(glow('#fff1b8', 0.72))
  g.poly(outline).stroke({ width: 11, color: bottom, alpha: lit ? 0.3 : 0.5, join: 'round', alignment: 1 })
  g.poly(outline).stroke({ width: 4, color: colours.ink, join: 'round' })
  g.poly(outline.map((value, i) => value + Math.sin(i * 1.7) * 0.6)).stroke({ width: 2.4, color: colours.ink, join: 'round' })
  return g
}

function hole(g: Graphics, x: number, y: number, r: number, lit: boolean): void {
  if (lit) g.circle(x, y, r * 2.6).fill({ color: colours.lamp, alpha: 0.28 })
  g.circle(x, y, r + 1.1).fill({ color: colours.ink, alpha: 0.7 }).circle(x, y, r).fill(lit ? '#ffffff' : '#f3cf9a')
}

function diamond(g: Graphics, x: number, y: number, r: number, lit: boolean): void {
  const shape = (s: number): number[] => [x, y - s * 1.35, x + s * 0.8, y, x, y + s * 1.35, x - s * 0.8, y]
  if (lit) g.circle(x, y, r * 2).fill({ color: colours.lamp, alpha: 0.25 })
  g.poly(shape(r + 1.3)).fill({ color: colours.ink, alpha: 0.7 }).poly(shape(r)).fill(lit ? '#ffffff' : '#f3cf9a')
}

/** Cuts along straight lines the way a hand does: a point every 24 pixels, each a little off. */
function knife(points: readonly Point[], random: Random, wobble = 0.9): number[] {
  const cut: number[] = []
  points.forEach(([x, y], i) => {
    const [nextX, nextY] = points[(i + 1) % points.length] ?? [x, y]
    const pieces = Math.max(1, Math.round(Math.hypot(nextX - x, nextY - y) / 24))
    for (let k = 0; k < pieces; k++) {
      cut.push(x + ((nextX - x) * k) / pieces + (random() - 0.5) * 2 * wobble, y + ((nextY - y) * k) / pieces + (random() - 0.5) * 2 * wobble)
    }
  })
  return cut
}

function ring(rx: number, ry: number, count: number, x = 0, y = 0): Point[] {
  return Array.from({ length: count }, (_, i) => [x + Math.cos((i / count) * Math.PI * 2) * rx, y + Math.sin((i / count) * Math.PI * 2) * ry] as const)
}

function extent(outline: number[]): { minX: number; maxX: number; minY: number; maxY: number } {
  const xs = outline.filter((_, i) => i % 2 === 0)
  const ys = outline.filter((_, i) => i % 2 === 1)
  return { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) }
}

/** Gradients are textures, so equal ones are shared and stay. */
const gradients = new Map<string, FillGradient>()

function vertical(top: string, bottom: string): FillGradient {
  return shared(top + bottom, () => new FillGradient({
    type: 'linear', start: { x: 0, y: 0 }, end: { x: 0, y: 1 }, textureSpace: 'local',
    colorStops: [{ offset: 0, color: top }, { offset: 1, color: bottom }],
  }))
}

function glow(colour: string, alpha: number): FillGradient {
  const clear = (a: number): string => colour + Math.round(a * 255).toString(16).padStart(2, '0')
  return shared(clear(alpha), () => new FillGradient({
    type: 'radial', center: { x: 0.5, y: 0.5 }, innerRadius: 0, outerCenter: { x: 0.5, y: 0.5 }, outerRadius: 0.5, textureSpace: 'local',
    colorStops: [{ offset: 0, color: clear(alpha) }, { offset: 0.55, color: clear(alpha * 0.55) }, { offset: 1, color: clear(0) }],
  }))
}

function shared(key: string, make: () => FillGradient): FillGradient {
  const known = gradients.get(key) ?? make()
  gradients.set(key, known)
  return known
}
