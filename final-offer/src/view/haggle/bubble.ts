import { Container } from 'pixi.js'
import { sets } from '../../art/index.ts'
import { cloud, thoughtDye } from '../../art/sets/table.ts'
import { colours, hide, Label, type Motion } from '../engine/index.ts'
import type { MoveSign } from './beads.ts'
import type { Kit } from './kit.ts'
import { findPlace, never, type Face, type Obstacle, type Place, type Rect, type Spot } from './places.ts'

/** Something the customer may do next, in their own words if they have any: “Come home!”. */
export interface Thought extends MoveSign { words?: string }

export interface NextMove {
  /** What may happen; nothing stands for a move nobody can know. */
  thoughts: readonly Thought[]
  /** After how many beads. */
  beads: number
}

export interface BubbleOptions {
  /** What must never be covered: the price tag, the name plate, the flag with the price at home, a ghost, the faces of others. */
  avoid?(): readonly Rect[]
  /** What it makes room for: speech. */
  yield?(): readonly Rect[]
}

export interface Bubble {
  /** Stage coordinates; leave it at 0, 0. */
  readonly view: Container
  /** Where it is now, for others that want to stay out of its way. */
  readonly boxes: readonly Rect[]
  /** Call it in every frame: the bubble keeps to the face, and steps aside while somebody speaks. */
  follow(face: Face): void
  /** It is so now; null for no thought at all. */
  set(next: NextMove | null): void
  /** A new thought rises out of the head. The same thought only counts down. */
  think(next: NextMove): Motion
  /** It comes true. */
  pop(): Motion
  /** It will not happen: crumpled up and dropped. */
  crumple(): Motion
  /** The next bead makes them leave: a second bubble with a door, that cannot keep still. */
  doorstep(on: boolean): void
}

const thoughtPlaces: readonly Place[] = ['behind', 'behindHigh', 'past', 'behindLow', 'aboveBehind', 'frontLow', 'frontHigh']
const doorPlaces: readonly Place[] = ['frontHigh', 'behindLow', 'past', 'frontLow', 'behindHigh', 'aboveBehind']

export function createBubble(kit: Kit, options: BubbleOptions = {}): Bubble {
  const { motion, random } = kit
  const view = new Container()
  const { avoid = () => [], yield: speech = () => [] } = options
  const main = createCloud(kit, view, thoughtPlaces, () => obstacles(door))
  const door = createCloud(kit, view, doorPlaces, () => obstacles(main))
  /** The moves it shows, without the beads, which only count down. */
  let shown = ''
  let count = 0
  let time = random() * 10

  const boxes = (one: Cloud): Rect[] => (one.box ? [one.box] : [])
  const obstacles = (other: Cloud): Obstacle[] => [{ rects: avoid(), cost: never }, { rects: speech(), cost: 40 }, { rects: boxes(other), cost: 20 }]

  function fill(next: NextMove): void {
    shown = JSON.stringify(next.thoughts)
    count = next.beads
    main.fill(written(next), next.thoughts.length ? thoughtDye : ['#e6dcff', '#b9a6ee'])
  }

  // Whoever stands on a doorstep shifts from foot to foot; so does the thought of it.
  motion.each((ms) => {
    time += ms / 1000
    const itch = Math.max(0, Math.sin(time * 2.1)) ** 3
    door.body.rotation = Math.sin(time * 31) * 0.07 * itch
    door.body.y = -Math.abs(Math.sin(time * 15)) * 4 * itch
  })

  return {
    view,
    get boxes() { return [...boxes(main), ...boxes(door)] },
    follow(face) {
      main.follow(face)
      door.follow(face)
    },
    set(next) {
      main.sweep()
      if (next) fill(next)
      else {
        shown = ''
        main.fill(null)
      }
      main.body.scale.set(1)
    },
    think(next) {
      const same = JSON.stringify(next.thoughts) === shown
      if (same && next.beads === count) return motion.wait(0)
      fill(next)
      return same ? main.grow(0.9, 160) : main.grow(0.2, 280)
    },
    pop() {
      shown = ''
      return main.pop()
    },
    crumple() {
      shown = ''
      return main.crumple()
    },
    doorstep(on) {
      if (on === Boolean(door.box)) return
      door.fill(on ? oneTrick() : null, ['#e2344f', '#9c1238'])
      if (on) void door.grow(0.2, 280)
    },
  }
}

/** One line for every possibility, and below, small, when it will be. 0, 0 is the middle. */
function written({ thoughts, beads }: NextMove): Words {
  const ink = { fill: colours.ink }
  const rows = thoughts.length ? thoughts.map(({ words, sign, odds }) => [
    ...(words ? [new Label(words, 'strong', { ...ink, size: 20 })] : []),
    new Label(sign, 'strong', { ...ink, size: 28 }),
    ...(odds ? [new Label(odds, 'strong', { ...ink, size: 18 })] : []),
  ]) : [[new Label('[question]', 'strong', { ...ink, size: 34 })]]
  rows.push([new Label(beads === 1 ? 'after the next bead' : `after ${beads} beads`, 'strong', { fill: '#5b4a78', size: 17 })])

  const all = new Container()
  let width = 0, top = 0
  for (const row of rows) {
    const wide = row.reduce((sum, label) => sum + label.textWidth + 9, -9)
    const tall = Math.max(...row.map((label) => label.textHeight)) * 0.94
    let x = -wide / 2
    for (const label of row) {
      all.addChild(label).position.set(x, top + (tall - label.textHeight) / 2)
      x += label.textWidth + 9
    }
    width = Math.max(width, wide)
    top += tall
  }
  for (const label of all.children) label.y -= top / 2
  return { view: all, width, height: top }
}

const oneTrick = (): Words => {
  const view = new Label('[door] one trick', 'strong', { size: 22, anchor: [0.5, 0.5] })
  return { view, width: view.textWidth, height: view.textHeight }
}

interface Words { view: Container; width: number; height: number }

interface Cloud {
  /** What grows, shakes and bursts; its middle is 0, 0. */
  readonly body: Container
  readonly box: Rect | null
  fill(words: Words | null, dye?: Parameters<typeof cloud>[2]): void
  follow(face: Face): void
  grow(from: number, ms: number): Motion
  pop(): Motion
  crumple(): Motion
  /** Sweeps away what is left of clouds that burst or were dropped. */
  sweep(): void
}

/** A cloud and the small puffs between it and the head. */
function createCloud({ motion, random }: Kit, parent: Container, places: readonly Place[], obstacles: () => readonly Obstacle[]): Cloud {
  const place = parent.addChild(new Container({ visible: false }))
  const body = place.addChild(new Container())
  const scraps = parent.addChild(new Container())
  const puffs = [0.55, 0.8].map((size) => parent.addChild(new Container({ visible: false, scale: size, children: [hide(sets.puff!.art)] })))
  let size = { width: 0, height: 0 }
  let face: Face | undefined
  let last: Spot | undefined
  let settled = false
  const x = motion.spring({ stiffness: 130, damping: 19, precision: 0.05, apply: (value) => { place.x = value; trail() } })
  const y = motion.spring({ stiffness: 130, damping: 19, precision: 0.05, apply: (value) => { place.y = value; trail() } })

  function trail(): void {
    if (!face) return
    const { x: left, y: top, width, height } = face.box
    const head = { x: left + width * (0.5 - face.facing * 0.16), y: top + height * 0.3 }
    const dx = place.x - head.x, dy = place.y - head.y
    const far = Math.max(1, Math.hypot(dx, dy))
    const from = height * 0.45
    // Where the line from the head enters the cloud.
    const inside = Math.min(size.width / 2 / Math.max(0.01, Math.abs(dx / far)), size.height / 2 / Math.max(0.01, Math.abs(dy / far)))
    puffs.forEach((puff, i) => {
      const way = from + (far - inside - from) * (0.2 + i * 0.5)
      puff.position.set(head.x + (dx / far) * way, head.y + (dy / far) * way)
    })
  }

  function aim(): void {
    if (!place.visible || !face) return
    const found = findPlace(face, size, places, [...obstacles(), { rects: face.pieces, cost: 0.9 }], last)
    last = found.spot
    x.target = found.box.x + size.width / 2
    y.target = found.box.y + size.height / 2
    if (settled) return
    settled = true
    x.settle()
    y.settle()
    trail()
  }

  function show(on: boolean): void {
    place.visible = on
    for (const puff of puffs) puff.visible = on
    if (on) return
    settled = false
    last = undefined
  }

  /** Takes the filled cloud out of the hands of the bubble, so that a new one can grow while the old one goes. */
  function release(): Container {
    const pieces = [...body.children]
    body.removeChildren()
    const old = scraps.addChild(new Container({ x: place.x, y: place.y, children: pieces }))
    show(false)
    return old
  }

  return {
    body,
    get box() { return place.visible ? { x: x.target - size.width / 2, y: y.target - size.height / 2, ...size } : null },
    fill(words, dye = thoughtDye) {
      for (const old of body.removeChildren()) old.destroy({ children: true })
      show(Boolean(words))
      if (!words) return
      const width = Math.ceil(words.width / 8) * 8, height = Math.ceil(words.height / 6) * 6
      size = { width: width + 42, height: height + 32 }
      body.addChild(hide(cloud(width, height, dye)), words.view)
      aim()
    },
    follow(next) {
      face = next
      aim()
      trail()
    },
    grow(from, ms) {
      body.scale.set(from)
      return motion.to(body.scale, { x: 1, y: 1 }, ms, 'bump')
    },
    pop() {
      if (!place.visible) return motion.wait(0)
      const old = release()
      const drops = Array.from({ length: 9 }, (_, i) => {
        const drop = scraps.addChild(hide(sets.puff!.art))
        const angle = (i / 9) * Math.PI * 2 + random()
        return { drop, x: old.x + (Math.cos(angle) * size.width) / 2, y: old.y + (Math.sin(angle) * size.height) / 2, dx: Math.cos(angle) * 46, dy: Math.sin(angle) * 34 }
      })
      return motion.tween(260, (t) => {
        if (old.destroyed) return
        old.scale.set(1 + 0.22 * Math.min(1, t * 3))
        old.alpha = Math.max(0, 1 - t * 3)
        for (const { drop, x: left, y: top, dx, dy } of drops) {
          drop.position.set(left + dx * t, top + dy * t + 26 * t * t)
          drop.scale.set(0.75 * (1 - t))
        }
        if (t < 1) return
        old.destroy({ children: true })
        for (const { drop } of drops) drop.destroy({ children: true })
      }, 'linear')
    },
    crumple() {
      if (!place.visible) return motion.wait(0)
      const old = release()
      const { y: top } = old
      return motion.tween(620, (t) => {
        if (old.destroyed) return
        const crush = Math.min(1, t / 0.35)
        const drop = Math.max(0, (t - 0.35) / 0.65)
        old.scale.set(1 - 0.68 * crush, 1 - 0.55 * crush)
        old.skew.set(Math.sin(crush * 9) * 0.35, Math.cos(crush * 7) * 0.3 - 0.3)
        old.rotation = -0.5 * crush - drop * 1.8
        old.y = top + 190 * drop * drop
        old.alpha = drop > 0.75 ? (1 - drop) * 4 : 1
        if (t === 1) old.destroy({ children: true })
      }, 'linear')
    },
    sweep() {
      for (const scrap of scraps.removeChildren()) scrap.destroy({ children: true })
    },
  }
}
