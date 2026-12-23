import { describe, expect, it } from 'vitest'
import { act, clone, legal, register, trickDef, tune } from '../../src/core/index.ts'
import type { Action, GameEvent, RunState, Stream } from '../../src/core/index.ts'
import { check, play } from './fixtures/bot.ts'
import { bazaar, signs, week } from './fixtures/week.ts'

register(bazaar)

const json = <T>(x: T): T => JSON.parse(JSON.stringify(x)) as T

/** Which streams of chance an action may touch. */
function mayTouch(run: RunState, action: Action): readonly Stream[] {
  switch (run.phase) {
    case 'morning': return ['street', 'goods']
    case 'door': return action.a === 'again' ? ['street', 'goods'] : ['table']
    case 'haggle': return run.haggle!.phase === 'done' ? ['offers'] : ['table']
    case 'offer': return run.week!.night ? ['night', 'street'] : action.a === 'again' ? ['offers'] : ['street', 'goods']
    case 'ribbon': return action.a === 'again' ? ['offers'] : []
    case 'evening': case 'market': return ['night']
    // The new morning draws the Big Name.
    case 'alley': return ['night', 'street']
    default: return []
  }
}

describe('2,000 weeks of somebody who does anything that is allowed', () => {
  // Every second week has low rents, so that it goes on to Thursday.
  it.each([0, 1, 2, 3])('the %ith 500: no illegal state, no loop, always something to do, every stream left alone by the others', (part) => {
    const phases = new Set<string>()
    const kinds = new Set<string>()
    let won = 0
    for (let seed = 500 * part + 1; seed <= 500 * (part + 1); seed++) {
      const run = week({ seed, keeper: seed % 3 ? 'plain' : 'signs', seasons: seed % 2 ? ['gentle'] : [], themes: signs })
      let last: { action: Action; allowed: readonly Stream[]; chance: RunState['chance'] } | undefined
      play(run, seed, (now, action) => {
        check(now)
        // Nobody in this bazaar gives tricks back into a full hand.
        if (now.haggle?.phase === 'talk' && now.haggle.hand.length > now.haggle.handSize) throw new Error(`a hand of ${now.haggle.hand.length}, seed ${seed}`)
        phases.add(now.phase)
        kinds.add(action.a)
        for (const stream in last?.chance) {
          if (last!.chance[stream as Stream] !== now.chance[stream as Stream] && !last!.allowed.includes(stream as Stream)) {
            throw new Error(`${JSON.stringify(last!.action)} rolled on ${stream}, seed ${seed}`)
          }
        }
        last = { action, allowed: mayTouch(now, action), chance: { ...now.chance } }
      })
      check(run)
      if (run.end === 'week') won++
    }
    expect([...phases].sort()).toEqual(['alley', 'door', 'evening', 'haggle', 'market', 'morning', 'offer', 'ribbon', 'seat'])
    expect(kinds).toEqual(new Set(['go', 'door', 'learn', 'tie', 'skip', 'buy', 'forget', 'alley', 'again', 'seat', 'thank', 'play', 'swallow', 'hand', 'shake', 'sold', 'call', 'letgo']))
    expect(won).toBeGreaterThan(200)
  }, 60_000)
})

describe('a run is its setup and its actions', () => {
  it('every phase survives a round trip through JSON, and goes on as if nothing had happened', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const run = week({ seed, seasons: ['gentle'] })
      let twin = json(run)
      const actions = play(run, seed)
      for (const action of actions) {
        const phase = twin.phase
        act(twin, action)
        if (twin.phase !== phase || twin.haggle?.phase === 'last') {
          const loaded = json(twin)
          expect(loaded).toEqual(twin)
          expect(legal(loaded)).toEqual(legal(twin))
          twin = loaded
        }
      }
      expect(twin).toEqual(run)
    }
  })

  it('the same actions tell the same story', () => {
    for (let seed = 1; seed <= 12; seed++) {
      const setup = { seed, seasons: ['gentle'], memory: { ali: 'dear', bea: 'family' } } as const
      const tell = (actions?: Action[]): { run: RunState; actions: Action[]; events: GameEvent[] } => {
        const events: GameEvent[] = []
        const run = week({ ...setup, seasons: [...setup.seasons] }, (event) => events.push(event))
        if (!actions) return { run, actions: play(run, seed), events }
        for (const action of actions) act(run, action, (event) => events.push(event))
        return { run, actions, events }
      }
      const { run, actions } = tell()
      const again = tell(actions)
      expect(again.run).toEqual(run)
      expect(tell(actions).events).toEqual(again.events)
    }
  })

  it('looking ahead on a copy never changes the run, whatever is done there', () => {
    for (let seed = 1; seed <= 25; seed++) {
      play(week({ seed, seasons: ['gentle'] }), seed, (run, _, actions) => {
        if (run.phase === 'haggle' && run.haggle!.phase !== 'done') return
        const before = json(run)
        for (const action of actions.slice(0, 40)) act(clone(run), action)
        expect(run).toEqual(before)
      })
    }
  }, 30_000)

  it('events alone are enough to follow favours, biscuits, stools and the deck', () => {
    for (let seed = 1; seed <= 25; seed++) {
      let favours = 0
      let biscuits: number = tune.BISCUITS
      let deck: string[] = []
      const follow = (event: GameEvent): void => {
        if (event.e === 'favours') { expect(event.from).toBe(favours); favours = event.to }
        if (event.e === 'biscuits') { expect(event.from).toBe(biscuits); biscuits = event.to }
        if (event.e === 'learn') deck.push(`${event.uid}${event.id}${event.ribbon}`)
        if (event.e === 'forget') deck = deck.filter((name) => !name.startsWith(`${event.uid}${event.id}`))
        if (event.e === 'tie') deck = deck.map((name) => (name.startsWith(`${event.uid}${event.id}`) ? `${event.uid}${event.id}${event.ribbon}` : name))
      }
      const setup = { seed, seasons: ['gentle'] }
      const actions = play(week(setup), seed)
      const run = week(setup, follow)
      deck = run.deck.map((card) => `${card.uid}${card.id}`)
      for (const action of actions) {
        act(run, action, follow)
        expect([favours, biscuits]).toEqual([run.favours, run.biscuits])
        // Junk leaves by itself when it is played; the table tells that as a card that is gone.
        const plain = run.deck.filter((card) => !trickDef(card.id).junk).map((card) => `${card.uid}${card.id}${card.ribbon ?? ''}`)
        expect(deck.filter((name) => !name.includes('rubbish'))).toEqual(plain)
      }
    }
  })
})
