import { createRandom, type Random } from './random.ts'

/** One frame in milliseconds. `real` is time on the player's wall; `game` is what is left after speed and hit stop. */
export interface Frame {
  readonly real: number
  readonly game: number
}

export interface Clock {
  /** Game time in milliseconds. */
  readonly now: number
  readonly isManual: boolean
  readonly paused: boolean
  /** 1, 2 or 4 for the player; tools may use more. */
  speed: number
  /** Cosmetic random numbers. They repeat after `manual()`. */
  readonly random: Random
  /** Called every frame, in the order of registration, before the picture is drawn. Returns the way out. */
  onFrame(listener: (frame: Frame) => void): () => void
  /** Tells the audio when time stops and goes on. */
  onPause(listener: (paused: boolean) => void): () => void
  /** Stops live time for a reason (`hidden`, `context`). It goes on when every reason is gone. */
  pause(reason: string): void
  resume(reason: string): void
  /** Hit stop: game time stands still for this long, real time goes on. */
  hold(ms: number): void
  /** Takes time into our own hands: now = 0, random numbers from `seed`, nothing moves until `step`. */
  manual(seed?: number): void
  live(): void
  /** Manual only. Exactly one frame of `ms` real milliseconds and one picture. Resolves when the picture is drawn. */
  step(ms?: number): Promise<void>
  /** Live only, called by the stage with the time stamp of the browser's animation frame. */
  frame(stamp: number): void
}

interface ClockOptions {
  render(): void
  /** What happens to an error in a listener. The other listeners still run. */
  report?(error: unknown): void
  seed?: number
}

/** A slow machine shows slow motion instead of jumps. */
const longestFrame = 50

export function createClock({ render, report = rethrow, seed = 1 }: ClockOptions): Clock {
  const listeners = new Set<(frame: Frame) => void>()
  const pauseListeners = new Set<(paused: boolean) => void>()
  const reasons = new Set<string>()
  let random = createRandom(seed)
  let now = 0
  let held = 0
  let isManual = false
  let lastStamp: number | undefined
  let queue = Promise.resolve()

  function tick(real: number): void {
    const free = Math.max(0, real - held)
    held = Math.max(0, held - real)
    const frame = { real, game: free * clock.speed }
    now += frame.game
    for (const listener of listeners) {
      try {
        listener(frame)
      } catch (error) {
        report(error)
      }
    }
  }

  function changeReasons(change: () => void): void {
    const before = reasons.size > 0
    change()
    const after = reasons.size > 0
    lastStamp = undefined
    if (before !== after) for (const listener of pauseListeners) listener(after)
  }

  const clock: Clock = {
    speed: 1,
    get now() { return now },
    get isManual() { return isManual },
    get paused() { return reasons.size > 0 },
    random: () => random(),
    onFrame: (listener) => subscribe(listeners, listener),
    onPause: (listener) => subscribe(pauseListeners, listener),
    pause: (reason) => changeReasons(() => reasons.add(reason)),
    resume: (reason) => changeReasons(() => reasons.delete(reason)),
    hold(ms) { held = Math.max(held, ms) },
    manual(newSeed = seed) {
      isManual = true
      random = createRandom(newSeed)
      now = 0
      held = 0
    },
    live() {
      isManual = false
      lastStamp = undefined
    },
    step(ms = 1000 / 60) {
      if (!isManual) return Promise.reject(new Error('clock: call manual() before step()'))
      // Steps wait for each other. Everything that was started before runs first, and code that awaited a motion
      // runs before the picture is drawn: the same steps give the same pictures, however the caller spaces them.
      const done = queue.then(async () => {
        await settled()
        tick(ms)
        await settled()
        render()
      })
      queue = done.catch(() => undefined)
      return done
    },
    frame(stamp) {
      if (isManual || reasons.size > 0) return
      const real = lastStamp === undefined ? 0 : Math.min(longestFrame, Math.max(0, stamp - lastStamp))
      lastStamp = stamp
      tick(real)
      render()
    },
  }
  return clock
}

function rethrow(error: unknown): never {
  throw error
}

function subscribe<T>(set: Set<T>, listener: T): () => void {
  set.add(listener)
  return () => void set.delete(listener)
}

/** Resolves after every promise that can go on has gone on. A message is a new task, so all microtasks come first. */
function settled(): Promise<void> {
  return new Promise((resolve) => {
    const { port1, port2 } = new MessageChannel()
    port1.onmessage = () => {
      port1.close()
      resolve()
    }
    port2.postMessage(0)
  })
}
