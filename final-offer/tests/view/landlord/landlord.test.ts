import { beforeEach, describe, expect, it } from 'vitest'
import { figures } from '../../../src/art/cast.ts'
import { seat } from '../../../src/art/figures/landlord.ts'
import { createRig, piecesOf, roleOf, type Rig } from '../../../src/art/rig.ts'
import type { Pose } from '../../../src/art/types.ts'
import { attitude, createLandlord, type Landlord } from '../../../src/view/haggle/landlord.ts'
import type { Box, BoxContext } from '../../../src/view/haggle/landlordbox.ts'
import type { Clock } from '../../../src/view/engine/clock.ts'
import type { MotionsRoot } from '../../../src/view/engine/motion.ts'
import { createRandom } from '../../../src/view/engine/random.ts'
import { failures, rig as engine } from '../helpers.ts'

const def = figures.landlordbox!

/** The box without a picture: remembers what it was told. */
function paperBox(): Box & { filled: boolean[]; rent: number } {
  const puppet = createRig(def)
  return {
    view: {} as Box['view'], rig: puppet, filled: [], rent: 0, threatened: undefined, carried: false, turned: false, light: 1,
    slip(rent) { this.rent = rent },
    plate(filled) { this.filled = [...filled] },
    crumble: () => undefined, strew: () => undefined, jolt: () => undefined, enter: () => undefined, day: () => undefined,
    coin: (motion) => motion.wait(100),
    pour: (motion) => motion.wait(100),
    palm: () => ({ x: 0, y: 0 }),
  }
}

const shown = (puppet: Rig, part: string) => puppet.shown.find((s) => s.part.id === part)!.piece

describe('what he thinks of a price', () => {
  it.each([[0, 900, 'waiting'], [719, 900, 'waiting'], [720, 900, 'nearly'], [899, 900, 'nearly'], [900, 900, 'paid'], [50, 0, 'idle']] as const)(
    '%i of %i: %s', (price, rent, is) => expect(attitude(price, rent)).toBe(is))
})

it('sits only with parts he has', () => {
  const names = new Set(def.parts.flatMap((part) => [part.id, roleOf(part)]).concat('stand'))
  const poses: Pose[] = Object.values(seat).map((pose) => (typeof pose === 'function' ? pose(...([28, 0] as unknown as [never, never])) : pose))
  for (const { turn, move, size, show } of poses) {
    for (const key of [turn, move, size, show].flatMap((table) => Object.keys(table ?? {}))) expect(names).toContain(key)
    for (const angle of Object.values(turn ?? {})) expect(Number.isFinite(angle)).toBe(true)
    for (const [key, piece] of Object.entries(show ?? {})) if (piece) expect(Object.keys(piecesOf(def.parts.find((p) => p.id === key)!))).toContain(piece)
  }
})

describe('the landlord', () => {
  let clock: Clock, motions: MotionsRoot, box: ReturnType<typeof paperBox>, he: Landlord, cues: string[]
  const run = async (ms: number) => { for (let t = 0; t < ms; t += 50) await clock.step(50) }

  beforeEach(async () => {
    ({ clock, motions } = engine())
    box = paperBox()
    cues = []
    he = createLandlord({ motion: motions, random: createRandom(3) } as unknown as BoxContext, { cue: (name, params) => cues.push(params?.size === 1 ? name.toUpperCase() : name) }, box)
    void he.rent(900)
    await run(1000)
  })

  it('shows the rent and holds out his hand until it is paid', async () => {
    expect(box.rent).toBe(900)
    expect(shown(box.rig, 'slip')).toBe('due')
    he.price(950)
    await run(600)
    expect(shown(box.rig, 'slip')).toBeUndefined()
    expect(shown(box.rig, 'paidslip')).toBe('paid')
    he.price(300)
    await run(100)
    expect(shown(box.rig, 'slip')).toBe('due')
  })

  it('reaches for the last biscuit only if the choice really costs one', () => {
    he.price(300)
    he.threaten(true)
    expect(box.threatened).toBe(2)
    he.threaten(false)
    expect(box.threatened).toBeUndefined()
    he.price(2000)
    he.threaten(true)
    expect(box.threatened).toBeUndefined()
  })

  it('wants nothing without a rent', async () => {
    void he.rent(0)
    await run(600)
    he.threaten(true)
    expect(box.threatened).toBeUndefined()
    expect(shown(box.rig, 'slip')).toBeUndefined()
  })

  it('takes a biscuit, looks, and bites once, loudly', async () => {
    cues.length = 0
    const story = he.crunch()
    await run(1000)
    expect(box.filled).toEqual([true, true, true, false])
    await run(6000)
    expect(story.running).toBe(false)
    expect(box.filled).toEqual([true, true, false, false])
    expect(cues.filter((name) => name === 'CRUNCH')).toHaveLength(1)
    expect(cues).not.toContain('PLATE')
  })

  it('shakes the plate after the last one, and lives on if somebody brings more', async () => {
    he.biscuits(1)
    void he.crunch()
    await run(12000)
    expect(box.filled.some(Boolean)).toBe(false)
    expect(cues.filter((name) => name === 'PLATE')).toHaveLength(2)
    expect(box.carried).toBe(false)
    he.biscuits(2)
    expect(shown(box.rig, 'slip')).toBe('due')
  })

  it('ends in the same place when he is hurried', async () => {
    he.price(400)
    void he.collect(400)
    void he.crunch()
    const next = he.rent(1376)
    motions.hurry()
    await run(100)
    expect(next.running).toBe(false)
    expect(box.filled).toEqual([true, true, false, false])
    expect(box.rent).toBe(1376)
    expect(shown(box.rig, 'slip')).toBe('due')
    expect(shown(box.rig, 'coins')).toBeUndefined()
  })

  it('goes at night and is back with the next rent', async () => {
    void he.leave()
    await run(4000)
    expect(shown(box.rig, 'keys')).toBeUndefined()
    void he.rent(2250)
    await run(3000)
    expect(shown(box.rig, 'keys')).toBe('hung')
    expect(shown(box.rig, 'slip')).toBe('due')
  })

  it('holds out the plate on Friday until he sits down again', async () => {
    void he.offer()
    await run(3000)
    expect(box.carried).toBe(true)
    void he.watch()
    await run(1000)
    expect(box.carried).toBe(false)
    expect(shown(box.rig, 'slip')).toBeUndefined()
  })

  it('breaks nothing in ten minutes of waiting', async () => {
    for (const price of [100, 800, 1000, 5000, 20000]) {
      he.price(price)
      await run(20000)
    }
    expect(failures).toEqual([])
    expect(box.rig.shown.every(({ m }) => m.every((v) => Math.abs(v) < 500))).toBe(true)
  })
})
