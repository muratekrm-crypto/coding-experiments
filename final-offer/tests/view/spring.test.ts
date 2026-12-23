import { describe, expect, it } from 'vitest'
import { rig } from './helpers.ts'

const kinds = { swinging: 6, critical: 20, heavy: 60 }

describe.each(Object.entries(kinds))('a %s spring', (_, damping) => {
  it('is in the same place at any frame rate', async () => {
    const values: number[] = []
    for (const ms of [2, 10, 100]) {
      const { clock, motions } = rig()
      const spring = motions.spring({ stiffness: 100, damping, target: 10 })
      spring.kick(40)
      while (clock.now < 200) await clock.step(ms)
      values.push(spring.value)
    }
    expect(values[1]).toBeCloseTo(values[0] ?? NaN, 9)
    expect(values[2]).toBeCloseTo(values[0] ?? NaN, 9)
  })

  it('comes to rest on its target and tells who waits', async () => {
    const { clock, motions } = rig()
    const spring = motions.spring({ stiffness: 100, damping, target: 10 })
    const rest = spring.rest()
    for (let i = 0; i < 200; i++) await clock.step(50)
    expect(spring.value).toBe(10)
    expect(spring.velocity).toBe(0)
    expect(rest.running).toBe(false)
  })
})

it('overshoots only when it is loose', async () => {
  const highest = async (damping: number): Promise<number> => {
    const { clock, motions } = rig()
    let top = 0
    motions.spring({ stiffness: 100, damping, target: 1, apply: (value) => { top = Math.max(top, value) } })
    for (let i = 0; i < 100; i++) await clock.step(16)
    return top
  }
  expect(await highest(4)).toBeGreaterThan(1.3)
  expect(await highest(20)).toBeLessThanOrEqual(1)
})

it('sleeps when still and wakes on a kick', async () => {
  const { clock, motions } = rig()
  let calls = 0
  const spring = motions.spring({ apply: () => calls++ })
  await clock.step(16)
  expect(calls).toBe(1)
  spring.kick(3)
  await clock.step(16)
  expect(calls).toBe(2)
  expect(spring.value).toBeGreaterThan(0)
  spring.settle()
  expect(spring.value).toBe(0)
})
