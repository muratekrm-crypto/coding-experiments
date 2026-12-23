import { Assets, Container, Sprite, Texture } from 'pixi.js'
import { makeCanvas, type Ctx } from '../../../src/art/canvas.ts'
import { paintCloth, press } from '../../../src/art/cloth.ts'
import { drawFigure } from '../../../src/art/figure.ts'
import { figures } from '../../../src/art/index.ts'
import type { Lamp } from '../../../src/art/palette.ts'
import { createRig } from '../../../src/art/rig.ts'
import type { MoodId } from '../../../src/art/types.ts'

/** A picture that stands for the theatre: cloth in the light of the day, a counter's man, a customer, the dark hall. */
export async function still(day: Lamp, customer: { x: number; mood: MoodId } | null): Promise<Container> {
  const { canvas, ctx } = makeCanvas(1280, 720)
  paintCloth(ctx, 1280, 452, day, [0.48, 0.4])
  const hides = makeCanvas(1280, 720)
  stand(hides.ctx, 'rifat', 'tempted', 128, 1)
  if (customer) stand(hides.ctx, 'looker', customer.mood, customer.x, -1)
  ctx.save()
  ctx.beginPath()
  ctx.rect(0, 0, 1280, 452)
  ctx.clip()
  press(ctx, hides.canvas)
  ctx.restore()
  const hall = ctx.createLinearGradient(0, 452, 0, 720)
  hall.addColorStop(0, '#3a1a3c')
  hall.addColorStop(1, '#150a18')
  ctx.fillStyle = hall
  ctx.fillRect(0, 452, 1280, 268)
  return new Container({ children: [new Sprite(Texture.from({ resource: canvas }, true))] })
}

/** The real theatre as a picture, for whoever has one. */
export const photograph = async (url: string): Promise<Container> => {
  const picture = new Sprite(await Assets.load<Texture>({ src: url, parser: 'loadTextures' }))
  picture.setSize(1280, 720)
  return new Container({ children: [picture] })
}

function stand(ctx: Ctx, id: string, mood: MoodId, x: number, facing: 1 | -1): void {
  ctx.save()
  ctx.translate(x, 446)
  ctx.scale(facing, 1)
  drawFigure(ctx, createRig(figures[id]!, mood), 1)
  ctx.restore()
}
