import { describe, expect, it } from 'vitest'
import { choose } from '../../src/app/screens/choosing.ts'
import type { Action } from '../../src/core/index.ts'

const plays = (...picks: number[][]): Action[] => [
  { a: 'play', uid: 9 }, ...picks.map((pick): Action => ({ a: 'play', uid: 1, ...(pick.length && { pick }) })), { a: 'swallow', uid: 1 },
]

describe('what a trick asks before it is played', () => {
  it('nothing, if there is one way only', () => {
    expect(choose(plays([]), 1, false)).toEqual({ a: 'play', uid: 1 })
    expect(choose(plays([4]), 1, false)).toEqual({ a: 'play', uid: 1, pick: [4] })
    expect(choose(plays([]), 2, false)).toBeUndefined()
  })

  it('one of its options', () => {
    const legal = plays([0], [1])
    expect(choose(legal, 1, true)).toMatchObject({ kind: 'option', offers: [0, 1], ready: false })
    expect(choose(legal, 1, true, [1])).toEqual({ a: 'play', uid: 1, pick: [1] })
  })

  it('up to two other tricks, in any order', () => {
    const legal = plays([], [4], [5], [4, 5], [6], [4, 6], [5, 6])
    expect(choose(legal, 1, false)).toMatchObject({ kind: 'tricks', offers: [4, 5, 6], ready: true })
    expect(choose(legal, 1, false, [5])).toMatchObject({ offers: [4, 6], picked: [5], ready: true })
    expect(choose(legal, 1, false, [6, 4])).toEqual({ a: 'play', uid: 1, pick: [4, 6] })
  })
})
