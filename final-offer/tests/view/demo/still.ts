import { Assets, Container, Sprite, Texture } from 'pixi.js'
import { makeCanvas } from '../../../src/art/canvas.ts'
import { paintCloth, press } from '../../../src/art/cloth.ts'
import { drawFigure } from '../../../src/art/figure.ts'
import { figures } from '../../../src/art/index.ts'
import type { Lamp } from '../../../src/art/palette.ts'
import { createRig, type Rig } from '../../../src/art/rig.ts'
import type { MoodId } from '../../../src/art/types.ts'
import { faceOf, type Face, type Figure } from '../../../src/view/haggle/places.ts'

/** Where the theatre puts people. */
const tileAt = (tile: number): number => 334 + tile * 144
const actorSize = 0.86

/** A picture that stands for the theatre: cloth in the light of the day, Rıfat, a customer on a tile, the dark hall. */
export interface Still {
  readonly view: Container
  readonly keeper: Face
  readonly guest: Face
  stand(guest: string, tile: number, mood?: MoodId): void
}

export function createStill(day: Lamp, photograph?: Texture): Still {
  const view = new Container()
  let keeper: Figure = person('rifat', 'tempted', 92, 447, 1)
  let guest: Figure = person('looker', 'curious', tileAt(3), 409, -1)

  function paint(): void {
    for (const old of view.removeChildren()) old.destroy({ children: true, texture: !photograph })
    if (photograph) {
      const picture = new Sprite(photograph)
      picture.setSize(1280, 720)
      view.addChild(picture)
      return
    }
    const { canvas, ctx } = makeCanvas(1280, 720)
    paintCloth(ctx, 1280, 452, day, [0.48, 0.4])
    const hides = makeCanvas(1280, 720)
    for (const { rig, x, y, size, facing } of [keeper, guest]) {
      hides.ctx.setTransform(facing * size, 0, 0, size, x, y)
      drawFigure(hides.ctx, rig as Rig, 1)
    }
    press(ctx, hides.canvas)
    const hall = ctx.createLinearGradient(0, 452, 0, 720)
    hall.addColorStop(0, '#3a1a3c')
    hall.addColorStop(1, '#150a18')
    ctx.fillStyle = hall
    ctx.fillRect(0, 452, 1280, 268)
    view.addChild(new Sprite(Texture.from({ resource: canvas }, true)))
  }

  paint()
  return {
    view,
    get keeper() { return faceOf(keeper) },
    get guest() { return faceOf(guest) },
    stand(id, tile, mood = 'curious') {
      guest = person(id, mood, tileAt(tile), 409, -1)
      paint()
    },
  }
}

function person(id: string, mood: MoodId, x: number, y: number, facing: 1 | -1): Figure {
  return { rig: createRig(figures[id]!, mood), x, y, size: actorSize, facing }
}

/** The real theatre as a picture, for whoever has one. */
export const photograph = (url: string): Promise<Texture> => Assets.load<Texture>({ src: url, parser: 'loadTextures' })
