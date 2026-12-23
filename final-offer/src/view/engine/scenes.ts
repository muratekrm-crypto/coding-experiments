import { Container, Graphics } from 'pixi.js'
import { createControls, type Controls } from './controls.ts'
import type { Clock, Frame } from './clock.ts'
import type { Errors } from './errors.ts'
import type { Feel } from './feel.ts'
import type { Input, InputGroup } from './input.ts'
import type { Command } from './keys.ts'
import { createMotions, type Motion, type Motions, type MotionsRoot } from './motion.ts'
import { drawNote } from './overlay.ts'
import type { Random } from './random.ts'
import type { Settings } from './settings.ts'
import { stageHeight, stageWidth, type Stage } from './stage.ts'

export type Params = Readonly<Record<string, unknown>>

export interface Scene {
  /** Builds the scene. It is on stage when this returns, or when its promise resolves. */
  enter(params: Params): void | Promise<void>
  /** Only for things the context does not know about; everything in the context is cleaned up anyway. */
  leave?(): void
  /** Answers at once, whatever is moving. Return true if the command was of use. */
  command?(command: Command): boolean
  /** The wheel was turned this many stage pixels; down is positive. */
  scroll?(pixels: number): void
  /** Every frame, with milliseconds of game time. */
  update?(dt: number): void
}

/** Everything a scene works with. All of it ends with the scene. */
export interface SceneContext {
  /** Put your pictures here, in stage pixels, 0 to 1280 and 0 to 720. */
  readonly root: Container
  /** Motions in game time: speed and hit stop apply. */
  readonly motion: Motions
  /** Buttons, sliders, lanterns. */
  readonly ui: Controls
  /** For everything else that can be touched: `input.add(view, { name, area, … })`. */
  readonly input: InputGroup
  readonly stage: Stage
  readonly feel: Feel
  readonly settings: Settings
  /** Random numbers for looks. */
  readonly random: Random
  readonly go: Scenes['go']
  readonly open: Scenes['open']
  /** Closes this scene if it was opened on top of another one. */
  close(): void
  /** Runs when the last picture of the scene is gone: destroy the textures and gradients you made here. */
  onGone(clean: () => void): void
}

export type SceneMaker = (context: SceneContext) => Scene

export interface TransitionParts {
  /** What goes away and what comes; one of them is missing when a scene is opened or closed on top. */
  from: Container | undefined
  to: Container | undefined
  motion: Motions
  settings: Settings
}

export interface Scenes {
  add(name: string, make: SceneMaker): void
  /** Replaces everything. Resolves when the new scene stands and takes commands; the transition may still run. */
  go(name: string, params?: Params): Promise<void>
  /** Puts a scene on top. The one below stays, but gets no input. Esc closes it. */
  open(name: string, params?: Params): Promise<void>
  /** Closes the top one that was opened. */
  close(): Promise<void>
  /** Names on stage, bottom to top. */
  readonly names: string[]
  /** How one picture becomes the next. The theatre brings the focus pull. */
  transition: (parts: TransitionParts) => Motion
  /** Where the player lands when a scene breaks. */
  home: string
}

interface Live {
  name: string
  root: Container
  scene: Scene
  input: InputGroup
  motion: MotionsRoot
  /** Real time, for the controls. */
  hands: MotionsRoot
  broken: boolean
  onTop: boolean
  cleanUps: (() => void)[]
}

export interface ScenesOptions {
  stage: Stage
  input: Input
  clock: Clock
  feel: Feel
  settings: Settings
  errors: Errors
}

export interface ScenesRoot extends Scenes {
  tick(frame: Frame): void
  readonly busy: boolean
  collapse(error: unknown): void
}

export function createScenes({ stage, input, clock, feel, settings, errors }: ScenesOptions): ScenesRoot {
  const makers = new Map<string, SceneMaker>()
  const live: Live[] = []
  const between = createMotions((error) => errors.report(error, 'transition'))
  let changes = Promise.resolve()
  let newest = 0
  let mishap: { remove(): void; hands: MotionsRoot } | undefined

  function create(name: string, onTop: boolean): Live {
    const make = makers.get(name)
    if (!make) throw new Error(`scenes: there is no scene "${name}"`)
    const centre = [stageWidth / 2, stageHeight / 2] as const
    const root = new Container()
    root.pivot.set(...centre)
    root.position.set(...centre)
    const fail = (error: unknown, lost: boolean): void => (lost ? broke(self, error) : errors.report(error, `scene ${name}: motion`))
    const motion = createMotions(fail)
    const hands = createMotions(fail)
    const group = input.group({ modal: onTop, command: (command) => obey(self, command), scroll: (pixels) => self.scene.scroll?.(pixels) })
    group.awake = false
    const self: Live = { name, root, motion, hands, input: group, broken: false, onTop, cleanUps: [], scene: { enter: () => undefined } }
    self.scene = make({
      root, motion, input: group, stage, feel, settings, random: clock.random,
      ui: createControls({ parent: root, input: group, motions: hands, settings, random: clock.random }),
      go: scenes.go, open: scenes.open,
      close() { if (live.at(-1) === self) void scenes.close() },
      onGone: (clean) => void self.cleanUps.push(clean),
    })
    return self
  }

  function obey(self: Live, command: Command): boolean {
    if (self.broken) return false
    try {
      if (self.scene.command?.(command)) return true
    } catch (error) {
      broke(self, error)
      return true
    }
    if (command !== 'back' || !self.onTop) return false
    void scenes.close()
    return true
  }

  /** Stops everything and gives up what it owns; its last picture stays until the transition is over. */
  function leave(self: Live): void {
    self.input.remove()
    attempt(self, [() => self.scene.leave?.(), self.motion.cancel, self.hands.cancel])
  }

  function clear(self: Live): void {
    attempt(self, [() => self.root.destroy({ children: true }), ...self.cleanUps])
  }

  function attempt(self: Live, works: (() => void)[]): void {
    for (const work of works) {
      try {
        work()
      } catch (error) {
        errors.report(error, `scene ${self.name}: leave`)
      }
    }
  }

  async function enter(name: string, params: Params, onTop: boolean): Promise<Live | undefined> {
    let self: Live | undefined
    try {
      self = create(name, onTop)
      await self.scene.enter(params)
      return self
    } catch (error) {
      if (self) {
        leave(self)
        clear(self)
      }
      errors.report(error, `scene ${name}: enter`)
      showMishap(error)
      return undefined
    }
  }

  function swap(leaving: Live[], coming: Live | undefined): void {
    const from = leaving.length ? new Container({ children: leaving.map((old) => old.root) }) : undefined
    if (from) stage.world.addChild(from)
    if (coming) {
      live.push(coming)
      stage.world.addChild(coming.root)
      coming.input.awake = true
    }
    if (!from && !coming) return
    between.sequence(
      () => scenes.transition({ from, to: coming?.root, motion: between, settings }),
      () => {
        leaving.forEach(clear)
        from?.destroy()
      },
    )
  }

  /** Changes happen one after the other. */
  function change(work: () => Promise<void>): Promise<void> {
    changes = changes.then(() => {
      between.hurry()
      return work()
    }).catch((error: unknown) => errors.report(error, 'scenes'))
    return changes
  }

  function broke(self: Live, error: unknown): void {
    errors.report(error, `scene ${self.name}`)
    self.broken = true
    showMishap(error)
  }

  /** The picture itself cannot be drawn, so all of it has to go before the note can be seen. */
  function collapse(error: unknown): void {
    errors.report(error, `drawing ${scenes.names.join(', ')}`)
    between.hurry()
    for (const one of live) {
      one.broken = true
      one.root.visible = false
    }
    showMishap(error)
  }

  /** A readable note instead of a dead screen. */
  function showMishap(error: unknown): void {
    if (mishap) return
    const layer = new Container()
    const hands = createMotions((problem) => errors.report(problem, 'mishap'))
    const group = input.group({ modal: true, command: () => true })
    const { x, y, width, height } = stage.view.visible
    const note = drawNote({
      title: 'The lamp went out',
      text: `Something broke behind the cloth. It was not your fault.\n\n(${error instanceof Error ? error.message : String(error)})`,
    }, 420)
    note.view.position.set((stageWidth - note.width) / 2, (stageHeight - note.height) / 2 - 50)
    layer.addChild(new Graphics().rect(x, y, width, height).fill({ color: '#0d060f', alpha: 0.72 }), note.view)
    stage.overlay.addChildAt(layer, 0)
    const remove = (): void => {
      group.remove()
      hands.cancel()
      layer.destroy({ children: true })
      mishap = undefined
    }
    mishap = { remove, hands }
    createControls({ parent: layer, input: group, motions: hands, settings, random: clock.random }).tag({
      name: 'mishap', label: 'Light it again', command: 'continue', dye: 'saffron',
      x: stageWidth / 2, y: note.view.y + note.height - 8, cord: 28,
      press() {
        remove()
        if (makers.has(scenes.home)) void scenes.go(scenes.home)
        else for (const one of live) one.broken = !one.root.visible
      },
    })
  }

  const scenes: ScenesRoot = {
    collapse,
    home: '',
    transition: fade,
    add: (name, make) => void makers.set(name, make),
    get names() { return live.map((one) => one.name) },
    get busy() { return between.busy || live.some((one) => !one.broken && one.motion.busy) },
    go(name, params = {}) {
      const mine = ++newest
      return change(async () => {
        if (mine !== newest) return
        mishap?.remove()
        const leaving = live.splice(0)
        for (const old of [...leaving].reverse()) leave(old)
        swap(leaving, await enter(name, params, false))
      })
    },
    open: (name, params = {}) => change(async () => {
      const coming = await enter(name, params, true)
      if (coming) swap([], coming)
    }),
    close: () => change(async () => {
      if (!live.at(-1)?.onTop) return
      const old = live.pop() as Live
      leave(old)
      swap([old], undefined)
    }),
    tick({ real, game }) {
      for (const one of [...live]) {
        one.hands.tick(real)
        if (one.broken) continue
        one.motion.tick(game)
        try {
          one.scene.update?.(game)
        } catch (error) {
          broke(one, error)
        }
      }
      between.tick(real)
      mishap?.hands.tick(real)
    },
  }
  return scenes
}

/** Until the theatre brings the focus pull: near and faint, then in its place. */
function fade({ from, to, motion, settings }: TransitionParts): Motion {
  const grow = settings.calm ? 0 : 0.05
  if (to) {
    to.alpha = 0
    to.scale.set(1 + grow)
  }
  return motion.parallel(
    ...(from ? [motion.to(from, { alpha: 0 }, 140)] : []),
    ...(to ? [motion.to(to, { alpha: 1 }, 220), motion.to(to.scale, { x: 1, y: 1 }, 300, 'bump')] : []),
  )
}
