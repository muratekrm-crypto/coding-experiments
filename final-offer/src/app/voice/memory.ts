import type { Lines } from '../../content/types.ts'

/** What one haggle remembers about its own talk. */
export interface Heard {
  /** How often each occasion was spoken, by speaker and occasion. */
  said: Record<string, number>
  /** Actions in a row in which somebody spoke. */
  streak: number
  /** What the last answer was about. */
  last: string
}

/** Everything the voice remembers in a run. Plain JSON, part of the save. */
export interface VoiceMemory {
  /** The voice's own stream of chance. It has nothing to do with the five of the game. */
  chance: number
  /** Lines that were heard, by speaker and occasion, the latest one last. */
  used: Record<string, number[]>
  /** Tricks that were silent the last time they were played. */
  silent: string[]
  heard: Heard
}

export const newHeard = (): Heard => ({ said: {}, streak: 0, last: '' })
export const newVoice = (seed: number): VoiceMemory => ({ chance: (seed ^ 0x5bd1e995) | 0, used: {}, silent: [], heard: newHeard() })

export function copyVoice(memory: VoiceMemory): VoiceMemory {
  return {
    chance: memory.chance,
    used: Object.fromEntries(Object.entries(memory.used).map(([key, heard]) => [key, heard.slice()])),
    silent: memory.silent.slice(),
    heard: { ...memory.heard, said: { ...memory.heard.said } },
  }
}

export const keyOf = (speaker: string, occasion: string): string => `${speaker} ${occasion}`

/** Mulberry32, a number from 0 up to 1. */
export function roll(memory: VoiceMemory): number {
  const a = (memory.chance = (memory.chance + 0x6d2b79f5) | 0)
  let t = Math.imul(a ^ (a >>> 15), 1 | a)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

/** Said from the first line to the last, and then no more: Friday is a scene, not a haggle. */
const inOrder = new Set([
  ...['act.1', 'act.2', 'act.3', 'back', 'home', 'door', 'shake', 'walk', 'called', 'stay'].map((occasion) => keyOf('cust:buyer', occasion)),
  ...['empty', 'quiet', 'sold', 'open'].map((occasion) => keyOf('street', occasion)),
  keyOf('landlord', 'biscuit'),
])

export interface Wish {
  /** Lines that would not fit this moment. */
  fits?: (line: string) => boolean
  /** The shortest one, and nothing long. */
  short?: boolean
}

const SHORT = 10

/** An unused line for this occasion, or an old one once all have been heard; nothing if none fits. */
export function pick(memory: VoiceMemory, lines: Lines, speaker: string, occasion: string, wish: Wish = {}): string | undefined {
  const all = lines[speaker]?.[occasion] ?? []
  const key = keyOf(speaker, occasion)
  const ordered = inOrder.has(key)
  const used = (memory.used[key] ?? []).filter((i) => i < all.length)
  const fits = all.flatMap((line, i) => ((wish.fits?.(line) ?? true) && !(wish.short && countWords(line) > SHORT) ? [i] : []))
  let open = fits.filter((i) => !used.includes(i))
  if (!open.length) {
    // An unused line that does not fit now is no reason to say an old one.
    if (ordered || used.length < all.length) return undefined
    // The half that was heard longest ago may come back.
    used.splice(0, Math.ceil(used.length / 2))
    open = fits.filter((i) => !used.includes(i))
    if (!open.length) return undefined
  }
  const i = ordered ? open[0]! : wish.short ? shortest(all, open) : open[Math.floor(roll(memory) * open.length)]!
  memory.used[key] = [...used, i]
  return all[i]!
}

const shortest = (all: string[], open: number[]): number => open.reduce((best, i) => (all[i]!.length < all[best]!.length ? i : best))

export const countWords = (line: string): number => line.split(/\s+/u).filter((word) => /[\p{L}\p{N}]/u.test(word)).length
