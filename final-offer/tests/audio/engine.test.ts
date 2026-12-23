import { afterEach, describe, expect, it, vi } from 'vitest'
import { tapes } from '../../src/audio/bank.ts'
import { cues, type CueName, type Kit } from '../../src/audio/cues.ts'
import type { Desk, How } from '../../src/audio/desk.ts'
import { sound, type Sound } from '../../src/audio/engine.ts'
import { audio, pieces } from '../../src/audio/index.ts'
import { kits } from '../../src/audio/players.ts'

const takes = Object.assign({}, ...tapes.map((tape) => tape.takes)) as Record<string, number[][]>
const every = Object.keys(cues) as CueName[]
/** One set of parameters that suits every cue. */
const params = { edge: 'price', n: 3, from: 100, to: 250, tile: 5, x: 3, done: true, risk: 0.5, good: true, amount: 0.5, open: true, size: 0.5, last: true }

function useEverything(game: Sound): void {
  game.unlock()
  game.listen({} as Window)
  for (const name of every) (game.cue as (name: CueName, params: object) => void)(name, params)
  game.music.set('monday', { tension: 0.5 })
  game.music.set('no such piece')
  game.music.stop('dead')
  game.volume('music', 0.5)
  game.mute(true)
  game.mute(false)
  const { seconds, beats } = game.mumble('looker', { length: 5, mood: 'leaving' })
  expect(seconds).toBeGreaterThan(0.5)
  expect(beats).toHaveLength(5)
  game.mumble('nobody')
}

afterEach(() => vi.unstubAllGlobals())

describe('the promise never to throw', () => {
  it('holds without any WebAudio', async () => {
    useEverything(audio)
    expect(await audio.load()).toBe(false)
    useEverything(audio)
    expect(audio.state()).toBe('silent')
  })

  it('holds when the browser refuses', async () => {
    const broken = sound(pieces, () => ({ state: 'suspended', currentTime: 0, resume: () => Promise.reject(new Error('not allowed')) }) as unknown as AudioContext)
    useEverything(broken)
    expect(await broken.load()).toBe(false)
    expect(broken.state()).toBe('waiting')
  })

  it('holds when every node is broken', async () => {
    const buffer = { sampleRate: 44100, getChannelData: () => new Float32Array(9000) }
    vi.stubGlobal('OfflineAudioContext', class { decodeAudioData = () => Promise.resolve(buffer) })
    const broken = sound(pieces, () => ({ state: 'running', currentTime: 1, resume: () => Promise.resolve() }) as unknown as AudioContext)
    broken.unlock()
    await broken.load()
    useEverything(broken)
  })
})

describe('the bank', () => {
  it('is smaller than 2.5 MB', () => expect(tapes.reduce((sum, tape) => sum + tape.data.length, 0)).toBeLessThan(2.5e6))

  it('holds every stroke of every drum', () => {
    for (const kit of Object.values(kits)) for (const [take] of Object.values(kit)) expect(takes).toHaveProperty(take)
  })

  it('has at least four takes, or a changing pitch, of everything that comes often', () => {
    for (const often of ['touch', 'lift', 'slide', 'put', 'bead', 'slipper', 'coin', 'shuffle', 'paper']) expect(takes[often]?.length, often).toBeGreaterThanOrEqual(4)
  })
})

describe('cues', () => {
  const spoken = 'a voice'
  function rehearse(name: CueName, values: object = params): { name: string; how: How }[] {
    const played: { name: string; how: How }[] = []
    const desk = {
      ctx: { currentTime: 0 }, random: () => 0.4, duck: () => undefined, later: () => undefined, work: () => undefined,
      play: (take: string, how: How) => void played.push({ name: take, how }), say: (_: unknown, __: number, how: How) => void played.push({ name: spoken, how }),
    } as unknown as Desk
    const music = { set: () => undefined, stop: () => undefined, land: () => undefined, tile: (n: number) => 74 + n, step: () => 0.25 } as unknown as Kit['music']
    ;(cues[name] as (kit: Kit, params: unknown) => void)({ desk, music }, values)
    return played
  }

  it.each(every.filter((name) => name !== 'relief'))('%s plays sounds that exist, at sane levels and times', (name) => {
    const played = rehearse(name)
    expect(played.length).toBeGreaterThan(0)
    for (const { name: take, how } of played) {
      if (take !== spoken) expect(takes, take).toHaveProperty(take)
      expect(how.level).toBeGreaterThan(-40)
      expect(how.level).toBeLessThanOrEqual(6)
      expect(how.at).toBeGreaterThanOrEqual(0)
      expect(how.at).toBeLessThan(2)
    }
  })

  it('lets the landlord bite louder than everything else, and gives the half less than a whole', () => {
    const bite = (size: number) => rehearse('crunch', { size })[0]!
    expect(bite(1)).toMatchObject({ name: 'crunch', how: { room: 0 } })
    for (const name of every) for (const { how } of rehearse(name)) expect(how.level).toBeLessThanOrEqual(bite(1).how.level!)
    expect(bite(0.4)).toMatchObject({ name: 'munch' })
    expect(bite(0.3).how.level).toBeLessThan(bite(0.4).how.level!)
  })

  it('stops the music for a break, a last call, a shout and a sale', () => {
    for (const name of ['break', 'lastcall', 'shout', 'sold'] as const) {
      const stop = vi.fn()
      const desk = { ctx: { currentTime: 0 }, random: () => 0.4, play: () => undefined, say: () => undefined } as unknown as Desk
      ;(cues[name] as (kit: Kit, params: object) => void)({ desk, music: { stop, tile: (n: number) => 74 + n } as unknown as Kit['music'] }, {})
      expect(stop).toHaveBeenCalledWith('dead')
    }
  })

  it('answers the hand within 50 ms', () => {
    for (const name of ['hover', 'pick', 'play', 'bead', 'step', 'price', 'home', 'button', 'swallow'] as const) expect(Math.min(...rehearse(name).map(({ how }) => how.at!))).toBeLessThan(0.05)
  })

  it('climbs the scale towards the door and comes down it again', () => {
    const notes = (from: number, to: number) => rehearse('step', { from, to }).filter(({ name }) => name === 'kanun').map(({ how }) => how.note)
    expect(notes(1, 4)).toEqual([76, 77, 78])
    expect(notes(4, 1)).toEqual([77, 76, 75])
  })

  it('makes a homecoming bigger with the multiplier', () => {
    const drum = (x: number) => rehearse('home', { tile: 3, x }).find(({ name }) => name === 'davul')!.how.level!
    expect(drum(1.1)).toBeLessThan(drum(1.5))
    expect(drum(1.5)).toBeLessThan(drum(3))
  })

  it('has as many price ticks as the change deserves', () => {
    const ticks = (to: number) => rehearse('price', { from: 100, to }).length
    expect(ticks(110)).toBeLessThan(ticks(300))
    expect(ticks(300)).toBeLessThan(ticks(1500))
  })
})
