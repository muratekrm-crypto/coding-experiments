import { describe, expect, it } from 'vitest'
import { loudness } from '../../tools/audio/measure.ts'
import { drone, violin } from '../../tools/audio/synth/bow.ts'
import { hertz, peak, pitch, type Sound } from '../../tools/audio/synth/dsp.ts'
import { ney } from '../../tools/audio/synth/reed.ts'
import { kanun, ud } from '../../tools/audio/synth/strings.ts'

const off = (sound: Sound, midi: number): number => 1200 * Math.log2(pitch(sound, hertz(midi), 0.35) / hertz(midi))

describe('instruments are in tune', () => {
  it.each([42, 58, 74])('ud %i', (note) => expect(Math.abs(off(ud(note, 0.9, 1), note))).toBeLessThan(6))
  it.each([61, 73, 85])('kanun %i', (note) => expect(Math.abs(off(kanun(note, 0.9, 1), note))).toBeLessThan(6))
  it.each([60, 70, 84])('ney %i', (note) => expect(Math.abs(off(ney(note, 1, 1.2), note))).toBeLessThan(5))
  it.each([55, 69, 84])('violin %i', (note) => expect(Math.abs(off(violin(note, 1, 1.2), note))).toBeLessThan(8))
  it('drone', () => expect(Math.abs(off(drone(38, 1, 2.5), 38))).toBeLessThan(8))
})

describe('takes', () => {
  it('are the same every time they are made', () => expect(ud(62, 0.5, 7)).toEqual(ud(62, 0.5, 7)))
  it('begin and end in silence, without clipping', () => {
    for (const sound of [ud(62, 1, 1), kanun(73, 1, 2), ney(70, 3, 0.8), violin(69, 4, 0.8)]) {
      expect(Math.abs(sound[0]!)).toBeLessThan(0.002)
      expect(Math.abs(sound.at(-1)!)).toBeLessThan(0.002)
      expect(peak(sound)).toBeLessThanOrEqual(1)
      expect(loudness(sound)).toBeGreaterThan(0.05)
    }
  })
})
