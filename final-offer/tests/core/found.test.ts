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

  it('a trick that is held back leaves the one you play next alone, even if you had chosen it', () => {
    const t = table({ cust: 'envoy', hand: ['bird', 'stitch', 'silly'], pile: Array<string>(8).fill('nod'), strings: [5, 3] })
    const [bird, stitch, silly] = t.s.hand
    t.act({ a: 'play', uid: bird!, pick: [stitch!, silly!] }).act({ a: 'play', uid: stitch! })
    expect(t.all('card').filter((e) => e.uid === stitch).map((e) => e.from)).toEqual(['play'])
    expect(t.s.discard).toEqual([bird, silly, stitch])
  })

  it('“again” throws away nothing that has gone back into the pile since then', () => {
    const t = table({ hand: ['bird', 'again', 'silly'], pile: Array<string>(8).fill('nod'), strings: [9] })
    const [bird, again, silly] = t.s.hand
    t.act({ a: 'play', uid: bird!, pick: [silly!] })
    t.s.discard.splice(t.s.discard.indexOf(silly!), 1)
    t.s.pile.unshift(silly!)
    t.act({ a: 'play', uid: again! })
    expect(t.s.pile[0]).toBe(silly)
  })
})
