// The house around the stage: what fills windows of another shape, and the changes of scene that belong to a theatre.
import { Container, MeshPlane, type Sprite } from 'pixi.js'
import { painted } from '../../art/hide.ts'
import { house as art } from '../../art/sets/house.ts'
import { stageHeight, stageWidth, type FramePainter, type Motion, type Motions, type Scenes, type Stage, type TransitionParts, type View } from '../engine/index.ts'
import { FocusFilter } from './focus.ts'
import { createHides, type Hides, type Skin } from './hides.ts'

export type Change = 'lamp' | 'curtain' | 'focus'

export interface House {
  /** What the next change of scene looks like. Afterwards it is the lamp again; what opens on top is always pulled into focus. */
  next: Change
  readonly transition: Scenes['transition']
}

/** Builds the frame around the stage and brings the changes of scene. Once per game. */
export function createHouse(stage: Stage): House {
  const hides = createHides(stage.view.sharpness)
  stage.setFrame((visible) => {
    hides.fit(stage.view.sharpness)
    while (hides.tick()) { /* nobody may see half a frame */ }
    return paintFrame(hides, visible)
  })
  // Now, not when it is needed: it is the largest picture of the game.
  const drape = paintDrape(hides)
  const house: House = {
    next: 'lamp',
    transition(parts) {
      const change = parts.from && parts.to ? house.next : 'focus'
      house.next = 'lamp'
      if (change === 'curtain') return curtain(drape, parts)
      return change === 'lamp' ? swingLamp(hides, parts) : pull(stage.view, parts)
    },
  }
  return house
}

// ---- the frame

const tile = 160
const dim = [0x8f6c78, 0x67495f, 0x47324a, 0x33243a]

function paintFrame(hides: Hides, visible: Parameters<FramePainter>[0]): Container {
  const frame = new Container()
  const right = visible.x + visible.width, bottom = visible.y + visible.height
  const [side, above] = [-visible.x, -visible.y]
  const put = (skinned: Sprite, x: number, y: number, shade = 0): Sprite => {
    const sprite = frame.addChild(skinned)
    sprite.position.set(x, y)
    sprite.tint = dim[Math.min(shade, dim.length - 1)]!
    return sprite
  }
  const panel = (x: number, y: number, shade: number): Sprite => put(hides.sprite(art.panel), x, y, shade)

  if (side > 0.5) {
    for (let column = 0; column * tile < side - 40; column++) {
      for (let y = stageHeight / 2 - tile * 2.5; y < bottom; y += tile) {
        panel(-46 - (column + 1) * tile, y, column)
        panel(stageWidth + 46 + column * tile, y, column)
      }
    }
    // The curtain, gathered. It lies over the edge of the stage a little.
    for (const [x, way] of [[-66, 1], [stageWidth + 66, -1]] as const) {
      const drape = put(hides.ownSprite(gathered(hides)), x, 0)
      drape.scale.x = way
      drape.tint = 0xe0c4c0
    }
  }
  if (above > 0.5) {
    const start = stageWidth / 2 - tile * 4.5
    for (let x = start; x < right; x += tile) {
      for (let row = 0; row * tile < above - 60; row++) panel(x, -64 - (row + 1) * tile, row)
      for (let row = 0; row * tile < above - 190; row++) panel(x, stageHeight + 186 + row * tile, row + 1)
      put(hides.sprite(art.pelmet), x, -72).tint = 0xe0c4c0
      put(hides.sprite(art.balcony), x, stageHeight + 1)
    }
  }
  return frame
}

const folded = new WeakMap<Hides, Skin>()

function gathered(hides: Hides): Skin {
  let skin = folded.get(hides)
  if (!skin) {
    skin = hides.own({ x: 0, y: 0, w: 78, h: stageHeight }, 0, (ctx, scale) => {
      const { canvas } = painted(art.drape, scale)
      ctx.drawImage(canvas, 0, 0, 78, art.drapeSize.h + 10)
      const shade = ctx.createLinearGradient(0, 0, 78, 0)
      for (let i = 0; i <= 12; i++) shade.addColorStop(i / 12, i % 3 === 0 ? 'rgba(26,8,24,.62)' : i % 3 === 1 ? 'rgba(26,8,24,.1)' : 'rgba(26,8,24,.3)')
      ctx.fillStyle = shade
      ctx.fillRect(0, 0, 78, stageHeight)
    })
    folded.set(hides, skin)
  }
  return skin
}

// ---- the curtain

/** One half with its folds, and the lamp behind the sun that is cut into both. */
function paintDrape(hides: Hides): Skin {
  const { w, h, sunX, sunY } = art.drapeSize
  return hides.own({ x: 0, y: 0, w, h }, 1.25, (ctx, scale) => {
    const p = painted(art.drape, scale)
    ctx.drawImage(p.canvas, p.x, p.y, p.w, p.h)
    ctx.globalCompositeOperation = 'source-atop'
    const shade = ctx.createLinearGradient(0, 0, w, 0)
    for (let x = 0; x <= w; x += 9) {
      const fold = Math.cos(((x - 32) / 54) * Math.PI * 2)
      shade.addColorStop(x / w, fold > 0 ? `rgba(30,6,30,${0.5 * fold ** 1.5})` : `rgba(255,150,120,${0.13 * (-fold) ** 2})`)
    }
    ctx.fillStyle = shade
    ctx.fillRect(0, 0, w, h)
    const dusk = ctx.createRadialGradient(sunX, sunY, 60, sunX, sunY, 640)
    for (const [at, alpha] of [[0, 0], [0.4, 0.3], [1, 0.82]] as const) dusk.addColorStop(at, `rgba(24,8,30,${alpha})`)
    ctx.fillStyle = dusk
    ctx.fillRect(0, 0, w, h)
    ctx.globalCompositeOperation = 'lighter'
    const lamp = ctx.createRadialGradient(sunX, sunY, 0, sunX, sunY, 330)
    for (const [at, alpha] of [[0, 0.6], [0.3, 0.27], [1, 0]] as const) lamp.addColorStop(at, `rgba(255,170,80,${alpha})`)
    ctx.globalCompositeOperation = 'source-atop'
    ctx.fillStyle = lamp
    ctx.fillRect(0, 0, w, h)
  })
}

const across = 25, down = 12

/** Half a curtain on its rail: `open` from 0 to 1. The hem is always a little late. */
function createDrape(skin: Skin, way: 1 | -1): { view: Container; pose(open: (late: number) => number): void } {
  const mesh = new MeshPlane({ texture: skin.texture, verticesX: across, verticesY: down })
  mesh.scale.x = way
  mesh.x = way > 0 ? 0 : stageWidth
  const { buffer } = mesh.geometry.getAttribute('aPosition')
  const points = buffer.data as Float32Array
  return {
    view: mesh,
    pose(open) {
      for (let row = 0; row < down; row++) {
        const v = row / (down - 1)
        const o = open(v)
        // It is pushed together from its free edge, so the folds there close first.
        const width = 646 * (1 - o) + 40 * o
        for (let column = 0; column < across; column++) {
          const u = column / (across - 1)
          const i = (row * across + column) * 2
          points[i] = u ** (1 - 0.35 * o) * (width + 6) - 6 - 60 * o ** 3 + Math.sin(u * 19 + v * 5) * 9 * v * o * (1 - o) * 4
          points[i + 1] = v * skin.h - 4 + Math.sin(u * 23 + v * 2) * 5 * v * o
        }
      }
      buffer.update()
    },
  }
}

const smooth = (t: number): number => t * t * (3 - 2 * t)
const clamp = (t: number): number => Math.min(1, Math.max(0, t))
const late = 0.24

/** Closes over the old scene and opens on the new one. */
function curtain(skin: Skin, { from, to, motion, settings }: TransitionParts): Motion {
  const layer = parentOf(from, to).addChild(new Container())
  const halves = [createDrape(skin, 1), createDrape(skin, -1)]
  layer.addChild(...halves.map((drape) => drape.view))
  const pose = (closing: boolean, t: number): void => {
    for (const drape of halves) drape.pose((v) => {
      const moved = smooth(clamp(t * (1 + late) - late * v))
      return closing ? 1 - moved : moved
    })
  }
  if (to) to.visible = false
  const pace = settings.calm ? 1.5 : 1
  return motion.sequence(
    () => motion.tween(520 * pace, (t) => pose(true, t), 'linear'),
    () => {
      if (from) from.visible = false
      if (to) to.visible = true
    },
    () => motion.wait(140),
    () => motion.tween(700 * pace, (t) => pose(false, t), 'linear'),
    () => layer.destroy({ children: true }),
  )
}

const parentOf = (from: Container | undefined, to: Container | undefined): Container => (to ?? from)!.parent!

// ---- the lamp

/** Somebody carries the lamp away; when it comes back, everything else is there. */
function swingLamp(hides: Hides, { from, to, motion, settings }: TransitionParts): Motion {
  const night = parentOf(from, to).addChild(hides.ownSprite(darkness(hides)))
  const reach = settings.calm ? 0 : 1
  const show = (away: number, side: number): void => {
    night.scale.set(20 - 15.5 * smooth(away))
    night.position.set(610 + side * reach * 700 * away ** 1.6, 260 + 90 * away * reach)
    night.alpha = Math.min(1, away * 3)
  }
  if (to) to.visible = false
  show(0, -1)
  return motion.sequence(
    () => motion.tween(300, (t) => show(t, -1), 'in'),
    () => {
      if (from) from.visible = false
      if (to) to.visible = true
    },
    () => motion.tween(460, (t) => show(1 - t, 1), 'out'),
    () => night.destroy(),
  )
}

const nights = new WeakMap<Hides, Skin>()

/** Darkness with a pool of light in its middle; used very large, so it can be small. */
function darkness(hides: Hides): Skin {
  let skin = nights.get(hides)
  if (!skin) {
    skin = hides.own({ x: -512, y: -512, w: 1024, h: 1024 }, 0.5, (ctx) => {
      const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 110)
      for (const [at, alpha] of [[0, 0], [0.25, 0.18], [0.6, 0.72], [1, 1]] as const) g.addColorStop(at, `rgba(16,6,20,${alpha})`)
      ctx.fillStyle = g
      ctx.fillRect(-512, -512, 1024, 1024)
    })
    nights.set(hides, skin)
  }
  return skin
}

// ---- the focus

/** A scene on top of another one is pressed to the cloth, and drawn back when it closes. */
function pull(size: View, { from, to, motion, settings }: TransitionParts): Motion {
  return motion.parallel(...(from ? [sharpen(motion, from, size, 1, 0, 180, settings.calm)] : []), ...(to ? [sharpen(motion, to, size, 0, 1, 300, settings.calm)] : []))
}

function sharpen(motion: Motions, view: Container, size: View, start: number, end: number, ms: number, calm: boolean): Motion {
  const filter = new FocusFilter({ blur: 16, faint: 0 })
  filter.view = size
  view.filters = [filter]
  const show = (presence: number): void => {
    filter.presence = presence
    view.scale.set(1 + (calm ? 0 : 0.16) * (1 - presence))
  }
  show(start)
  return motion.sequence(
    () => motion.tween(ms, (t) => show(start + (end - start) * t), end > start ? 'out' : 'in'),
    () => {
      if (end < 1 || view.destroyed) return
      view.filters = []
      filter.destroy()
    },
  )
}
