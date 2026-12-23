import { describe, expect, it } from 'vitest'
import { clone, register } from '../../src/core/index.ts'
import { table } from '../kit.ts'
import { everything } from './fixtures/all.ts'

/** Cases that random play has found (property.test.ts), each as small as it gets. */
register(everything)

describe('found by random play', () => {
  it('“−50%” with a Loose Thread leaves a tenth of the price, not nothing', () => {
    const t = table({ hand: ['free+thread', 'stitch'], coins: 1000 }).play('free')
    expect(t.price).toBe(100)
    expect(t.play('stitch').gain).toBe(2)
  })

  it('a copy of a run is the same text, also with junk and copies on the table', () => {
    const { run } = table({ hand: ['sultan', 'eleven'] }).play('sultan').play('eleven')
    expect(JSON.stringify(clone(run))).toBe(JSON.stringify(run))
  })
})
