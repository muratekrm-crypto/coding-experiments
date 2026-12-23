import type { Container } from 'pixi.js'
import { boxOf, reachablePoint, toLocal, topmost, type Area, type Box } from './hit.ts'
import { readKey, type Command, type KeyPress, type Move } from './keys.ts'

export interface ThingState {
  /** The mouse is on it or the keyboard has it: the same to the player. */
  lit: boolean
  down: boolean
  enabled: boolean
}

/** Positions in stage pixels. `end` is a drop, `cancel` a drag that must not count. */
export interface Drag {
  phase: 'start' | 'move' | 'end' | 'cancel'
  x: number
  y: number
  /** Way from the place where the finger went down. */
  dx: number
  dy: number
  /** The same point in the coordinates of the thing itself. */
  own: { x: number; y: number }
}

export interface NoteText {
  title?: string
  text: string
  /** A drawing above the words. The note destroys it. */
  picture?: Container
}

export interface ThingOptions {
  /** Unique on screen: tests find it by this name. `command` and `order` may be getters: a card that moves up gets another key. */
  name: string
  /** Where it can be touched, in its own coordinates. Keep it still; let a child inside swing or lift. */
  area: Area
  /** The key of this command presses it. Without `press`, pressing it sends the command to the scene. */
  command?: Command
  press?(): void
  /** Pressed while `enabled` is false. */
  refuse?(): void
  drag?(drag: Drag): void
  /** Drags from the first touch, without waiting whether the finger really moves. */
  grab?: boolean
  /** A ground to push or to click on: Tab and the arrows pass over it. */
  pointerOnly?: boolean
  /** Left and right arrow while it is lit, for sliders. */
  adjust?(direction: -1 | 1): void
  /** What the paper note says when somebody looks closer. */
  note?(): NoteText | undefined
  /** Right click, long touch or I, instead of the note at once: for things that have a close up of their own. */
  inspect?(): void
  /** Called when its state changes. */
  look?(state: ThingState): void
  /** Place in the Tab order; equal numbers go by age. */
  order?: number
  enabled?: boolean
}

export interface Thing {
  readonly name: string
  readonly view: Container
  readonly command: Command | undefined
  readonly state: Readonly<ThingState>
  enabled: boolean
  /** Pressing it does something; other things only have a note. */
  readonly useful: boolean
  /** Left and right arrow change it. */
  readonly adjustable: boolean
  /** As if the player pressed it. */
  press(): void
  note(): NoteText | undefined
  remove(): void
}

export interface InputGroup {
  add(view: Container, options: ThingOptions): Thing
  /** Asleep, a group gets nothing and shows up nowhere. */
  awake: boolean
  /** The player is using the keyboard right now. */
  readonly byKey: boolean
  remove(): void
}

export interface GroupOptions {
  /** Return true if the command was of use; otherwise the next one gets it. */
  command?(command: Command): boolean
  /** The wheel, in stage pixels; down is positive. */
  scroll?(pixels: number): void
  /** Hides everything below it from mouse and keyboard. */
  modal?: boolean
}

/** A thing on the real screen, in CSS pixels of the page. */
export interface ThingRect extends Box {
  name: string
  /** A click here is sure to reach it. */
  at: { x: number; y: number }
  enabled: boolean
  lit: boolean
  command?: Command
}

export interface Input {
  group(options?: GroupOptions): InputGroup
  /** The lit thing. */
  readonly current: Thing | undefined
  /** The player is using the keyboard right now, so every key hint should show. */
  readonly byKey: boolean
  /** The player asked to look closer at the current thing. */
  readonly inspecting: boolean
  /** Things that can be used now, in Tab order. */
  things(): Thing[]
  /** Upright box of a thing in stage pixels. */
  boxOf(thing: Thing): Box
  send(command: Command): boolean
  rects(): ThingRect[]
  /** Real milliseconds: counts the long press and notices what slides under a resting mouse. */
  tick(ms: number): void
  key(press: KeyPress & { repeat?: boolean }): boolean
  /** The wheel, in canvas pixels. The topmost group that can scroll gets it. */
  scroll(pixels: number): boolean
  pointer: {
    move(x: number, y: number, touch?: boolean): void
    down(x: number, y: number, touch?: boolean): void
    up(x: number, y: number, touch?: boolean): void
    /** Right click. */
    inspect(x: number, y: number): void
    leave(): void
    cancel(): void
  }
}

export interface InputOptions {
  /** Everything touchable hangs below it. Pointer positions are in its parent's coordinates. */
  root: Container
  /** From canvas pixels to stage pixels and back. */
  toStage(x: number, y: number): { x: number; y: number }
  /** Where the canvas is on the page. */
  screen(): Box
  setCursor?(cursor: string): void
  report(error: unknown): void
}

/** Canvas pixels a finger may tremble before it drags. */
const dragDistance = 7
const longPress = 450

interface Entry extends Thing {
  readonly group: Group
  readonly options: ThingOptions
  readonly age: number
  set(change: Partial<ThingState>): void
}

interface Group extends InputGroup {
  readonly options: GroupOptions
}

export function createInput({ root, toStage, screen, setCursor, report }: InputOptions): Input {
  const groups: Group[] = []
  const entries = new Map<Container, Entry>()
  let current: Entry | undefined
  let byKey = false
  let inspecting = false
  let age = 0
  let mouse: { x: number; y: number } | undefined
  let held: { entry: Entry; x: number; y: number; ms: number; touch: boolean; dragging: boolean; spent: boolean } | undefined

  const guard = <T>(work: () => T): T | undefined => {
    try {
      return work()
    } catch (error) {
      report(error)
      return undefined
    }
  }

  function awakeGroups(): Group[] {
    const awake: Group[] = []
    for (const group of [...groups].reverse()) {
      if (!group.awake) continue
      awake.push(group)
      if (group.options.modal) break
    }
    return awake
  }

  function areas(): Map<Container, Area> {
    const awake = new Set(awakeGroups())
    return new Map([...entries].filter(([, entry]) => awake.has(entry.group)).map(([view, entry]) => [view, entry.options.area]))
  }

  function things(): Entry[] {
    const touchable = areas()
    const page = screen()
    return [...entries.values()]
      .filter((entry) => touchable.has(entry.view) && reachablePoint(root, touchable, entry.view, page))
      .sort((a, b) => (a.options.order ?? 0) - (b.options.order ?? 0) || a.age - b.age)
  }

  function at(x: number, y: number): Entry | undefined {
    const view = topmost(root, areas(), x, y)
    return view && entries.get(view)
  }

  function light(next: Entry | undefined): void {
    if (next === current) return
    const before = current
    current = next
    inspecting = false
    before?.set({ lit: false })
    next?.set({ lit: true })
    setCursor?.(next?.useful ? 'pointer' : 'default')
  }

  function send(command: Command): boolean {
    const awake = awakeGroups()
    let refused: Entry | undefined
    for (const group of awake) {
      for (const entry of entries.values()) {
        if (entry.group !== group || entry.command !== command) continue
        if (entry.enabled) {
          entry.press()
          return true
        }
        refused ??= entry
      }
      if (guard(() => group.options.command?.(command))) return true
    }
    if (refused) guard(() => refused.options.refuse?.())
    return false
  }

  /** What a press does when the thing has no `press` of its own: it goes straight to the scene. */
  function tellScene(entry: Entry): void {
    if (entry.command) guard(() => entry.group.options.command?.(entry.command as Command))
  }

  function createEntry(group: Group, view: Container, options: ThingOptions): Entry {
    const state: ThingState = { lit: false, down: false, enabled: options.enabled ?? true }
    let gone = false
    const entry: Entry = {
      name: options.name, age: age++, view, group, options, state,
      get command() { return options.command },
      useful: Boolean(options.command || options.press || options.drag),
      adjustable: Boolean(options.adjust),
      get enabled() { return state.enabled },
      set enabled(enabled) { entry.set({ enabled }) },
      set(change) {
        if (gone || Object.entries(change).every(([key, value]) => state[key as keyof ThingState] === value)) return
        Object.assign(state, change)
        guard(() => options.look?.(state))
      },
      press() {
        if (gone) return
        if (!state.enabled) guard(() => options.refuse?.())
        else if (options.press) guard(() => options.press?.())
        else tellScene(entry)
      },
      note: () => guard(() => options.note?.()),
      remove() {
        if (gone) return
        gone = true
        view.off('destroyed', entry.remove)
        forget(entry)
      },
    }
    view.once('destroyed', entry.remove)
    return entry
  }

  function forget(entry: Entry): void {
    const neighbour = entry === current && byKey ? neighbourOf(entry) : undefined
    entries.delete(entry.view)
    if (held?.entry === entry) held = undefined
    if (entry === current) light(neighbour)
  }

  /** A player on the keyboard who plays a card goes on at the next card, not at the start. */
  function neighbourOf(entry: Entry): Entry | undefined {
    const same = [...entries.values()].filter((other) => other.group === entry.group)
      .sort((a, b) => (a.options.order ?? 0) - (b.options.order ?? 0) || a.age - b.age)
    const place = same.indexOf(entry)
    return same[place + 1] ?? same[place - 1]
  }

  function go(move: Move): void {
    const all = things().filter(({ options }) => !options.pointerOnly)
    if (!all.length) return
    const place = current ? all.indexOf(current) : -1
    byKey = true
    if (move === 'next') return light(all[(place + 1) % all.length])
    if (move === 'previous') return light(all[place <= 0 ? all.length - 1 : place - 1])
    if (!current || place < 0) return light(all[0])
    const adjust = current.options.adjust
    if (adjust && current.enabled && (move === 'left' || move === 'right')) return void guard(() => adjust(move === 'left' ? -1 : 1))
    light(nearest(boxOf(current.view, current.options.area), move, all.filter((entry) => entry !== current)) ?? current)
  }

  function nearest(from: Box, move: Move, others: Entry[]): Entry | undefined {
    const horizontal = move === 'left' || move === 'right'
    const sign = move === 'left' || move === 'up' ? -1 : 1
    let best: Entry | undefined
    let least = Infinity
    for (const entry of others) {
      const box = boxOf(entry.view, entry.options.area)
      const dx = box.x + box.width / 2 - from.x - from.width / 2
      const dy = box.y + box.height / 2 - from.y - from.height / 2
      const along = sign * (horizontal ? dx : dy)
      const aside = Math.abs(horizontal ? dy : dx)
      if (along <= 1 || aside > along * 3) continue
      if (along + aside * 2 < least) {
        least = along + aside * 2
        best = entry
      }
    }
    return best
  }

  function inspect(entry: Entry | undefined): boolean {
    if (entry?.options.inspect) {
      light(entry)
      guard(() => entry.options.inspect?.())
      return true
    }
    if (!entry?.options.note) return false
    const same = entry === current && inspecting
    light(entry)
    inspecting = !same
    return true
  }

  function letGo(phase: 'end' | 'cancel', x: number, y: number): void {
    const { entry, dragging } = held ?? {}
    if (!held || !entry) return
    const { x: fromX, y: fromY } = held
    held = undefined
    entry.set({ down: false })
    if (dragging) drag(entry, phase, x, y, fromX, fromY)
  }

  function drag(entry: Entry, phase: Drag['phase'], x: number, y: number, fromX: number, fromY: number): void {
    const now = toStage(x, y)
    const from = toStage(fromX, fromY)
    const own = toLocal(entry.view, x, y) ?? { x: 0, y: 0 }
    guard(() => entry.options.drag?.({ phase, ...now, dx: now.x - from.x, dy: now.y - from.y, own }))
  }

  const input: Input = {
    get current() { return current },
    get byKey() { return byKey },
    get inspecting() { return inspecting },
    things, send,
    boxOf(thing) {
      const area = entries.get(thing.view)?.options.area
      if (!area) return { x: 0, y: 0, width: 0, height: 0 }
      const box = boxOf(thing.view, area)
      const from = toStage(box.x, box.y)
      const to = toStage(box.x + box.width, box.y + box.height)
      return { ...from, width: to.x - from.x, height: to.y - from.y }
    },
    group(options = {}) {
      let awake = true
      const group: Group = {
        options,
        get byKey() { return byKey },
        get awake() { return awake },
        set awake(value) {
          awake = value
          if (current && !awakeGroups().includes(current.group)) light(undefined)
          if (held && !awakeGroups().includes(held.entry.group)) letGo('cancel', held.x, held.y)
        },
        add(view, thing) {
          if ([...entries.values()].some((entry) => entry.group === group && entry.name === thing.name)) {
            report(new Error(`input: two things are called "${thing.name}"`))
          }
          entries.get(view)?.remove()
          const entry = createEntry(group, view, thing)
          entries.set(view, entry)
          guard(() => thing.look?.(entry.state))
          return entry
        },
        remove() {
          group.awake = false
          for (const entry of [...entries.values()]) if (entry.group === group) entry.remove()
          groups.splice(groups.indexOf(group), 1)
        },
      }
      groups.push(group)
      if (options.modal) {
        light(undefined)
        if (held) letGo('cancel', held.x, held.y)
      }
      return group
    },
    rects() {
      const touchable = areas()
      const page = screen()
      return things().flatMap((entry) => {
        const point = reachablePoint(root, touchable, entry.view, page)
        if (!point) return []
        const box = boxOf(entry.view, entry.options.area)
        return [{
          name: entry.name, x: box.x + page.x, y: box.y + page.y, width: box.width, height: box.height,
          at: { x: point.x + page.x, y: point.y + page.y },
          enabled: entry.enabled, lit: entry.state.lit, ...(entry.command && { command: entry.command }),
        }]
      })
    },
    tick(ms) {
      if (mouse && !held && !byKey) light(at(mouse.x, mouse.y))
      if (!held?.touch || held.dragging || held.spent) return
      held.ms += ms
      if (held.ms < longPress || !(held.entry.options.note ?? held.entry.options.inspect)) return
      held.spent = true
      held.entry.set({ down: false })
      inspect(held.entry)
    },
    key(press) {
      const { move, commands } = readKey(press)
      if (move) {
        go(move)
        return true
      }
      if (press.repeat) return commands.length > 0
      const chosen = byKey ? current : undefined
      if (press.key === 'Enter' && chosen?.useful) {
        chosen.press()
        return true
      }
      for (const command of commands) {
        if (command === 'inspect' && inspect(current)) return true
        if (send(command)) return true
      }
      if (press.key === ' ' && chosen) chosen.press()
      return commands.length > 0
    },
    scroll(pixels) {
      const group = awakeGroups().find(({ options }) => options.scroll)
      if (!group) return false
      byKey = false
      guard(() => group.options.scroll?.(toStage(0, pixels).y - toStage(0, 0).y))
      return true
    },
    pointer: {
      move(x, y, touch = false) {
        byKey = false
        mouse = touch ? undefined : { x, y }
        if (held) {
          const far = Math.hypot(x - held.x, y - held.y) > dragDistance
          const { entry } = held
          if (!held.dragging && far && entry.options.drag && entry.enabled) {
            held.dragging = true
            drag(entry, 'start', x, y, held.x, held.y)
          }
          if (held?.dragging) drag(entry, 'move', x, y, held.x, held.y)
          else if (held) entry.set({ down: !held.spent && at(x, y) === entry })
          return
        }
        if (!touch) light(at(x, y))
      },
      down(x, y, touch = false) {
        byKey = false
        if (held) letGo('cancel', x, y)
        const entry = at(x, y)
        light(entry)
        if (!entry) return
        held = { entry, x, y, ms: 0, touch, dragging: false, spent: false }
        entry.set({ down: true })
        if (!entry.options.grab || !entry.enabled) return
        held.dragging = true
        drag(entry, 'start', x, y, x, y)
      },
      up(x, y, touch = false) {
        if (!held) return
        const { entry, dragging, spent } = held
        letGo('end', x, y)
        if (!dragging && !spent && at(x, y) === entry) entry.press()
        if (!spent) light(touch ? undefined : at(x, y))
      },
      inspect(x, y) {
        byKey = false
        inspect(at(x, y))
      },
      leave() {
        mouse = undefined
        if (!held && !byKey) light(undefined)
      },
      cancel() {
        if (held) letGo('cancel', held.x, held.y)
      },
    },
  }
  return input
}
