import { describe, expect, it } from 'vitest'
import { act, legal, newRun, register } from '../../src/core/index.ts'
import type { Action, Content } from '../../src/core/index.ts'
import '../kit.ts'
import { everyday } from './fixtures/everyday.ts'
import { compare, watcher } from './fixtures/watcher.ts'

register(everyday)

const names = (area: keyof Content): string[] => Object.keys(everyday[area]!)

describe('events tell everything', () => {
  it('whoever hears them all never has to look at the state', () => {
    const tricks = names('tricks')
    for (let seed = 1; seed <= 150; seed++) {
      let dice = seed * 7919
      const any = <T>(list: readonly T[]): T => list[(dice = (dice * 48271) % 2147483647) % list.length]!
      const customers = names('customers')
      const run = newRun({
        seed, deck: Array.from({ length: 12 }, () => (any([0, 1, 2]) ? any(tricks) : { id: any(tricks), ribbon: any(names('ribbons')) })),
        stools: [any(customers), any(customers)], queue: Array.from({ length: 3 }, () => ({ cust: any(customers), goods: any(names('goods')) })),
      })
      run.stools = [...new Set(run.stools)]
      const { seen, hear } = watcher()
      for (let n = 0; n < 400; n++) {
        const actions: Action[] = legal(run)
        if (!actions.length) break
        act(run, any(actions), hear)
        if (run.haggle!.phase !== 'done' || run.biscuits > 0) compare(run, seen)
      }
      expect(run.phase).toBe('end')
    }
  })
})
