import { describe, expect, it, vi } from 'vitest'
import { figures } from '../../../src/art/cast.ts'
import { createRandom } from '../../../src/view/engine/random.ts'
import { createPuppet } from '../../../src/view/puppet.ts'
import { failures, rig } from '../helpers.ts'
import { hides } from './stand-ins.ts'

vi.mock('../../../src/view/engine/text.ts', async () => ({ Label: (await import('./stand-ins.ts')).Label, Counter: class {} }))
vi.mock('../../../src/view/theatre/focus.ts', async () => ({ FocusFilter: (await import('./stand-ins.ts')).FocusFilter }))

function onStage(facing: 1 | -1 = -1) {
  const { clock, motions } = rig()
  const puppet = createPuppet({ figure: figures.looker!, hides, motion: motions, random: createRandom(3), x: 700, y: 400, size: 0.86, facing })
  clock.onFrame(({ game }) => puppet.update(game, { lamp: { x: 610, y: 205 }, view: { scale: 1, sharpness: 1 } }))
  return { puppet, motions, run: async (ms: number) => { for (let t = 0; t < ms; t += 20) await clock.step(20) } }
}

describe('a puppet', () => {
  it('hops to where it was sent, with feet that come down on the way', async () => {
    const { puppet, run } = onStage()
    puppet.hopTo(300, 700)
    await run(1000)
    expect(puppet.x).toBeCloseTo(300, 0)
    expect(puppet.landings).toBeGreaterThan(2)
    expect(failures).toEqual([])
  })

  it('is there at once when it is hurried, and can go on from there', async () => {
    const { puppet, motions, run } = onStage()
    puppet.hopTo(300, 700)
    await run(100)
    motions.hurry()
    expect(puppet.x).toBeCloseTo(300, 0)
    puppet.hopTo(500, 300)
    await run(500)
    expect(puppet.x).toBeCloseTo(500, 0)
  })

  it('stays on its spot while it turns round', async () => {
    const { puppet, run } = onStage()
    puppet.hopTo(500, 300)
    await run(500)
    puppet.turn(1)
    await run(400)
    expect(puppet.facing).toBe(1)
    expect(puppet.x).toBeCloseTo(500, 0)
    expect(puppet.view.scale.x).toBeGreaterThan(0)
  })

  it('shows its hand on the side it is looking to', async () => {
    const left = onStage(-1), right = onStage(1)
    await left.run(600)
    await right.run(600)
    expect(left.puppet.at('handA').x).toBeLessThan(700)
    expect(right.puppet.at('handA').x).toBeGreaterThan(700)
  })

  it('is larger and further from the lamp when it is out of focus', async () => {
    const { puppet, run } = onStage()
    puppet.presence = 0
    await run(20)
    expect(puppet.view.scale.y).toBeGreaterThan(1.4)
    expect(puppet.view.x).toBeGreaterThan(700)
    puppet.focus(1)
    await run(500)
    expect(puppet.view.x).toBeCloseTo(700, 0)
  })
})
