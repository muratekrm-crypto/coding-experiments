// How loud something seems, after ITU-R BS.1770: the ear cares little for the lowest tones and more for the high ones.
import { filter, RATE, seconds, type Sound } from './synth/dsp.ts'

const weighted = (sound: Sound): Sound => filter(filter(sound, 'highshelf', 1682, 0.707, 4), 'high', 38, 0.5)

/** Mean level of the loudest eighth of a second. Shorter sounds count as quieter, as they do for the ear. */
export function loudness(sound: Sound): number {
  const heard = weighted(sound)
  const size = seconds(0.125)
  let sum = 0
  let top = 0
  for (let i = 0; i < heard.length; i++) {
    sum += heard[i]! ** 2 - (i >= size ? heard[i - size]! ** 2 : 0)
    top = Math.max(top, sum)
  }
  return Math.sqrt(top / size)
}

/** Seconds until a blown or bowed note has half its strength. */
export function lead(sound: Sound): number {
  const size = seconds(0.01)
  const level = (from: number): number => {
    let sum = 0
    for (let i = from; i < from + size; i++) sum += sound[i]! ** 2
    return sum
  }
  let full = 0
  for (let i = 0; i < Math.min(sound.length - size, RATE); i += size) full = Math.max(full, level(i))
  let i = 0
  while (level(i) < full / 4) i += size
  return i / RATE
}
