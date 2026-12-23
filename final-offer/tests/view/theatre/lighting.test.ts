import { describe, expect, it } from 'vitest'
import { lamps, type Lamp } from '../../../src/art/palette.ts'
import type { Settings } from '../../../src/view/engine/index.ts'
import { createLighting } from '../../../src/view/theatre/lighting.ts'
import { rig } from '../helpers.ts'

const settings = (more: Partial<Settings> = {}): Settings => ({ calm: false, noFlash: false, ...more }) as Settings

function light(more?: Partial<Settings>) {
  const { clock, motions } = rig()
  const lighting = createLighting(motions, settings(more))
  clock.onFrame(({ game }) => lighting.update(game, 1))
  return { lighting, motions, run: async (ms: number) => { for (let t = 0; t < ms; t += 20) await clock.step(20) } }
}

describe('the lamp', () => {
  it('has a picture for every day', async () => {
    const { lighting, run } = light()
    for (const day of Object.keys(lamps) as Lamp[]) {
      lighting.setDay(day)
      await run(1300)
      expect(lighting.day).toBe(day)
      expect(lighting.look.lamp.strength).toBeGreaterThan(0.9)
      expect(Math.abs(lighting.look.lamp.x - 610)).toBeLessThan(10)
    }
  })

  it('leaves only the door at the last call, and comes back', async () => {
    const { lighting, run } = light()
    lighting.setMood('lastcall', 800)
    await run(900)
    expect(lighting.look.lamp.strength).toBeLessThan(0.3)
    expect(lighting.look.street.strength).toBeGreaterThan(0.9)
    lighting.setMood('full', 400)
    await run(500)
    expect(lighting.look.lamp.strength).toBeGreaterThan(0.9)
  })

  it('flares and calms down; less for those who asked for no flashes', async () => {
    const [bold, soft] = [light(), light({ noFlash: true })]
    for (const { lighting, run } of [bold, soft]) {
      lighting.flare(1)
      await run(20)
    }
    expect(bold.lighting.look.lamp.strength).toBeGreaterThan(1.4)
    expect(soft.lighting.look.lamp.strength).toBeLessThan(1.25)
    await bold.run(1600)
    expect(bold.lighting.look.lamp.strength).toBeLessThan(1.15)
  })

  it('sends no wave through the cloth for those who want it calm', () => {
    const { lighting } = light({ calm: true })
    lighting.wave({ x: 100, y: 100 }, 1)
    expect(lighting.look.ring.strength).toBe(0)
  })
})
