// The place where the whole game happens. Scenes speak to it in words of the stage: day, lights, place, seats, flare.
import { Container, Rectangle, type Sprite } from 'pixi.js'
import { figures } from '../../art/cast.ts'
import type { Lamp } from '../../art/palette.ts'
import { prop } from '../../art/props.ts'
import { piecesOf } from '../../art/rig.ts'
import { shop } from '../../art/sets/shop.ts'
import type { MoodId } from '../../art/types.ts'
import type { Motion, SceneContext } from '../engine/index.ts'
import { createPuppet, type Puppet } from '../puppet.ts'
import { createAudience, type Audience } from './audience.ts'
import { createCounter, type Counter } from './counter.ts'
import { createDoor, type Door } from './door.ts'
import { createHides, type Hides } from './hides.ts'
import { LampFilter } from './light.ts'
import { createLighting, type Lighting, type LightMood } from './lighting.ts'
import { actorSize, doorBox, ground, guestSize, keeperAt, seatXs, seatY } from './place.ts'
import { createRunner, type Runner, type TileValues } from './runner.ts'
import { createScenery, type Scenery } from './scenery.ts'

export interface TheatreOptions {
  day?: Lamp
  tiles?: TileValues
  carpet?: number
}

/** Where somebody stands: a tile, or a place with a name. */
export type Spot = number | 'counter' | 'door'

export interface Theatre {
  /** Everything, in stage pixels. Signs, cards and tags go on top of it. */
  readonly view: Container
  readonly runner: Runner
  readonly counter: Counter
  readonly door: Door
  readonly audience: Audience
  readonly lighting: Lighting
  readonly hides: Hides
  /** Everybody on stage, regulars included. */
  readonly puppets: readonly Puppet[]
  readonly keeper: Puppet | undefined
  day(day: Lamp, ms?: number): Motion
  lights(mood: LightMood, ms?: number): Motion
  /** The answer of the whole house to a jump of the price: lamp, cloth, hanging lamps, heads. 0 to 1. */
  flare(size: number, at?: { x: number; y: number }): void
  /** Puts somebody on stage, at once. The shopkeeper goes behind the counter, everybody else faces him. */
  place(figure: string, spot: Spot, options?: { mood?: MoodId }): Puppet
  /** Somebody will be on stage soon: paints them a little every frame. */
  prepare(figure: string): void
  /** The outline of somebody, for showing where they would stand. */
  ghost(figure: string, spot: Spot): Puppet
  /** From far away to the cloth, then hopping to their place. */
  enter(puppet: Puppet, spot: Spot): Motion
  /** Tile by tile; every tile flashes under their feet, or stays lit. `on` is told when they get to a tile. */
  walk(puppet: Puppet, spot: Spot, options?: { ms?: number; keepLit?: boolean; on?: (tile: number) => void }): Motion
  /** The number of a tile jumps into somebody's hand; the one that was there goes back to its own tile. */
  take(tile: number, puppet: Puppet): Motion
  /** A new, finer runner under everybody's feet. Whoever stands on it has to jump. */
  roll(values: TileValues, carpet?: number): Motion
  /** Through the door and away. */
  leave(puppet: Puppet, ms?: number): Motion
  /** Takes somebody off the stage without a word. */
  remove(puppet: Puppet): void
  /** Regulars from left to right; null is an empty stool. */
  seats(list: readonly (string | null)[]): void
  /** The regular on a stool, for bubbles and looks. */
  seat(index: number): Puppet | undefined
  /** A regular is pressed to the cloth, hops and sinks back. */
  act(index: number, act?: string): Motion
  goods(id: string | null): Motion
  glasses(full: number, empty: number): void
  onlookers(count: number): void
  extras(list: readonly unknown[] | number): void
  /** Everybody looks at this point; null gives them back to each other. */
  watch(point: { x: number; y: number } | null): void
  /** Call once a frame. */
  update(ms: number): void
}

/** Regulars are a little out of focus while they have nothing to say. */
const resting = 0.8
const stoolHeight = 44

export function createTheatre({ stage, motion, random, settings, onGone }: SceneContext, { day = 'mon', tiles = [null, 1.2, 1.4, 1.7, 2, 2.5], carpet = 0 }: TheatreOptions = {}): Theatre {
  const hides = createHides(stage.view.sharpness)
  onGone(hides.remove)
  const lighting = createLighting(motion, settings, day)
  const lamp = new LampFilter(lighting.look)
  onGone(() => lamp.destroy())

  const view = new Container()
  const show = view.addChild(new Container())
  show.filters = [lamp]
  show.filterArea = new Rectangle(0, 0, 1280, 720)
  const scenery: Scenery = createScenery({ hides, motion, random })
  const counter = createCounter({ hides, motion, stage })
  const door = createDoor({ hides, motion })
  const layer = (): Container => new Container()
  const [guests, behindCounter, actors] = [layer(), layer(), layer()]
  show.addChild(lamp.probe as Container, scenery.back, guests, door.behind, behindCounter, counter.view, actors, door.front, scenery.rail)

  const audience = createAudience({ hides, random })
  const front = view.addChild(new Container())
  const runner = createRunner({ hides, motion })
  runner.set(tiles, carpet)
  front.addChild(hides.sprite(shop.board), runner.view)
  const flames = view.addChild(createFootlights(hides, front))
  view.addChild(scenery.halos, runner.inHand, audience.view)

  const puppets: Puppet[] = []
  const seated: { stool: Sprite; puppet: Puppet | undefined }[] = []
  let keeper: Puppet | undefined
  let attention: { x: number; y: number } | null = null
  let lookAgain = 0

  const xOf = (spot: Spot): number => (spot === 'counter' ? keeperAt.x : spot === 'door' || spot >= runner.values.length ? doorBox.middle : runner.x(Math.max(0, spot)))

  function add(id: string, x: number, y: number, parent: Container, options: { size: number; facing: 1 | -1; mood?: MoodId | undefined; ghost?: boolean }): Puppet {
    const figure = figures[id]
    if (!figure) throw new Error(`theatre: nobody is called "${id}"`)
    const { mood, ...rest } = options
    const puppet = createPuppet({ figure, hides, motion, random, x, y, ...rest, ...(mood && { mood }) })
    parent.addChild(puppet.view)
    puppets.push(puppet)
    lookAgain = 0
    return puppet
  }

  const main = (): Puppet | undefined => puppets.findLast((puppet) => puppet.view.parent === actors)

  /** Two puppets always look at each other, and everybody else looks at whoever is being talked to. */
  function lookAround(): void {
    const guest = main()
    for (const puppet of puppets) {
      const other = puppet === guest ? keeper : guest
      puppet.lookAt(attention ?? (other ? other.at('head') : null))
    }
  }

  function recede(presence: number, solid: number, ms = 700): void {
    for (const puppet of puppets) if (puppet.view.parent === guests) void motion.to(puppet as { presence: number }, { presence }, ms, 'inOut')
    for (const far of [guests, scenery.back]) void motion.to(far, { alpha: solid }, ms, 'inOut')
  }

  const theatre: Theatre = {
    view, runner, counter, door, audience, lighting, hides, puppets,
    get keeper() { return keeper },
    day: lighting.setDay,
    lights(mood, ms) {
      if (mood === 'lastcall' || mood === 'shake') audience.hush()
      else audience.hush(false)
      const guest = main()
      const alone = mood === 'shake' && keeper !== undefined && guest !== undefined
      // For a handshake everything else goes away from the cloth, and the dark closes in on the two of them, wherever they stand.
      recede(alone ? 0.42 : resting, alone ? 0.3 : 1, ms)
      return lighting.setMood(mood, ms, alone ? { x: (keeper!.x + guest.x) / 2, reach: 220 + Math.abs(guest.x - keeper!.x) * 0.3 } : undefined)
    },
    flare(size, at) {
      lighting.flare(size, at)
      scenery.stir(size * 1.5)
      audience.react(size)
    },
    place(id, spot, { mood } = {}) {
      if (spot === 'counter') {
        if (keeper) theatre.remove(keeper)
        return (keeper = add(id, keeperAt.x, keeperAt.y, behindCounter, { size: actorSize, facing: 1, mood }))
      }
      return add(id, xOf(spot), ground, actors, { size: actorSize, facing: -1, mood })
    },
    prepare(id) {
      const figure = figures[id]
      for (const part of figure?.parts ?? []) hides.prepare(Object.values(piecesOf(part)), { size: actorSize, dark: figure?.unlit === true, pin: part.pin === true })
    },
    ghost(id, spot) {
      const puppet = add(id, xOf(spot), ground, actors, { size: actorSize, facing: -1, ghost: true })
      actors.setChildIndex(puppet.view, 0)
      return puppet
    },
    enter(puppet, spot) {
      puppet.presence = 0
      puppet.put(xOf(runner.values.length - 1))
      return motion.sequence(
        () => motion.parallel(door.swing(1, 260), motion.to(puppet as { presence: number }, { presence: 1 }, 620, 'inOut')),
        () => {
          puppet.kick('hop', 0.5)
          lighting.wave(puppet.at('body'), 0.3)
        },
        () => motion.wait(160),
        () => theatre.walk(puppet, spot, { ms: 230 }),
      )
    },
    walk(puppet, spot, { ms = 180, keepLit = false, on } = {}) {
      const goal = xOf(spot)
      const away = Math.abs(goal - puppet.x) / (runner.x(1) - runner.x(0))
      let last = runner.tileAt(puppet.x)
      const arrived = puppet.hopTo(goal, Math.max(120, ms * away))
      const steps = motion.tween(Math.max(120, ms * away), () => {
        const tile = runner.tileAt(puppet.x)
        if (tile === undefined || tile === last) return
        last = tile
        if (keepLit) runner.light(tile, 0.9)
        else runner.step(tile)
        on?.(tile)
      }, 'linear')
      return motion.parallel(arrived, steps)
    },
    take: (tile, puppet) => runner.take(tile, () => {
      const { x, y } = puppet.at('handA')
      // Below the chin, whatever the hand is doing.
      return { x, y, low: puppet.at('head').y + 44 * puppet.size }
    }),
    roll(values, finer = runner.carpet + 1) {
      const waiting = new Set(actors.children)
      return runner.roll(values, finer, (x) => {
        for (const puppet of puppets) {
          if (!waiting.has(puppet.view) || x < puppet.x - 34) continue
          waiting.delete(puppet.view)
          puppet.kick('hop')
        }
      })
    },
    leave(puppet, ms = 900) {
      puppet.setMood('leaving')
      return motion.sequence(
        () => motion.parallel(puppet.turn(1), door.swing(1, 240)),
        () => theatre.walk(puppet, 'door', { ms: 260 }),
        () => motion.parallel(puppet.hopTo(doorBox.middle + 90, ms * 0.6), puppet.focus(0.1, ms * 0.6)),
        () => theatre.remove(puppet),
      )
    },
    remove(puppet) {
      const index = puppets.indexOf(puppet)
      if (index < 0) return
      puppets.splice(index, 1)
      if (puppet === keeper) keeper = undefined
      puppet.remove()
    },
    seats(list) {
      for (const { stool, puppet } of seated.splice(0)) {
        if (puppet) theatre.remove(puppet)
        if (!stool.destroyed) stool.destroy()
      }
      list.slice(0, seatXs.length).forEach((id, i) => {
        const x = seatXs[i]!
        const stool = hides.sprite(prop('stool', i % 2 ? 'indigo' : 'walnut'), { size: guestSize })
        const scale = stoolHeight / 90
        if (!id) {
          stool.position.set(x, seatY)
          stool.scale.set(scale)
          stool.alpha = 0.7
          guests.addChild(stool)
          return void seated.push({ stool, puppet: undefined })
        }
        const puppet = add(id, x, seatY, guests, { size: guestSize, facing: i < 2 ? 1 : -1 })
        stool.scale.set(scale / guestSize)
        puppet.view.addChildAt(stool, 0)
        puppet.sit(stoolHeight)
        puppet.presence = resting
        seated.push({ stool, puppet })
      })
    },
    seat: (index) => seated[index]?.puppet,
    act(index, act = 'hop') {
      const puppet = seated[index]?.puppet
      if (!puppet) return motion.wait(0)
      guests.addChild(puppet.view)
      return motion.sequence(
        () => puppet.focus(1, 170),
        () => puppet.kick(act),
        () => motion.wait(620),
        () => { void puppet.focus(resting, 420) },
      )
    },
    goods: counter.goods,
    glasses: counter.glasses,
    extras: counter.extras,
    onlookers: (count) => scenery.onlookers(count, seated.map(({ puppet }) => puppet !== undefined)),
    watch(point) {
      attention = point
      audience.watch(point ? (point.x - 640) / 640 : 0)
      lookAgain = 0
    },
    update(ms) {
      const { sharpness } = stage.view
      hides.fit(sharpness)
      hides.tick()
      lighting.update(ms, sharpness)
      const around = { lamp: lighting.look.lamp, view: stage.view }
      lookAgain -= ms
      if (lookAgain <= 0) {
        lookAgain = 400
        lookAround()
      }
      for (const puppet of [...puppets]) puppet.update(ms, around)
      scenery.shine = Math.min(1, lighting.look.lamp.strength)
      scenery.update(ms, around.lamp)
      runner.update(ms)
      front.tint = lighting.front
      runner.inHand.tint = lighting.hand
      flames.alpha = lighting.brightness
      audience.update(ms, lighting.hall)
    },
  }
  return theatre
}

/** The row of small lights on the front edge. Returns the flames; the shells they stand in belong to the edge. */
function createFootlights(hides: Hides, edge: Container): Container {
  const flames = new Container({ blendMode: 'add' })
  const flame = hides.own({ x: -26, y: -22, w: 52, h: 44 }, 1, (ctx) => {
    ctx.scale(1, 0.8)
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 26)
    for (const [at, colour] of [[0, 'rgba(255,250,224,1)'], [0.12, 'rgba(255,226,150,.95)'], [0.3, 'rgba(255,160,60,.4)'], [0.65, 'rgba(230,80,60,.1)'], [1, 'rgba(200,40,60,0)']] as const) g.addColorStop(at, colour)
    ctx.fillStyle = g
    ctx.fillRect(-26, -30, 52, 60)
  })
  for (let x = 20; x < 1280; x += 40) {
    edge.addChild(hides.sprite(shop.shell)).position.set(x, 473)
    flames.addChild(hides.ownSprite(flame)).position.set(x, 470)
  }
  return flames
}
