import { Container, Graphics, Sprite, Texture } from 'pixi.js'
import { makeCanvas, type Canvas, type Ctx } from '../art/canvas.ts'
import { cardLayout, cardSize, type Rarity } from '../art/frame.ts'
import { mix, type CardType } from '../art/palette.ts'
import { bent, flat, Leaf, showsBack, type Bend } from './cards/leather.ts'
import { Flag, type Omen } from './cards/flag.ts'
import { haloMargin, handUnit, magnified, Workshop, type Print, type Tied } from './cards/paint.ts'
import { drawWords, fitWords, rollOf, setRolling, type Words } from './cards/words.ts'
import { colours, type Motion, type SceneContext, type Spring, type Stage } from './engine/index.ts'

/** What stands on a card. Everything on it is already true: the numbers are the numbers of this moment. */
export interface CardFace {
  uid: number
  /** Names the slide. */
  id: string
  name: string
  type: CardType
  /** It counts as these types as well. */
  types?: readonly CardType[]
  rarity: Rarity
  junk?: boolean
  /** `+60  [back] 2`: numbers and signs, one row, two if it must. */
  line: string
  /** The full, literally true sentence, for the close up. */
  sentence: string
  /** What the sentence uses: Bead, Quick, Doubt … */
  words: readonly CardWord[]
  ribbon?: string
  /** `[once]`, `[copy]`, a number that grows. */
  badge?: string
}

export interface CardWord { sign?: string; title: string; text: string }

export interface CardMarks {
  /** This trick would bring them home now, and they would pay this: `2,940`. A flag says so, and the lamp stands behind the card. */
  home: string | undefined
  /** It would lose them: a dark little door. */
  out: boolean
  /** This trick would call them back from the doorstep: it glows and tugs at its string. */
  rescue: boolean
  /** It would do nothing now. */
  asleep: boolean
  /** Somebody forbids it. */
  struck: boolean
}

/** In the hand, in stage pixels. */
export const cardWidth = cardSize.w * handUnit
export const cardHeight = cardSize.h * handUnit

export type CardContext = Pick<SceneContext, 'motion' | 'stage' | 'random' | 'settings'>

/** Calls `then` when a motion is over, however it ended: run, hurried or cancelled. Gives the motion back. */
export function inTheEnd(motion: SceneContext['motion'], way: Motion, then: () => void): Motion {
  motion.sequence(() => way, then)
  return way
}

const workshops = new WeakMap<Stage, Workshop>()

function workshopOf(stage: Stage): Workshop {
  let workshop = workshops.get(stage)
  if (!workshop) workshops.set(stage, (workshop = new Workshop()))
  workshop.sharpness = stage.view.sharpness
  return workshop
}

/** Paints what these cards need, a few at a time. Await it before a scene enters; a card that was not prepared is painted when it is made. */
export async function prepareCards(stage: Stage, faces: Iterable<Pick<CardFace, 'id' | 'name' | 'type' | 'rarity' | 'junk'>>): Promise<void> {
  for (const face of faces) {
    for (const _ of workshopOf(stage).prepare(face)) await new Promise((resolve) => setTimeout(resolve))
  }
}

/** The picture in the window of a card, `slideSize` card units large, for the lantern. Give it back with `destroy()`. */
export function lanternSlide(stage: Stage, id: string): Sprite {
  const workshop = workshopOf(stage)
  const texture = workshop.slide(id)
  const sprite = new Sprite({ texture, anchor: 0.5 })
  sprite.once('destroyed', () => workshop.release(texture))
  return sprite
}

const whole = { x: 0, y: 0, w: cardSize.w, h: cardSize.h }
const around = { x: -haloMargin, y: -haloMargin, w: cardSize.w + 2 * haloMargin, h: cardSize.h + 2 * haloMargin }
/** Where the line stands, with room for its outline. */
const lineRoom = { x: 22, y: 235, w: 196, h: 74 }
const lineMiddle = { x: lineRoom.x + lineRoom.w / 2, y: lineRoom.y + lineRoom.h / 2 }
/** Low enough to leave the upper edge to the flag; the ribbon has the left corner. */
const badgeAt = { x: 214, y: 66 }
const flagAt = { home: { x: 60, y: 8 }, out: { x: 98, y: 12 } }
/** Among others the flag stands above the edge, where no neighbour covers it; a raised card has it lower, clear of the beads. */
const flagRise = 24
const fitLine = (line: string): Words => fitWords(line, { w: lineRoom.w - 12, h: lineRoom.h }, { most: 47, oneRow: 38, least: 20 })

/**
 * A card, its middle at 0, 0. Move it like any container (`x`, `y`, `rotation`, `scale`; 1 is its size in the hand) and it behaves
 * like leather by itself: corners lag behind, ends swing after, what is tied to it dangles.
 */
export class Card extends Container {
  /** How it is held. `spin` half a turn shows the back. */
  readonly bend: Bend = flat()
  /** 0 on the table, 1 far above it: the shadow falls lower and wider. */
  lift = 0
  /** Light around it, 0 to 1. */
  glow = 0
  /** Without light, 0 to 1. */
  dark = 0

  readonly #context: CardContext
  readonly #workshop: Workshop
  readonly #print: Print
  /** Jumps and tugs happen in here; `x` and `y` of the card belong to whoever carries it. */
  readonly #inner = new Container()
  readonly #shadow = new Leaf(around)
  readonly #halo = new Leaf(around)
  readonly #body = new Leaf(whole)
  /** The same leather once more, as light: what a lamp right behind it does. */
  readonly #lamp = new Leaf(whole)
  readonly #puff = new Leaf({ x: lineRoom.x - 30, y: lineRoom.y - 40, w: lineRoom.w + 60, h: lineRoom.h + 80 })
  readonly #line = new Leaf(lineRoom)
  readonly #chalk = new Leaf(whole)
  readonly #leaves = [this.#shadow, this.#halo, this.#body, this.#lamp, this.#puff, this.#line, this.#chalk]
  readonly #cord = new Graphics()
  readonly #springs: Record<'jump' | 'lagX' | 'lagY' | 'twist' | 'spin' | 'tip' | 'pop', Spring>
  /** What the springs add to `bend`. */
  readonly #sway = flat()
  readonly #total = flat()
  #borrowed: Texture[] = []
  #front = Texture.EMPTY
  #back = Texture.EMPTY
  #sharpness = 0
  readonly #flags: Flag[] = []
  #tied: { thing: Dangle; x: number; y: number }[] = []
  #face: CardFace
  #shown = ''
  #painted = ''
  /** The line as it stands when nothing rolls. */
  #still: Words
  #heat = 0
  #roll: Motion | undefined
  #marks: CardMarks = { home: undefined, out: false, rescue: false, asleep: false, struck: false }
  #was: { x: number; y: number; rotation: number } | undefined
  #untilTug = 0
  #second = false
  #posed = ''
  /** 1: the ribbon is still in the air. */
  #untied = 0
  #gleam = 0

  constructor(context: CardContext, face: CardFace, print: Print = 'hand') {
    super()
    const { motion, stage } = context
    this.#context = context
    this.#workshop = workshopOf(stage)
    this.#print = print
    this.#face = face
    this.#still = fitLine(face.line)
    this.#shadow.tint = colours.ink
    this.#halo.tint = colours.lamp
    this.#puff.blendMode = this.#lamp.blendMode = 'add'
    this.#lamp.alpha = 0
    this.#puff.tint = colours.saffron
    this.#puff.alpha = 0
    this.#chalk.alpha = 0
    this.#line.pivot.set((lineMiddle.x - cardSize.w / 2) * handUnit, (lineMiddle.y - cardSize.h / 2) * handUnit)
    this.#line.position.copyFrom(this.#line.pivot)
    this.#inner.addChild(this.#shadow, this.#halo, this.#cord, this.#body, this.#lamp, this.#puff, this.#line, this.#chalk)
    this.addChild(this.#inner)

    const sway = (key: keyof Bend, stiffness: number, damping: number, precision: number): Spring =>
      motion.spring({ stiffness, damping, precision, apply: (value) => { this.#sway[key] = value } })
    this.#springs = {
      jump: motion.spring({ stiffness: 560, damping: 19, precision: 0.05, apply: (y) => { this.#inner.y = y } }),
      lagX: sway('lagX', 430, 15, 0.05),
      lagY: sway('lagY', 430, 15, 0.05),
      twist: sway('twist', 380, 13, 0.0005),
      spin: sway('spin', 210, 17, 0.0005),
      tip: sway('tip', 210, 17, 0.0005),
      pop: motion.spring({ stiffness: 380, damping: 15, value: 1, precision: 0.002, apply: (size) => this.#line.scale.set(size) }),
    }
    this.#dress()
    const ways = [motion.each((dt) => this.#tick(dt)), stage.onResize(() => this.#dress())]
    this.onRender = () => this.#pose()
    this.once('destroyed', () => {
      for (const out of ways) out()
      for (const spring of Object.values(this.#springs)) spring.remove()
      this.#roll?.cancel()
      this.#undress()
    })
  }

  get face(): CardFace { return this.#face }
  /** The line as it stands at this moment, in the middle of a roll too. */
  get shown(): string { return this.#shown }
  get marks(): Readonly<CardMarks> { return this.#marks }

  /** It is so now. */
  set face(face: CardFace) {
    const before = this.#face
    this.#face = face
    this.#roll?.cancel()
    this.#heat = 0
    this.#puff.alpha = this.#gleam = 0
    this.#still = fitLine(face.line)
    if (looks.some((key) => before[key] !== face[key])) this.#dress(true)
    this.#write(face.line)
  }

  /**
   * The numbers roll to their new values. When they grow, the card hops, the line turns white-hot and cools down again, and sparks
   * fly; when they shrink, it goes grey for a moment.
   */
  change(face: CardFace, ms = 420): Motion {
    const { motion } = this.#context
    const from = this.#shown
    const roll = rollOf(from, face.line)
    this.face = face
    if (from === face.line) return motion.wait(0)
    const grows = roll?.grows ?? false
    if (roll) this.#write(from, true)
    this.#springs.pop.kick(grows ? 11 : -1.5)
    if (grows) {
      this.jump(210)
      this.#spark()
    }
    const whole = ms * (grows ? 2 : 1)
    const rolling = motion.tween(whole, (t) => {
      const rolled = Math.min(1, (t * whole) / ms)
      this.#heat = roll ? (grows ? 1 : -1) * Math.min(1, 1.55 * (1 - t)) ** 1.4 : 0
      this.#puff.alpha = Math.max(0, this.#heat)
      this.#gleam = this.#puff.alpha * 0.5
      this.#write(roll?.at(1 - (1 - rolled) ** 2.4) ?? face.line, rolled < 1)
    }, 'linear')
    this.#roll = rolling
    // Stopped half way, it would tell a wrong number.
    return inTheEnd(motion, rolling, () => {
      if (this.#roll === rolling && !this.destroyed) this.face = this.#face
    })
  }

  /** Splinters of light jump off the numbers. */
  #spark(): void {
    const { motion, random, settings } = this.#context
    if (settings.calm) return
    const splinters = Array.from({ length: 9 }, () => ({ x: (random() - 0.5) * 74, vx: (random() - 0.5) * 150, vy: 120 + random() * 170, r: 1.6 + random() * 2.2 }))
    const g = this.#inner.addChild(new Graphics())
    const y0 = (lineMiddle.y - cardSize.h / 2) * handUnit
    motion.sequence(
      () => motion.tween(640, (t) => {
        g.clear()
        for (const { x, vx, vy, r } of splinters) {
          const px = x + vx * t
          const py = y0 - vy * t + 190 * t * t
          const size = r * (1 - t) * 1.5
          g.poly([px, py - size * 1.5, px + size, py, px, py + size * 1.5, px - size, py])
        }
        g.fill('#fff2b8')
      }, 'linear'),
      () => g.destroy(),
    )
  }

  mark(marks: Partial<CardMarks>): void {
    const next = { ...this.#marks, ...marks }
    const { motion } = this.#context
    if (next.asleep !== this.#marks.asleep || next.out !== this.#marks.out) motion.to(this as Card, { dark: next.asleep ? 1 : next.out ? 0.5 : 0 }, 260, 'inOut')
    if (next.struck !== this.#marks.struck) motion.to(this.#chalk, { alpha: next.struck ? 0.95 : 0 }, next.struck ? 120 : 260)
    if (next.rescue !== this.#marks.rescue) this.#untilTug = 200
    if (Boolean(next.home) !== Boolean(this.#marks.home)) motion.to(this.#lamp, { alpha: next.home ? 0.24 : 0 }, 320, 'inOut')
    this.#marks = next
    this.#raise(next.home ? { home: next.home } : next.out ? { out: true } : undefined)
  }

  /** One flag stands on a card; the old one goes down while the new one comes up. */
  #raise(omen: Omen | undefined): void {
    const now = this.#flags.at(-1)
    const stands = now && !now.leaving ? now : undefined
    const kind = omen && ('home' in omen ? 'home' : 'out')
    if (stands && omen && stands.kind === kind) {
      if ('home' in omen) stands.price(omen.home)
      return
    }
    stands?.leave()
    if (omen) this.#flags.push(this.#inner.addChild(new Flag(this.#context.motion, this.#sharpness, omen)))
  }

  /** A ribbon comes down from above and is pulled tight. */
  tie(face: CardFace): Motion {
    const { motion } = this.#context
    this.face = face
    return inTheEnd(motion, motion.tween(300, (t) => { this.#untied = 1 - t }, 'in'), () => {
      if (this.destroyed) return
      this.#untied = 0
      this.jump(-150)
      this.#springs.twist.kick(1.1)
      for (const { thing } of this.#tied) thing.push(7)
      motion.tween(420, (t) => { this.#gleam = 1 - t })
    })
  }

  /** Answers a touch at once: leather that is snatched up. Pixels a second, upwards. */
  jump(speed = 330): void {
    this.#springs.jump.kick(-speed)
    this.#springs.tip.kick(-speed / 110)
  }

  /** Everything that swings is still. */
  settle(): void {
    for (const spring of Object.values(this.#springs)) {
      spring.target = spring === this.#springs.pop ? 1 : 0
      spring.settle()
    }
    this.#was = undefined
    for (const { thing } of this.#tied) thing.settle()
    for (const flag of this.#flags) flag.settle()
  }

  // ---- how it looks

  /** Takes its pictures from the workshop, at the sharpness of the screen. */
  #dress(always = false): void {
    const { stage, motion } = this.#context
    const workshop = workshopOf(stage)
    if (!always && workshop.sharpness === this.#sharpness) return
    this.#undress()
    this.#sharpness = workshop.sharpness
    const face = this.#face
    const borrow = (texture: Texture): Texture => {
      this.#borrowed.push(texture)
      return texture
    }
    this.#front = borrow(workshop.card(face, this.#print))
    this.#back = borrow(workshop.back())
    this.#body.texture = this.#front
    this.#shadow.texture = this.#halo.texture = borrow(workshop.halo(face, haloMargin))
    this.#puff.texture = borrow(workshop.puff())
    this.#chalk.texture = borrow(workshop.chalk())
    const scale = handUnit * magnified[this.#print] * this.#sharpness
    const { canvas } = makeCanvas(lineRoom.w * scale, lineRoom.h * scale)
    this.#line.texture = Texture.from({ resource: canvas }, true)
    this.#painted = ''
    this.#write(face.line)
    for (const [tied, x, y] of [
      [face.ribbon && workshop.ribbon(face.ribbon), cardLayout.ribbon.x, cardLayout.ribbon.y],
      [face.badge && workshop.badge(face.badge), badgeAt.x, badgeAt.y],
    ] as const) {
      if (!tied) continue
      borrow(tied.texture)
      const thing = new Dangle(motion, tied)
      this.#inner.addChild(thing)
      this.#tied.push({ thing, x: (x - cardSize.w / 2) * handUnit, y: (y - cardSize.h / 2) * handUnit })
    }
    this.#posed = ''
  }

  #undress(): void {
    for (const texture of this.#borrowed.splice(0)) this.#workshop.release(texture)
    for (const { thing } of this.#tied.splice(0)) thing.destroy()
    const { texture } = this.#line
    if (texture && texture !== Texture.EMPTY) {
      this.#line.texture = Texture.EMPTY
      texture.destroy(true)
    }
  }

  #write(text: string, rolling = false): void {
    this.#shown = text
    // Twelve shades between cold and white-hot are enough for every eye.
    const heat = Math.round(this.#heat * 12) / 12
    const painted = `${text} ${rolling} ${heat}`
    if (painted === this.#painted) return
    this.#painted = painted
    const { canvas, ctx } = canvasOf(this.#line.texture)
    const scale = canvas.width / lineRoom.w
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    ctx.setTransform(scale, 0, 0, scale, canvas.width / 2, canvas.height / 2)
    const { junk } = this.#face
    const cold = junk ? cardLayout.name.colour : cardLayout.effect.colour
    const fill = heat >= 0 ? mix(cold, '#fffdf3', heat) : mix(cold, '#b9a6b4', -heat)
    drawWords(ctx, rolling ? setRolling(text, this.#still) : this.#still, fill, junk ? 0 : 5, scale)
    this.#line.texture.source.update()
  }

  // ---- how it moves

  /** Leather that is carried: the corners stay behind, the whole card leans into its way. */
  #tick(dt: number): void {
    const seconds = dt / 1000
    if (seconds <= 0) return
    const was = this.#was ?? this
    const turned = this.rotation - was.rotation
    const cos = Math.cos(this.rotation) / Math.max(0.2, this.scale.x)
    const sin = Math.sin(this.rotation) / Math.max(0.2, this.scale.x)
    const dx = this.x - was.x
    const dy = this.y - was.y
    const jumped = Math.hypot(dx, dy) > 500
    const vx = jumped ? 0 : (dx * cos + dy * sin) / seconds
    const vy = jumped ? 0 : (dy * cos - dx * sin) / seconds
    this.#was = { x: this.x, y: this.y, rotation: this.rotation }
    const { lagX, lagY, twist, spin, tip } = this.#springs
    lagX.target = within(-vx * 0.0062, 11)
    lagY.target = within(-vy * 0.0062, 11)
    twist.target = within((-turned / seconds) * 0.016, 0.12)
    spin.target = within(vx * 0.00026, 0.42)
    tip.target = within(-vy * 0.00026, 0.42)
    for (const { thing } of this.#tied) thing.pull(vx, seconds)
    if (this.#marks.rescue) this.#tug(dt)
  }

  /** Two short pulls at the string, then patience. */
  #tug(dt: number): void {
    this.#untilTug -= dt
    if (this.#untilTug > 0 || this.#context.settings.calm) return
    this.#springs.jump.kick(-230)
    this.#springs.twist.kick(this.#context.random() < 0.5 ? 0.5 : -0.5)
    this.#second = !this.#second
    this.#untilTug = this.#second ? 170 : 1050 + this.#context.random() * 260
  }
  /** Bends every sheet to where the card is held now. Runs right before the picture, so nothing lags a frame behind. */
  #pose(): void {
    const { bend, lift, glow, dark } = this
    const total = this.#total
    for (const key of bendKeys) total[key] = bend[key] + this.#sway[key]
    const glowing = Math.max(glow, this.#marks.rescue ? this.#pulse() : 0, this.#lamp.alpha * 3.4, this.#gleam)
    this.#halo.tint = this.#marks.home ? '#ffc04a' : colours.lamp
    const posed = `${bendKeys.map((key) => total[key].toFixed(4)).join()} ${lift.toFixed(3)} ${glowing.toFixed(3)} ${dark.toFixed(3)} ${this.#inner.y.toFixed(2)} ${this.#marks.rescue}`
    if (posed === this.#posed && !this.#tied.length && !this.#flags.length) return
    this.#posed = posed

    const back = showsBack(total)
    this.#body.texture = back ? this.#back : this.#front
    this.#line.visible = this.#lamp.visible = this.#puff.visible = this.#chalk.visible = !back
    this.#lamp.texture = this.#front
    for (const leaf of this.#leaves) leaf.bend(total)
    this.#halo.alpha = glowing
    this.#halo.visible = glowing > 0.004
    this.#shadow.alpha = 0.55 - 0.15 * lift
    this.#shadow.position.set(0, 3 + 15 * lift - this.#inner.y * 0.6)
    this.#shadow.scale.set(1 + 0.03 * lift)
    // Hide that turns away from the lamp gets less of its light.
    const light = (1 - 0.55 * dark) * (0.62 + 0.38 * Math.abs(Math.cos(total.spin) * Math.cos(total.tip)))
    this.#body.tint = this.#line.tint = mix('#2b1a33', '#ffffff', within(light, 1))
    for (const { thing, x, y } of this.#tied) {
      const [px, py] = bent(total, x, y)
      const far = x < 0 ? this.#untied : 0
      thing.position.set(px + 10 * far, py - 90 * far)
      thing.scale.set(1 + 1.3 * far)
      thing.alpha = Math.min(1, 2.5 * (1 - far))
      thing.visible = !back
      thing.tint = this.#body.tint
    }
    for (const flag of [...this.#flags]) {
      if (flag.left) {
        this.#flags.splice(this.#flags.indexOf(flag), 1)
        flag.destroy({ children: true })
        continue
      }
      const at = flagAt[flag.kind]
      const rise = flag.kind === 'home' ? flagRise * (1 - Math.max(0, Math.min(1, (this.scale.x - 1) * 4))) : 0
      const [px, py] = bent(total, (at.x - cardSize.w / 2) * handUnit, (at.y - rise - cardSize.h / 2) * handUnit)
      flag.position.set(px, py)
      flag.rotation = this.#sway.lagX * 0.012 + this.#sway.twist
      flag.renderable = !back
    }
    this.#drawCord(total)
  }

  #pulse(): number {
    return 0.72 + 0.28 * Math.sin(this.#untilTug / 190)
  }

  /** From the hole at its upper edge to a nail in the edge of the stage. */
  #drawCord(total: Bend): void {
    this.#cord.clear()
    if (!this.#marks.rescue) return
    const [x, y] = bent(total, 0, -cardHeight / 2 + 7)
    const up = -cardHeight / 2 - 34 - this.#inner.y
    const slack = within(this.#inner.y * 0.5 + 3, 6)
    for (const [width, colour] of [[5, colours.ink], [2.2, '#ffd977']] as const) {
      this.#cord.moveTo(x, y).quadraticCurveTo(x + slack, (y + up) / 2, x * 0.4, up).stroke({ width, color: colour, cap: 'round' })
    }
    this.#cord.circle(x * 0.4, up, 5).fill(colours.ink).circle(x * 0.4 - 0.8, up - 0.8, 2.6).fill('#c98f3a')
  }
}

const looks = ['id', 'name', 'type', 'rarity', 'junk', 'ribbon', 'badge'] as const
const bendKeys = Object.keys(flat()) as (keyof Bend)[]
const within = (value: number, most: number): number => Math.max(-most, Math.min(most, value))

function canvasOf(texture: Texture): { canvas: Canvas; ctx: Ctx } {
  const canvas = texture.source.resource as Canvas
  return { canvas, ctx: canvas.getContext('2d') as Ctx }
}

/** A small thing on a string, pushed about by the card it hangs from. */
class Dangle extends Container {
  readonly #swing: Spring
  readonly #sprite: Sprite
  #speed = 0

  constructor(motion: SceneContext['motion'], { texture, at, scale }: Tied) {
    super()
    this.#sprite = this.addChild(new Sprite(texture))
    this.#sprite.scale.set(scale)
    this.#sprite.position.set(-at.x * handUnit, -at.y * handUnit)
    this.#swing = motion.spring({ stiffness: 130, damping: 6, precision: 0.001, apply: (angle) => { this.rotation = angle } })
    this.once('destroyed', () => this.#swing.remove())
  }

  /** What it hangs from moves at this speed. */
  pull(speed: number, seconds: number): void {
    const push = within((speed - this.#speed) * 0.006, 9)
    this.#speed = speed
    if (Math.abs(push) > 0.01) this.#swing.kick(push)
    this.#swing.target = within(speed * 0.0006 * Math.min(1, seconds * 60), 0.7)
  }

  push(speed: number): void { this.#swing.kick(speed) }

  settle(): void {
    this.#speed = 0
    this.#swing.target = 0
    this.#swing.settle()
  }
}
