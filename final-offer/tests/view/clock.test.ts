import { describe, expect, it } from 'vitest'
import { createClock, type Frame } from '../../src/view/engine/clock.ts'

function create() {
  const log: string[] = []
  const frames: Frame[] = []
  const clock = createClock({ render: () => log.push('picture') })
  clock.onFrame((frame) => {
    frames.push(frame)
    log.push(`frame ${frame.real}`)
  })
  return { clock, log, frames }
}

describe('manual clock', () => {
  it('draws exactly one picture for one step, after everybody has moved', async () => {
    const { clock, log } = create()
    clock.manual()
    await clock.step(16)
    await clock.step(5)
    expect(log).toEqual(['frame 16', 'picture', 'frame 5', 'picture'])
    expect(clock.now).toBe(21)
  })

  it('lets waiting code go on before the picture, however deep it waits', async () => {
    const { clock, log } = create()
    clock.manual()
    clock.onFrame(() => void (async () => {
      for (let i = 0; i < 50; i++) await null
      log.push('went on')
    })())
    await clock.step(10)
    expect(log).toEqual(['frame 10', 'went on', 'picture'])
  })

  it('keeps steps in order when nobody waits for them', async () => {
    const { clock, log } = create()
    clock.manual()
    await Promise.all([clock.step(1), clock.step(2), clock.step(3)])
    expect(log).toEqual(['frame 1', 'picture', 'frame 2', 'picture', 'frame 3', 'picture'])
  })

  it('ignores the browser and refuses to step while live', async () => {
    const { clock, frames } = create()
    await expect(clock.step()).rejects.toThrow('manual')
    clock.manual()
    clock.frame(100)
    clock.frame(116)
    expect(frames).toEqual([])
  })

  it('starts again with the same time and the same random numbers', () => {
    const { clock } = create()
    clock.manual(5)
    const first = [clock.random(), clock.random()]
    clock.manual(5)
    expect([clock.random(), clock.random()]).toEqual(first)
    expect(clock.now).toBe(0)
    clock.manual(6)
    expect(clock.random()).not.toBe(first[0])
  })

  it('goes on after a listener or the drawing has failed', async () => {
    const errors: unknown[] = []
    let broken = true
    const clock = createClock({ render: () => { if (broken) throw new Error('no picture') }, report: (error) => errors.push(error) })
    let seen = 0
    clock.onFrame(() => { throw new Error('bad') })
    clock.onFrame(() => seen++)
    clock.manual()
    await expect(clock.step()).rejects.toThrow('no picture')
    broken = false
    await clock.step()
    expect(seen).toBe(2)
    expect(errors).toHaveLength(2)
  })
})

describe('live clock', () => {
  it('measures from the second frame, caps long frames, then applies the speed', () => {
    const { clock, frames } = create()
    clock.frame(1000)
    clock.frame(1016)
    clock.speed = 4
    clock.frame(9000)
    expect(frames).toEqual([{ real: 0, game: 0 }, { real: 16, game: 16 }, { real: 50, game: 200 }])
  })

  it('stands still while there is a reason to, and does not catch up', () => {
    const { clock, frames } = create()
    const told: boolean[] = []
    clock.onPause((paused) => told.push(paused))
    clock.frame(0)
    clock.pause('hidden')
    clock.pause('context')
    clock.resume('hidden')
    clock.frame(500)
    expect(frames).toHaveLength(1)
    clock.resume('context')
    clock.frame(9000)
    clock.frame(9010)
    expect(frames.map((frame) => frame.real)).toEqual([0, 0, 10])
    expect(told).toEqual([true, false])
  })

  it('holds game time for a hit stop while real time goes on', () => {
    const { clock, frames } = create()
    clock.frame(0)
    clock.hold(25)
    clock.frame(20)
    clock.frame(40)
    expect(frames.slice(1)).toEqual([{ real: 20, game: 0 }, { real: 20, game: 15 }])
    expect(clock.now).toBe(15)
  })
})
