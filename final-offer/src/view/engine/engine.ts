import { createClock, type Clock } from './clock.ts'
import { createErrors, writeOnPage, type Errors } from './errors.ts'
import { createFeel, type Feel } from './feel.ts'
import { createInput, type Input } from './input.ts'
import { listen } from './listen.ts'
import { createMotions } from './motion.ts'
import { createOverlay } from './overlay.ts'
import { createScenes, type Scenes } from './scenes.ts'
import { defaultSettings, type Settings } from './settings.ts'
import { createStage, driveClock, type Stage } from './stage.ts'
import { loadFonts } from './text.ts'

export interface Engine {
  readonly stage: Stage
  readonly clock: Clock
  readonly input: Input
  readonly scenes: Scenes
  readonly feel: Feel
  /** Change its fields at any time. */
  readonly settings: Settings
  readonly errors: Errors
  /** Something with an end is still moving: a motion in game time or a change of scene. */
  readonly busy: boolean
  /** Resolves when nothing with an end is moving. A manual clock is stepped until then. */
  idle(): Promise<void>
}

export interface EngineOptions {
  /** Filled completely and watched for changes of size. */
  parent?: HTMLElement
  /** Starts with a clock that only moves by `clock.step()`. */
  manual?: boolean
}

/** Resolves with an empty stage. Add scenes, then `engine.scenes.go(name)`. */
export async function createEngine({ parent = document.body, manual = false }: EngineOptions = {}): Promise<Engine> {
  const errors = createErrors()
  window.addEventListener('error', (event) => errors.report(event.error ?? event.message, 'window'))
  window.addEventListener('unhandledrejection', (event) => errors.report(event.reason, 'promise'))

  await loadFonts()
  const stage = await createStage(parent).catch((error: unknown) => {
    writeOnPage(parent, 'This browser cannot draw the theatre. It needs WebGL, which may be switched off in its settings.')
    throw error
  })
  const settings = defaultSettings()
  const draw = (): void => {
    try {
      stage.render()
    } catch (error) {
      scenes.collapse(error)
    }
  }
  const clock = createClock({ render: draw, report: (error) => errors.report(error, 'frame') })
  if (manual) clock.manual()

  const input = createInput({
    root: stage.root, toStage: stage.toStage, screen: stage.screen,
    setCursor: (cursor) => { stage.canvas.style.cursor = cursor },
    report: (error) => errors.report(error, 'input'),
  })
  const feel = createFeel(stage, clock, settings)
  const scenes = createScenes({ stage, input, clock, feel, settings, errors })
  const hands = createMotions((error) => errors.report(error, 'overlay'))
  const overlay = createOverlay(stage.overlay, input, hands, settings)

  clock.onFrame((frame) => {
    input.tick(frame.real)
    scenes.tick(frame)
    feel.tick(frame.real)
    hands.tick(frame.real)
    overlay.tick(frame.real)
  })
  listen(input, stage)
  driveClock(clock, stage)

  async function idle(): Promise<void> {
    while (scenes.busy) await (clock.isManual ? clock.step() : new Promise(requestAnimationFrame))
  }

  return { stage, clock, input, scenes, feel, settings, errors, idle, get busy() { return scenes.busy } }
}
