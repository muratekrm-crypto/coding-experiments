import { describe, expect, it } from 'vitest'
import { speak } from '../../src/audio/formant.ts'
import { dice } from '../../src/audio/random.ts'
import { mumble, plan, shouting, syllables, voices, type Mood } from '../../src/audio/voices.ts'

const tile = (n: number): number => 74 + n
const mean = (list: number[]): number => list.reduce((sum, x) => sum + x, 0) / list.length

describe('mumbling', () => {
  it.each(Object.keys(voices))('%s makes a sound that is loud enough, never too loud and quiet at both ends', (who) => {
    for (const { voice, plan: part } of plan(who, { length: 8 }, dice(3), tile)) {
      const sound = speak(part, voice, 24000, dice(4))
      expect(sound.every((x) => Number.isFinite(x) && Math.abs(x) <= 1)).toBe(true)
      expect(Math.max(...sound.map(Math.abs))).toBeGreaterThan(0.9)
      expect(Math.abs(sound[0]!) + Math.abs(sound.at(-1)!)).toBeLessThan(0.01)
    }
  })

  it('has as many syllables as it is asked for, one after the other', () => {
    const [{ plan: part }] = plan('rifat', { length: 9 }, dice(1), tile) as [ReturnType<typeof plan>[0]]
    expect(part).toHaveLength(9)
    part.slice(1).forEach((s, i) => expect(s.at).toBeGreaterThanOrEqual(part[i]!.at + part[i]!.length - 1e-9))
  })

  it('goes up at the end when Miss Just-Looking is only looking', () => {
    const last = (seed: number) => plan('looker', { length: 7 }, dice(seed), tile)[0]!.plan.at(-1)!
    for (let seed = 0; seed < 20; seed++) expect(last(seed).to).toBeGreaterThan(voices.looker!.pitch * 1.15)
  })

  it('gives nobody on stage the pitch and the speed of somebody else', () => {
    const list = Object.entries(voices)
    const near = (a: number, b: number) => Math.max(a, b) / Math.min(a, b) < 1.15
    list.forEach(([a, one], i) => { for (const [b, other] of list.slice(i + 1)) expect(near(one.pitch, other.pitch) && near(one.speed, other.speed), `${a} and ${b}`).toBe(false) })
  })

  it('stops Mr. Half-Price in the middle, twice', () => {
    const [{ plan: part }] = plan('half', { length: 8 }, dice(1), tile) as [ReturnType<typeof plan>[0]]
    expect(part.filter((s) => s.cut)).toHaveLength(2)
    expect(part.at(-1)!.cut).toBe(true)
  })

  it('lets the Contrarian say one word on every pitch', () => {
    const [{ plan: part }] = plan('contra', { length: 9 }, dice(1), tile) as [ReturnType<typeof plan>[0]]
    expect(new Set(part.map((s) => s.consonant + s.vowel))).toEqual(new Set(['no']))
    expect(Math.max(...part.map((s) => s.from)) / Math.min(...part.map((s) => s.from))).toBeGreaterThan(1.8)
  })

  it('gets quieter in a long line and does not finish the longest', () => {
    const long = plan('rifat', { length: 30 }, dice(1), tile)[0]!.plan
    expect(long.length).toBeLessThanOrEqual(13)
    expect(mean(long.slice(-4).map((s) => s.loud))).toBeLessThan(mean(long.slice(0, 4).map((s) => s.loud)) * 0.8)
  })

  it('leaves the shy one and the landlord nearly silent', () => {
    expect(mumble(undefined, tile, 'shy', { length: 12 }).beats).toHaveLength(3)
    expect(mumble(undefined, tile, 'landlord', { length: 12 }).beats).toHaveLength(1)
  })

  it('shouts "Half price!" shorter than "My friend! Come back!"', () => {
    expect(shouting('half').beats).toHaveLength(2)
    expect(shouting('full').beats).toHaveLength(4)
    expect(shouting('half').seconds).toBeLessThan(shouting('full').seconds)
  })

  it('is higher when shocked than when leaving', () => {
    const pitch = (mood: Mood) => mean(plan('rifat', { length: 12, mood }, dice(5), tile)[0]!.plan.map((s) => s.from))
    expect(pitch('shocked')).toBeGreaterThan(pitch('leaving') * 1.25)
  })

  it('gives the man on the phone a second voice that does not wait', () => {
    const phrases = plan('phone', { length: 9 }, dice(2), tile)
    expect(new Set(phrases.map(({ voice }) => voice))).toEqual(new Set([voices.phone, voices.wife]))
  })

  it('lets Hikmet ring like a doorbell, in the key of the piece', () => {
    const [{ plan: bell }] = plan('hikmet', {}, dice(1), tile) as [ReturnType<typeof plan>[0]]
    expect(bell).toHaveLength(2)
    expect(12 * Math.log2(bell[0]!.to / bell[1]!.to)).toBeCloseTo(2)
  })

  it('tells the puppet when to open its mouth, even in silence', () => {
    const { seconds, beats } = mumble(undefined, tile, 'napper', { length: 14 })
    expect(beats).toHaveLength(4)
    expect(seconds).toBeGreaterThan(beats.at(-1)!)
  })

  it('counts syllables', () => {
    expect(syllables('My friend! Come back!')).toBe(4)
    expect(syllables('Hm.')).toBe(1)
  })
})
