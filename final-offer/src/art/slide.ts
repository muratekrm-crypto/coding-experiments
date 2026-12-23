// Magic-lantern slides: a small lit scene behind an arched window. 200 wide, 190 high, the middle is 0,0.
import { glue, placed } from './art.ts'
import { makeCanvas, type Ctx } from './canvas.ts'
import { figures } from './cast.ts'
import { bloom, paintCloth, press } from './cloth.ts'
import { drawFigure } from './figure.ts'
import { hand, sleeve } from './hands.ts'
import { painted } from './hide.ts'
import { ink } from './palette.ts'
import { prop } from './props.ts'
import { createRig } from './rig.ts'
import type { Art, Sheet, SlideDef, SlideItem } from './types.ts'

export const slideSize = { w: 200, h: 190 }
export const slideWindow = 'M-100,95L-100,-30C-100,-66 -58,-74 0,-95C58,-74 100,-66 100,-30L100,95Z'

/** Paints the slide with its middle at 0,0 of the current transform; `scale` is device pixels per slide unit. */
export function drawSlide(ctx: Ctx, def: SlideDef, scale: number): void {
  const w = slideSize.w * scale, h = slideSize.h * scale
  const cloth = makeCanvas(w, h)
  cloth.ctx.save()
  cloth.ctx.scale(scale, scale)
  paintCloth(cloth.ctx, slideSize.w, slideSize.h, def.lamp ?? 'night', [0.5, 0.42], false)
  cloth.ctx.restore()
  const layer = (items: SlideItem[]) => {
    const { canvas, ctx: own } = makeCanvas(w, h)
    own.scale(scale, scale)
    own.translate(slideSize.w / 2, slideSize.h / 2)
    for (const item of items) drawItem(own, item, scale)
    return canvas
  }
  if (def.far) press(cloth.ctx, layer(def.far), 0.3)
  press(cloth.ctx, layer(def.scene))
  bloom(cloth.ctx, cloth.canvas, 9 * scale, 0.22)

  ctx.save()
  ctx.clip(new Path2D(slideWindow))
  ctx.drawImage(cloth.canvas, -slideSize.w / 2, -slideSize.h / 2, slideSize.w, slideSize.h)
  shade(ctx)
  ctx.restore()
}

/** The thickness of the frame keeps some light off the edge of the glass. */
function shade(ctx: Ctx): void {
  ctx.lineJoin = 'round'
  ctx.strokeStyle = ink
  ctx.globalAlpha = 0.045
  for (let width = 20; width > 0; width -= 2) {
    ctx.lineWidth = width
    ctx.stroke(new Path2D(slideWindow))
  }
}

function drawItem(ctx: Ctx, item: SlideItem, scale: number): void {
  const { at = [0, 0], turn = 0, size = 1, flip = false } = item
  if ('bust' in item) {
    const def = figures[item.bust]
    if (!def) throw new Error(`slide: no figure "${item.bust}"`)
    const rig = createRig(def, item.mood)
    if (item.pose) { rig.strike(item.pose); rig.settle() }
    const neck = rig.find('head')
    ctx.save()
    ctx.translate(...at)
    ctx.rotate((turn * Math.PI) / 180)
    ctx.scale(flip ? -size : size, size)
    ctx.translate(-neck[4], -neck[5])
    drawFigure(ctx, rig, scale * Math.max(1, size), { dark: def.unlit }, new Set(item.hide))
    ctx.restore()
    return
  }
  const picture = painted(movedArt(artOf(item), item), scale)
  ctx.drawImage(picture.canvas, picture.x, picture.y, picture.w, picture.h)
}

const kept = new WeakMap<SlideItem, Sheet[]>()

function movedArt(art: Art, item: SlideItem): Sheet[] {
  let result = kept.get(item)
  if (!result) {
    const { at = [0, 0], turn = 0, size = 1, flip = false } = item
    kept.set(item, (result = placed(art, { x: at[0], y: at[1], turn, size, flip })))
  }
  return result
}

function artOf(item: Exclude<SlideItem, { bust: string }>): Art {
  if ('art' in item) return item.art
  if ('prop' in item) return prop(item.prop, item.dye)
  const { skin = 'skin2', sleeve: dye = 'madder', reach = 150 } = item
  return glue(dye === 'none' ? [] : sleeve(skin, dye, reach), hand(item.hand, { skin }))
}
