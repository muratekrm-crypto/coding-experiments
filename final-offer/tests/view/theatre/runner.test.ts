import { beforeEach, describe, expect, it, vi } from 'vitest'
import { tileLabel } from '../../../src/view/theatre/number.ts'
import { createRunner, type Runner } from '../../../src/view/theatre/runner.ts'
import { failures, rig } from '../helpers.ts'
import { hides } from './stand-ins.ts'

vi.mock('../../../src/view/engine/text.ts', async () => ({ Label: (await import('./stand-ins.ts')).Label, Counter: class {} }))

const monday = [null, 1.2, 1.4, 1.7, 2, 2.5]
const hand = () => ({ x: 700, y: 300 })
let runner: Runner
let stage: ReturnType<typeof rig>

beforeEach(() => {
  stage = rig()
  runner = createRunner({ hides, motion: stage.motions })
  stage.clock.onFrame(({ game }) => runner.update(game))
  runner.set(monday)
})

const settle = async (): Promise<void> => {
  for (let i = 0; i < 120; i++) await stage.clock.step(20)
  expect(failures).toEqual([])
}

describe('the runner', () => {
  it('lies from the counter to the door, whatever its length', () => {
    for (const values of [monday, [...monday, 3], [...monday, 3, 4]]) {
      runner.set(values)
      expect(values.map((_, i) => runner.tileAt(runner.x(i)))).toEqual(values.map((_, i) => i))
      expect(runner.tileAt(100)).toBeUndefined()
      expect(runner.tileAt(1200)).toBeUndefined()
    }
  })

  it('has no number in front of the counter', () => {
    runner.set([1, 1.2])
    expect(runner.values).toEqual([null, 1.2])
  })

  it('gives a number into a hand, and takes it back for a better one', async () => {
    runner.take(1, hand)
    await settle()
    expect(runner.carried).toBe(1)
    expect(runner.numberAt(1)!.y).toBeGreaterThan(300)
    expect(runner.beside!.x).toBeLessThan(700)

    runner.take(4, hand)
    await settle()
    expect(runner.carried).toBe(4)
    expect(runner.numberAt(1)!.x).toBeCloseTo(runner.x(1))
    expect(runner.values).toEqual(monday)
  })

  it('hangs a number below the face', async () => {
    runner.take(3, () => ({ x: 700, y: 200, low: 290 }))
    await settle()
    expect(runner.numberAt(3)!.y).toBeGreaterThanOrEqual(285)
  })

  it('loses a number that is brought home, once', async () => {
    const hit = vi.fn()
    runner.take(4, hand)
    await settle()
    runner.bring({ x: 640, y: 60 }, hit)
    await settle()
    expect(hit).toHaveBeenCalledOnce()
    expect(runner.carried).toBeNull()
    expect(runner.beside).toBeNull()
    expect(runner.values).toEqual([null, 1.2, 1.4, 1.7, null, 2.5])
    runner.take(4, hand)
    expect(runner.carried).toBeNull()
  })

  it('does everything at once when it is hurried', () => {
    runner.take(4, hand)
    stage.motions.hurry()
    expect(runner.carried).toBe(4)
    runner.take(5, hand)
    runner.drop()
    runner.change([null, 1.3, null, 1.7, 2, 2.5, 3])
    stage.motions.hurry()
    expect(runner.carried).toBeNull()
    expect(runner.values).toEqual([null, 1.3, null, 1.7, 2, 2.5, 3])
    runner.roll([null, 2.2, 2.4], 1)
    stage.motions.hurry()
    expect([runner.values, runner.carpet]).toEqual([[null, 2.2, 2.4], 1])
    expect(failures).toEqual([])
  })

  it('shuffles what lies there and leaves the carried number in the hand', async () => {
    runner.take(3, hand)
    await settle()
    runner.shuffle([null, 1.7, 2.5, 1.2, 1.4, 2])
    await settle()
    expect(runner.values).toEqual([null, 1.7, 2.5, 1.2, 1.4, 2])
    expect(runner.carried).toBe(1)
    expect([2, 3, 4, 5].map((i) => runner.tileAt(runner.numberAt(i)!.x))).toEqual([2, 3, 4, 5])
  })
})

it('writes numbers as short as they are', () => {
  expect([1.2, 2, 2.5, 1.7000000000000002, 12.25].map(tileLabel)).toEqual(['×1.2', '×2', '×2.5', '×1.7', '×12.25'])
})
