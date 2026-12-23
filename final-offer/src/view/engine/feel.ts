import { Graphics } from 'pixi.js'
import type { Clock } from './clock.ts'
import type { Settings } from './settings.ts'
import { colours } from './skin.ts'
import { stageHeight, stageWidth, type Stage } from './stage.ts'

/** Blows that the whole theatre feels. Strength goes from 0 to 1. */
export interface Feel {
  /** The stage trembles for up to half a second. Not in calm mode. */
  shake(strength: number): void
  /** The lamp flares. Not when flashes are switched off. */
  flash(strength: number, colour?: string): void
  /** Game time stands still for a moment, 40 to 120 ms. Not in calm mode. */
  hitStop(ms: number): void
}

const shakeTime = 480
const flashTime = 260

export function createFeel(stage: Stage, clock: Clock, settings: Settings): Feel & { tick(ms: number): void } {
  const { world } = stage
  const light = new Graphics({ visible: false })
  stage.overlay.addChildAt(light, 0)
  let tremor = 0
  let time = 0
  let phase = 0
  let flare = 0

  return {
    shake(strength) {
      if (settings.calm || strength <= tremor) return
      if (!tremor) {
        time = 0
        phase = clock.random() * 100
      }
      tremor = Math.min(1, strength)
    },
    flash(strength, colour = colours.lamp) {
      if (settings.noFlash) return
      const { x, y, width, height } = stage.view.visible
      light.clear().rect(x, y, width, height).fill(colour)
      flare = Math.max(flare, Math.min(1, strength))
    },
    hitStop(ms) {
      if (!settings.calm) clock.hold(Math.min(ms, 150))
    },
    tick(ms) {
      time += ms / 1000
      const force = tremor * tremor
      const wave = (speed: number, shift: number): number => Math.sin(time * speed + phase + shift) * 0.65 + Math.sin(time * speed * 1.71 + phase * 2 + shift) * 0.35
      world.position.set(stageWidth / 2 + force * 13 * wave(71, 0), stageHeight / 2 + force * 10 * wave(83, 2))
      world.rotation = force * 0.011 * wave(59, 4)
      tremor = Math.max(0, tremor - ms / shakeTime)

      light.visible = flare > 0
      light.alpha = flare * flare * 0.8
      flare = Math.max(0, flare - ms / flashTime)
    },
  }
}
