// What stands and hangs behind the puppets: the street of the bazaar, the arcade, onlookers, lamps, the rail above.
import { Container, type Sprite } from 'pixi.js'
import { boxOfArt, painted } from '../../art/hide.ts'
import { softCopy } from '../../art/canvas.ts'
import { wander } from '../../art/noise.ts'
import { people } from '../../art/sets/people.ts'
import { shop } from '../../art/sets/shop.ts'
import type { Art } from '../../art/types.ts'
import type { Motions, Random } from '../engine/index.ts'
import type { Hides, Skin } from './hides.ts'
import { seatXs, seatY } from './place.ts'

export interface Scenery {
  /** Behind the regulars. */
  readonly back: Container
  /** In front of everybody, along the upper edge. */
  readonly rail: Container
  /** Light that the hanging lamps give; lies on the finished picture. */
  readonly halos: Container
  /** How many people look in from the arches. They stand where nobody sits, as long as there is room. */
  onlookers(count: number, taken: readonly boolean[]): void
  /** Everything that hangs starts to swing. */
  stir(force: number): void
  /** How busy the street behind the arches is, from 0 (Friday) to 1. */
  traffic: number
  /** Brightness of the hanging lamps, 0 to 1. */
  shine: number
  update(ms: number, lamp: { x: number; y: number }): void
}

interface Hanging { view: Sprite; halo?: Sprite | undefined; angle: number; speed: number; stiff: number; breeze: (t: number) => number }

/** The hanging lamps leave the middle free: there hangs the price. */
const lampPlaces = [[66, 0, 0.8], [272, 1, 0.86], [366, 3, 0.8], [452, 2, 0.8], [828, 4, 0.78], [1098, 0, 0.62]] as const
const haloColours = ['#ff7a5a', '#ffd25a', '#b58cff', '#ff6a78', '#8fe08a', '#ff7a5a']

/** Where onlookers stand in an arch: two side by side, then two behind them who have to stretch. */
const spots = [{ x: -32, y: 4, size: 0.84 }, { x: 30, y: 0, size: 0.8 }, { x: 2, y: -34, size: 0.78 }, { x: 52, y: -30, size: 0.76 }]

export function createScenery({ hides, motion, random }: { hides: Hides; motion: Motions; random: Random }): Scenery {
  const back = new Container()
  const rail = new Container()
  const halos = new Container({ blendMode: 'add' })
  const street = back.addChild(new Container())
  const arcade = back.addChild(new Container())
  const crowd = back.addChild(new Container())
  const lamps = back.addChild(new Container())
  const hanging: Hanging[] = []
  let time = 0

  const soft = (art: Art, blur: number, size = 1): Skin => {
    const box = boxOfArt(art), pad = blur * 2
    const wide = { x: box.x * size - pad, y: box.y * size - pad, w: box.w * size + pad * 2, h: box.h * size + pad * 2 }
    return hides.own(wide, 0.75, (ctx, scale) => {
      const p = painted(art, scale * size)
      ctx.drawImage(p.canvas, p.x * size, p.y * size, p.w * size, p.h * size)
      return softCopy(ctx.canvas, blur * scale)
    })
  }

  // The street: wares on lines between the houses.
  const wareSkins = shop.wares.map((art) => soft(art, 3))
  ;[[250, 96, 0], [330, 118, 3], [420, 84, 1], [560, 104, 3], [600, 92, 2], [706, 100, 0], [790, 118, 3], [880, 88, 1], [1004, 104, 2], [1070, 96, 0]].forEach(([x, y, i]) => {
    const ware = street.addChild(hides.ownSprite(wareSkins[i!]!))
    ware.position.set(x!, y!)
    ware.alpha = 0.5
  })
  const walkers = street.addChild(new Container())

  const bays = hides.own({ x: -20, y: 4, w: 1170, h: 404 }, 0.8, (ctx, scale) => {
    const p = painted(shop.bay, scale)
    for (const x of [-1, 0, 1, 2, 3, 4, 5].map((bay) => seatXs[0]! + (bay - 1) * shop.bayWidth)) ctx.drawImage(p.canvas, x + p.x, 402 + p.y, p.w, p.h)
    return softCopy(ctx.canvas, 1.7)
  })
  arcade.addChild(hides.ownSprite(bays)).alpha = 0.82

  const glow = hides.own({ x: -64, y: -64, w: 128, h: 128 }, 0.5, (ctx) => {
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 64)
    for (const [at, alpha] of [[0, 0.9], [0.25, 0.42], [0.55, 0.12], [1, 0]] as const) g.addColorStop(at, `rgba(255,255,255,${alpha})`)
    ctx.fillStyle = g
    ctx.fillRect(-64, -64, 128, 128)
  })

  function hang(parent: Container, art: Art, x: number, y: number, size: number, stiff: number, halo?: string): Hanging {
    const view = parent.addChild(hides.sprite(art, { size }))
    view.position.set(x, y)
    view.scale.set(size)
    const thing: Hanging = { view, angle: 0, speed: 0, stiff, breeze: wander(Math.floor(random() * 1e6)) }
    if (halo) {
      thing.halo = halos.addChild(hides.ownSprite(glow))
      thing.halo.tint = halo
      thing.halo.scale.set(size * 1.5)
    }
    hanging.push(thing)
    return thing
  }

  lampPlaces.forEach(([x, kind, size], i) => hang(lamps, shop.lanterns[kind]!, x, 14, size, 9 + (i % 3) * 3, haloColours[i]))
  const lappetCount = 20
  for (let i = 0; i <= lappetCount; i++) hang(rail, shop.lappets[i % shop.lappets.length]!, 640 + (i - lappetCount / 2) * 65, 18, 1, 38 + random() * 14)
  rail.addChild(hides.sprite(shop.rail)).position.set(640, 4)

  const watching: { view: Sprite; wobble: (t: number) => number; x: number; y: number; up: number }[] = []
  const lookers = people.onlookers.map((art) => soft(art, 3.2))
  const goers = people.passers.map((art) => soft(art, 3.4))
  interface Walker { view: Sprite; way: number; pace: number; phase: number }
  const walking: Walker[] = []
  let nextWalker = 0.4

  function sendWalker(anywhere = false): void {
    const view = walkers.addChild(hides.ownSprite(goers[Math.floor(random() * goers.length)]!))
    const way = random() < 0.5 ? 1 : -1
    const size = 0.86 + random() * 0.2
    view.scale.set(way * size, size)
    view.x = anywhere ? 260 + random() * 800 : way > 0 ? 130 : 1180
    walking.push({ view, way, pace: 34 + random() * 26, phase: random() * 6 })
  }

  function walk(seconds: number): void {
    nextWalker -= seconds
    if (nextWalker <= 0 && walking.length < 4 * scenery.traffic) {
      sendWalker()
      nextWalker = (2.5 + random() * 5) / Math.max(0.2, scenery.traffic)
    }
    for (const walker of walking) {
      walker.phase += seconds * walker.pace * 0.13
      walker.view.x += walker.way * walker.pace * seconds
      walker.view.y = seatY - 5 - Math.abs(Math.sin(walker.phase)) * 5
      walker.view.rotation = Math.sin(walker.phase) * 0.035
      walker.view.alpha = 0.62
    }
    const gone = walking.findIndex(({ view }) => view.x < 110 || view.x > 1200)
    if (gone >= 0) walking.splice(gone, 1)[0]!.view.destroy()
  }

  function swing(seconds: number): void {
    for (const thing of hanging) {
      // Short steps: a slow frame must not tear a lamp from its chain.
      for (let left = seconds; left > 0; left -= 1 / 60) {
        const dt = Math.min(left, 1 / 60)
        thing.speed += (-thing.angle * thing.stiff - thing.speed * 0.9 + thing.breeze(time * 0.35) * 0.16) * dt
        thing.angle += thing.speed * dt
      }
      thing.view.rotation = thing.angle
      if (!thing.halo) continue
      const { height, scale } = thing.view
      thing.halo.position.set(thing.view.x - Math.sin(thing.angle) * height * 0.66, thing.view.y + Math.cos(thing.angle) * height * 0.66)
      thing.halo.alpha = scenery.shine * (0.34 + 0.05 * thing.breeze(time * 5)) * (scale.x > 0.7 ? 1 : 0.7)
    }
  }

  const scenery: Scenery = {
    back, rail, halos, traffic: 1, shine: 1,
    onlookers(count, taken) {
      const order = [4, 0, 2, 3, 1].sort((a, b) => Number(taken[a] ?? false) - Number(taken[b] ?? false))
      const wanted = Math.min(count, order.length * spots.length)
      while (watching.length < wanted) {
        const i = watching.length
        const { x, y, size } = spots[Math.floor(i / order.length)]!
        const spot = { x: seatXs[order[i % order.length]!]! + x, y: seatY + y, size }
        const view = hides.ownSprite(lookers[(watching.length * 5 + 1) % lookers.length]!)
        crowd.addChildAt(view, 0)
        const one = { view, wobble: wander(Math.floor(random() * 1e6)), x: spot.x, y: spot.y, up: 0 }
        view.scale.set((watching.length % 3 ? 1 : -1) * spot.size, spot.size)
        watching.push(one)
        motion.to(one, { up: 1 }, 420, 'bump')
      }
      while (watching.length > wanted) {
        const one = watching.pop()!
        motion.sequence(() => motion.to(one, { up: 0 }, 260, 'in'), () => one.view.destroy())
      }
    },
    stir(force) {
      for (const thing of hanging) thing.speed += (0.4 + random() * 0.6) * force * (random() < 0.5 ? -1 : 1) * Math.sqrt(thing.stiff) * 0.55
    },
    update(ms, lamp) {
      const seconds = ms / 1000
      time += seconds
      walk(seconds)
      swing(seconds)
      const dx = 610 - lamp.x, dy = 205 - lamp.y
      street.position.set(dx * 0.09, dy * 0.07)
      arcade.position.set(dx * 0.028, 0)
      crowd.position.set(dx * 0.05, dy * 0.02)
      lamps.position.set(dx * 0.012, 0)
      for (const { view, wobble, x, y, up } of watching) {
        if (view.destroyed) continue
        view.position.set(x + wobble(time * 0.3) * 5, y + (1 - up) * 70 + wobble(time * 0.5 + 9) * 2)
        view.rotation = wobble(time * 0.24 + 4) * 0.04
        view.alpha = Math.min(1, up) * 0.6
      }
    },
  }
  for (let i = 0; i < 2; i++) sendWalker(true)
  return scenery
}
