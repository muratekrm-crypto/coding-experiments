// The runner: woven tiles, the numbers that lie on them, the one that somebody carries, and everything the rules do with them.
import { Container, Graphics, type Sprite } from 'pixi.js'
import { shop, tileArt } from '../../art/sets/shop.ts'
import type { Motion, Motions } from '../engine/index.ts'
import type { Hides } from './hides.ts'
import { arc, clothWidth, createNumber, createSwing, type Hold, type NumberCloth, type Point } from './number.ts'
import { runnerBox } from './place.ts'

/** One entry for every tile. `null` is a tile without a number: always tile 0, and every tile whose number has been brought home. */
export type TileValues = readonly (number | null)[]

export interface Runner {
  readonly view: Container
  /** What is in somebody's hand; belongs in front of the puppets. */
  readonly inHand: Container
  /** What lies there or is being carried around. */
  readonly values: TileValues
  /** 0 is the everyday carpet, 1 the good one, and so on; beyond the finest it stays the finest. */
  readonly carpet: number
  /** The tile whose number is being carried, or null. */
  readonly carried: number | null
  /** Middle of a tile. Tile 0 is home, the last one is the doorstep; one past it is the door. */
  x(tile: number): number
  /** The tile under a point, or undefined. */
  tileAt(x: number): number | undefined
  /** Where the number of a tile is now, wherever that is; null if it has none. */
  numberAt(tile: number): Point | null
  /** Beside the carried number, on the side of the counter: the right end of a line of 90 × 26. Null if nobody carries one. */
  readonly beside: Point | null
  /** Lays the carpet without a word. Nobody carries anything afterwards. */
  set(values: TileValues, carpet?: number): void
  /** The number tears off its threads and jumps into a hand. The one that was there drops back onto its tile. */
  take(tile: number, hold: Hold): Motion
  /** The carried number goes back to its tile and is sewn on again. */
  drop(): Motion
  /** From the hand to a point, and slap. `hit` is the moment it lands. Its tile stays bare. */
  bring(to: Point, hit?: () => void): Motion
  /** Gives the carried number a push: toward the counter below zero, toward the door above. About 4 is a lot. */
  push(speed: number): void
  /** Numbers change, come back or go away where they are. A longer or shorter list makes the runner longer or shorter. */
  change(values: TileValues): Motion
  /** The same numbers in another order: they jump over each other. */
  shuffle(values: TileValues): Motion
  /** A finer carpet rolls out of the counter over the old one. `under` is told where the roll is, so that people can jump. */
  roll(values: TileValues, carpet: number, under?: (x: number) => void): Motion
  /** Somebody's foot has come down here: the tile flashes. */
  step(tile: number, strength?: number): void
  /** Keeps a tile lit, from 0 to 1. */
  light(tile: number, amount: number): void
  update(ms: number): void
}

interface Tile {
  view: Container
  glow: Sprite
  /** The place of a number that is being carried, and of one that is gone. */
  vacant: Container
  bare: Container
  flash: number
  held: number
}

const { x: left, y: top, w: width, h: height } = runnerBox
const line = top + height / 2

export function createRunner({ hides, motion }: { hides: Hides; motion: Motions }): Runner {
  const view = new Container()
  const under = view.addChild(new Container())
  const lying = view.addChild(new Container())
  const over = view.addChild(new Container())
  view.addChild(hides.sprite(shop.fringe)).position.set(left, top)
  const inHand = new Container()
  const swing = createSwing()
  inHand.addChild(swing.string)
  swing.string.visible = false

  let carpet = 0
  let tiles: Tile[] = []
  let numbers: (NumberCloth | null)[] = []
  let carrying: { cloth: NumberCloth; hold: Hold; from: Point; way: number; torn: boolean } | undefined

  const halo = hides.own({ x: -80, y: -40, w: 160, h: 80 }, 0.5, (ctx) => {
    ctx.scale(1, 0.5)
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 80)
    for (const [at, alpha] of [[0, 0.95], [0.35, 0.5], [0.7, 0.14], [1, 0]] as const) g.addColorStop(at, `rgba(255,236,190,${alpha})`)
    ctx.fillStyle = g
    ctx.fillRect(-80, -80, 160, 160)
  })

  const tileWidth = (count = tiles.length): number => width / Math.max(1, count)
  const placeOf = (tile: number, count = tiles.length): Point => ({ x: left + (tile + 0.5) * tileWidth(count), y: line })
  const sizeFor = (count = tiles.length): number => Math.min(1, (tileWidth(count) - 38) / clothWidth)
  const indexOf = (cloth: NumberCloth): number => numbers.indexOf(cloth)

  function makeTile(i: number, count: number, level: number): Tile {
    const w = tileWidth(count)
    const kind = i === 0 ? 'home' : i === count - 1 ? 'last' : i % 2 ? 'even' : 'odd'
    const tile = new Container()
    tile.position.set(placeOf(i, count).x, top)
    tile.addChild(hides.sprite(tileArt(Math.round(w * 4) / 4, height, level, kind))).position.set(-w / 2, 0)
    const print = hides.sprite(shop.patch)
    print.tint = 0x1a0b12
    print.alpha = 0.26
    const vacant = new Container({ children: [print, hides.sprite(shop.vacant)] })
    const bare = new Container({ children: [hides.sprite(shop.bare)] })
    for (const place of [vacant, bare]) {
      place.y = height / 2
      place.scale.set(sizeFor(count))
      place.visible = false
      tile.addChild(place)
    }
    const glow = tile.addChild(hides.ownSprite(halo))
    glow.y = height / 2
    glow.blendMode = 'add'
    glow.alpha = 0
    return { view: tile, vacant, bare, glow, flash: 0, held: 0 }
  }

  function makeNumber(value: number, i: number, count: number): NumberCloth {
    const cloth = createNumber(hides, value)
    cloth.view.position.copyFrom(placeOf(i, count))
    cloth.view.scale.set(sizeFor(count))
    return cloth
  }

  /** What is left behind on every tile. */
  function showPlaces(): void {
    tiles.forEach((tile, i) => {
      const cloth = numbers[i]
      tile.vacant.visible = cloth !== null && cloth !== undefined && !cloth.sewn
      tile.bare.visible = i > 0 && !cloth
    })
  }

  function sew(cloth: NumberCloth): void {
    cloth.sewn = true
    const i = indexOf(cloth)
    if (i < 0) return
    lying.addChild(cloth.view)
    cloth.view.position.copyFrom(placeOf(i))
    cloth.view.rotation = 0
    cloth.view.scale.set(sizeFor())
    showPlaces()
    runner.step(i, 0.7)
  }

  /** Flies back to its own tile. */
  function land(cloth: NumberCloth, ms: number): Motion {
    const from = { x: cloth.view.x, y: cloth.view.y }
    const turned = cloth.view.rotation
    return motion.sequence(
      () => motion.tween(ms, (t) => {
        const i = indexOf(cloth)
        cloth.view.position.copyFrom(arc(from, placeOf(Math.max(0, i)), 30, t))
        cloth.view.rotation = turned * (1 - t) + Math.sin(t * Math.PI) * 0.4
      }, 'in'),
      () => sew(cloth),
      () => bounce(cloth),
    )
  }

  function bounce(cloth: NumberCloth): Motion {
    const size = cloth.view.scale.x
    cloth.view.scale.set(size * 1.16, size * 0.8)
    return motion.to(cloth.view.scale, { x: size, y: size }, 200, 'bump')
  }

  function letGo(): NumberCloth | undefined {
    const cloth = carrying?.cloth
    carrying = undefined
    swing.string.visible = false
    return cloth
  }

  /** Turns over like a sign on a hook, and has another number on its back. */
  function flip(cloth: NumberCloth, value: number, delay: number): Motion {
    const size = cloth.view.scale.y
    return motion.sequence(
      () => motion.wait(delay),
      () => motion.to(cloth.view.scale, { y: size * 0.04 }, 90, 'in'),
      () => {
        cloth.value = value
        runner.step(indexOf(cloth))
      },
      () => motion.to(cloth.view.scale, { y: size }, 190, 'bump'),
    )
  }

  /** Comes from above and is sewn on. */
  function weaveIn(i: number, value: number, delay: number): Motion {
    const cloth = makeNumber(value, i, tiles.length)
    numbers[i] = cloth
    lying.addChild(cloth.view)
    cloth.view.y -= 60
    cloth.view.alpha = 0
    cloth.sewn = false
    showPlaces()
    return motion.sequence(
      () => motion.wait(delay),
      () => motion.parallel(motion.to(cloth.view, { alpha: 1 }, 90), motion.to(cloth.view, { y: line }, 190, 'in')),
      () => sew(cloth),
      () => bounce(cloth),
    )
  }

  function takeAway(i: number, delay: number): Motion {
    const cloth = numbers[i]!
    if (carrying?.cloth === cloth) letGo()
    numbers[i] = null
    return motion.sequence(
      () => motion.wait(delay),
      () => {
        cloth.sewn = false
        showPlaces()
      },
      () => motion.parallel(motion.to(cloth.view, { y: line + 70, rotation: 0.7 }, 300, 'in'), motion.to(cloth.view, { alpha: 0 }, 300, 'in')),
      () => cloth.view.destroy({ children: true }),
    )
  }

  function layTiles(count: number, level: number): Tile[] {
    return Array.from({ length: count }, (_, i) => makeTile(i, count, level))
  }

  /** Room for more or fewer tiles: everybody closes ranks, and what is new comes in from the door. */
  function resize(count: number): Motion {
    const old = tiles
    const start = old.map((tile) => tile.view.x)
    tiles = layTiles(count, carpet)
    under.addChild(...tiles.map((tile) => tile.view))
    for (const tile of old) tile.view.destroy({ children: true })
    for (const cloth of numbers.splice(count)) {
      if (carrying && carrying.cloth === cloth) letGo()
      cloth?.view.destroy({ children: true })
    }
    while (numbers.length < count) numbers.push(null)
    showPlaces()
    return motion.parallel(
      ...tiles.map((tile, i) => {
        const goal = tile.view.x
        tile.view.x = start[i] ?? left + width + 60
        return motion.to(tile.view, { x: goal }, 420, 'bump')
      }),
      ...numbers.flatMap((cloth, i) => {
        if (!cloth?.sewn) return []
        const size = sizeFor()
        return [motion.to(cloth.view, { x: placeOf(i).x }, 420, 'bump'), motion.to(cloth.view.scale, { x: size, y: size }, 420)]
      }),
    )
  }

  const runner: Runner = {
    view, inHand,
    get values() { return numbers.map((cloth) => cloth?.value ?? null) },
    get carpet() { return carpet },
    get carried() { return carrying ? indexOf(carrying.cloth) : null },
    get beside() { return carrying ? { x: carrying.cloth.view.x - clothWidth / 2 - 8, y: carrying.cloth.view.y } : null },
    x: (tile) => placeOf(tile).x,
    tileAt(x) {
      const i = Math.floor((x - left) / tileWidth())
      return i >= 0 && i < tiles.length ? i : undefined
    },
    numberAt(tile) {
      const cloth = numbers[tile]
      return cloth ? { x: cloth.view.x, y: cloth.view.y } : null
    },
    set(values, level = carpet) {
      letGo()
      carpet = level
      for (const tile of tiles) tile.view.destroy({ children: true })
      for (const cloth of numbers) cloth?.view.destroy({ children: true })
      tiles = layTiles(values.length, level)
      numbers = values.map((value, i) => (value === null || i === 0 ? null : makeNumber(value, i, values.length)))
      under.addChild(...tiles.map((tile) => tile.view))
      lying.addChild(...numbers.flatMap((cloth) => (cloth ? [cloth.view] : [])))
      showPlaces()
    },
    take(tile, hold) {
      const cloth = numbers[tile]
      if (!cloth || carrying?.cloth === cloth) return motion.wait(0)
      const back = letGo()
      const size = cloth.view.scale.x
      const mine = { cloth, hold, from: { x: placeOf(tile).x, y: line - 9 }, way: 0, torn: false }
      carrying = mine
      return motion.parallel(
        ...(back ? [land(back, 260)] : []),
        motion.sequence(
          // It holds on for a moment, then the threads give way.
          () => motion.parallel(motion.to(cloth.view, { y: line - 9, rotation: 0.12 }, 80, 'out'), motion.to(cloth.view.scale, { y: size * 1.25 }, 80)),
          () => {
            if (carrying !== mine) return
            mine.torn = true
            cloth.sewn = false
            runner.step(tile)
            showPlaces()
            inHand.addChild(cloth.view)
            swing.settle(hold)
          },
          () => (carrying === mine ? motion.to(mine as { way: number }, { way: 1 }, 260, 'out') : undefined),
          () => { if (carrying === mine) swing.push(3.4) },
        ),
      )
    },
    drop() {
      const cloth = letGo()
      return cloth ? land(cloth, 300) : motion.wait(0)
    },
    bring(to, hit) {
      const cloth = letGo()
      if (!cloth) return motion.wait(0)
      const i = indexOf(cloth)
      numbers[i] = null
      showPlaces()
      const { view: flying } = cloth
      const start = { x: flying.x, y: flying.y }
      const way = Math.sign(to.x - start.x) || 1
      const back = { x: start.x - way * 26, y: start.y + 22 }
      const size = flying.scale.x
      return motion.sequence(
        // Arm back, throw, slap.
        () => motion.to(flying, { x: back.x, y: back.y, rotation: -way * 0.5 }, 130, 'out'),
        () => motion.tween(250, (t) => {
          flying.position.copyFrom(arc(back, to, 26, t))
          flying.scale.set(size * (1 + 1.15 * t))
          flying.rotation = -way * 0.5 + way * 0.62 * t
        }, 'in'),
        () => {
          flying.scale.set(size * 1.75, size * 1.35)
          hit?.()
        },
        () => motion.to(flying.scale, { x: size * 1.6, y: size * 1.6 }, 150, 'bump'),
        () => motion.wait(120),
        () => motion.to(flying, { alpha: 0 }, 120, 'in'),
        () => flying.destroy({ children: true }),
      )
    },
    push: (speed) => swing.push(-speed),
    change(values) {
      const moving = values.length === tiles.length ? [] : [resize(values.length)]
      let turn = 0
      const delay = (): number => 55 * turn++
      return motion.parallel(...moving, ...values.flatMap((value, i) => {
        const cloth = numbers[i]
        if (i === 0 || (cloth?.value ?? null) === value) return []
        if (value === null) return [takeAway(i, delay())]
        return [cloth ? flip(cloth, value, delay()) : weaveIn(i, value, delay())]
      }))
    },
    shuffle(values) {
      const left_ = [...numbers.keys()].filter((i) => numbers[i])
      const old = numbers
      numbers = values.map((value, i) => {
        if (value === null) return null
        const from = left_.find((k) => k === i && old[k]!.value === value) ?? left_.find((k) => old[k]!.value === value)
        if (from === undefined) return null
        left_.splice(left_.indexOf(from), 1)
        return old[from]!
      })
      for (const i of left_) old[i]!.view.destroy({ children: true })
      showPlaces()
      return motion.parallel(...numbers.flatMap((cloth, i) => {
        if (!cloth || !cloth.sewn || old[i] === cloth) return []
        const from = { x: cloth.view.x, y: cloth.view.y }
        const jump = from.x - placeOf(i).x
        cloth.sewn = false
        return [motion.sequence(
          () => motion.tween(420, (t) => {
            cloth.view.position.copyFrom(arc(from, placeOf(i), 24 + Math.abs(jump) * 0.14, t))
            cloth.view.rotation = Math.sign(jump) * -0.5 * Math.sin(t * Math.PI)
          }, 'inOut'),
          () => sew(cloth),
          () => bounce(cloth),
        )]
      }))
    },
    roll(values, level, under_ = () => undefined) {
      const back = letGo()
      if (back) sew(back)
      const fresh = layTiles(values.length, level)
      const clothes = values.map((value, i) => (value === null || i === 0 ? null : makeNumber(value, i, values.length)))
      const cover = over.addChild(new Container({ children: [...fresh.map((tile) => tile.view), ...clothes.flatMap((cloth) => (cloth ? [cloth.view] : []))] }))
      const mask = over.addChild(new Graphics())
      cover.mask = mask
      const roll = over.addChild(hides.sprite(shop.roll))
      return motion.sequence(
        () => motion.tween(1050, (t) => {
          const x = left - 16 + (width + 34) * t
          mask.clear().rect(left - 30, top - 6, Math.max(0.1, x - left + 30), height + 12).fill('#fff')
          // A roll gets thinner while it gives away its carpet.
          const size = 1.5 - 0.85 * t
          roll.scale.set(size)
          roll.position.set(x, top + 6 - 16 * size)
          roll.rotation = t * 34
          for (const tile of fresh) if (Math.abs(tile.view.x - x) < 20) tile.flash = Math.max(tile.flash, 0.7)
          under_(x)
        }, 'inOut'),
        () => {
          for (const tile of tiles) tile.view.destroy({ children: true })
          for (const cloth of numbers) cloth?.view.destroy({ children: true })
          carpet = level
          tiles = fresh
          numbers = clothes
          cover.mask = null
          under.addChild(...tiles.map((tile) => tile.view))
          lying.addChild(...numbers.flatMap((cloth) => (cloth ? [cloth.view] : [])))
          for (const thing of [cover, mask, roll]) thing.destroy()
          showPlaces()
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
    update(ms) {
      for (const tile of tiles) {
        tile.flash = Math.max(0, tile.flash - ms / 620)
        tile.glow.alpha = Math.max(tile.held, tile.flash * tile.flash)
      }
      if (!carrying?.torn) return
      const { cloth, hold, from, way } = carrying
      swing.update(ms, hold)
      swing.string.visible = way >= 1
      const { x, y, angle } = swing.end
      const at = arc(from, { x, y }, 46 * (1 - way), way)
      cloth.view.position.set(at.x, at.y)
      cloth.view.rotation = angle * way + (1 - way) * 0.3
      cloth.view.scale.set(sizeFor() + (1 - sizeFor()) * way)
    },
  }
  return runner
}
