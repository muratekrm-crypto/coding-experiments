import { Container, FillGradient, Graphics, Sprite, Texture } from 'pixi.js'
import { makeCanvas, type Canvas, type Ctx } from '../../art/canvas.ts'
import { bloom, press } from '../../art/cloth.ts'
import { painted } from '../../art/hide.ts'
import { signs } from '../../art/index.ts'
import { dyes, ink, veil, type DyeName } from '../../art/palette.ts'
import { curve, loop, oval, poly } from '../../art/path.ts'
import { boxOfSign, drawSign, signHeight } from '../../art/sign.ts'
import type { Art, Hole, Sheet, SignDef } from '../../art/types.ts'
import { createRandom, type Random } from './random.ts'

/**
 * How our controls look: one plain function per thing, from sizes to a picture, no behaviour.
 * Everything is cut with the art kit. Hide has a small lamp of its own behind it, because controls hang in front of cloth and
 * dark wood alike; `lit` turns that lamp up.
 */

export const colours = {
  ink, bone: '#fff0cf', saffron: '#f6b01e', madder: '#b5193f', turquoise: '#1fa3ae',
  lamp: '#fff6d8', house: '#1c0d1f', houseLight: '#341a35',
} as const

/** `bare` is hide that nobody has dyed: things that cannot be used now. */
export type Dye = DyeName | 'bare'
const dyeOf = (dye: Dye): Sheet['dye'] => (dye === 'bare' ? ['#8d7b8c', '#5a4860'] : dyes[dye])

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
  const art = remembered([width, height, cord, seed, dye].join(), () => tagArt({ width, height, cord, seed }, dye))
  return new Container({ children: [new Picture((scale) => behindLamp(art, scale, lit)), knot(cord)] })
}

function tagArt({ width, height, cord, seed }: HangingShape, dye: Dye): Art {
  const by = jitter(seed, 0.8)
  const x = width / 2
  const top = cord - 11
  const bottom = top + height + 1
  const right = `11,${top + 5} ${x * 0.55},${by(top + 10)} ${x - 13},${by(top + 13)}! ${x - 11},${top + 22} ${by(x)},${top + 25}! ${by(x + 1.5)},${top + height * 0.62} ${by(x)},${bottom - 12}! ${x - 9},${bottom - 9} ${x - 11},${by(bottom)}!`
  const left = `${-x + 11},${by(bottom)}! ${-x + 9},${bottom - 9} ${by(-x)},${bottom - 12}! ${by(-x - 1.5)},${top + height * 0.62} ${by(-x)},${top + 25}! ${-x + 11},${top + 22} ${-x + 13},${by(top + 13)}! ${-x * 0.55},${by(top + 10)} -11,${top + 5}`
  return {
    d: loop(`0,${top - 1} ${right} 0,${bottom + 2} ${left}`),
    dye: dyeOf(dye),
    rows: [{ d: curve(`${-x + 20},${bottom - 6.5} 0,${bottom - 4.5} ${x - 20},${bottom - 6.5}`), gap: 12, r: 2.1 }],
    holes: [
      ...[-1, 1].map((side): Hole => ({ x: side * (x - 10), y: top + height * 0.58, r: 3.8, shape: 'diamond' })),
      ...[-1, 1].map((side): Hole => ({ x: side * (x - 23), y: top + 20, r: 2.1 })),
    ],
    patches: [{ d: oval(0, cord, 6.5), dye: 'ink', ink: 0 }],
  }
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
  const by = jitter(seed, 0.7)
  const art: Art = {
    d: loop(`${by(-15.5)},0 -11,${by(-10.5)} 0,${by(-14)} 11,${by(-10.5)} ${by(15.5)},0 11,${by(10.5)} 0,${by(14)} -11,${by(10.5)}`),
    dye: dyeOf(dye), ink: 3.6,
    lines: [{ d: curve('-15,-6 0,-3.5 15,-6'), w: 1.7 }, { d: curve('-15,6 0,8 15,6'), w: 1.7 }],
    rows: [{ d: curve('-9.5,1 0,2.4 9.5,1'), gap: 9.5, r: [1.7, 2.6, 1.7], shape: ['round', 'diamond'] }],
  }
  return new Container({ children: [new Picture((scale) => behindLamp(art, scale, lit))] })
}

/** A small hanging lantern: burning for on, cold for off. The nail is at 0, 0. */
export function lantern(on: boolean, lit: boolean, seed: number): Container {
  const by = jitter(seed, 0.7)
  const body = dyeOf(on ? 'saffron' : 'bare')
  const band = dyeOf(on ? 'madder' : 'bare')
  const art: Art = [
    { d: loop('-5,57! 5,57! 0,73!'), dye: band, ink: 2.8 },
    {
      d: loop(`-6,16! 6,16! 8,23! ${by(18)},31 ${by(20)},42 ${by(14)},54 7,61! -7,61! ${by(-14)},54 ${by(-20)},42 ${by(-18)},31 -8,23!`),
      dye: body, ink: 3.4,
      patches: [{ d: poly('-24,35 24,35 24,48 -24,48'), dye: band, ink: 2 }],
      rows: [{ d: curve('-13,41.5 0,42.5 13,41.5'), gap: 6.6, r: 2.3, shape: 'diamond' }, { d: curve('-9,29 0,30 9,29'), gap: 6, r: 1.2 }, { d: curve('-9,53.5 0,54.5 9,53.5'), gap: 6, r: 1.2 }],
    },
  ]
  const light = new Graphics()
  if (on) light.circle(0, 42, 38).fill(glow('#ffd36a', 0.6))
  return new Container({ children: [light, new Picture((scale) => behindLamp(art, scale, on || lit, lit)), knot(17)] })
}

/** A slip of paper with a hole at its top, 0, 0 in its left upper corner. */
export function paper(width: number, height: number, hangAt: number, seed: number): Container {
  const by = jitter(seed, 0.8)
  const d = loop(`${by(6)},0! ${width * 0.5},1 ${width - 7},${by(1)}! ${width},8! ${torn(width, height)} ${by(1)},7!`)
  const eyelet = new Graphics().circle(hangAt, 9, 4.8).fill(ink).circle(hangAt, 9, 2.3).fill(colours.saffron)
  return new Container({ children: [sheetOfPaper(width, height, seed, { d }), eyelet] })
}

/** The strip of the receipt, 0, 0 in its left upper corner. The upper end comes out of the roll, the lower one is torn. */
export function receipt(width: number, height: number, seed: number): Container {
  const by = jitter(seed, 0.6)
  const leftEdge = [0.8, 0.6, 0.4, 0.2].map((t) => `${by(0.5)},${(height - 6) * t}`).join(' ')
  const d = loop(`0,0! ${width},0! ${torn(width, height)} ${leftEdge}`)
  return new Container({ children: [sheetOfPaper(width, height, seed, { d, rows: [{ d: `M10,8L${width - 10},8`, gap: 9, r: 1.6 }] })] })
}

/** Paper of this size and outline, with the creases of a pocket. */
function sheetOfPaper(width: number, height: number, seed: number, outline: Pick<Sheet, 'd' | 'rows'>): Picture {
  const random = createRandom(seed)
  const lines = Array.from({ length: 2 + Math.round(height / 90) }, () => {
    const y = 14 + random() * (height - 30)
    return { d: curve(`4,${y} ${width * (0.3 + random() * 0.4)},${y + random() * 4 - 2} ${width - 4},${y + random() * 8 - 4}`), w: 1.2, colour: veil('#b0763a', 0.2) }
  })
  const art: Sheet = { ...outline, dye: ['#fffaea', '#f4dcab'], edge: 0.35, ink: 3, lines }
  return new Picture((scale) => painted(art, scale))
}

/** The lower edge of paper that somebody has torn off, from right to left. */
function torn(width: number, height: number): string {
  const count = Math.round(width / 11)
  return Array.from({ length: count + 1 }, (_, i) => `${width - (i * width) / count},${height - (i % 2 ? 5.5 : 0)}!`).join(' ')
}

/** The name plate: bone, long, on two short cords. 0, 0 is the middle between its nails, the plate hangs `cord` below them. */
export function plate({ width, height, cord, seed }: HangingShape): Container {
  const x = width / 2
  const top = cord - 9
  const bottom = top + height
  const art: Art = {
    d: notched(x, top, bottom, 12, jitter(seed, 0.8)), dye: 'bone', edge: 0.6, ink: 3.6,
    rows: [{ d: curve(`${-x + 20},${bottom - 6} 0,${bottom - 4} ${x - 20},${bottom - 6}`), gap: 10, r: [2, 2.6, 2], shape: ['round', 'diamond'] }],
  }
  const cords = [-1, 1].map((side) => {
    const hung = knot(cord)
    hung.x = side * (x - 24)
    return hung
  })
  return new Container({ children: [new Picture((scale) => behindLamp(art, scale, false)), ...cords] })
}

/** A plate that reaches from -x to x, with a round bite out of every corner. */
function notched(x: number, top: number, bottom: number, bite: number, by: (value: number) => number): string {
  const near = bite * 0.8
  const bulge = bite / 8
  const middle = (top + bottom) / 2
  return loop(`${-x + bite},${by(top)}! 0,${top - bulge} ${x - bite},${by(top)}! ${x - near},${top + near} ${by(x)},${top + bite}! ${x + bulge},${middle} ${by(x)},${bottom - bite}! ${x - near},${bottom - near} ${x - bite},${by(bottom)}!
    0,${bottom + bulge} ${-x + bite},${by(bottom)}! ${-x + near},${bottom - near} ${by(-x)},${bottom - bite}! ${-x - bulge},${middle} ${by(-x)},${top + bite}! ${-x + near},${top + near}`)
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
  const art: Art = { d: notched(width / 2, -12, 12, 6, jitter(seed, 0.6)), dye: ['#fff8e2', '#efc98d'], edge: 0.5, ink: 2.8 }
  return new Container({ children: [new Picture((scale) => painted(art, scale))] })
}

/** A cut sign (`src/art/signs.ts`), its middle on 0, 0, `size` pixels high, with an ink outline as wide as that of the words around it. */
export function sign(id: string, size: number, fill: string, outline = 0): Container {
  const def = signOf(id)
  return new Container({ children: [new Picture((scale) => {
    const canvas = drawSign(def, size, { fill, outline, scale })
    const w = canvas.width / scale
    const h = canvas.height / scale
    return { canvas, x: -w / 2, y: -h / 2 }
  }, [def.id, size, fill, outline].join())] })
}

/** Room for a sign between words, with a little air on both sides. */
export function signWidth(id: string, size: number): number {
  return ((boxOfSign(signOf(id)).w + 7) / signHeight) * size
}

/** A sign that nobody has drawn is a question. */
const signOf = (id: string): SignDef => signs[id] ?? signs.question!

export interface Bounds { x: number; y: number; width: number; height: number }

const numbers = new WeakMap<object, number>()
let arts = 0

/** Any art as a thing in front of the cloth, with the same small lamp behind it as our controls; its pivot is at 0, 0. The same art is painted once, however often it hangs there. */
export function hide(art: Art, lit = false): Container {
  const number = numbers.get(art) ?? arts++
  numbers.set(art, number)
  return new Container({ children: [new Picture((scale) => behindLamp(art, scale, lit), `hide ${number} ${lit}`)] })
}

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

// ---- pictures

interface Drawn { canvas: Canvas; x: number; y: number }

let sharpness = 1
const pictures = new Set<Picture>()
/** Pictures that many places need, by what they show. */
const shared = new Map<string, { texture: Texture; x: number; y: number }>()

/** The stage calls this when a stage pixel gets another size on the screen. */
export function setSharpness(value: number): void {
  if (value === sharpness) return
  sharpness = value
  const old = [...shared.values()]
  shared.clear()
  for (const picture of pictures) picture.repaint()
  for (const { texture } of old) texture.destroy(true)
}

/** A canvas from the art kit on the stage, always painted at the sharpness of the screen. With a `key`, equal pictures are painted once. */
class Picture extends Sprite {
  readonly #paint: (scale: number) => Drawn
  readonly #key: string | undefined

  constructor(paint: (scale: number) => Drawn, key?: string) {
    super()
    this.#paint = paint
    this.#key = key
    pictures.add(this)
    this.once('destroyed', () => {
      pictures.delete(this)
      if (!key) this.texture.destroy(true)
    })
    this.repaint()
  }

  repaint(): void {
    const old = this.texture
    const { texture, x, y } = (this.#key && shared.get(this.#key)) || this.#make()
    this.texture = texture
    this.position.set(x, y)
    this.scale.set(1 / sharpness)
    if (!this.#key && old !== Texture.EMPTY) old.destroy(true)
  }

  #make(): { texture: Texture; x: number; y: number } {
    const { canvas, x, y } = this.#paint(sharpness)
    const made = { texture: Texture.from({ resource: canvas }, true), x, y }
    if (this.#key) shared.set(this.#key, made)
    return made
  }
}

/** Room for the halo around a thing that is chosen. */
const halo = 7

/** Hide with a lamp of its own behind it: low as a rule, up when `lit`; then light also spills over the edge. */
function behindLamp(art: Art, scale: number, lit: boolean, spills = lit): Drawn {
  const hide = painted(art, scale)
  const w = hide.canvas.width
  const h = hide.canvas.height
  const { canvas, ctx } = makeCanvas(w, h)
  ctx.fillStyle = lampBehind(ctx, w, h, lit)
  ctx.fillRect(0, 0, w, h)
  press(ctx, hide.canvas)
  if (lit) bloom(ctx, canvas, 6 * scale, 0.35)
  ctx.globalCompositeOperation = 'destination-in'
  ctx.drawImage(hide.canvas, 0, 0)

  const edge = Math.ceil(halo * scale)
  const whole = makeCanvas(w + 2 * edge, h + 2 * edge)
  if (spills) {
    whole.ctx.shadowColor = colours.lamp
    whole.ctx.shadowBlur = edge * 0.6
    for (let i = 0; i < 4; i++) whole.ctx.drawImage(hide.canvas, edge, edge)
    whole.ctx.shadowColor = 'transparent'
  }
  whole.ctx.drawImage(canvas, edge, edge)
  return { canvas: whole.canvas, x: hide.x - edge / scale, y: hide.y - edge / scale }
}

function lampBehind(ctx: Ctx, w: number, h: number, lit: boolean): CanvasGradient {
  const g = ctx.createRadialGradient(w / 2, h * 0.5, 0, w / 2, h * 0.5, Math.max(w, h) * 0.62)
  g.addColorStop(0, lit ? '#ffffff' : '#fff0d2')
  g.addColorStop(0.55, lit ? '#fffaf0' : '#f7dcb8')
  g.addColorStop(1, lit ? '#ffe9bd' : '#dcae9a')
  return g
}

let last: { key: string; art: Art } | undefined

/** A tag is asked for twice, dark and lit; the hide is the same and painted once. */
function remembered(key: string, make: () => Art): Art {
  if (last?.key !== key) last = { key, art: make() }
  return last.art
}

/** Moves the points of an outline a little, each time the same for the same seed. */
function jitter(seed: number, by: number): (value: number) => number {
  const random: Random = createRandom(seed)
  return (value) => Math.round((value + (random() - 0.5) * 2 * by) * 100) / 100
}

/** Gradients are textures, so equal ones are shared and stay. */
const glows = new Map<string, FillGradient>()

function glow(colour: string, alpha: number): FillGradient {
  const key = veil(colour, alpha)
  const known = glows.get(key) ?? new FillGradient({
    type: 'radial', center: { x: 0.5, y: 0.5 }, innerRadius: 0, outerCenter: { x: 0.5, y: 0.5 }, outerRadius: 0.5, textureSpace: 'local',
    colorStops: [{ offset: 0, color: key }, { offset: 0.55, color: veil(colour, alpha * 0.55) }, { offset: 1, color: veil(colour, 0) }],
  })
  glows.set(key, known)
  return known
}
