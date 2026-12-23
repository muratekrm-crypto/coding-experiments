import { Container, Sprite, Texture } from 'pixi.js'
import { makeCanvas, type Canvas } from '../../art/canvas.ts'
import { boxOfArt, painted } from '../../art/hide.ts'
import { ink } from '../../art/palette.ts'
import { curve, loop } from '../../art/path.ts'
import type { Art } from '../../art/types.ts'
import type { Motion, Motions, Spring } from '../engine/index.ts'
import { handUnit, magnified } from './paint.ts'
import { drawWords, rollOf, setWords } from './words.ts'

/**
 * What a glance at the hand must tell: a saffron flag with the price when this trick would bring them home, a dark little door when
 * it would lose them. Both stand on the upper edge of the card; 0, 0 is where they are stuck behind it.
 */
export type Omen = { home: string } | { out: true }

const letters = 31
const flagHeight = 40
/** Room for the staff, the swallow tail and the largest price. */
const room = { x: -28, y: -40, w: 200, h: 82 }

const widthOf = (text: string): number => Math.min(158, Math.max(96, setWords([text], letters).lines[0]!.width + 34))

function flagArt(width: number): Art {
  const top = -20
  const low = top + flagHeight
  return [
    { d: loop('-4,-28! 0,-33 4,-28! 3.4,30! -3.4,30!'), dye: 'walnut', ink: 3 },
    {
      d: loop(`-3,${top}! ${width * 0.4},${top - 3} ${width * 0.75},${top + 2} ${width},${top - 1}! ${width - 12},${(top + low) / 2 - 1}! ${width + 1},${low}! ${width * 0.7},${low + 2} ${width * 0.35},${low - 2} -3,${low}!`),
      dye: ['#ffc53a', '#f09a16'], ink: 3.4, edge: 0.45,
      rows: [{ d: curve(`4,${low - 4.5} ${width * 0.35},${low - 5.5} ${width * 0.7},${low - 2.5} ${width - 8},${low - 4.5}`), gap: 8, r: 1.3 }],
    },
  ]
}

/** The dark street in an arched frame, and the leaf of the door swung open before it. */
const door: Art = [
  { d: loop('-27,32! -27,-12 -20,-27 0,-37! 20,-27 27,-12 27,32!'), dye: ['#e8c59b', '#a9785f'], ink: 3.8, edge: 0.4 },
  { d: loop('-18.5,32! -18.5,-9 -13,-19 0,-26! 13,-19 18.5,-9 18.5,32!'), dye: ['#221338', '#05020a'], ink: 3, edge: 0, holes: [{ x: 9.5, y: -7, r: 2.6, shape: 'star' }, { x: 12, y: 7, r: 1.2 }, { x: 5, y: 3, r: 1 }] },
  { d: loop('-18.5,32! -18.5,-9 -13,-19 -9,-21! -3,-4 -3,40!'), dye: ['#9a5fb4', '#5b3380'], ink: 2.8, holes: [{ x: -7, y: 14, r: 1.9 }] },
]

export class Flag extends Container {
  readonly #motion: Motions
  readonly #scale: number
  readonly #sprite = this.addChild(new Sprite())
  readonly #up: Spring
  #omen: Omen
  #text = ''
  #roll: Motion | undefined
  #gone = false

  constructor(motion: Motions, sharpness: number, omen: Omen) {
    super()
    this.#motion = motion
    this.#scale = handUnit * magnified.hand * sharpness
    this.#omen = omen
    this.#sprite.scale.set(handUnit / this.#scale)
    this.#sprite.position.set(room.x * handUnit, room.y * handUnit)
    this.#up = motion.spring({ stiffness: 300, damping: 17, value: 0, target: 1, precision: 0.002, apply: (size) => {
      this.scale.set(Math.max(0.001, size))
      this.alpha = Math.min(1, size * 2)
      if (this.#gone && size < 0.05) this.visible = false
    } })
    this.#paint('home' in omen ? omen.home : '')
    this.once('destroyed', () => {
      this.#up.remove()
      this.#roll?.cancel()
      this.#sprite.texture.destroy(true)
    })
  }

  get kind(): 'home' | 'out' { return 'home' in this.#omen ? 'home' : 'out' }

  /** The price has changed: it rolls. */
  price(text: string): void {
    if (!('home' in this.#omen) || this.#omen.home === text) return
    const roll = rollOf(this.#text, text)
    this.#omen = { home: text }
    this.#roll?.cancel()
    if (!roll) return this.#paint(text)
    if (roll.grows) this.#up.kick(5)
    this.#roll = this.#motion.tween(480, (t) => this.#paint(roll.at(t)))
  }

  /** Comes up from behind the edge, or goes down again. */
  leave(): void {
    this.#gone = true
    this.#up.target = 0
  }
  get leaving(): boolean { return this.#gone }
  get left(): boolean { return this.#gone && !this.visible }

  settle(): void { this.#up.settle() }

  #paint(text: string): void {
    if (this.#text === text && this.#sprite.texture !== Texture.EMPTY) return
    this.#text = text
    const { texture } = this.#sprite
    const fresh = texture === Texture.EMPTY
    const canvas = fresh ? makeCanvas(room.w * this.#scale, room.h * this.#scale).canvas : texture.source.resource as HTMLCanvasElement
    const ctx = canvas.getContext('2d') as CanvasRenderingContext2D
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.scale(this.#scale, this.#scale)
    ctx.translate(-room.x, -room.y)
    const words = text && setWords([`[home] ${text}`], letters)
    // Steps of ten, so that a price that rolls does not cut a new flag for every number.
    const width = words ? Math.ceil(widthOf(`[home] ${text}`) / 10) * 10 : 0
    const { canvas: hide, x, y, w, h } = cutOut(width, this.#scale)
    ctx.drawImage(hide, x, y, w, h)
    if (words) {
      const size = Math.min(1, (width - 26) / words.lines[0]!.width)
      ctx.translate((width - 6) / 2, -2)
      ctx.scale(size, size)
      drawWords(ctx, words, ink, 0, this.#scale)
    }
    if (fresh) this.#sprite.texture = Texture.from({ resource: canvas }, true)
    else texture.source.update()
  }
}

interface Cut { canvas: Canvas; x: number; y: number; w: number; h: number }
const cuts = new Map<string, Cut>()

/** The leather of a flag of this width, or of the door for 0, painted once: a price rolls in every frame. */
function cutOut(width: number, scale: number): Cut {
  const key = `${width} ${scale}`
  let cut = cuts.get(key)
  if (!cut) {
    const art = width ? flagArt(width) : door
    const { x, y } = boxOfArt(art)
    const { canvas, w, h } = painted(art, scale)
    // Ten widths at most; only another window size brings more.
    if (cuts.size > 24) cuts.clear()
    cuts.set(key, (cut = { canvas, x, y, w, h }))
  }
  return cut
}
