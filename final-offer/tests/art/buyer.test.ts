import { describe, expect, it } from 'vitest'
import { sheets } from '../../src/art/art.ts'
import { dawn, figures, stances } from '../../src/art/figures/buyer.ts'
import { createRig, piecesOf } from '../../src/art/rig.ts'

const [buyer, lit] = figures as [(typeof figures)[0], (typeof figures)[0]]
const run = (rig: ReturnType<typeof createRig>, seconds: number) => { for (let i = 0; i < seconds * 60; i++) rig.step(1 / 60) }

describe('the Buyer', () => {
  it('reaches as far as the scene says, and the hand goes along', () => {
    const rig = createRig(buyer)
    rig.strike(stances.offer)
    const reach = [100, 400, 5 * 144].map((length) => {
      rig.stretch('long', length)
      rig.settle()
      const [, , , , x, y] = rig.find('handL'), [, , , , x0, y0] = rig.find('long1')
      return Math.hypot(x - x0, y - y0)
    })
    expect(reach[0]).toBeGreaterThan(90)
    expect(reach[2]).toBeGreaterThan(690)
    rig.stretch('long', null)
    expect(() => rig.stretch('body', 10)).toThrow('nothing to stretch')
  })

  it('glides: arrives without a hop or a footfall', () => {
    const rig = createRig(buyer)
    rig.settle()
    const height = rig.find('body')[5]
    rig.travel(-300, 1.5)
    let most = 0
    for (let i = 0; i < 120; i++) { rig.step(1 / 60); most = Math.max(most, Math.abs(rig.find('body')[5] - height)) }
    expect(rig.x).toBeCloseTo(-300)
    expect(rig.landings).toBe(0)
    expect(most).toBeLessThan(4)
  })

  it('has the same joints with light and without, so that one can take the place of the other', () => {
    expect(lit.parts.map((part) => part.id)).toEqual(buyer.parts.map((part) => part.id))
    expect([buyer.unlit, lit.unlit]).toEqual([true, undefined])
  })

  it('sits where the stool is, and stays there with a glass in both hands', () => {
    const rig = createRig(buyer)
    rig.kick('sit')
    run(rig, 3.9)
    const seat = rig.find('skirt')
    rig.strike(stances.tea)
    rig.settle()
    expect(rig.find('skirt')[4]).toBeCloseTo(seat[4], 0)
    expect(rig.shown.find(({ part }) => part.id === 'glass')?.piece).toBe('tea')
  })
})

describe('the light', () => {
  const waves = buyer.parts.flatMap((part) => (part.art ? Object.values(piecesOf(part)) : [])).flatMap((art) => sheets(art)).flatMap((sheet) => sheet.dawn ?? [])

  it('begins with one star and has gone everywhere at the end', () => {
    expect(waves.filter((wave) => wave.at === 0)).toHaveLength(1)
    for (const { at, until } of waves) {
      expect(until).toBeGreaterThan(at)
      expect(until).toBeLessThanOrEqual(1)
    }
  })

  it('only ever grows, and its times are in order', () => {
    for (const plan of [dawn.stances, dawn.light]) expect(plan.map(([at]) => at)).toEqual(plan.map(([at]) => at).sort((a, b) => a - b))
    expect(dawn.light.map(([, light]) => light)).toEqual(dawn.light.map(([, light]) => light).sort((a, b) => a - b))
    expect(dawn.light.at(-1)).toEqual([expect.any(Number), 1])
    expect(dawn.light.at(-1)![0]).toBeLessThan(dawn.seconds)
  })
})
