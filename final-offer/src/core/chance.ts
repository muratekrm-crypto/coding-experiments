import type { RunState, Stream } from './types.ts'

const streams: Stream[] = ['street', 'goods', 'offers', 'table', 'night']

/** One number per stream, spread out so that neighbouring seeds have nothing in common. */
export function newChance(seed: number): Record<Stream, number> {
  const chance = {} as Record<Stream, number>
  streams.forEach((stream, i) => { chance[stream] = Math.imul((seed ^ (i + 1) * 0x9e3779b9) | 0, 0x85ebca6b) | 0 })
  return chance
}

/** Mulberry32: advances the stream and returns a number from 0 up to 1. */
export function roll(run: RunState, stream: Stream): number {
  const a = (run.chance[stream] = (run.chance[stream] + 0x6d2b79f5) | 0)
  let t = Math.imul(a ^ (a >>> 15), 1 | a)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

/** A whole number from 0 up to n − 1. */
export function dice(run: RunState, stream: Stream, n: number): number {
  return Math.floor(roll(run, stream) * n)
}

export function shuffle<T>(run: RunState, stream: Stream, list: T[]): T[] {
  for (let i = list.length - 1; i > 0; i--) {
    const j = dice(run, stream, i + 1)
    const swap = list[i]!
    list[i] = list[j]!
    list[j] = swap
  }
  return list
}
