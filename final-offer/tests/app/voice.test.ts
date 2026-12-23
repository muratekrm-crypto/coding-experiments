import { describe, expect, it } from 'vitest'
import { listen, metAs, newVoice, recite } from '../../src/app/voice.ts'
import type { Met, Said, VoiceMemory } from '../../src/app/voice.ts'
import { countWords } from '../../src/app/voice/memory.ts'
import { particular } from '../../src/app/voice/moments.ts'
import { lines } from '../../src/content/index.ts'
import { act, clone, legal, newRun, register } from '../../src/core/index.ts'
import type { Action, GameEvent, RunState, Sale } from '../../src/core/index.ts'
import { everyday } from '../core/fixtures/everyday.ts'
import { table } from '../kit.ts'

register(everyday)

const ordinary = Object.keys(everyday.customers!)

/** Plays a run with random but not hopeless actions and tells what was heard after each. */
function playRun(seed: number, haggles: number, hear: (said: Said[], events: GameEvent[], run: RunState) => void): VoiceMemory {
  let state = seed
  const random = (n: number): number => {
    state = (Math.imul(state, 1103515245) + 12345) & 0x7fffffff
    return (state >> 8) % n
  }
  const run = newRun({
    seed, biscuits: 99, favours: 5, stools: ['gambler'],
    deck: ['special', 'special', 'special', 'silly', 'silly', 'tea', 'tea', 'tea', 'sit', 'loss', 'come', 'go'],
    queue: Array.from({ length: haggles }, (_, i) => ({ cust: ordinary[(i + seed) % ordinary.length]!, goods: 'clock' })),
  })
  let voice = newVoice(seed)
  const plays: Action['a'][] = ['play', 'shake', 'call', 'seat', 'go', 'letgo', 'take', 'thank', 'sold']
  while (run.phase !== 'end') {
    const all = legal(run)
    const good = all.filter((action) => plays.includes(action.a))
    const from = good.length ? good : all
    const events: GameEvent[] = []
    act(run, from[random(from.length)]!, (event) => events.push(event))
    const heard = listen(events, run, voice, (['dear', 'cheap', 'left', 'family', undefined] as const)[random(5)])
    voice = heard.memory
    hear(heard.said, events, run)
  }
  return voice
}

/** What is said about made-up events, with a customer the core does not know yet. */
function about(cust: string, events: GameEvent[], voice = newVoice(1), run = table({ rent: 300, tile: 2 }).run): Said[] {
  run.haggle!.cust = cust
  return listen(events, run, voice).said
}
const occasions = (said: Said[]): string[] => said.map((one) => one.occasion)

const step = (from: number, to: number, by: string, why: 'trick' | 'rule' | 'move' = 'rule'): GameEvent => ({ e: 'walk', from, to, who: 0, why, by })
const move = (sign: string): GameEvent => ({ e: 'move', string: 0, sign, n: 1, by: 'cust:looker' })
const price = (from: number, to: number, by: string, kind: 'add' | 'mul' | 'set' = 'add'): GameEvent => ({ e: 'price', from, to, kind, x: 1, by })
const played = (id: string, ...types: ('PRICE' | 'CHARM' | 'SCHEME')[]): GameEvent => ({ e: 'play', uid: 0, id, types, pick: [], times: 1 })

describe('over a run of twelve haggles', () => {
  it.each([1, 2, 3, 4, 5, 6])('no line comes back while an unused one of its occasion is left (seed %i)', (seed) => {
    const heard = new Map<string, Set<string>>()
    let entered = 0
    playRun(seed, 12, (said, events) => {
      if (events[0]?.e === 'enter') entered++
      for (const { speaker, occasion, text } of said) {
        const key = `${speaker} ${occasion}`
        const before = heard.get(key) ?? new Set()
        if (before.has(text)) expect(before.size, `${key}: ${text}`).toBe(lines[speaker]![occasion]!.length)
        heard.set(key, before.add(text))
      }
    })
    expect(entered).toBe(12)
    expect(heard.size).toBeGreaterThan(40)
  })

  it('at most two lines answer an action, from two people, each at its own event', () => {
    for (const seed of [7, 8, 9]) {
      playRun(seed, 12, (all, events) => {
        const said = all.filter((one) => one.speaker !== 'shout')
        expect(said.length).toBeLessThanOrEqual(2)
        const [a, b] = said
        if (a && b) {
          expect(a.at).toBeLessThanOrEqual(b.at)
          // Only at the end may the customer pay and then sit down.
          if (a.occasion !== 'sold') expect(a.speaker).not.toBe(b.speaker)
        }
        for (const { at, stay } of said) {
          expect(events[at]).toBeDefined()
          expect(stay).toBeGreaterThanOrEqual(1.6)
          expect(stay).toBeLessThanOrEqual(2.6)
        }
      })
    }
  })

  it('is quiet about a third of the time', () => {
    const counts = [0, 0, 0]
    playRun(10, 12, (said) => { counts[said.length]!++ })
    const all = counts[0]! + counts[1]! + counts[2]!
    expect(counts[0]! / all).toBeGreaterThan(0.2)
    expect(counts[0]! / all).toBeLessThan(0.55)
  })

  it('tricks are heard about every second time, and never silent twice in a row', () => {
    const silent = new Set<string>()
    let plays = 0
    let spoken = 0
    for (const seed of [11, 12, 13]) {
      silent.clear()
      playRun(seed, 12, (said, events) => {
        const play = events.find((event) => event.e === 'play')
        // "Come back!" across the counter is not said at all.
        if (!play || play.id === 'come') return
        plays++
        if (said.some((one) => one.who === 'keeper' && one.occasion === 'play')) {
          spoken++
          silent.delete(play.id)
          return
        }
        expect(silent.has(play.id), play.id).toBe(false)
        silent.add(play.id)
      })
    }
    expect(spoken / plays).toBeGreaterThan(0.45)
    expect(spoken / plays).toBeLessThan(0.65)
  })

  it('people holding hands say short things', () => {
    playRun(14, 12, (said, _, run) => {
      if (run.haggle!.phase !== 'shake') return
      for (const one of said) if (one.who === 'customer' && one.occasion === 'shake') expect(countWords(one.text)).toBeLessThanOrEqual(10)
    })
  })

  it('remembers everything in plain JSON and changes nothing it was given', () => {
    const { run, events } = table({ cust: 'looker', hand: ['silly'] }).play('silly')
    const voice = newVoice(3)
    const before = JSON.stringify([voice, run, events])
    const { said, memory } = listen(events, run, voice)
    expect(JSON.stringify([voice, run, events])).toBe(before)
    expect(JSON.parse(JSON.stringify(memory))).toEqual(memory)
    expect(listen(events, clone(run), JSON.parse(JSON.stringify(voice)) as VoiceMemory).said).toEqual(said)
  })
})

describe('what matters is said', () => {
  it('the first time the price passes the rent beats a step back, and eight rents beat both', () => {
    const events = (to: number): GameEvent[] => [played('silly', 'PRICE'), price(200, to, 'trick:silly'), step(1, 3, 'trick:silly', 'trick')]
    expect(occasions(about('looker', events(320)))).toContain('high')
    expect(occasions(about('looker', events(2400)))).toContain('absurd')
  })

  it('the soft spot beats everything but the end', () => {
    const soft: GameEvent = { e: 'soft', now: 2, goal: 2 }
    const events = [price(200, 5000, 'trick:tea'), soft]
    expect(occasions(about('looker', events))).toEqual(['soft'])
    expect(occasions(about('looker', [soft, { e: 'sold', price: 90, worth: 90, times: 1, way: 'hand' }]))[0]).toBe('sold')
  })

  it('a chain gets one answer, at its end', () => {
    const chain = Array.from({ length: 10 }, (_, i) => [price(300 + i, 301 + i, 'trick:silly'), step(1, 2, 'trick:silly', 'trick')]).flat()
    const said = about('looker', chain)
    expect(said).toHaveLength(1)
    expect(said[0]!.at).toBeGreaterThanOrEqual(chain.length - 2)
  })

  it('nobody but the shopkeeper speaks when they walk out or the grip breaks', () => {
    for (let seed = 0; seed < 20; seed++) {
      const t = table({ cust: 'looker', tile: 5, hand: ['silly'] }).play('silly')
      expect(t.phase).toBe('last')
      expect(listen(t.events, t.run, newVoice(seed)).said.filter((one) => one.who !== 'keeper')).toEqual([])
    }
  })

  it('the doorstep and the coming home hang on the walk and on the landing', () => {
    const door = table({ cust: 'phone', tile: 3, rent: 9999, hand: ['silly'], stools: [] }).play('silly')
    door.run.haggle!.soft.goal = 9
    const [said] = listen(door.events.filter((event) => event.e !== 'soft'), door.run, newVoice(2)).said.filter((one) => one.who === 'customer')
    expect(said).toMatchObject({ occasion: 'door' })
    expect(door.events.filter((event) => event.e !== 'soft')[said!.at]).toMatchObject({ e: 'walk', to: 5 })

    const home = table({ cust: 'half', tile: 2, rent: 9999, hand: ['tea'] }).play('tea')
    const [back] = listen(home.events, home.run, newVoice(2)).said.filter((one) => one.who === 'customer')
    expect(home.events[back!.at]).toMatchObject({ e: 'home' })
  })

  it('a doubt speaks up when it is flipped in the middle of a handshake', () => {
    const t = table({ cust: 'looker', tile: 0, played: 1, pile: ['doubt', 'go', 'nod', 'nod'] }).takeHand().stack('doubt').shake()
    const said = Array.from({ length: 10 }, (_, i) => listen(t.events, t.run, newVoice(i)).said).flat()
    expect(said).toContainEqual(expect.objectContaining({ who: 'keeper', speaker: 'trick:doubt', occasion: 'flip' }))
  })

  it('takes a breath after three speaking actions', () => {
    const voice = newVoice(5)
    voice.heard.streak = 3
    voice.heard.said = { 'cust:looker back': 1, 'cust:looker low': 1 }
    const events = [price(100, 120, 'trick:x'), step(1, 2, 'trick:x', 'trick')]
    const heard = Array.from({ length: 20 }, (_, i) => about('looker', events, { ...voice, chance: i }))
    expect(heard.flat()).toEqual([])
  })
})

describe('the last call', () => {
  /** They walk out; then every shout, with the trick that turns for it. */
  const lastCall = (way: 'door' | 'grip', shouts: ('half' | 'nod' | 'silly' | 'come')[]): { said: Said[]; events: GameEvent[] }[] => {
    let voice = newVoice(4)
    const t = way === 'door'
      ? table({ cust: 'looker', tile: 5, rent: 9999, favours: 9, hand: ['silly', 'come', 'nod', 'nod', 'silly'] }).play('silly')
      : table({ cust: 'looker', tile: 0, rent: 9999, favours: 9, played: 1, pile: ['silly', 'silly', 'come', 'nod'] }).takeHand().stack('silly').shake()
    return shouts.map((next, i) => {
      if (next !== 'half') t.stack(next)
      const { events } = t.act(i ? { a: 'again' } : { a: 'call', for: next === 'half' ? 'half' : 'full' })
      const heard = listen(events, t.run, voice)
      voice = heard.memory
      return { said: heard.said, events }
    })
  }

  it.each(['door', 'grip'] as const)('every shout has words, and so has what comes of it (%s)', (way) => {
    const heard = lastCall(way, ['nod', 'silly', 'come'])
    expect(heard.map(({ said }) => occasions(said).filter((occasion) => occasion !== 'soft'))).toEqual([['full', 'scheme'], ['again', 'price'], ['again', 'charm', 'sold']])
    for (const { said, events } of heard) {
      expect(said[0]!.who).toBe('keeper')
      expect(events[said[0]!.at]).toMatchObject({ e: 'shout' })
      expect(events[said[1]!.at]).toMatchObject({ e: 'flip' })
      expect(said[1]!.who).toBe('keeper')
    }
  })

  it('half the price is one shout, and then they pay', () => {
    const [heard] = lastCall('door', ['half'])
    expect(occasions(heard!.said).filter((occasion) => occasion !== 'soft')).toEqual(['half', 'sold'])
  })

  it('leaves nobody without words, however often it happens', () => {
    for (const seed of [15, 16, 17]) {
      playRun(seed, 12, (said, events) => {
        const shouted = events.filter((event) => event.e === 'shout' || (event.e === 'flip' && event.good !== undefined))
        expect(said.filter((one) => one.speaker === 'shout')).toHaveLength(shouted.length)
      })
    }
  })
})

describe('memory of earlier runs', () => {
  const greet = (met?: Met, cust = 'looker'): string | undefined => {
    const t = table({ cust })
    return listen(t.events, t.run, newVoice(1), met).said[0]?.occasion
  }

  it('they greet you the way they remember you', () => {
    expect(greet()).toBe('enter')
    expect(greet('dear')).toBe('again.dear')
    expect(greet('family')).toBe('again.family')
    // The Kid has never paid a fortune, so there is no line for it.
    expect(greet('dear', 'kid')).toBe('enter')
  })

  it('a sale is remembered by what was paid', () => {
    const sale = (patch: Partial<Sale>): Sale => ({
      way: 'hand', price: 400, favours: 1, biscuit: 0, soft: false, cust: 'looker', goods: 'lamp', day: 0, slot: 0,
      worth: 60, rent: 300, played: 9, tricks: {}, homes: 1, homesFrom: [], shakes: 0, risky: 0, risks: [], left: '', asked: 0, flips: 0, seated: false, ...patch,
    })
    expect(metAs(sale({}), false)).toBeUndefined()
    expect(metAs(sale({}), true)).toBe('family')
    expect(metAs(sale({ price: 1500 }), false)).toBe('dear')
    expect(metAs(sale({ price: 299 }), false)).toBe('cheap')
    expect(metAs(sale({ way: 'lost', price: 0 }), false)).toBe('left')
    expect(metAs(sale({ price: 1, rent: 0 }), false)).toBe('cheap')
  })
})

describe('regulars', () => {
  it('speak from their stool when their gift works', () => {
    const run = table({ rent: 300, tile: 5, stools: ['kid', 'looker'] }).run
    const events: GameEvent[] = [{ e: 'rule', by: 'gift:looker' }, { e: 'blocked', tile: 5, by: 'gift:looker' }]
    const said = Array.from({ length: 10 }, (_, i) => about('phone', events, newVoice(i), run)).flat()
    expect(said.length).toBeGreaterThan(3)
    for (const one of said) expect(one).toMatchObject({ who: 'regular', stool: 1, speaker: 'cust:looker', occasion: 'stool', at: 0 })
  })
})

describe('habits have words of their own', () => {
  it.each<[string, string, GameEvent[]]>([
    ['phone', 'habit.back', [move('back'), step(1, 4, 'cust:phone', 'move')]],
    ['phone', 'habit.closer', [move('closer')]],
    ['napper', 'habit.sleep', [move('sleep')]],
    ['napper', 'habit', [move('back'), step(0, 4, 'cust:napper', 'move')]],
    ['contra', 'habit', [move('turn')]],
    ['critic', 'habit.closer', [move('closer'), step(3, 2, 'cust:critic', 'move')]],
    ['gambler', 'habit', [move('flip'), { e: 'flip', uid: 0, id: 'tea', types: ['CHARM'], by: 'cust:gambler' }]],
    ['auntie', 'habit', [move('pocket'), { e: 'card', uid: 0, id: 'loss', from: 'hand', to: 'pocket', by: 'cust:auntie' }]],
    ['auntie', 'empty', [{ e: 'home', tile: 2, x: 1.4, from: 1, to: 2, n: 1 }, { e: 'card', uid: 0, id: 'loss', from: 'pocket', to: 'hand', by: 'cust:auntie' }]],
    ['poet', 'habit.rhyme', [played('tea', 'CHARM'), price(100, 110, 'cust:poet', 'mul')]],
    ['parrot', 'habit', [move('repeat'), { e: 'happen', uid: 0, id: 'tea', n: 1, of: 1, by: 'cust:parrot' }]],
    ['seer', 'habit.false', [step(1, 3, 'cust:seer')]],
    ['seer', 'habit.true', [price(100, 125, 'cust:seer', 'mul')]],
    ['guide', 'habit.there', [move('tile')]],
    ['judge', 'habit', [played('nod', 'SCHEME'), { e: 'struck', uid: 0, id: 'nod', by: 'cust:judge' }]],
    ['hiccup', 'habit', [step(1, 2, 'cust:hiccup')]],
    ['couple', 'habit.her', [move('back'), step(1, 2, 'cust:couple', 'move')]],
    ['parents', 'habit.sleep', [move('sleep')]],
    ['twins', 'habit', [{ e: 'happen', uid: 0, id: 'nod', n: 2, of: 2 }]],
    ['magician', 'habit.up', [move('turn'), price(112, 211, 'cust:magician', 'set')]],
    ['magician', 'habit.same', [move('turn')]],
    ['ghost', 'habit.wall', [step(5, 0, 'cust:ghost')]],
    ['rival', 'habit.nothing', [move('undo')]],
  ])('%s: %s', (cust, occasion, events) => {
    const said = Array.from({ length: 6 }, (_, i) => about(cust, events, newVoice(i))).flat()
    expect(occasions(said)).toContain(occasion)
  })
})

describe('lines that only fit some moments', () => {
  it.each(Object.keys(particular))('%s is the beginning of exactly one line', (beginning) => {
    const all = Object.values(lines).flatMap((speaker) => Object.values(speaker).flat())
    expect(all.filter((line) => line.startsWith(beginning))).toHaveLength(1)
  })

  it('nobody shouts "Come back!" across the counter', () => {
    const t = table({ cust: 'looker', tile: 0, hand: ['come'] }).play('come')
    for (let seed = 0; seed < 10; seed++) expect(listen(t.events, t.run, newVoice(seed)).said.filter((one) => one.who === 'keeper')).toEqual([])
  })
})

describe('scenes that are no haggle', () => {
  const scenes = { street: { empty: ['One.', 'Two.'] }, 'cust:looker': { stool: ['Hm.'] } }

  it('the street speaks in order, and then falls silent', () => {
    let memory = newVoice(4)
    const heard = Array.from({ length: 3 }, () => {
      const next = recite('street', 'empty', memory, undefined, scenes)
      memory = next.memory
      return next.said[0]?.text
    })
    expect(heard).toEqual(['One.', 'Two.', undefined])
  })

  it('a regular speaks from the stool, and nobody speaks without a line', () => {
    const { run } = table({ stools: ['kid', 'looker'] })
    expect(recite('cust:looker', 'stool', newVoice(1), run, scenes).said[0]).toMatchObject({ who: 'regular', stool: 1, text: 'Hm.' })
    expect(recite('landlord', 'biscuit', newVoice(1), run, scenes).said).toEqual([])
  })
})
