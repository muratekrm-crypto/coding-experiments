import { describe, expect, it } from 'vitest'
import { newWeek, register } from '../../src/core/index.ts'
import { keepers } from '../../src/content/index.ts'
import { everyday } from '../core/fixtures/everyday.ts'
import { table } from '../kit.ts'

register(everyday)
register({ keepers })

describe('Rıfat', () => {
  const walkHome = (lamps: number) => {
    const t = table({ keeper: 'rifat', hand: ['tea', 'tea'], tile: 2, coins: 100 })
    t.run.mem['keeper:rifat'] = { lamps }
    return t.play('tea')
  }

  it('every homecoming lights a lamp', () => {
    const t = walkHome(0)
    expect([t.price, t.run.mem['keeper:rifat']!.lamps]).toEqual([140, 1])
  })

  it('the fifth of a day pays ×2 on that homecoming, and they all go out', () => {
    const t = walkHome(4)
    expect([t.price, t.run.mem['keeper:rifat']!.lamps]).toEqual([280, 0])
    expect(t.saw({ e: 'price', kind: 'mul', x: 2, by: 'keeper:rifat' })).toBe(true)
  })

  it('lamps last over the customers of a day, and the morning puts them out', () => {
    const run = newWeek({ seed: 1, keeper: 'rifat', themes: [] })
    expect(run.mem['keeper:rifat']).toEqual({ lamps: 0 })
    expect(run.deck.map((card) => card.id)).toEqual(['special', 'special', 'special', 'special', 'silly', 'silly', 'tea', 'tea', 'tea', 'sit', 'loss', 'come'])
  })
})
