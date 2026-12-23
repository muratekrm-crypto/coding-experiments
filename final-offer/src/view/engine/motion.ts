import { easings, type Easing } from './easing.ts'
import { rest, stepSpring, type SpringOptions, type SpringState } from './spring.ts'

/** Something that takes time. Await it, put it into a sequence, or let it run. */
export interface Motion extends PromiseLike<void> {
  readonly running: boolean
  /** Jumps to the end now. Every step of a sequence or script still happens, in order. */
  hurry(): void
  /** Stops here. Whoever waited goes on. */
  cancel(): void
}

export interface Spring {
  readonly value: number
  readonly velocity: number
  target: number
  /** Adds speed, in units per second. */
  kick(speed: number): void
  /** Jumps to the target and is still. */
  settle(): void
  /** A motion that ends when the spring is still; hurrying it settles the spring. */
  rest(): Motion
  remove(): void
}

type Step = () => Motion | void
type Numbers<T> = { [K in keyof T as T[K] extends number ? K : never]?: number }

/** A set of motions that live, hurry and die together. Every scene has one; `cancel()` ends it for good. */
export interface Motions {
  /** Moves numbers of `target` to new values. A newer `to` on the same number takes over from an older one. */
  to<T extends object>(target: T, values: Numbers<T>, ms: number, easing?: Easing): Motion
  /** Calls `apply` with 0 to 1, shaped by the easing. */
  tween(ms: number, apply: (t: number) => void, easing?: Easing): Motion
  wait(ms: number): Motion
  spring(options?: SpringOptions): Spring
  /** One after the other. Left-over time is carried on, so the frame rate does not change the length. */
  sequence(...steps: Step[]): Motion
  parallel(...parts: (Motion | Step)[]): Motion
  /** An async function with motions of its own. After `hurry()` everything it still starts ends at once. */
  script(play: (motions: Motions) => Promise<void>): Motion
  /** Called every frame with milliseconds, for things that never end. Returns the way out. */
  each(update: (dt: number) => void): () => void
  /** Time factor for this set and everything in it. */
  rate: number
  /** Something that ends is still running. Springs that swing and `each` do not count. */
  readonly busy: boolean
  idle(): Promise<void>
  hurry(): void
  /** Ends the set. Code that awaits one of its motions never goes on, so it cannot touch things that are gone. */
  cancel(): void
}

export interface MotionsRoot extends Motions {
  tick(ms: number): void
}

interface Task extends Motion {
  /** The set it belongs to; times of different sets cannot be compared. */
  readonly home: object
  advance(time: number): void
  end(time: number): void
  /** Dies without a word to those who wait. */
  drop(): void
  onEnd(listener: (time: number) => void): void
}

interface TaskParts {
  advance?(time: number): void
  hurry?(): void
  cancel?(): void
}

interface MotionSet extends MotionsRoot {
  /** From now on everything ends the moment it starts. */
  rush(): void
  /** Nothing in it moves any more. */
  readonly empty: boolean
}

/** `lost`: a script stopped half way, so what it was doing will not be finished. */
type Report = (error: unknown, lost: boolean) => void

/** More motions than this without a tick can only be a script that loops without waiting. */
const endless = 5000

/** Which motion moves which number, over all sets. */
const owners = new WeakMap<object, Map<string, object>>()

export function createMotions(report: Report): MotionsRoot {
  return createSet(report, () => undefined)
}

function createSet(report: Report, onIdle: () => void): MotionSet {
  const home = {}
  const tasks = new Set<Task>()
  const springs = new Set<{ step(seconds: number): void; readonly still: boolean }>()
  const updates = new Set<(dt: number) => void>()
  const children = new Set<{ set: MotionSet; over: boolean }>()
  let idlers: (() => void)[] = []
  let time = 0
  /** When a motion starts in the middle of a frame, because the one before it ended there. */
  let startTime: number | undefined
  let rushing = false
  let dead = false
  let burst = 0

  function attempt(work: () => void, failed?: () => void): void {
    try {
      work()
    } catch (error) {
      report(error, false)
      failed?.()
    }
  }

  function checkIdle(): void {
    if (set.busy) return
    const waiting = idlers
    idlers = []
    for (const resolve of waiting) resolve()
    onIdle()
  }

  function createTask(parts: TaskParts): Task {
    if (!dead && ++burst > endless) throw new Error('motion: something starts motions for ever without waiting')
    const listeners: ((time: number) => void)[] = []
    let running = !dead
    let endedAt = time
    const self: Task = {
      home,
      get running() { return running },
      advance(now) {
        if (running) attempt(() => parts.advance?.(now), () => self.end(now))
      },
      hurry() {
        if (running) attempt(() => parts.hurry?.(), () => self.end(time))
      },
      cancel() {
        if (!running) return
        parts.cancel?.()
        self.end(time)
      },
      end(at) {
        if (!running) return
        running = false
        endedAt = at
        tasks.delete(self)
        for (const listener of listeners) attempt(() => listener(at))
        checkIdle()
      },
      drop() { running = false },
      onEnd(listener) {
        if (running) listeners.push(listener)
        else if (!dead) listener(endedAt)
      },
      then: (onDone, onError) => new Promise<void>((resolve) => self.onEnd(() => resolve())).then(onDone, onError),
    }
    if (running) tasks.add(self)
    return self
  }

  /** The last line of everything that makes a task. */
  function begin(task: Task): Task {
    if (rushing) task.hurry()
    return task
  }

  function tween(ms: number, apply: (t: number) => void, easing: Easing = 'out'): Task {
    const from = startTime ?? time
    const ease = easings[easing]
    const self = createTask({
      advance(now) {
        const t = ms > 0 ? Math.min(1, (now - from) / ms) : 1
        apply(t === 1 ? 1 : ease(t))
        if (t === 1) self.end(from + Math.max(0, ms))
      },
      hurry() {
        apply(1)
        self.end(time)
      },
    })
    if (ms <= 0) self.advance(time)
    return begin(self)
  }

  function to<T extends object>(target: T, values: Numbers<T>, ms: number, easing?: Easing): Task {
    const claims = owners.get(target) ?? new Map<string, object>()
    owners.set(target, claims)
    const owner = {}
    const bag = target as Record<string, number>
    const moves = Object.entries(values as Record<string, number>).map(([key, goal]) => {
      const start = bag[key]
      if (typeof start !== 'number') throw new Error(`motion: "${key}" is not a number`)
      return { key, start, goal }
    })
    if (!dead) for (const { key } of moves) claims.set(key, owner)
    return tween(ms, (t) => {
      for (const { key, start, goal } of moves) {
        if (claims.get(key) !== owner) continue
        bag[key] = t === 1 ? goal : start + (goal - start) * t
        if (t === 1) claims.delete(key)
      }
    }, easing)
  }

  function sequence(...steps: Step[]): Task {
    let current: Task | undefined
    let hurried = false
    let next = 0
    const self = createTask({
      hurry() {
        hurried = true
        current?.hurry()
      },
      cancel() {
        next = steps.length
        current?.cancel()
      },
    })
    const go = (at: number): void => {
      if (!self.running) return
      const step = steps[next++]
      if (!step) return self.end(at)
      current = undefined
      attempt(() => { current = startAt(at, step) })
      if (!current) return go(at)
      const task: Task = current
      if (hurried) task.hurry()
      task.onEnd((end) => go(task.home === home ? end : time))
    }
    begin(self)
    go(startTime ?? time)
    return self
  }

  function startAt(at: number, step: Step): Task | undefined {
    const before = startTime
    startTime = at
    try {
      return step() as Task | undefined
    } finally {
      startTime = before
    }
  }

  function parallel(...parts: (Motion | Step)[]): Task {
    const running = parts.map((part) => (typeof part === 'function' ? part() : part) as Task | undefined).filter((part) => part !== undefined)
    let left = running.length
    let latest = startTime ?? time
    const self = createTask({
      hurry: () => running.forEach((part) => part.hurry()),
      cancel: () => running.forEach((part) => part.cancel()),
    })
    if (!left) self.end(latest)
    for (const part of running) {
      part.onEnd((at) => {
        latest = Math.max(latest, part.home === home ? at : time)
        if (--left === 0) self.end(latest)
      })
    }
    return begin(self)
  }

  function script(play: (motions: Motions) => Promise<void>): Task {
    const child = { set: createSet(report, checkIdle), over: false }
    const self = createTask({ hurry: child.set.rush, cancel: child.set.cancel })
    if (dead) return self
    children.add(child)
    begin(self)
    const run = async () => play(child.set)
    void run().catch((error: unknown) => {
      report(error, true)
      child.set.cancel()
    }).then(() => {
      child.over = true
      self.end(time)
    })
    return self
  }

  function spring(options: SpringOptions = {}): Spring {
    const { stiffness = 170, damping = 14, value = 0, target = value, precision = 0.001, apply } = options
    const state: SpringState = { value, velocity: 0, target, still: value === target }
    const body = {
      get still() { return state.still },
      step(seconds: number) {
        if (state.still) return
        stepSpring(state, stiffness, damping, precision, seconds)
        attempt(() => apply?.(state.value), () => springs.delete(body))
      },
    }
    const settle = (): void => {
      if (state.still) return
      rest(state)
      apply?.(state.value)
    }
    if (!dead) {
      springs.add(body)
      apply?.(value)
    }
    return {
      get value() { return state.value },
      get velocity() { return state.velocity },
      get target() { return state.target },
      set target(goal) {
        if (goal === state.target) return
        state.target = goal
        state.still = false
      },
      kick(speed) {
        state.velocity += speed
        state.still = false
      },
      settle,
      rest() {
        const self = createTask({
          advance(now) { if (state.still || !springs.has(body)) self.end(now) },
          hurry() {
            settle()
            self.end(time)
          },
        })
        return begin(self)
      },
      remove: () => void springs.delete(body),
    }
  }

  const set: MotionSet = {
    rate: 1,
    to, tween, sequence, parallel, script, spring,
    wait: (ms) => tween(ms, () => undefined),
    each(update) {
      if (!dead) updates.add(update)
      return () => void updates.delete(update)
    },
    get busy() { return tasks.size > 0 || [...children].some((child) => child.set.busy) },
    get empty() {
      return !tasks.size && !updates.size && [...springs].every((body) => body.still) && [...children].every((child) => child.over && child.set.empty)
    },
    idle: () => new Promise((resolve) => (set.busy ? void idlers.push(resolve) : resolve())),
    hurry() {
      burst = 0
      for (const task of tasks) task.hurry()
      for (const child of children) child.set.rush()
    },
    rush() {
      rushing = true
      set.hurry()
    },
    cancel() {
      dead = true
      for (const task of tasks) task.drop()
      for (const child of children) child.set.cancel()
      for (const all of [tasks, springs, updates, children]) all.clear()
      checkIdle()
    },
    tick(ms) {
      burst = 0
      const dt = ms * set.rate
      time += dt
      for (const task of tasks) task.advance(time)
      for (const body of springs) body.step(dt / 1000)
      for (const update of updates) attempt(() => update(dt), () => updates.delete(update))
      for (const child of children) {
        child.set.tick(dt)
        if (child.over && child.set.empty) children.delete(child)
      }
    },
  }
  return set
}
