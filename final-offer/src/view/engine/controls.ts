import { Container, Graphics, Rectangle } from 'pixi.js'
import type { InputGroup, NoteText, Thing, ThingOptions, ThingState } from './input.ts'
import type { Command } from './keys.ts'
import type { Motions, Spring } from './motion.ts'
import type { Random } from './random.ts'
import type { Settings } from './settings.ts'
import type { SpringOptions } from './spring.ts'
import { bead, colours, lantern, string, tag, tagMiddle, type Dye } from './skin.ts'
import { Label } from './text.ts'

interface Common {
  /** Unique on screen: tests find it by this name. */
  name: string
  x: number
  y: number
  /** Default: the root of the scene. */
  parent?: Container
  enabled?: boolean
  order?: number
  note?(): NoteText | undefined
}

export interface TagOptions extends Common {
  label: string
  /** Its key presses the tag, and without `press` the scene gets the command. */
  command?: Command
  press?(): void
  dye?: Dye
  /** Default: as wide as the words need. */
  width?: number
  height?: number
  /** Length of the cord. x, y is the nail. */
  cord?: number
}

export interface SliderOptions extends Common {
  label: string
  /** 0 to 1. */
  value: number
  /** Steps of the arrow keys and of the bead. */
  steps?: number
  width?: number
  change(value: number): void
}

export interface ToggleOptions extends Common {
  label: string
  on: boolean
  change(on: boolean): void
}

export interface Control {
  readonly view: Container
  enabled: boolean
  remove(): void
}

export interface TagControl extends Control {
  label: string
  /** Makes it swing; 1 is a gentle push. */
  swing(push: number): void
}

export interface SliderControl extends Control { value: number }
export interface ToggleControl extends Control { on: boolean }

export interface Controls {
  /** A leather tag on a cord: our button. x, y is the nail it hangs from. */
  tag(options: TagOptions): TagControl
  /** A bead on a string. x, y is the left nail; the words stand above it. */
  slider(options: SliderOptions): SliderControl
  /** A lantern that is lit or cold. x, y is its nail; the words stand to its right. */
  toggle(options: ToggleOptions): ToggleControl
}

export interface ControlsOptions {
  parent: Container
  input: InputGroup
  /** Real time: controls answer at the same pace at any game speed and during a hit stop. */
  motions: Motions
  settings: Settings
  random: Random
}

export function createControls({ parent: root, input, motions, settings, random }: ControlsOptions): Controls {
  const seed = (): number => Math.floor(random() * 1e6)
  const side = (): number => (random() < 0.5 ? -1 : 1)

  /** A spring that dies with its thing: a control may be removed while it still swings. */
  function springOf(thing: Container, options: SpringOptions): Spring {
    const spring = motions.spring(options)
    thing.once('destroyed', spring.remove)
    return spring
  }

  /** Something that hangs from 0, 0 and swings. */
  function pendulum(body: Container, stiffness: number): (push: number) => void {
    const spring = springOf(body, { stiffness, damping: 4.6, precision: 0.0006, apply: (angle) => { body.rotation = angle } })
    return (push) => spring.kick(push * (settings.calm ? 0.35 : 1))
  }

  /** Fades the lamplight behind a thing in and out. */
  function lamp(lit: Container): (on: boolean) => void {
    const spring = springOf(lit, { stiffness: 420, damping: 41, precision: 0.004, apply: (value) => { lit.alpha = Math.max(0, Math.min(1, value)) } })
    return (on) => { spring.target = on ? 1 : 0 }
  }

  function place(view: Container, { x, y, parent = root }: Common): void {
    view.position.set(x, y)
    parent.addChild(view)
  }

  const shared = ({ name, enabled, order, note }: Common): Pick<ThingOptions, 'name' | 'enabled' | 'order' | 'note'> => ({
    name, ...(enabled !== undefined && { enabled }), ...(order !== undefined && { order }), ...(note && { note }),
  })

  const control = (view: Container, thing: Thing): Control => ({
    view,
    get enabled() { return thing.enabled },
    set enabled(enabled) { thing.enabled = enabled },
    remove: () => view.destroy({ children: true }),
  })

  return {
    tag(options) {
      const { dye = 'walnut', height = 58, cord = 24, command, press } = options
      const own = seed()
      const view = new Container()
      const body = view.addChild(new Container())
      const words = new Label(options.label, 'name', { anchor: [0.5, 0.5] })
      const lit = new Container()
      const push = pendulum(body, 95)
      const shine = lamp(lit)
      const dip = springOf(body, { stiffness: 700, damping: 30, precision: 0.02, apply: (value) => { body.y = value } })
      let enabled = options.enabled ?? true

      function draw(): Rectangle {
        const width = options.width ?? Math.max(100, words.textWidth + 60)
        const shape = { width, height, cord, seed: own }
        for (const old of [...body.removeChildren(), ...lit.removeChildren()]) if (old !== words && old !== lit) old.destroy({ children: true })
        lit.addChild(tag({ ...shape, dye: enabled ? dye : 'bare', lit: true }))
        body.addChild(tag({ ...shape, dye: enabled ? dye : 'bare', lit: false }), lit, words)
        words.position.set(0, tagMiddle(shape))
        words.alpha = enabled ? 1 : 0.6
        return new Rectangle(-width / 2 - 3, cord - 13, width + 6, height + 6)
      }

      const area = draw()
      place(view, options)
      const thing = input.add(view, {
        ...shared(options), area, ...(command && { command }),
        ...((press || !command) && {
          press() {
            push(side() * 2)
            press?.()
          },
        }),
        refuse: () => push(side() * 2.6),
        look(state: ThingState) {
          if (state.enabled !== enabled) {
            enabled = state.enabled
            draw()
          }
          if (state.lit && lit.alpha < 0.1) push(side() * 0.5)
          shine(state.lit)
          dip.target = state.down && state.enabled ? 5 : 0
        },
      })
      if (!settings.calm) push(side() * (0.5 + random() * 0.6))
      return Object.defineProperties(control(view, thing) as TagControl, {
        label: {
          get: () => words.text,
          set(label: string) {
            words.text = label
            Object.assign(area, draw())
          },
        },
        swing: { value: push },
      })
    },

    slider(options) {
      const { width = 260, steps = 10, change } = options
      const look = seed()
      const view = new Container()
      const line = new Graphics()
      const rest = bead('madder', false, look)
      const lit = bead('madder', true, look)
      const ball = new Container({ children: [rest, lit] })
      view.addChild(new Label(options.label, 'strong', { anchor: [0, 1], outline: 3.5 }), line, ball)
      view.getChildAt(0).y = -20
      const shine = lamp(lit)
      let value = options.value
      let isLit = false

      function draw(): void {
        const sag = 7 + bounce.value
        string(line, width, travel.value * width, sag, isLit)
        ball.position.set(travel.value * width, sag)
      }
      const bounce = springOf(view, { stiffness: 520, damping: 9, precision: 0.05 })
      const travel = springOf(view, { value, stiffness: 900, damping: 48, precision: 0.0005 })
      const still = motions.each(() => { if (bounce.velocity || travel.velocity) draw() })
      view.once('destroyed', still)

      function show(next: number, push: number): void {
        value = next
        travel.target = next
        bounce.kick(push)
      }
      function choose(next: number, push: number): void {
        const snapped = Math.round(Math.max(0, Math.min(1, next)) * steps) / steps
        if (snapped === value) return
        show(snapped, push)
        change(snapped)
      }

      draw()
      place(view, options)
      const thing = input.add(view, {
        ...shared(options), area: new Rectangle(-16, -16, width + 32, 44),
        adjust: (direction) => choose(value + direction / steps, 60),
        grab: true,
        drag({ phase, own: { x } }) {
          if (phase === 'start') bounce.target = 6
          if (phase === 'end' || phase === 'cancel') bounce.target = 0
          if (phase !== 'cancel') choose(x / width, 0)
        },
        look({ lit: on, down }) {
          isLit = on
          shine(on)
          ball.scale.set(down ? 1.12 : 1)
          draw()
        },
      })
      return Object.defineProperties(control(view, thing) as SliderControl, {
        value: { get: () => value, set: (next: number) => show(next, 40) },
      })
    },

    toggle(options) {
      const own = seed()
      const view = new Container()
      const body = view.addChild(new Container())
      const words = new Label(options.label, 'strong', { anchor: [0, 0.5], outline: 3.5 })
      const state = new Label('', 'small', { anchor: [0, 0.5], fill: colours.saffron, outline: 3.5 })
      words.position.set(36, 32)
      state.position.set(36, 54)
      view.addChild(words, state)
      const push = pendulum(body, 80)
      let on = options.on
      let isLit = false

      function draw(): void {
        for (const old of body.removeChildren()) old.destroy({ children: true })
        body.addChild(lantern(on, isLit, own))
        state.text = on ? 'on' : 'off'
        state.alpha = on ? 1 : 0.7
      }

      draw()
      place(view, options)
      const thing = input.add(view, {
        ...shared(options), area: new Rectangle(-26, 6, 62 + Math.max(words.textWidth, state.textWidth) + 10, 70),
        press() {
          on = !on
          push(side() * 2.4)
          draw()
          options.change(on)
        },
        refuse: () => push(side() * 3),
        look(now) {
          if (now.lit === isLit) return
          isLit = now.lit
          if (isLit) push(side() * 0.7)
          draw()
        },
      })
      return Object.defineProperties(control(view, thing) as ToggleControl, {
        on: {
          get: () => on,
          set(next: boolean) {
            on = next
            draw()
          },
        },
      })
    },
  }
}
