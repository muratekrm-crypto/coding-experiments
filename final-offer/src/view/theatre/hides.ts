// Pictures of the art kit as textures: painted once for each size, and painted again when the screen gets sharper.
import { CanvasSource, Sprite, Texture } from 'pixi.js'
import { makeCanvas, type Canvas, type Ctx } from '../../art/canvas.ts'
import { painted } from '../../art/hide.ts'
import type { Art } from '../../art/types.ts'

/** A picture and where its pivot is. Its texture stays the same object for ever. */
export interface Skin {
  readonly texture: Texture
  readonly x: number
  readonly y: number
  readonly w: number
  readonly h: number
}

export interface SkinOptions {
  /** How large it stands on stage, as a factor: small things need fewer pixels. */
  size?: number
  /** With the ring and pin of a joint. */
  pin?: boolean
  /** No light comes through. */
  dark?: boolean
}

export interface Hides {
  skin(art: Art, options?: SkinOptions): Skin
  /** A sprite whose 0,0 is the pivot of the art. */
  sprite(art: Art, options?: SkinOptions): Sprite
  /** A picture of our own, for what the art kit has no words for: soft shadows, glows. `scale` 0 follows the screen. */
  own(box: { x: number; y: number; w: number; h: number }, scale: number, paint: (ctx: Ctx, scale: number) => Canvas | void): Skin
  ownSprite(skin: Skin): Sprite
  /** Paints this soon, one picture a frame, so that nobody waits when it is needed. */
  prepare(arts: readonly Art[], options?: SkinOptions): void
  /** The screen has changed: everything is painted again, a little with every `tick`. */
  fit(sharpness: number): void
  /** True while there is more to do. */
  tick(): boolean
  remove(): void
}

interface Entry { skin: Skin; paint(): { canvas: Canvas; scale: number }; fixed: boolean }

/** Pictures painted again in one frame. */
const atOnce = 4

export function createHides(sharpness: number): Hides {
  const known = new Map<Art, Map<string, Skin>>()
  const entries: Entry[] = []
  const waiting = new Set<Entry>()
  const ahead: (() => void)[] = []
  let sharp = sharpness

  /** Steps, so that dragging the edge of a window does not paint everything at every pixel. */
  const scaleFor = (size: number): number => Math.min(3, Math.max(0.5, Math.ceil(sharp * size * 4 - 0.2) / 4))

  function keep(paint: Entry['paint'], place: (canvas: Canvas, scale: number) => Omit<Skin, 'texture'>, fixed: boolean): Skin {
    const { canvas, scale } = paint()
    const source = new CanvasSource({ resource: canvas as never, resolution: scale, autoGarbageCollect: false })
    const skin = { texture: new Texture({ source, dynamic: true }), ...place(canvas, scale) }
    entries.push({ skin, paint, fixed })
    return skin
  }

  const hides: Hides = {
    skin(art, { size = 1, pin = false, dark = false } = {}) {
      const step = Math.ceil(size * 4) / 4
      const key = `${step}${pin ? 'p' : ''}${dark ? 'd' : ''}`
      let sizes = known.get(art)
      if (!sizes) known.set(art, (sizes = new Map()))
      let skin = sizes.get(key)
      if (!skin) {
        const paint = () => painted(art, scaleFor(step), { dark }, pin)
        const { x, y } = paint()
        skin = keep(paint, (canvas, scale) => ({ x, y, w: canvas.width / scale, h: canvas.height / scale }), false)
        sizes.set(key, skin)
      }
      return skin
    },
    sprite: (art, options) => hides.ownSprite(hides.skin(art, options)),
    own(box, fixedScale, paint) {
      const draw = () => {
        const scale = fixedScale || scaleFor(1)
        const { canvas, ctx } = makeCanvas(box.w * scale, box.h * scale)
        ctx.scale(scale, scale)
        ctx.translate(-box.x, -box.y)
        return { canvas: paint(ctx, scale) ?? canvas, scale }
      }
      return keep(draw, () => box, fixedScale > 0)
    },
    ownSprite: (skin) => new Sprite({ texture: skin.texture, anchor: { x: -skin.x / skin.w, y: -skin.y / skin.h } }),
    prepare(arts, options) {
      for (const art of arts) ahead.push(() => void hides.skin(art, options))
    },
    fit(next) {
      if (next === sharp) return
      const before = scaleFor(1)
      sharp = next
      if (scaleFor(1) !== before) for (const entry of entries) if (!entry.fixed) waiting.add(entry)
    },
    tick() {
      let left = atOnce
      for (const entry of waiting) {
        waiting.delete(entry)
        repaint(entry)
        if (!--left) break
      }
      if (!waiting.size) ahead.shift()?.()
      return waiting.size + ahead.length > 0
    },
    remove() {
      for (const { skin } of entries.splice(0)) skin.texture.destroy(true)
      known.clear()
      waiting.clear()
      ahead.length = 0
    },
  }
  return hides
}

function repaint({ skin, paint }: Entry): void {
  const { canvas, scale } = paint()
  const source = skin.texture.source
  source.resource = canvas
  source.resize(canvas.width / scale, canvas.height / scale, scale)
  source.update()
}
