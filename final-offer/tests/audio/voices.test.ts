import { describe, expect, it } from 'vitest'
import { speak } from '../../src/audio/formant.ts'
import { dice } from '../../src/audio/random.ts'
import { mumble, plan, syllables, voices, type Mood } from '../../src/audio/voices.ts'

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
