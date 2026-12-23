// The runner: woven tiles with numbers, the slipper that marks the best of them, and everything the rules do with it.
import { Container, Graphics, type Sprite } from 'pixi.js'
import { prop } from '../../art/props.ts'
import { shop, tileArt, type Weave } from '../../art/sets/shop.ts'
import { Label, type Motion, type Motions, type Random } from '../engine/index.ts'
import type { Hides } from './hides.ts'
import { runnerBox } from './place.ts'

export interface Runner {
  readonly view: Container
  readonly values: readonly number[]
  readonly weave: Weave
  /** Middle of a tile. Tile 0 is home, the last one is the doorstep; one past it is the door. */
  x(tile: number): number
  /** The tile under a point, or undefined. */
  tileAt(x: number): number | undefined
  /** Lays the runner without a word. */
  set(values: readonly number[], weave?: Weave): void
  /** Numbers change where they lie: each tile that is new flips over, one after the other. A longer or shorter list makes it longer or shorter. */
  change(values: readonly number[]): Motion
  /** The same numbers in another order: they jump over each other. */
  shuffle(values: readonly number[]): Motion
  /** A new, finer runner rolls out of the counter over the old one. `under` is told where the roll is, so that people can jump. */
  roll(values: readonly number[], weave: Weave, under?: (x: number) => void): Motion
  /** Somebody's foot has come down here: the tile flashes. */
  step(tile: number, strength?: number): void
  /** Keeps a tile lit, from 0 to 1. */
  light(tile: number, amount: number): void
  /** The slipper lies here now, and this number glows. */
  best(tile: number): Motion
  /** The slipper's number flies off to a point and leaves a bare patch. */
  bring(tile: number, to: { x: number; y: number }): Motion
  /** The number is woven in again. */
  restore(tile: number): Motion
  /** The slipper is out of sight, for instance while its number is away. */
  slipper(visible: boolean): void
  update(ms: number): void
}

interface Tile {
  view: Container
  cloth: Sprite
  number: Label
  bare: Graphics
  glow: Sprite
  value: number
  flash: number
  held: number
  away: boolean
}

const { x: left, y: top, w: width, h: height } = runnerBox
const numberSize = 34

export const tileLabel = (value: number): string => `×${Number(value.toFixed(2)).toString()}`

export function createRunner({ hides, motion, random }: { hides: Hides; motion: Motions; random: Random }): Runner {
  const view = new Container()
  const under = view.addChild(new Container())
  const over = view.addChild(new Container())
  const fringe = view.addChild(hides.sprite(shop.fringe))
  fringe.position.set(left, top)
  const slipper = view.addChild(new Container({ children: [hides.sprite(prop('slipper'), { size: 0.5 })], scale: 0.5 }))
  let weave: Weave = 'plain'
  let tiles: Tile[] = []
  let bestTile = 0
  let time = 0

  const halo = hides.own({ x: -80, y: -40, w: 160, h: 80 }, 0.5, (ctx) => {
    ctx.scale(1, 0.5)
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 80)
    for (const [at, alpha] of [[0, 0.95], [0.35, 0.5], [0.7, 0.14], [1, 0]] as const) g.addColorStop(at, `rgba(255,236,190,${alpha})`)
    ctx.fillStyle = g
    ctx.fillRect(-80, -80, 160, 160)
  })

  const tileWidth = (count = tiles.length): number => width / Math.max(1, count)
  const placeOf = (tile: number, count = tiles.length): number => left + (tile + 0.5) * tileWidth(count)

  function makeTile(value: number, i: number, count: number, look: Weave): Tile {
    const w = tileWidth(count)
    const kind = i === 0 ? 'home' : i === count - 1 ? 'last' : i % 2 ? 'even' : 'odd'
    const tile = new Container()
    const cloth = tile.addChild(hides.sprite(tileArt(Math.round(w * 4) / 4, height, look, kind)))
    cloth.position.set(-w / 2, 0)
    const bare = tile.addChild(barePatch(random))
    bare.visible = false
    const glow = tile.addChild(hides.ownSprite(halo))
    glow.position.set(0, height / 2)
    glow.blendMode = 'add'
    glow.alpha = 0
    const number = tile.addChild(new Label(tileLabel(value), 'name', { size: count > 7 ? 28 : numberSize, fill: '#fff8e0', outline: 5.5, anchor: [0.5, 0.5] }))
    number.position.set(0, height / 2 + 0.5)
    tile.position.set(placeOf(i, count), top)
    return { view: tile, cloth, number, bare, glow, value, flash: 0, held: 0, away: false }
  }

  function lay(values: readonly number[], look: Weave): Tile[] {
    return values.map((value, i) => makeTile(value, i, values.length, look))
  }

  function restSlipper(): void {
    slipper.position.set(placeOf(bestTile) + Math.min(46, tileWidth() * 0.32), top + 3)
  }

  /** A tile turns over like a sign on a hook, and has another number on its back. */
  function flip(tile: Tile, value: number, delay: number): Motion {
    return motion.sequence(
      () => motion.wait(delay),
      () => motion.to(tile.view.scale, { y: 0.04 }, 90, 'in'),
      () => {
        tile.value = value
        tile.number.text = tileLabel(value)
        tile.flash = 1
      },
      () => motion.to(tile.view.scale, { y: 1 }, 170, 'bump'),
    )
  }

  const runner: Runner = {
    view,
    get values() { return tiles.map(({ value }) => value) },
    get weave() { return weave },
    x: (tile) => placeOf(tile),
    tileAt(x) {
      const i = Math.floor((x - left) / tileWidth())
      return i >= 0 && i < tiles.length ? i : undefined
    },
    set(values, look = weave) {
      weave = look
      for (const tile of tiles) tile.view.destroy({ children: true })
      tiles = lay(values, weave)
      under.addChild(...tiles.map((tile) => tile.view))
      bestTile = Math.min(bestTile, tiles.length - 1)
      restSlipper()
    },
    change(values) {
      if (values.length === tiles.length) {
        let turn = 0
        return motion.parallel(...tiles.flatMap((tile, i) => (tile.value === values[i] ? [] : [flip(tile, values[i]!, 55 * turn++)])))
      }
      // Longer or shorter: the tiles close ranks, the new ones come in from the door.
      const before = tiles
      const old = before.length
      runner.set(values)
      const steps = tiles.map((tile, i) => {
        const from = i < old ? placeOf(i, old) : left + width + 60
        const goal = tile.view.x
        const known = i < old && before[i]!.value === tile.value
        tile.view.x = from
        if (!known) tile.flash = 1
        return motion.to(tile.view, { x: goal }, 420, 'bump')
      })
      return motion.parallel(...steps)
    },
    shuffle(values) {
      const left = [...tiles.keys()]
      const from = values.map((value, i) => {
        const best = left.find((k) => tiles[k]!.value === value && k === i) ?? left.find((k) => tiles[k]!.value === value) ?? left[0]!
        left.splice(left.indexOf(best), 1)
        return best
      })
      const starts = tiles.map(({ view: tile }) => tile.x)
      return motion.parallel(...tiles.map((tile, i) => {
        const jump = starts[from[i]!]! - tile.view.x
        tile.value = values[i]!
        tile.number.text = tileLabel(tile.value)
        if (!jump) return motion.wait(0)
        const high = 24 + Math.abs(jump) * 0.14
        return motion.tween(420, (t) => {
          tile.number.x = jump * (1 - t)
          tile.number.y = height / 2 - high * 4 * t * (1 - t)
          tile.number.rotation = (1 - t) * Math.sign(jump) * 0.5 * Math.sin(t * Math.PI)
          if (t === 1) tile.flash = 0.8
        }, 'inOut')
      }))
    },
    roll(values, look, under_ = () => undefined) {
      const old = tiles
      const fresh = lay(values, look)
      const cover = over.addChild(new Container({ children: fresh.map((tile) => tile.view) }))
      const mask = over.addChild(new Graphics())
      cover.mask = mask
      const roll = over.addChild(new Container({ children: [hides.sprite(shop.roll)] }))
      const end = left + width
      return motion.sequence(
        () => motion.tween(1050, (t) => {
          const x = left - 16 + (end - left + 34) * t
          mask.clear().rect(left - 30, top - 6, Math.max(0.1, x - left + 30), height + 12).fill('#fff')
          // A roll gets thinner while it gives away its carpet.
          const size = 1.5 - 0.85 * t
          roll.scale.set(size)
          roll.position.set(x, top + 6 - 26 * size * 0.62)
          roll.children[0]!.rotation = t * 34
          fresh.forEach((tile) => { if (Math.abs(tile.view.x - x) < 20) tile.flash = Math.max(tile.flash, 0.7) })
          under_(x)
        }, 'inOut'),
        () => {
          weave = look
          tiles = fresh
          for (const tile of old) tile.view.destroy({ children: true })
          cover.mask = null
          for (const tile of fresh) under.addChild(tile.view)
          for (const thing of [cover, mask, roll]) thing.destroy({ children: true })
          bestTile = Math.min(bestTile, tiles.length - 1)
          restSlipper()
        },
      )
    },
    step(tile, strength = 1) {
      const known = tiles[tile]
      if (known) known.flash = Math.max(known.flash, strength)
    },
    light(tile, amount) {
      const known = tiles[tile]
      if (known) known.held = amount
    },
    best(tile) {
      const from = { x: slipper.x, y: slipper.y }
      bestTile = Math.max(0, Math.min(tiles.length - 1, tile))
      restSlipper()
      const goal = { x: slipper.x, y: slipper.y }
      const far = Math.abs(goal.x - from.x)
      if (far < 1) return motion.wait(0)
      runner.step(bestTile, 1)
      const known = tiles[bestTile]!
      return motion.parallel(
        motion.tween(150 + far * 0.35, (t) => {
          slipper.position.set(from.x + (goal.x - from.x) * t, goal.y - (18 + far * 0.05) * 4 * t * (1 - t))
          slipper.rotation = Math.sin(t * Math.PI) * -0.35
        }, 'inOut'),
        motion.sequence(() => motion.to(known.number.scale, { x: 1.35, y: 1.35 }, 90), () => motion.to(known.number.scale, { x: 1, y: 1 }, 200, 'bump')),
      )
    },
    bring(tile, to) {
      const known = tiles[tile]
      if (!known || known.away) return motion.wait(0)
      known.away = true
      const flying = new Label(tileLabel(known.value), 'name', { size: 46, fill: '#fff4d2', outline: 7, anchor: [0.5, 0.5] })
      flying.position.set(known.view.x, top + height / 2)
      flying.scale.set(numberSize / 46)
      view.addChild(flying)
      known.number.visible = false
      known.bare.visible = true
      known.flash = 1
      const start = { x: flying.x, y: flying.y }
      return motion.sequence(
        () => motion.tween(380, (t) => {
          const u = t * t * (1.6 - 0.6 * t)
          flying.position.set(start.x + (to.x - start.x) * u, start.y + (to.y - start.y) * u - Math.sin(t * Math.PI) * 56)
          flying.scale.set(numberSize / 46 + (1.5 - numberSize / 46) * t)
          flying.rotation = Math.sin(t * Math.PI) * 0.22 * Math.sign(to.x - start.x || 1)
        }, 'linear'),
        () => flying.destroy({ children: true }),
      )
    },
    restore(tile) {
      const known = tiles[tile]
      if (!known?.away) return motion.wait(0)
      known.away = false
      known.number.visible = true
      known.number.scale.set(1, 0)
      return motion.sequence(() => motion.to(known.number.scale, { x: 1, y: 1 }, 260, 'bump'), () => { known.bare.visible = false })
    },
    slipper(visible) { slipper.visible = visible },
    update(ms) {
      time += ms / 1000
      tiles.forEach((tile, i) => {
        tile.flash = Math.max(0, tile.flash - ms / 620)
        const best = i === bestTile && !tile.away && i > 0
        const light = Math.max(best ? 0.42 + Math.sin(time * 2.6) * 0.08 : 0, tile.held, tile.flash * tile.flash)
        tile.glow.alpha = light
        tile.number.tint = best || light > 0.3 ? '#ffffff' : '#eccf9f'
      })
    },
  }
  return runner
}

/** What is under a number that has gone: warp threads and a few loose ends. */
function barePatch(random: Random): Graphics {
  const g = new Graphics()
  const w = 62, h = 27, y = height / 2
  const edge: number[] = []
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2
    const r = 0.92 + random() * 0.16
    edge.push(Math.sign(Math.cos(a)) * Math.min(1, Math.abs(Math.cos(a)) * 1.35) * (w / 2) * r, y + Math.sign(Math.sin(a)) * Math.min(1, Math.abs(Math.sin(a)) * 1.35) * (h / 2) * r)
  }
  g.poly(edge).fill('#2a1220')
  for (let i = -5; i <= 5; i++) g.moveTo(i * 5.3 + random() - 0.5, y - 11.5 + random() * 2).lineTo(i * 5.3 + random() - 0.5, y + 9.5 + random() * 2.5)
  g.stroke({ width: 1.3, color: '#b98a5e', alpha: 0.75 })
  for (let i = 0; i < 3; i++) {
    const x = (random() - 0.5) * w * 0.8
    g.moveTo(x, y + 11).quadraticCurveTo(x + 5, y + 16, x + (random() - 0.5) * 16, y + 18 + random() * 3)
  }
  return g.stroke({ width: 1.6, color: '#f6c98a' })
}
