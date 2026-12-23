import { describe, expect, it } from 'vitest'
import { act, legal, register } from '../../src/core/index.ts'
import type { Action, GameEvent, RunState } from '../../src/core/index.ts'
import { bazaar, week } from './fixtures/week.ts'

register(bazaar)

/** Plays a haggle in the plainest way: whatever comes first, half price at the last call, everybody is thanked. */
function sell(run: RunState): void {
  while (run.phase === 'seat' || (run.phase === 'haggle' && run.haggle!.phase !== 'done')) {
    const actions = legal(run)
    act(run, actions.find((action) => action.a === 'thank' || action.a === 'hand' || action.a === 'sold') ?? actions[0]!)
  }
}
const pass = (run: RunState): Action => legal(run).findLast((action) => action.a !== 'again')!

describe('the chain of a week', () => {
  it('goes through all phases of four days, and is won after the last night', () => {
    const events: GameEvent[] = []
    const run = week({ seasons: ['gentle'] })
    const phases = [run.phase]
    while (run.phase !== 'end') {
      act(run, pass(run), (event) => events.push(event))
      if (run.phase === 'haggle') sell(run)
      phases.push(run.phase)
    }
    const customer = ['door', 'haggle']
    const day = ['morning', ...customer, 'offer', ...customer, 'offer', ...customer, 'ribbon', 'evening', 'market', 'alley']
    const seen = phases.filter((phase, i) => !(phase === 'offer' && phases[i - 1] === 'alley'))
    expect(seen).toEqual([...day, ...day, ...day, ...day, 'end'])
    expect(run.end).toBe('week')
    expect(run.sales.map((sale) => [sale.day, sale.slot])).toEqual([0, 1, 2, 3].flatMap((d) => [[d, 0], [d, 1], [d, 2]]))
  })
})
