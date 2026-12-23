import { describe, expect, it } from 'vitest'
import { failures, rig } from './helpers.ts'

describe('travel', () => {
  it('arrives exactly, and takes over from an older travel', async () => {
    const { clock, motions } = rig()
    const thing = { x: 0, y: 0 }
    const first = motions.to(thing, { x: 100, y: 10 }, 100, 'linear')
    await clock.step(50)
    expect(thing).toEqual({ x: 50, y: 5 })
    motions.to(thing, { x: 0 }, 100, 'linear')
    await clock.step(50)
    expect(thing).toEqual({ x: 25, y: 10 })
    expect(first.running).toBe(false)
    await clock.step(70)
    expect(thing).toEqual({ x: 0, y: 10 })
  })

  it('refuses what is not a number', () => {
    const { motions } = rig()
    expect(() => motions.to({ x: 'left' }, { x: 3 } as never, 10)).toThrow('"x"')
  })

  it('takes no time when it has none', async () => {
    const { motions } = rig()
    const thing = { x: 0 }
    await motions.to(thing, { x: 9 }, 0)
    expect(thing.x).toBe(9)
  })
})

describe('sequences', () => {
  it('last as long at any frame rate', async () => {
    for (const ms of [1, 7, 16, 33, 90]) {
      const { clock, motions } = rig()
      const thing = { x: 0 }
      motions.sequence(() => motions.wait(30), () => motions.to(thing, { x: 10 }, 45, 'linear'), () => motions.wait(25), () => motions.to(thing, { x: 110 }, 200, 'linear'))
      while (clock.now < 200) await clock.step(Math.min(ms, 200 - clock.now))
      expect(thing.x).toBeCloseTo(60, 6)
    }
  })

  it('run parts side by side and go on after the longest', async () => {
    const { clock, motions } = rig()
    const log: string[] = []
    const all = motions.sequence(
      () => motions.parallel(motions.wait(50), () => motions.sequence(() => motions.wait(40), () => motions.wait(40))),
      () => void log.push('after'),
    )
    await clock.step(79)
    expect(log).toEqual([])
    await clock.step(1)
    expect(log).toEqual(['after'])
    expect(all.running).toBe(false)
  })

  it('go on after a step that fails, and say so', async () => {
    const { clock, motions } = rig()
    const thing = { x: 0 }
    motions.sequence(() => { throw new Error('oh') }, () => motions.to(thing, { x: 1 }, 10))
    await clock.step(10)
    expect(thing.x).toBe(1)
    expect(failures).toHaveLength(1)
  })

  it('stop where they are when cancelled, without the steps to come', async () => {
    const { clock, motions } = rig()
    const thing = { x: 0 }
    const all = motions.sequence(() => motions.to(thing, { x: 10 }, 100, 'linear'), () => motions.to(thing, { x: 99 }, 1))
    await clock.step(50)
    all.cancel()
    await clock.step(200)
    expect(thing.x).toBe(5)
    await all
  })
})

describe('hurry', () => {
  it('finishes everything at once, in order, with all end states', () => {
    const { motions } = rig()
    const thing = { x: 0, y: 0 }
    const log: string[] = []
    const all = motions.sequence(
      () => motions.to(thing, { x: 10 }, 500),
      () => void log.push(`x ${thing.x}`),
      () => motions.parallel(motions.to(thing, { y: 5 }, 300), () => motions.sequence(() => motions.wait(900), () => void log.push('inner'))),
      () => void log.push(`y ${thing.y}`),
    )
    all.hurry()
    expect(log).toEqual(['x 10', 'inner', 'y 5'])
    expect(all.running).toBe(false)
    expect(motions.busy).toBe(false)
  })

  it('rushes a script to its end, also through what it starts later', async () => {
    const { clock, motions } = rig()
    const log: number[] = []
    const thing = { x: 0 }
    const story = motions.script(async (m) => {
      for (const x of [1, 2, 3]) {
        await m.to(thing, { x }, 1000)
        log.push(thing.x)
        await m.wait(1000)
      }
    })
    await clock.step(500)
    motions.hurry()
    await story
    expect(log).toEqual([1, 2, 3])
    const later = motions.wait(50)
    expect(later.running).toBe(true)
  })

  it('stops a script that would go on for ever', async () => {
    const { motions } = rig()
    const story = motions.script(async (m) => { for (;;) await m.wait(100) })
    story.hurry()
    await story
    expect(String(failures[0])).toContain('for ever')
  })

  it('settles a spring that somebody waits for', () => {
    const { motions } = rig()
    const spring = motions.spring({ value: 0, target: 8 })
    const rest = spring.rest()
    motions.hurry()
    expect(spring.value).toBe(8)
    expect(rest.running).toBe(false)
  })
})

describe('the end of a set', () => {
  it('never wakes code that waited, so it cannot touch what is gone', async () => {
    const { clock, motions } = rig()
    const log: string[] = []
    void motions.script(async (m) => {
      await m.wait(10)
      log.push('too late')
    })
    void motions.wait(10).then(() => log.push('too late'))
    const spring = motions.spring({ value: 3, target: 0, apply: () => log.push('spring') })
    log.length = 0
    motions.cancel()
    await clock.step(100)
    motions.to({ x: 0 }, { x: 1 }, 0).then(() => log.push('too late'))
    await clock.step(100)
    expect(log).toEqual([])
    expect(spring.value).toBe(3)
    expect(motions.busy).toBe(false)
    await motions.idle()
  })
})

it('is idle when the last script and the last travel are over, not when springs rest', async () => {
  const { clock, motions } = rig()
  motions.spring({ value: 1, target: 0, stiffness: 1, damping: 0 })
  const log: string[] = []
  void motions.script(async (m) => {
    await m.wait(20)
    void m.wait(50)
  })
  void motions.idle().then(() => log.push('idle'))
  await clock.step(20)
  await clock.step(20)
  expect(log).toEqual([])
  await clock.step(30)
  expect(log).toEqual(['idle'])
})

it('tells the report whether a script was lost', async () => {
  const lost: boolean[] = []
  const { createMotions } = await import('../../src/view/engine/motion.ts')
  const motions = createMotions((_, isLost) => lost.push(isLost))
  motions.each(() => { throw new Error('small') })
  motions.tick(1)
  motions.tick(1)
  await motions.script(async () => { throw new Error('big') })
  expect(lost).toEqual([false, true])
})

it('runs faster by its rate, scripts included', async () => {
  const { clock, motions } = rig()
  const thing = { x: 0 }
  motions.rate = 4
  void motions.script(async (m) => void await m.to(thing, { x: 100 }, 100, 'linear'))
  await clock.step(10)
  expect(thing.x).toBe(40)
})
