import { act, clone, legal, newWeek, type Action, type GameEvent, type RunState, type WeekSetup } from '../core/index.ts'
import type { Game, Hud, Told, Turn } from '../view/game.ts'
import type { Drawer } from './document.ts'
import type { SavedRun } from './savedrun.ts'
import { listen as speak, newVoice, type VoiceMemory } from './voice.ts'

export type Listener = (turn: Turn) => void

/** The game as the app sees it: it also starts, loads and saves runs. */
export interface Controller extends Game {
  readonly setup: WeekSetup
  readonly actions: readonly Action[]
  start(setup: WeekSetup): void
  load(saved: SavedRun): void
  /** For teaching and the profile: hears every turn, before the scenes do. */
  listen(listener: Listener): () => void
  /** Nothing is left to play in any scene. */
  readonly idle: boolean
  readonly huds: readonly Hud[]
  /** Scenes jump to the end of everything at once. */
  skip: boolean
}

export interface GameOptions {
  drawer: Pick<Drawer<SavedRun>, 'write'>
  setupFor(seed: number): WeekSetup
  /** A listener or a scene that breaks must not take the run with it. */
  report(error: unknown, where: string): void
}

export function createGame(first: SavedRun | WeekSetup, { drawer, setupFor, report }: GameOptions): Controller {
  const huds = new Set<Hud>()
  const listeners = new Set<Listener>()
  const waiting: Turn[] = []
  let telling = false
  let setup: WeekSetup
  let actions: Action[]
  let run: RunState
  let told: Told[]
  let voice: VoiceMemory

  function put(saved: SavedRun): void {
    ({ setup, state: run } = saved)
    actions = [...saved.actions]
    const past = retell(saved)
    told = past.told
    voice = past.voice
  }

  function lay(saved: SavedRun): void {
    put(saved)
    waiting.length = 0
    save()
    for (const hud of huds) guard(() => show(hud), 'show')
  }

  /** What is said about it. A line that cannot be found is no reason to stop. */
  function answer(events: readonly GameEvent[]): Told['said'] {
    let said: Told['said'] = []
    guard(() => { ({ said, memory: voice } = speak(events, run, voice, run.week?.memory[run.haggle?.cust ?? ''])) }, 'voice')
    return said
  }

  const save = (): void => guard(() => drawer.write({ setup, actions, state: run }), 'save')
  const show = (hud: Hud): void => {
    hud.hurry()
    hud.show(run)
  }

  function guard(work: () => void, where: string): void {
    try {
      work()
    } catch (error) {
      report(error, `game: ${where}`)
    }
  }

  /** Whoever hears of a turn may act at once; that turn is told when everybody has heard this one. */
  function tell(turn: Turn): void {
    waiting.push(turn)
    if (telling) return
    telling = true
    for (let next = waiting.shift(); next; next = waiting.shift()) {
      const now = next
      // A listener may lay another run on the table. Then this turn is no news any more.
      const past = told
      for (const listener of listeners) guard(() => listener(now), 'listener')
      for (const hud of huds) {
        if (told !== past) break
        guard(() => {
          hud.hurry()
          hud.play(now)
          if (game.skip) hud.hurry()
        }, 'scene')
      }
    }
    telling = false
  }

  const game: Controller = {
    skip: false,
    get run() { return run },
    get setup() { return setup },
    get actions() { return actions },
    get idle() { return [...huds].every((hud) => hud.idle) },
    get huds() { return [...huds] },
    legal: () => legal(run),
    told: () => told,
    dispatch(action) {
      const before = run
      // On a copy: if a rule breaks half way, the table is as it was.
      const after = clone(run)
      const events: GameEvent[] = []
      try {
        act(after, action, (event) => void events.push(event))
      } catch (error) {
        if (isIllegal(error)) return false
        throw error
      }
      run = after
      actions.push(action)
      const said = answer(events)
      const turn: Turn = { n: actions.length, action, events, said, before, after }
      told.push({ n: turn.n, action, events, said })
      save()
      tell(turn)
      return true
    },
    again: (seed = newSeed()) => game.start(setupFor(seed)),
    start: (wanted) => lay(fresh(wanted)),
    load: lay,
    listen(listener) {
      listeners.add(listener)
      return () => void listeners.delete(listener)
    },
    attach(hud) {
      huds.add(hud)
      show(hud)
      return () => void huds.delete(hud)
    },
  }
  put('state' in first ? first : fresh(first))
  save()
  return game
}

export const fresh = (setup: WeekSetup): SavedRun => ({ setup, actions: [], state: newWeek(setup) })

/** Short enough to be told to a friend. */
export const newSeed = (): number => Math.floor(Math.random() * 1e6)

const isIllegal = (error: unknown): boolean => error instanceof Error && error.message.startsWith('illegal:')

/**
 * What happened before, from playing it again. When the rules have changed since then, the old actions lead somewhere else:
 * the run goes on from where it stands, only its past is gone.
 */
export function retell({ setup, actions, state }: SavedRun): { told: Told[]; voice: VoiceMemory } {
  const nothing = { told: [], voice: newVoice(setup.seed) }
  try {
    const run = newWeek(setup)
    let { voice } = nothing
    const told = actions.map((action, i): Told => {
      const events: GameEvent[] = []
      act(run, action, (event) => void events.push(event))
      const { said, memory } = speak(events, run, voice, setup.memory?.[run.haggle?.cust ?? ''])
      voice = memory
      return { n: i + 1, action, events, said }
    })
    return JSON.stringify(run) === JSON.stringify(state) ? { told, voice } : nothing
  } catch {
    return nothing
  }
}
