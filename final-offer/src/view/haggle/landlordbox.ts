import { CanvasSource, Container, Graphics, Matrix, Sprite, Texture } from 'pixi.js'
import { makeCanvas, type Canvas, type Ctx } from '../../art/canvas.ts'
import { figures, sets } from '../../art/index.ts'
import { painted, type Painted } from '../../art/hide.ts'
import { lamps, mix, veil, type Lamp } from '../../art/palette.ts'
import { createRig, piecesOf, type Rig, type Shown } from '../../art/rig.ts'
import { box as parts } from '../../art/sets/box.ts'
import type { Art } from '../../art/types.ts'
import { coins, colours, Label, type Motion, type SceneContext } from '../engine/index.ts'

/** What the box can show. It knows nothing about rents and biscuits lost; `landlord.ts` does. */
export interface Box {
  /** 216 × 216, upper left corner at 0,0. */
  readonly view: Container
  readonly rig: Rig
  /** The number on his slip. */
  slip(rent: number): void
  /** What lies on each place of the plate: 1, a half or 0. */
  plate(places: readonly number[]): void
  /** The biscuit he is thinking of. */
  threatened: number | undefined
  /** The plate is in his hand. */
  carried: boolean
  /** Crumbs fly from here and stay where they fall. */
  crumble(from: readonly [number, number], count: number, motion: SceneContext['motion']): void
  /** Crumbs that were there before. */
  strew(count: number): void
  /** A coin falls into his palm. */
  coin(motion: SceneContext['motion']): Motion
  /** What he has in his palm runs into the slipper. */
  pour(motion: SceneContext['motion']): Motion
  /** Everything in the box jumps. */
  jolt(): void
  /** He walks the other way. */
  turned: boolean
  /** Puts him outside on the left, on his way in. */
  enter(): void
  day(lamp: Lamp): void
  /** 1 is a full lamp. */
  light: number
  /** Where his palm is, in the space of `view`. */
  palm(): { x: number; y: number }
}

export type BoxContext = Pick<SceneContext, 'motion' | 'random' | 'stage' | 'onGone'>

/** Place of the middle of the ledge in the view. */
const ledge = { x: 108, y: 188 }
const opening = { x: -98, y: -178, w: 196, h: 206 }
/** Parts of the figure in front of the plate, and those that hang outside. */
const inFront = new Set(['armA', 'foreA', 'handA', 'biscuit', 'coins', 'taken'])
const outside = new Set(['keys'])
/** What the ledge holds. The rest falls off its edge. */
const mostCrumbs = 24
/** Where his slipper is open while he holds it out. */
const slipper = { x: 18, y: -30 }
/** He turns round where he sits. */
const turnsAt = -50

export function createBox({ motion, random, stage, onGone }: BoxContext): Box {
  const hide = createHide(stage, onGone)
  const rig = createRig(figures.landlordbox!)
  const view = new Container()
  const inner = view.addChild(new Container({ position: ledge }))
  const mask = inner.addChild(new Graphics().rect(opening.x, opening.y, opening.w, opening.h).fill('#ffffff'))
  const scene = inner.addChild(new Container({ mask }))
  const behind = new Container(), front = new Container(), over = new Container()
  const plate = new Container(), litter = new Container(), air = new Container()

  // The cloth, everything on it, and over it all, multiplied, a warmer lamp of his own: skin stays skin on a green day.
  const cloth = new Sprite({ position: opening }), glow = new Sprite({ position: opening, blendMode: 'multiply' })
  scene.addChild(
    cloth, behind, hide.sprite(sets.boxledge!.art), plate, litter, front, air, glow,
  )
  inner.addChild(hide.sprite(sets.boxframe!.art), over)

  const biscuits = parts.places.map((x) => {
    const whole = hide.sprite(parts.biscuit.whole), half = hide.sprite(parts.biscuit.half)
    return { whole, half, holder: new Container({ children: [whole, half], position: { x, y: parts.biscuitY } }) }
  })
  plate.addChild(hide.sprite(sets.boxmats!.art), ...biscuits.map(({ holder }) => holder), hide.sprite(sets.boxplate!.art))

  const puppet = rig.shown.map((shown) => hide.part(shown, outside.has(shown.part.id) ? over : inFront.has(shown.part.id) ? front : behind))
  const numbers = rig.shown.flatMap((shown, i) => (shown.part.id.endsWith('slip') ? [puppet[i]!.holder.addChild(new Container())] : []))

  let lamp: Lamp = 'mon', light = 1, time = 0, carried = false
  const paintLight = (): void => {
    const sharp = stage.view.sharpness
    for (const [sprite, tones, strength] of [[cloth, lamps[lamp], 1], [glow, warmed(lamp), 0.4]] as const) {
      const { canvas, ctx } = makeCanvas(opening.w * sharp, opening.h * sharp)
      ctx.scale(canvas.width / opening.w, canvas.height / opening.h)
      paintLamp(ctx, tones, strength)
      const old = sprite.texture
      sprite.texture = textureOf(canvas)
      if (old !== Texture.EMPTY) old.destroy(true)
      sprite.setSize(opening.w, opening.h)
    }
  }
  paintLight()
  onGone(stage.onResize(paintLight))
  onGone(() => { for (const { texture } of [cloth, glow]) texture.destroy(true) })

  const bump = motion.spring({ stiffness: 900, damping: 22, precision: 0.05, apply: (y) => { scene.y = y } })

  const box: Box = {
    view, rig,
    threatened: undefined,
    get carried() { return carried },
    set carried(value) {
      carried = value
      scene.swapChildren(plate, front)
    },
    turned: false,
    slip(rent) {
      const text = coins(rent)
      for (const number of numbers) {
        for (const old of number.removeChildren()) old.destroy({ children: true })
        number.addChild(slipNumber(text))
      }
    },
    plate(places) {
      biscuits.forEach(({ whole, half }, i) => {
        whole.visible = places[i] === 1
        half.visible = places[i] === 0.5
      })
    },
    crumble(from, count, by) {
      for (let i = 0; i < count; i++) {
        const crumb = crumbOf()
        const stays = i % 3 === 0 && litter.children.length < mostCrumbs
        const to = { x: from[0] - 14 + random() * 92, y: stays ? 1 + random() * 4 : 44 }
        const up = 14 + random() * 34, spin = (random() - 0.5) * 12
        air.addChild(crumb).position.set(...from)
        void by.tween(300 + up * 7, (t) => {
          crumb.position.set(from[0] + (to.x - from[0]) * t, from[1] + (to.y - from[1]) * t * t - up * 4 * t * (1 - t))
          crumb.rotation = spin * t
          if (t < 1) return
          if (stays) litter.addChild(crumb)
          else crumb.destroy()
        }, 'linear')
      }
    },
    strew(count) {
      for (let i = 0; i < count; i++) {
        const crumb = litter.addChild(crumbOf())
        crumb.position.set(-26 + random() * 112, 1 + random() * 4)
        crumb.rotation = random() * 6
      }
    },
    coin(by) {
      const coin = air.addChild(hide.sprite(parts.coin))
      const x = 50 + random() * 34
      coin.position.set(x, -196)
      return by.tween(230, (t) => {
        const palm = palmOf()
        coin.position.set(x + (palm.x - x) * t, -196 + (palm.y - 8 + 196) * t * t)
        coin.scale.x = 0.3 + 0.7 * Math.abs(Math.cos(t * 6))
        if (t === 1) coin.destroy()
      }, 'linear')
    },
    pour(by) {
      return by.parallel(...[0, 1, 2, 3].map((i) => () => {
        const coin = air.addChild(hide.sprite(parts.coin))
        coin.visible = false
        return by.sequence(() => by.wait(i * 65), () => by.tween(190, (t) => {
          coin.visible = true
          coin.position.set(slipper.x + 6 - i * 2 - 4 * t, slipper.y - 28 + 28 * t * t)
          if (t === 1) coin.destroy()
        }, 'linear'))
      }))
    },
    jolt: () => bump.kick(170),
    enter() {
      box.turned = false
      rig.travel(-150, 0)
      rig.settle()
    },
    day(next) {
      lamp = next
      paintLight()
    },
    get light() { return light },
    set light(value) { light = value },
    palm() {
      const { x, y } = palmOf()
      return { x: x + ledge.x, y: y + ledge.y }
    },
  }

  const palmOf = () => new Matrix(...rig.find('handA')).apply({ x: -4, y: 34 })

  const crumbOf = () => hide.sprite(parts.crumbs[Math.floor(random() * parts.crumbs.length)]!)

  function follow(): void {
    for (const { update } of puppet) update()
    for (const layer of [behind, front]) {
      layer.scale.x = box.turned ? -1 : 1
      layer.x = box.turned ? 2 * turnsAt : 0
    }
    over.x = -rig.x // the nail stays where it is
    biscuits.forEach(({ holder }, i) => {
      const held = box.threatened === i
      holder.rotation = held ? Math.sin(time * 0.045) * 0.09 : 0
      holder.y = parts.biscuitY - (held ? 2.5 + Math.sin(time * 0.03) : 0)
    })
    if (carried) {
      const m = new Matrix(...rig.find('handA'))
      const at = m.apply({ x: -6, y: 40 })
      const above = Math.min(1, Math.max(0, (5 - at.y) / 14))
      plate.position.set(at.x, Math.min(at.y, 5)) // the ledge is in the way
      plate.rotation = (Math.atan2(m.b, m.a) + Math.PI / 2 - 0.04) * above
      plate.pivot.set(41, 5)
    } else {
      plate.position.set(0, 0)
      plate.rotation = 0
      plate.pivot.set(0, 0)
    }
    const burning = light * (0.985 + 0.015 * Math.sin(time * 0.0031) * Math.sin(time * 0.0083))
    glow.tint = [0.22 + 0.78 * burning, 0.16 + 0.84 * burning, 0.3 + 0.7 * burning]
  }

  motion.each((dt) => {
    time += dt
    rig.step(dt / 1000)
    follow()
  })
  follow()
  return box
}

/** Most of the way to Monday, whatever the day. */
const warmed = (day: Lamp): string[] => lamps[day].map((colour, i) => mix(colour, lamps.mon[i]!, 0.75))

/** A small lamp close behind the cloth: white where the slip hangs, the colours of the day toward the frame. */
function paintLamp(ctx: Ctx, tones: readonly string[], strength: number): void {
  const { w, h } = opening
  const [white, middle, rim, far] = tones.map((colour) => mix('#ffffff', colour, strength)) as [string, string, string, string]
  const light = ctx.createRadialGradient(w * 0.56, h * 0.42, 0, w * 0.54, h * 0.46, 158)
  const stops = [[0, white], [0.14, white], [0.44, middle], [0.84, rim], [1, far]] as const
  for (const [at, colour] of stops) light.addColorStop(at, colour)
  ctx.fillStyle = light
  ctx.fillRect(0, 0, w, h)
  if (strength < 1) return
  ctx.fillStyle = veil(far, 0.07)
  for (let y = 0; y < h; y += 3) ctx.fillRect(0, y, w, 1)
  for (let x = 0; x < w; x += 3) ctx.fillRect(x, 0, 1, h)
}

/** As large as the paper allows. */
function slipNumber(text: string): Label {
  for (let size = 42; ; size -= 2) {
    const label = new Label(text, 'price', { size, fill: colours.madder, anchor: [0.5, 0.5] })
    if (label.textWidth <= 61 || size <= 16) {
      label.x = 1
      return label
    }
    label.destroy({ children: true })
  }
}

interface Hide {
  /** A piece of hide around its pivot. */
  sprite(art: Art): Container
  /** A part of a figure. `update` brings it to where the rig has it. */
  part(shown: Shown, into: Container): Limb
}
interface Limb { holder: Container; update(): void }

/** Painted hide as sprites, always as sharp as the screen. */
function createHide(stage: SceneContext['stage'], onGone: SceneContext['onGone']): Hide {
  const textures = new Map<Painted, Texture>()
  const worn = new Set<() => void>()

  function dress(sprite: Sprite, art: Art, pin = false): void {
    const picture = painted(art, stage.view.sharpness, {}, pin)
    let texture = textures.get(picture)
    if (!texture) textures.set(picture, (texture = textureOf(picture.canvas)))
    sprite.texture = texture
    sprite.position.set(picture.x, picture.y)
    sprite.setSize(picture.w, picture.h)
  }

  onGone(stage.onResize(() => {
    const old = [...textures.values()]
    textures.clear()
    for (const again of worn) again()
    for (const texture of old) texture.destroy(true)
  }))
  onGone(() => { for (const texture of textures.values()) texture.destroy(true) })

  return {
    sprite(art) {
      const sprite = new Sprite()
      const again = () => dress(sprite, art)
      again()
      worn.add(again)
      sprite.once('destroyed', () => worn.delete(again))
      return new Container({ children: [sprite] })
    },
    part(shown, into) {
      const { part, m } = shown
      const sprite = new Sprite()
      const holder = into.addChild(new Container({ children: [sprite] }))
      const matrix = new Matrix()
      let piece: string | undefined
      worn.add(() => { if (piece !== undefined) dress(sprite, piecesOf(part)[piece]!, part.pin) })
      return {
        holder,
        update() {
          if (shown.piece !== piece) {
            piece = shown.piece
            holder.visible = piece !== undefined
            if (piece !== undefined) dress(sprite, piecesOf(part)[piece]!, part.pin)
          }
          holder.setFromMatrix(matrix.set(...m))
        },
      }
    },
  }
}

const textureOf = (canvas: Canvas) => new Texture({ source: new CanvasSource({ resource: canvas as HTMLCanvasElement }) })
