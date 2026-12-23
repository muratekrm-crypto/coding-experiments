import { describe, expect, it } from 'vitest'
import { act, clone, legal, newRun, preview, register } from '../../src/core/index.ts'
import type { Action, RunState } from '../../src/core/index.ts'
import '../kit.ts'
import { everyday } from './fixtures/everyday.ts'

register(everyday)
const deck = ['special', 'special', 'special', 'special', 'silly', 'silly', 'tea', 'tea', 'tea', 'sit', 'loss', 'come']
const people = Object.keys(everyday.customers!)

function careless(run: RunState, each: (run: RunState, actions: Action[]) => void = () => {}): void {
  for (let n = run.seed; run.phase !== 'end'; n = (n * 48271) % 2147483647) {
    const actions = legal(run)
    each(run, actions)
    act(run, actions[n % actions.length]!)
  }
}

describe('a run is a list of customers', () => {
  it('three a day; after the last one the week is over', () => {
    const run = newRun({ seed: 3, deck, biscuits: 99, queue: people.slice(0, 7).map((cust) => ({ cust, goods: 'clock' })) })
    expect(legal(run)).toEqual([{ a: 'go' }])
    careless(run)
    expect(run.end).toBe('week')
    expect(run.sales.map((sale) => [sale.day, sale.slot])).toEqual([[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [1, 2], [2, 0]])
    expect(run.takings).toBe(run.sales.reduce((sum, sale) => sum + sale.price, 0))
    expect(() => act(run, { a: 'go' })).toThrow('illegal')
  })

  it('nobody comes in while somebody is at the table, or waits for a stool', () => {
    const run = newRun({ seed: 3, deck, stools: ['looker', 'phone', 'half', 'critic'], queue: [{ cust: 'kid', goods: 'clock' }] })
    act(run, { a: 'go' })
    expect(() => act(run, { a: 'go' })).toThrow('illegal')
    while (run.phase === 'haggle') act(run, legal(run)[0]!)
    expect(run.guest).toBe('kid')
    expect(() => act(run, { a: 'go' })).toThrow('illegal')
    act(run, { a: 'thank' })
    expect(legal(run)).toEqual([{ a: 'go' }])
  })

  it('looking ahead at every legal action never changes the run', () => {
    for (let seed = 1; seed <= 15; seed++) {
      const run = newRun({ seed, deck, stools: ['phone', 'looker', 'auntie'], favours: 2, queue: people.map((cust) => ({ cust, goods: 'backgammon' })) })
      careless(run, (now, actions) => {
        if (!now.haggle || now.phase !== 'haggle' || now.haggle.phase === 'done') return
        const before = clone(now)
        for (const action of actions) preview(now, action)
        expect(now).toEqual(before)
      })
    }
  })
})
