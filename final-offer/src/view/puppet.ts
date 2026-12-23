// A figure of the art kit on the stage: its rig, its picture, its way of standing still, and how near it is to the cloth.
import { Container, Matrix, type Sprite } from 'pixi.js'
import { createRig, piecesOf, type Rig, type Shown } from '../art/rig.ts'
import type { Act, Art, FigureDef, MoodId, Pose } from '../art/types.ts'
import type { Motion, Motions, Random, View } from './engine/index.ts'
import { FocusFilter } from './theatre/focus.ts'
import type { Hides, Skin } from './theatre/hides.ts'

export interface PuppetOptions {
  figure: FigureDef
  hides: Hides
  motion: Motions
  random: Random
  x: number
  y: number
  size?: number
  /** 1 looks to the right, -1 to the left. */
  facing?: 1 | -1
  mood?: MoodId
  /** Only outline and holes, for showing where somebody would stand. */
  ghost?: boolean
}

/** What a puppet has to know about the theatre in every frame. */
export interface Around { lamp: { x: number; y: number }; view: Pick<View, 'scale' | 'sharpness'> }

export interface Puppet {
  /** In stage pixels. Its children belong to the puppet. */
  readonly view: Container
  readonly rig: Rig
  readonly id: string
  readonly size: number
  /** Where the feet are. */
  readonly x: number
  readonly y: number
  readonly facing: 1 | -1
  readonly mood: MoodId
  /** 0 is a large grey blur far from the cloth, 1 is sharp and coloured. */
  presence: number
  setMood(mood: MoodId): void
  /** Looks at a point of the stage; null gives the eyes back to the mood. */
  lookAt(point: { x: number; y: number } | null): void
  kick(act: string, strength?: number): void
  /** Hops to x; `landings` counts the footfalls. */
  hopTo(x: number, ms: number): Motion
  /** Is there at once. */
  put(x: number, y?: number): void
  /** Turns round, like a sheet of hide between two fingers. */
  turn(facing?: 1 | -1, ms?: number): Motion
  focus(presence: number, ms?: number): Motion
  /** Sits down on something whose top is this high above the feet of the others, or stands up again with null. */
  sit(height: number | null): void
  /** Puts something into a hand, tied to its 0,0; null takes it away. */
  hold(art: Art | null, hand?: 'handA' | 'handB'): void
  /** The mouth goes up and down while somebody speaks. */
  talk(ms: number): void
  /** Where a part is on the stage: a bubble hangs from the head, a coin comes out of a hand. */
  at(part: string): { x: number; y: number }
  /** How often feet have come down so far. */
  readonly landings: number
  update(ms: number, around: Around): void
  remove(): void
}

/** What somebody does who has nothing to do. Small, and never the same twice in a row. */
const idling: Record<string, Act> = {
  idleShift: { length: 1.6, beats: [{ at: 0, push: { stand: 14, body: -22, head: 18 }, pose: { turn: { legA: 5, legB: -4 } } }] },
  idleNod: { length: 0.7, beats: [{ at: 0, push: { head: 70, hat: -40 } }, { at: 0.3, push: { head: -40 } }] },
  idleBreathe: { length: 1.8, beats: [{ at: 0, push: { body: -26, armA: -30, armB: -26 } }, { at: 0.9, push: { body: 20, head: 12 } }] },
  idleBrow: { length: 0.9, beats: [{ at: 0, push: { brow: -120 } }, { at: 0.24, push: { brow: 60 } }] },
}
const idleNames = Object.keys(idling)

const chatter: Act = { length: 0.2, beats: [{ at: 0, push: { jaw: 260, head: 26 } }] }

export function createPuppet({ figure, hides, motion, random, x, y, size = 1, facing = 1, mood = 'curious', ghost = false }: PuppetOptions): Puppet {
  const rig = createRig({ ...figure, acts: { ...idling, chatter, ...figure.acts } }, mood)
  const view = new Container()
  const rod = view.addChild(new Container({ children: [hides.ownSprite(rodShadow(hides))] }))
  rod.visible = !ghost
  const body = view.addChild(new Container())
  const filter = new FocusFilter()
  const parts = rig.shown.map((shown) => createPart(shown, hides, size, figure.unlit === true))
  body.addChild(...parts.map((part) => part.view))
  view.filters = [filter]
  if (ghost) filter.ghost = 1

  const held = new Map<string, Sprite>()
  const place = { x, y, facing: facing as number, dir: facing as 1 | -1 }
  let still = 1.5 + random() * 3
  let eyes: { x: number; y: number } | null = null
  let glance = 0
  let words = 0
  let presence = 1
  let dragged = 0

  const feet = (): number => place.x + place.dir * size * rig.x

  function aimEyes(): void {
    if (!eyes) return rig.look(null)
    const head = point('head')
    const dx = (eyes.x - head.x) * place.dir, dy = eyes.y - head.y
    const far = Math.hypot(dx, dy) || 1
    rig.look([Math.max(-1, Math.min(1, (dx / far) * 1.15)), Math.max(-1, Math.min(1, (dy / far) * 1.15))])
  }

  function point(id: string): { x: number; y: number } {
    const m = rig.find(id)
    return { x: place.x + place.dir * size * m[4], y: place.y + body.y + size * m[5] }
  }

  /** The rod is pushed against the hide from behind, so its shadow runs away from the lamp. */
  function holdRod(lamp: { x: number; y: number }): void {
    const [, , , , x, y] = rig.find('body')
    rod.position.set(x * size, y * size + body.y - 60 * size)
    const at = { x: place.x + place.dir * rod.x, y: place.y + rod.y }
    rod.rotation = Math.atan2(at.y - lamp.y, (at.x - lamp.x) * place.dir)
  }

  function idle(seconds: number): void {
    if (glance > 0 && (glance -= seconds) <= 0) aimEyes()
    still -= seconds
    if (still > 0) return
    still = 1.8 + random() * 3.4
    if (random() < 0.45) {
      glance = 0.5 + random() * 0.8
      rig.look([random() * 1.6 - 0.6, random() * 1.1 - 0.5])
    } else rig.kick(idleNames[Math.floor(random() * idleNames.length)]!)
  }

  function speak(seconds: number): void {
    const before = Math.floor(words / 0.115)
    words = Math.max(0, words - seconds)
    if (words > 0 && Math.floor(words / 0.115) !== before) rig.kick('chatter', 0.55 + random() * 0.9)
  }

  const puppet: Puppet = {
    view, rig, size, id: figure.id,
    get x() { return feet() },
    get y() { return place.y },
    get facing() { return place.dir },
    get mood() { return rig.mood },
    get landings() { return rig.landings },
    get presence() { return presence },
    set presence(next) { presence = next },
    setMood(next) { if (next !== rig.mood) rig.setMood(next) },
    lookAt(at) {
      eyes = at
      glance = 0
      aimEyes()
    },
    kick(act, strength) {
      still = 2.5
      rig.kick(act, strength)
    },
    hopTo(to, ms) {
      const goal = rig.x + ((to - feet()) * place.dir) / size
      still = 3
      rig.travel(goal, Math.max(0.05, ms / 1000))
      const mark = ++dragged
      return motion.tween(ms, (t) => {
        if (t < 1 || mark !== dragged || Math.abs(feet() - to) < 1) return
        // Hurried: the last step is taken now.
        place.x = to - place.dir * size * rig.x
        rig.travel(rig.x, 0.02)
      }, 'linear')
    },
    put(nextX, nextY = place.y) {
      dragged++
      rig.travel(rig.x, 0.02)
      place.x = nextX - place.dir * size * rig.x
      place.y = nextY
    },
    turn(next = place.dir === 1 ? -1 : 1, ms = 260) {
      if (next === place.dir) return motion.wait(0)
      const from = place.facing
      const at = feet()
      place.dir = next
      place.x = at - next * size * rig.x
      rig.kick('idleShift', 5)
      aimEyes()
      return motion.tween(ms, (t) => { place.facing = from + (next - from) * t }, 'inOut')
    },
    focus: (to, ms = 320) => motion.to(puppet as { presence: number }, { presence: to }, ms, to > presence ? 'bump' : 'inOut'),
    sit(height) {
      const hip = Math.min(...figure.parts.filter((part) => /^leg/.test(part.id)).map((part) => part.at[1]), -40)
      body.y = height === null ? 0 : -height - hip * size - 6 * size
      rig.strike(height === null ? null : sitting)
    },
    hold(art, hand = 'handA') {
      held.get(hand)?.destroy()
      held.delete(hand)
      if (!art) return
      const sprite = hides.sprite(art, { size })
      const index = rig.shown.findIndex(({ part }) => part.id === hand)
      body.addChildAt(sprite, Math.max(0, body.children.indexOf(parts[index]!.view)))
      held.set(hand, sprite)
    },
    talk(ms) { words = ms / 1000 },
    at: point,
    update(ms, { lamp, view: screen }) {
      const seconds = ms / 1000
      idle(seconds)
      speak(seconds)
      rig.step(seconds)
      const away = Math.max(0, 1 - presence)
      const grown = size * (1 + 0.85 * away ** 1.5)
      // Whatever is nearer to the lamp throws its shadow further away from it.
      const push = 0.55 * away ** 1.5
      const aside = Math.max(-farthest, Math.min(farthest, (place.x - lamp.x) * push))
      view.position.set(place.x + aside, place.y + (place.y - 150 - lamp.y) * push + 60 * away ** 1.5)
      view.scale.set(grown * (Math.abs(place.facing) < 0.06 ? 0.06 : place.facing), grown)
      filter.view = screen
      filter.presence = Math.min(1, presence)
      for (const part of parts) part.show()
      holdRod(lamp)
      for (const [hand, sprite] of held) sprite.setFromMatrix(matrix.set(...rig.find(hand)))
    },
    remove() {
      view.destroy({ children: true })
      filter.destroy()
    },
  }
  puppet.update(0, { lamp: { x, y }, view: { scale: 1, sharpness: 1 } })
  return puppet
}

const rods = new WeakMap<Hides, Skin>()

/** A long soft shadow that begins at 0,0 and dies away to the right. */
function rodShadow(hides: Hides): Skin {
  let skin = rods.get(hides)
  if (!skin) {
    skin = hides.own({ x: 0, y: -9, w: 250, h: 18 }, 0.75, (ctx) => {
      for (let x = 0; x < 250; x += 2) {
        const far = x / 250
        const wide = 2.4 + far * 6.6
        const g = ctx.createLinearGradient(0, -wide, 0, wide)
        const alpha = 0.34 * (1 - far) ** 1.3
        for (const [at, share] of [[0, 0], [0.5, 1], [1, 0]] as const) g.addColorStop(at, `rgba(70,30,60,${alpha * share})`)
        ctx.fillStyle = g
        ctx.fillRect(x, -wide, 2, wide * 2)
      }
    })
    rods.set(hides, skin)
  }
  return skin
}

/** A shadow is never pushed further aside than this, or it would come in behind the wall. */
const farthest = 60

/** Legs stick out in front, as with any doll on a shelf. */
const sitting: Pose = { turn: { stand: 0, legA: -74, legB: -82, legC: -78 } }

const matrix = new Matrix()

/** One joint of the rig: a sprite for every piece it has shown so far. */
function createPart(shown: Shown, hides: Hides, size: number, dark: boolean): { view: Container; show(): void } {
  const view = new Container()
  const pieces = piecesOf(shown.part)
  const made = new Map<string, Sprite>()
  let current: string | undefined
  return {
    view,
    show() {
      if (shown.piece !== current) {
        const old = current === undefined ? undefined : made.get(current)
        if (old) old.visible = false
        current = shown.piece
        if (current !== undefined) {
          let sprite = made.get(current)
          if (!sprite) {
            sprite = hides.sprite(pieces[current]!, { size, dark, pin: shown.part.pin === true })
            made.set(current, view.addChild(sprite))
          }
          sprite.visible = true
        }
      }
      if (current !== undefined) view.setFromMatrix(matrix.set(...shown.m))
    },
  }
}
