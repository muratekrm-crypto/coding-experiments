import { Assets, Container, Graphics, Sprite, Texture } from 'pixi.js'
import { makeCanvas } from '../../../src/art/canvas.ts'
import { paintCloth, press } from '../../../src/art/cloth.ts'
import { drawFigure } from '../../../src/art/figure.ts'
import { figures } from '../../../src/art/index.ts'
import type { Lamp } from '../../../src/art/palette.ts'
import { createRig, type Rig } from '../../../src/art/rig.ts'
import { cordPlate } from '../../../src/art/sets/table.ts'
import type { MoodId } from '../../../src/art/types.ts'
import { hide, Label } from '../../../src/view/engine/index.ts'
import { faceOf, type Face, type Figure } from '../../../src/view/haggle/places.ts'

/** Where the theatre puts people. */
const tileAt = (tile: number): number => 334 + tile * 144
const actorSize = 0.86

/** A picture that stands for the theatre: cloth in the light of the day, Rıfat, a customer on a tile, the dark hall. */
export interface Still {
  readonly view: Container
  readonly keeper: Face
  readonly guest: Face
  /** The left edge of the number in the customer's hand. */
  readonly number: { x: number; y: number }
  stand(guest: string, tile: number, mood?: MoodId): void
  /** The number they carry, as the theatre hangs it into their hand; null for none. */
  carry(value: number | null): void
}

export function createStill(day: Lamp, photograph?: Texture): Still {
  const view = new Container()
  const number = new Container()
  let keeper: Figure = person('rifat', 'tempted', 92, 447, 1)
  let guest: Figure = person('looker', 'curious', tileAt(3), 409, -1)

  function paint(): void {
    for (const old of view.removeChildren()) if (old !== number) old.destroy({ children: true, texture: !photograph })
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

  let carried: number | null = null

  function hang(): void {
    for (const old of number.removeChildren()) old.destroy({ children: true })
    view.addChild(number)
    if (carried === null) return
    const hand = guest.rig.shown.find(({ part }) => part.id === 'handA') ?? guest.rig.shown[0]!
    number.position.set(guest.x + guest.facing * guest.size * hand.m[4], Math.max(320, guest.y + guest.size * hand.m[5] + 44))
    const cloth = hide(cordPlate(70, ['#fff3d8', '#f0cd97'], 38))
    const strings = new Graphics().moveTo(-19, -16).lineTo(0, -46).lineTo(19, -16).stroke({ width: 4.6, color: '#1a0b12' }).moveTo(-19, -16).lineTo(0, -46).lineTo(19, -16).stroke({ width: 2, color: '#ffcf7a' })
    number.addChild(strings, cloth, new Label(`×${carried}`, 'name', { size: 33, fill: '#6d0f2c', outline: 0, anchor: [0.5, 0.5] }))
  }

  paint()
  return {
    view,
    get keeper() { return faceOf(keeper) },
    get guest() { return faceOf(guest) },
    get number() { return { x: number.x - 35, y: number.y } },
    stand(id, tile, mood = 'curious') {
      guest = person(id, mood, tileAt(tile), 409, -1)
      paint()
      hang()
    },
    carry(value) {
      carried = value
      hang()
    },
  }
}

function person(id: string, mood: MoodId, x: number, y: number, facing: 1 | -1): Figure {
  return { rig: createRig(figures[id]!, mood), x, y, size: actorSize, facing }
}

/** The real theatre as a picture, for whoever has one. */
export const photograph = (url: string): Promise<Texture> => Assets.load<Texture>({ src: url, parser: 'loadTextures' })
