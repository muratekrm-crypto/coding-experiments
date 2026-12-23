import '../../../src/fonts.css'
import '../../../src/style.css'
import { figures } from '../../../src/art/cast.ts'
import { painted } from '../../../src/art/hide.ts'
import type { Lamp } from '../../../src/art/palette.ts'
import { piecesOf } from '../../../src/art/rig.ts'
import { sets } from '../../../src/art/sets/shop.ts'
import { createEngine, type Engine, type Motion, type SceneMaker } from '../../../src/view/engine/index.ts'
import { createHouse, createTheatre, type Theatre } from '../../../src/view/theatre/index.ts'

declare global {
  interface Window { house?: Demo }
}

/** What the pictures tool and the console work with. */
interface Demo {
  engine: Engine
  readonly theatre: Theatre
  readonly acts: Record<string, () => Motion | void>
  /** Script time in milliseconds: frames with five puppets, sending them to the graphics card, painting single pictures. */
  measure(): Record<string, unknown>
}

const query = new URLSearchParams(location.search)
const week: Lamp[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'night']
let theatre: Theatre
let acts: Demo['acts']
let build = 0

const haggleScene: SceneMaker = (context) => {
  const { motion, root, ui, go } = context

  function fill(): void {
    theatre.place('rifat', 'counter', { mood: 'tempted' })
    theatre.seats(['napper', 'looker', 'rifat', null])
    void theatre.goods('lamp')
    theatre.glasses(2, 3)
    theatre.extras(4)
    theatre.onlookers(4)
    if (query.has('empty')) return
    void theatre.take(3, theatre.place('looker', 3))
  }

  const guest = () => theatre.puppets.findLast((puppet) => puppet.size > 0.7 && puppet !== theatre.keeper)
  const needGuest = () => guest() ?? theatre.place('looker', 'door')

  acts = {
    enter() {
      const old = guest()
      if (old) theatre.remove(old)
      return theatre.enter(theatre.place('looker', 'door'), 3)
    },
    walk: () => theatre.walk(needGuest(), theatre.runner.tileAt(needGuest().x) === 0 ? 3 : 0),
    leave: () => theatre.leave(needGuest()),
    flare: () => theatre.flare(1),
    uproar: () => theatre.audience.react(1),
    shake: () => theatre.lights('shake'),
    lastcall: () => theatre.lights('lastcall', 1300),
    full: () => theatre.lights('full'),
    nextday: () => theatre.day(week[(week.indexOf(theatre.lighting.day) + 1) % week.length]!),
    roll: () => theatre.roll([null, 2.2, 2.4, 2.7, 3, 3.5]),
    /** The whole life of the numbers: picked up, changed for a better one, slapped on the price, and the good carpet. */
    homecoming: () => motion.script(async (m) => {
      const customer = needGuest()
      const carry = (tile: number) => {
        const { carried, values } = theatre.runner
        if (values[tile] && (carried === null || values[tile] > values[carried]!)) void theatre.take(tile, customer)
      }
      customer.put(theatre.runner.x(0))
      theatre.runner.set([null, 1.2, null, null, 2, null])
      await m.wait(300)
      await theatre.walk(customer, 5, { ms: 230, on: carry })
      await m.wait(420)
      await theatre.walk(customer, 0, { ms: 170 })
      customer.kick('nod')
      await theatre.runner.bring({ x: 700, y: 66 }, () => theatre.flare(0.5, { x: 700, y: 66 }))
      await theatre.walk(customer, 1, { ms: 230, on: carry })
      await m.wait(420)
      await theatre.walk(customer, 0, { ms: 230 })
      await theatre.runner.bring({ x: 700, y: 66 }, () => theatre.flare(0.5, { x: 700, y: 66 }))
      await m.wait(150)
      await theatre.roll([null, 2.2, 2.4, 2.7, 3, 3.5])
      theatre.audience.react(0.9)
    }),
    tiles: () => motion.sequence(
      () => theatre.take(4, needGuest()),
      () => theatre.runner.shuffle([null, 2, 1.4, 1.2, 1.7, 2.5]),
      () => theatre.runner.drop(),
      () => theatre.runner.change([null, 2.1, null, 1.2, 1.8, 2.5]),
      () => theatre.runner.change([null, 2.1, 1.4, 1.2, 1.8, 2.5, 3]),
    ),
    curtain() {
      house.next = 'curtain'
      void go('haggle')
    },
    lamp: () => void go('haggle'),
  }

  return {
    enter() {
      const start = Date.now()
      theatre = createTheatre(context, { day: (query.get('day') ?? 'mon') as Lamp })
      root.addChild(theatre.view)
      fill()
      build = Date.now() - start
      if (query.has('bare')) return
      Object.entries(acts).forEach(([name, act], i) => ui.tag({ name, label: name, x: 330 + (i % 6) * 125, y: 500 + Math.floor(i / 6) * 100, cord: 24, press: () => void act() }))
    },
    update: (ms) => theatre.update(ms),
  }
}

const engine = await createEngine({ manual: query.has('manual') })
const house = createHouse(engine.stage)
engine.scenes.transition = house.transition
engine.scenes.add('haggle', haggleScene)
await engine.scenes.go('haggle')
window.house = {
  engine,
  get theatre() { return theatre },
  get acts() { return acts },
  measure() {
    const update = timed(240, () => theatre.update(16.7))
    const frame = timed(40, () => {
      theatre.update(16.7)
      engine.stage.render()
    })
    const arts = [...sets.map(({ id, art }) => ({ id, art })), ...Object.values(figures).flatMap((figure) => figure.parts.flatMap((part) => Object.entries(piecesOf(part)).map(([name, art]) => ({ id: `${figure.id} ${part.id} ${name}`, art }))))]
    const paintings = arts.map(({ id, art }) => ({ id, ms: timed(1, () => painted(art, 1.03)).worst })).sort((a, b) => b.ms - a.ms)
    const figure = (name: string) => paintings.filter(({ id }) => id.startsWith(`${name} `)).reduce((sum, { ms }) => sum + ms, 0)
    return { puppets: theatre.puppets.length, update, frame, build, slowest: paintings.slice(0, 5), wholeFigure: figure('looker') }
  },
}

function timed(count: number, work: () => void): { middle: number; worst: number } {
  const times = Array.from({ length: count }, () => {
    const start = performance.now()
    work()
    return performance.now() - start
  }).sort((a, b) => a - b)
  return { middle: times[Math.floor(count / 2)]!, worst: times.at(-1)! }
}
