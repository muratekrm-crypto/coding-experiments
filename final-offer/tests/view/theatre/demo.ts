import '../../../src/fonts.css'
import '../../../src/style.css'
import type { Lamp } from '../../../src/art/palette.ts'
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
  /** Script time of frames with five puppets, in milliseconds. */
  measure(): { frames: number; middle: number; worst: number; build: number }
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
    if (!query.has('empty')) theatre.place('looker', 3)
    theatre.seats(['napper', 'looker', 'rifat', null])
    void theatre.goods('lamp')
    theatre.glasses(2, 3)
    theatre.extras(4)
    theatre.onlookers(4)
    void theatre.runner.best(1)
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
    roll: () => theatre.roll([1, 1.25, 1.5, 2, 2.5, 3], theatre.runner.weave === 'fine' ? 'royal' : 'fine'),
    tiles: () => motion.sequence(
      () => theatre.runner.best(4),
      () => theatre.runner.bring(4, { x: 640, y: 80 }),
      () => theatre.runner.shuffle([2, 1.1, 1.5, 1.25, 1, 2.5]),
      () => theatre.runner.restore(4),
      () => theatre.runner.change([1, 1.1, 1.25, 1.5, 2, 2.5, 3]),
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
    const times: number[] = []
    for (let i = 0; i < 240; i++) {
      const start = performance.now()
      theatre.update(16.7)
      times.push(performance.now() - start)
    }
    times.sort((a, b) => a - b)
    return { frames: times.length, middle: times[120]!, worst: times.at(-1)!, build }
  },
}
