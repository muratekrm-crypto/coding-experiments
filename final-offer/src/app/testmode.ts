import type { Action, RunState, WeekSetup } from '../core/index.ts'
import type { Engine, Params, ThingRect } from '../view/engine/index.ts'
import type { Shown, Told } from '../view/game.ts'
import type { Drawer } from './document.ts'
import { unseal } from './document.ts'
import type { Controller } from './game.ts'
import { savedRun, type SavedRun } from './savedrun.ts'

/** For our tools: what the player can do, plus speed, seeds and a clock that waits (architecture.md, section 8). */
export interface TestMode {
  readonly version: string
  state(): RunState
  setup(): WeekSetup
  actions(): readonly Action[]
  legal(): Action[]
  /** Throws if it is not legal. */
  act(action: Action): void
  /** A seed, or a setup of one's own. */
  newRun(setup: number | WeekSetup): void
  save(): string
  load(json: string): void
  speed(factor: number): void
  /** Resolves when nothing with an end is moving and the scene shows the state. */
  idle(): Promise<void>
  readonly busy: boolean
  /** Goes to a scene, or puts it on top. */
  scene(name: string, params?: Params, onTop?: boolean): Promise<void>
  scenes(): string[]
  /** What happened in the actions after this one. */
  events(since?: number): readonly Told[]
  errors(): ReturnType<Engine['errors']['list']>
  /** Everything that can be touched now, in CSS pixels; a click at `at` reaches it. */
  rects(): ThingRect[]
  /** What the scene says is on the screen; undefined if none shows the table. */
  shown(): Shown | undefined
  /** Takes the clock into our own hands … */
  manual(seed?: number): void
  /** … and lets one frame of so many milliseconds pass. */
  step(ms?: number): Promise<void>
}

declare global {
  interface Window { __fo?: TestMode }
}

declare const __VERSION__: string

export interface TestModeParts {
  engine: Engine
  game: Controller
  drawer: Drawer<SavedRun>
  setSpeed(factor: number): void
}

export function createTestMode({ engine, game, drawer, setSpeed }: TestModeParts): TestMode {
  const { clock, scenes, input, errors } = engine
  const busy = (): boolean => engine.busy || !game.idle
  return {
    version: __VERSION__,
    state: () => game.run,
    setup: () => game.setup,
    actions: () => game.actions,
    legal: game.legal,
    act(action) {
      if (!game.dispatch(action)) throw new Error(`not legal now: ${JSON.stringify(action)}`)
    },
    newRun: (setup) => (typeof setup === 'number' ? game.again(setup) : game.start(setup)),
    save: () => drawer.text,
    load: (json) => game.load(unseal(savedRun, json)),
    speed: setSpeed,
    async idle() {
      do await (clock.isManual ? clock.step() : new Promise(requestAnimationFrame))
      while (busy())
    },
    get busy() { return busy() },
    scene: (name, params, onTop = false) => (onTop ? scenes.open(name, params) : scenes.go(name, params)),
    scenes: () => scenes.names,
    events: (since = 0) => game.told().filter((told) => told.n > since),
    errors: errors.list,
    rects: input.rects,
    shown: () => game.huds.at(-1)?.shown(),
    manual: clock.manual,
    step: clock.step,
  }
}
