import { Texture } from 'pixi.js'
import { makeCanvas, softCopy, type Canvas, type Ctx } from '../../art/canvas.ts'
import { cardLayout, cardSize, drawCard, type Rarity } from '../../art/frame.ts'
import { boxOfArt, painted } from '../../art/hide.ts'
import { ribbons, slides } from '../../art/index.ts'
import { dyes, veil, type CardType, type DyeName } from '../../art/palette.ts'
import { curve, loop } from '../../art/path.ts'
import { drawSlide, slideSize } from '../../art/slide.ts'
import type { Art, Sheet } from '../../art/types.ts'
import { createRandom } from '../engine/index.ts'
import { drawWords, fitWords, setWords, type Words } from './words.ts'

/** What is painted on the leather and never changes while the card lives. */
export interface CardLook {
  id: string
  name: string
  type: CardType
  rarity: Rarity
  junk?: boolean
}

/** Stage pixels for one card unit: 132 × 184 in the hand. */
export const handUnit = 132 / cardSize.w
/** How much larger than in the hand a picture is painted: raised cards and the close up are as sharp as the screen. */
export const magnified = { hand: 1.25, close: 2.2 } as const
export type Print = keyof typeof magnified

/** A small thing on a string: its hole is at `at`, in card units from the left upper corner of the picture. */
export interface Tied { texture: Texture; at: { x: number; y: number }; scale: number }

/** Card units of air around the light behind a card. */
export const haloMargin = 40

/** The slides are painted once, large enough for the close up and for the lantern picture, and shrunk for everything else. */
const slideScale = 1.1

const nameSizes = { most: 25, oneRow: 20.5, least: 15 }

/**
 * Everything cards are printed with, kept for as long as the page lives: a deck is painted once, not in every scene.
 * Textures in use are counted; of the others the last ones are kept.
 */
export class Workshop {
  readonly #pictures = new Map<string, { texture: Texture; users: number }>()
  readonly #canvases = new Map<string, Canvas>()
  #sharpness = 1
  /** How many pictures so far. */
  #painted = 0

  /** Steps of a quarter: a window that is dragged wider does not repaint everything at every pixel. */
  get sharpness(): number { return this.#sharpness }
  set sharpness(value: number) {
    const step = Math.min(4, Math.max(0.5, Math.ceil(value * 4 - 0.05) / 4))
    if (step === this.#sharpness) return
    this.#sharpness = step
    this.#canvases.clear()
  }

  /** Paints what a card with this look will need, so that nothing has to be painted when it appears. Stops after every picture. */
  *prepare(look: CardLook): Generator<void> {
    const paint = (take: () => Texture) => () => this.release(take())
    const steps = [
      paint(() => this.slide(look.id)),
      paint(() => this.card(look, 'hand')),
      paint(() => this.halo(look, haloMargin)),
      () => this.#leather(look, handUnit * magnified.close * this.#sharpness),
      paint(() => this.back()),
      paint(() => this.chalk()),
      paint(() => this.puff()),
    ]
    for (const step of steps) {
      const before = this.#painted
      step()
      if (this.#painted > before) yield
    }
  }

  card(look: CardLook, print: Print): Texture {
    const key = `card ${print} ${this.#sharpness} ${look.id} ${look.type} ${look.rarity} ${look.junk ?? false} ${look.name}`
    return this.#take(key, () => this.#printCard(look, handUnit * magnified[print] * this.#sharpness))
  }

  back(): Texture {
    const scale = handUnit * magnified.hand * this.#sharpness
    return this.#take(`back ${scale}`, () => this.#blank('back', scale, () => ({ back: true })))
  }

  /** The bare slide, `slideSize` large, for the lantern picture. */
  slide(id: string): Texture {
    return this.#take(`slide ${this.#sharpness} ${id}`, () => this.#slide(id))
  }

  /** The outline of a card as white light, soft at the edge. `margin` card units of air on every side. */
  halo(look: CardLook | undefined, margin: number): Texture {
    const edge = !look ? 'CHARM' : look.junk ? 'junk' : look.type
    return this.#take(`halo ${edge} ${margin}`, () => {
      const scale = 0.5
      const card = this.#blank(edge, scale, () => (!look ? { back: true } : look.junk ? { junk: true } : { type: look.type, rarity: 'C' }))
      const { canvas, ctx } = makeCanvas((cardSize.w + 2 * margin) * scale, (cardSize.h + 2 * margin) * scale)
      ctx.drawImage(card, margin * scale, margin * scale)
      ctx.globalCompositeOperation = 'source-in'
      ctx.fillStyle = '#fff'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      ctx.globalCompositeOperation = 'source-over'
      // The window is a hole in the leather, but no light comes through the back of a slide.
      const { x, y, w, h } = cardLayout.window
      ctx.fillStyle = '#fff'
      ctx.fillRect((x + margin) * scale, (y + margin) * scale, w * scale, h * scale)
      return softCopy(canvas, margin * scale * 0.6)
    })
  }

  /** Soft light, white, brightest in the middle. */
  puff(): Texture {
    return this.#take('puff', () => {
      const { canvas, ctx } = makeCanvas(128, 128)
      const light = ctx.createRadialGradient(64, 64, 0, 64, 64, 64)
      for (const [at, alpha] of [[0, 1], [0.25, 0.72], [0.5, 0.32], [0.75, 0.08], [1, 0]] as const) light.addColorStop(at, veil('#ffffff', alpha))
      ctx.fillStyle = light
      ctx.fillRect(0, 0, 128, 128)
      return canvas
    })
  }

  /** Two strokes of chalk through a trick that does not count now. The size of the whole card. */
  chalk(): Texture {
    return this.#take(`chalk ${this.#sharpness}`, () => {
      const scale = handUnit * this.#sharpness
      const { canvas, ctx } = makeCanvas(cardSize.w * scale, cardSize.h * scale)
      ctx.scale(scale, scale)
      const random = createRandom(7)
      for (const [x1, y1, x2, y2] of [[36, 246, 208, 62], [30, 74, 214, 232]] as const) {
        for (let i = 0; i < 15; i++) {
          const along = random() * 0.12
          const aside = (random() - 0.5) * 11
          ctx.strokeStyle = veil('#fff6e2', 0.2 + random() * 0.42)
          ctx.lineWidth = 0.8 + random() * 2.4
          ctx.lineCap = 'round'
          ctx.beginPath()
          ctx.moveTo(x1 + (x2 - x1) * along + aside, y1 + (y2 - y1) * along + aside)
          ctx.quadraticCurveTo((x1 + x2) / 2 + aside * 0.7, (y1 + y2) / 2 + aside * 0.7 - 7, x2 - (x2 - x1) * random() * 0.12 + aside * 0.5, y2 - (y2 - y1) * random() * 0.12 + aside * 0.5)
          ctx.stroke()
        }
      }
      return canvas
    })
  }

  /** A slip of bone with a word or a sign, on a string. */
  badge(text: string): Tied {
    const words = setWords([text], 26)
    const w = Math.max(30, words.lines[0]!.width + 18)
    const art: Sheet = {
      d: loop(`${-w / 2},8! ${-w / 2 + 8},0! 0,-3 ${w / 2 - 8},0! ${w / 2},8! ${w / 2 + 1},24 ${w / 2 - 1},38! 0,40 ${-w / 2 + 1},38! ${-w / 2 - 1},24`),
      dye: 'bone', ink: 3.2, edge: 0.6, holes: [{ x: 0, y: 5, r: 2.4 }],
    }
    return this.#tied(`badge ${text}`, art, (ctx, scale) => {
      ctx.translate(0, 23)
      drawWords(ctx, words, cardLayout.name.colour, 0, scale)
    })
  }

  ribbon(id: string): Tied {
    return this.#tied(`ribbon ${id}`, ribbons[id]?.art ?? plainRibbon(id))
  }

  #tied(key: string, art: Art, write?: (ctx: Ctx, scale: number) => void): Tied {
    const scale = handUnit * magnified.close * this.#sharpness
    const box = boxOfArt(art)
    const texture = this.#take(`${key} ${scale}`, () => {
      const hide = painted(art, scale)
      const { canvas, ctx } = makeCanvas(hide.canvas.width, hide.canvas.height)
      ctx.drawImage(hide.canvas, 0, 0)
      ctx.scale(scale, scale)
      ctx.translate(-hide.x, -hide.y)
      write?.(ctx, scale)
      return canvas
    })
    return { texture, at: { x: -box.x, y: -box.y }, scale: handUnit / scale }
  }

  release(texture: Texture): void {
    for (const picture of this.#pictures.values()) if (picture.texture === texture) picture.users--
    this.#tidy()
  }

  #take(key: string, paint: () => Canvas): Texture {
    let picture = this.#pictures.get(key)
    if (picture) this.#pictures.delete(key)
    else {
      this.#painted++
      picture = { texture: Texture.from({ resource: paint() }, true), users: 0 }
    }
    // The map keeps the order in which things were asked for.
    this.#pictures.set(key, picture)
    picture.users++
    return picture.texture
  }

  /** Room for a large deck and everything the market offers. */
  #tidy(): void {
    let spare = [...this.#pictures.values()].filter(({ users }) => users <= 0).length - 160
    for (const [key, { texture, users }] of this.#pictures) {
      if (spare <= 0) return
      if (users > 0) continue
      texture.destroy(true)
      this.#pictures.delete(key)
      spare--
    }
  }

  #printCard(look: CardLook, scale: number): Canvas {
    const { canvas, ctx } = makeCanvas(cardSize.w * scale, cardSize.h * scale)
    const { window } = cardLayout
    ctx.scale(canvas.width / cardSize.w, canvas.height / cardSize.h)
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(this.#slide(look.id), window.x, window.y, window.w, window.h)
    const { leather, words, place } = this.#leather(look, scale)
    ctx.drawImage(leather, 0, 0, cardSize.w, cardSize.h)
    ctx.translate(place.x, place.y)
    drawWords(ctx, words, place.colour, 0, scale)
    return canvas
  }

  /** The leather for this look, and where its name stands on it. */
  #leather(look: CardLook, scale: number): { leather: Canvas; words: Words; place: { x: number; y: number; colour: string } } {
    const words = nameOf(look)
    const rows = look.junk || words.lines.length < 2 ? 1 : 2
    const edge = look.junk ? 'junk' : `${look.type} ${look.rarity} ${rows}`
    const leather = this.#blank(edge, scale, () => (look.junk ? { junk: true } : { type: look.type, rarity: look.rarity, rows }))
    return { leather, words, place: rows === 1 ? cardLayout.name : cardLayout.longName }
  }

  /** Leather without words, and without a slide in its window. */
  #blank(key: string, scale: number, face: () => Parameters<typeof drawCard>[1]): Canvas {
    return this.#keep(`${key} ${scale}`, () => {
      const { canvas, ctx } = makeCanvas(cardSize.w * scale, cardSize.h * scale)
      ctx.scale(canvas.width / cardSize.w, canvas.height / cardSize.h)
      drawCard(ctx, face(), scale)
      return canvas
    })
  }

  #slide(id: string): Canvas {
    const scale = slideScale * Math.min(3, this.#sharpness)
    return this.#keep(`slide ${id} ${scale}`, () => {
      const { canvas, ctx } = makeCanvas(slideSize.w * scale, slideSize.h * scale)
      ctx.scale(scale, scale)
      ctx.translate(slideSize.w / 2, slideSize.h / 2)
      // A trick without a drawing shows the lit cloth.
      drawSlide(ctx, slides[id] ?? { id, lamp: 'night', scene: [] }, scale)
      return canvas
    })
  }

  #keep(key: string, paint: () => Canvas): Canvas {
    let canvas = this.#canvases.get(key)
    if (!canvas) {
      this.#painted++
      this.#canvases.set(key, (canvas = paint()))
    }
    return canvas
  }
}

function nameOf({ name, junk }: CardLook): Words {
  const { w } = cardLayout.name
  return fitWords(name, { w: w - 6, h: junk ? 26 : cardLayout.longName.h + 3 }, nameSizes)
}

/** Two tails that fall over the edge from a slit, notched like a swallow. */
function plainRibbon(id: string): Art {
  const dye: DyeName = ribbonDyes[id] ?? (id in dyes ? id as DyeName : 'rose')
  const tail = (x: number, long: number): Sheet => ({
    d: loop(`-9,-2! 9,-2! ${x + 13},${long * 0.55} ${x + 9},${long}! ${x},${long - 9}! ${x - 10},${long + 2}! ${x - 7},${long * 0.5}`),
    dye, ink: 3, rows: [{ d: curve(`0,10 ${x + 2},${long * 0.5} ${x},${long - 16}`), gap: 9, r: 1.6 }],
  })
  return [tail(-9, 66), tail(8, 54), { d: loop('-13,-9! 13,-9! 15,0 12,8! -12,8! -15,0'), dye, ink: 3, holes: [{ x: 0, y: 0, r: 2.6, shape: 'diamond' }] }]
}

const ribbonDyes: Record<string, DyeName> = {
  red: 'madder', blue: 'indigo', gold: 'saffron', green: 'leaf', black: 'ink', bead: 'turquoise', bell: 'copper', coins: 'saffron',
  knot: 'violet', tassel: 'rose', patchwork: 'turquoise', thread: 'bone',
}
