// The hall: dark heads along the lower edge. Each one leads a small life of its own, and all of them watch.
import { Container, type Sprite } from 'pixi.js'
import { boxOfArt, painted } from '../../art/hide.ts'
import { makeCanvas } from '../../art/canvas.ts'
import { wander } from '../../art/noise.ts'
import { people } from '../../art/sets/people.ts'
import type { Art } from '../../art/types.ts'
import type { Random } from '../engine/index.ts'
import type { Hides, Skin } from './hides.ts'

export interface Audience {
  readonly view: Container
  /** From a murmur (0.1) to an uproar (1). Hats fly from 0.8 on. */
  react(level: number): void
  /** Everybody draws in their breath: heads go up, nobody moves. */
  gasp(): void
  /** Everybody ducks and is quiet, until `hush(false)` or the next reaction. */
  hush(on?: boolean): void
  /** Everybody looks to this side of the stage, from -1 to 1. */
  watch(side: number): void
  update(ms: number, light: { colour: number; strength: number }): void
}

interface Head {
  view: Container
  /** The light along the edges, and how much of it reaches this row. */
  rims: Sprite[]
  shine: number
  hat?: { view: Container; home: { x: number; y: number }; flight?: { vx: number; vy: number; spin: number } }
  x: number
  y: number
  size: number
  /** How easily somebody is moved. */
  temper: number
  up: number
  speed: number
  goal: number
  wobble: (t: number) => number
  asleep: boolean
  lean: number
  leanGoal: number
  hold: number
}

/** The row nearest to the stage sits higher and further back; the front row is large and cut off by the edge of the picture. */
const rows = [
  { y: 712, size: 0.62, gap: 58, dark: 0.5 },
  { y: 746, size: 0.86, gap: 84, dark: 0.2 },
]

/** The middle belongs to the hand of cards, the left corner to the landlord: there heads sink down. To the right the house rises. */
function dip(x: number): number {
  const right = Math.max(0, x - 960) / 320
  if (right > 0) return -64 * Math.min(1, right) ** 0.8
  return 22 * Math.min(1, (960 - x) / 130) - 30 * Math.max(0, 1 - Math.abs(x - 272) / 60)
}

export function createAudience({ hides, random }: { hides: Hides; random: Random }): Audience {
  const view = new Container()
  let time = 0
  let side = 0
  let quiet = false
  let excited = 0

  /** Light from the stage catches the upper edges. */
  const rimmed = (art: Art): Skin => {
    const box = boxOfArt(art)
    return hides.own(box, 0, (ctx, scale) => {
      const { canvas } = painted(art, scale, { dark: true })
      const shape = makeCanvas(canvas.width, canvas.height)
      shape.ctx.drawImage(canvas, 0, 0)
      shape.ctx.globalCompositeOperation = 'source-in'
      shape.ctx.fillStyle = '#fff'
      shape.ctx.fillRect(0, 0, canvas.width, canvas.height)
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.drawImage(shape.canvas, 0, 0)
      ctx.globalCompositeOperation = 'destination-out'
      for (const drop of [6.5, 4.6, 3, 1.8]) {
        ctx.globalAlpha = 0.5
        ctx.drawImage(canvas, 0, drop * scale)
      }
      ctx.globalAlpha = 1
      const fade = ctx.createLinearGradient(0, 0, 0, canvas.height)
      fade.addColorStop(0.4, 'rgba(0,0,0,0)')
      fade.addColorStop(0.95, '#000')
      ctx.fillStyle = fade
      ctx.fillRect(0, 0, canvas.width, canvas.height)
    })
  }
  const rims = new Map<Art, Skin>()
  const rimOf = (art: Art): Skin => {
    let skin = rims.get(art)
    if (!skin) rims.set(art, (skin = rimmed(art)))
    return skin
  }

  const heads: Head[] = []
  let kind = 4
  rows.forEach((row, r) => {
    const layer = view.addChild(new Container())
    for (let x = -20 + r * 26; x < 1320; x += row.gap * (0.86 + random() * 0.3)) {
      const look = people.hallHeads[(kind += 5 + Math.floor(random() * 3)) % people.hallHeads.length]!
      const head = new Container()
      const rim = hides.ownSprite(rimOf(look.art))
      head.addChild(hides.sprite(look.art, { dark: true }), rim)
      const lights = [rim]
      const one: Head = {
        view: layer.addChild(head), rims: lights, shine: 1 - row.dark, x, y: row.y + dip(x) + random() * 12 - 6, size: row.size * (0.94 + random() * 0.14), temper: 0.4 + random() * 0.6,
        up: 0, speed: 0, goal: 0, wobble: wander(Math.floor(random() * 1e6)), asleep: false, lean: 0, leanGoal: 0, hold: random() * 6,
      }
      if (look.hat) {
        const hatRim = hides.ownSprite(rimOf(look.hat))
        const hat = head.addChild(new Container({ children: [hides.sprite(look.hat, { dark: true }) as Container, hatRim] }))
        lights.push(hatRim)
        one.hat = { view: hat, home: { x: 0, y: 0 } }
      }
      const flip = random() < 0.5 ? -1 : 1
      head.scale.set(one.size * flip, one.size)
      heads.push(one)
    }
  })
  heads[Math.floor(heads.length * 0.62)]!.asleep = true

  function live(head: Head, seconds: number): void {
    head.hold -= seconds
    if (head.hold > 0) return
    head.hold = 1.5 + random() * 7
    if (quiet) return
    const choice = random()
    if (choice < 0.3) {
      // Two heads together: somebody has an opinion about the price.
      const other = heads[heads.indexOf(head) + 1]
      if (!other || other.asleep || Math.abs(other.x - head.x) > 110) return
      head.leanGoal = 0.17
      other.leanGoal = -0.17
      head.hold = other.hold = 1.6 + random() * 1.4
    } else head.leanGoal = choice < 0.6 ? (random() - 0.5) * 0.16 : 0
    if (choice > 0.92) head.speed += 60
  }

  function throwHat(head: Head, level: number): void {
    const { hat } = head
    if (!hat || hat.flight) return
    hat.flight = { vx: (random() - 0.5) * 190, vy: -(430 + random() * 270) * Math.min(1.1, level), spin: (random() - 0.5) * 9 }
  }

  function fly(head: Head, seconds: number): void {
    const { hat } = head
    if (!hat?.flight) return
    const { flight, view: thing, home } = hat
    flight.vy += 1350 * seconds
    thing.x += (flight.vx * seconds) / head.view.scale.x
    thing.y += (flight.vy * seconds) / head.size
    thing.rotation += flight.spin * seconds
    // It comes down on the right head, always. This is a theatre.
    if (flight.vy > 0) thing.x += (home.x - thing.x) * Math.min(1, seconds * 5)
    if (thing.y < home.y || flight.vy < 0) return
    thing.position.set(home.x, home.y)
    thing.rotation = 0
    delete hat.flight
    head.speed += 90
  }

  return {
    view,
    react(level) {
      quiet = false
      excited = Math.max(excited, level)
      for (const head of heads) {
        head.asleep &&= level < 0.75
        if (random() > level * 0.9 + 0.12) continue
        const force = level * head.temper
        head.speed -= 150 * force * (0.6 + random() * 0.8)
        head.goal = level > 0.42 && random() < (level - 0.3) * 1.25 ? -(26 + 62 * force) : -8 * force
        head.hold = 0.5 + level * 1.6 + random() * 0.8
        head.leanGoal = (random() - 0.5) * 0.3 * level
        if (level >= 0.8 && random() < level * 0.8) throwHat(head, level)
      }
    },
    gasp() {
      quiet = true
      for (const head of heads) {
        if (head.asleep) continue
        head.goal = -13 - 8 * head.temper
        head.speed -= 170 * head.temper
        head.leanGoal = 0
        head.hold = 1.4 + random() * 0.5
      }
    },
    hush(on = true) {
      quiet = on
      for (const head of heads) if (!head.asleep) {
        head.goal = on ? 12 : 0
        head.leanGoal = 0
      }
    },
    watch(next) { side = next },
    update(ms, { colour, strength }) {
      const seconds = Math.min(0.05, ms / 1000)
      time += seconds
      excited = Math.max(0, excited - seconds * 0.55)
      for (const head of heads) {
        live(head, seconds)
        if (head.hold < 0.1 && !quiet && head.goal) head.goal = 0
        head.speed += ((head.goal - head.up) * 130 - head.speed * 13) * seconds
        head.up += head.speed * seconds
        head.lean += (head.leanGoal + side * 0.06 - head.lean) * Math.min(1, seconds * 5)
        const nod = head.asleep ? Math.max(0, ((time * 0.21 + head.temper) % 1) - 0.25) ** 2 * 0.62 : 0
        const jitter = excited * Math.sin(time * (9 + head.temper * 6) + head.x) * 5
        const drift = quiet ? 0.2 : 1
        head.view.position.set(head.x + head.lean * 46 + head.wobble(time * 0.4) * 2.4 * drift, head.y + head.up + jitter + head.wobble(time * 0.6 + 20) * 1.8 * drift + nod * 16)
        head.view.rotation = head.lean + nod + head.wobble(time * 0.33 + 50) * 0.02 * drift
        fly(head, seconds)
        for (const rim of head.rims) {
          rim.tint = colour
          rim.alpha = strength * head.shine
        }
      }
    },
  }
}
