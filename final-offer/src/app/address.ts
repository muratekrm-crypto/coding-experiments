/** What the address of the page asks for: `?seed=abc&speed=8&scene=settings&mute&clock=manual`. */
export interface Wishes {
  seed?: number
  speed?: number
  scene?: string
  mute: boolean
  manual: boolean
}

export function readAddress(search: string): Wishes {
  const query = new URLSearchParams(search)
  const seed = query.get('seed')?.trim()
  const speed = Number(query.get('speed'))
  const scene = query.get('scene')
  return {
    ...(seed && { seed: seedOf(seed) }),
    ...(speed > 0 && speed <= 64 && { speed }),
    ...(scene && { scene }),
    mute: query.has('mute'),
    manual: query.get('clock') === 'manual',
  }
}

/** A number is itself; a word becomes one. */
export function seedOf(word: string): number {
  if (/^\d{1,9}$/.test(word)) return Number(word)
  let hash = 0x811c9dc5
  for (const letter of word.toLowerCase()) hash = Math.imul(hash ^ letter.codePointAt(0)!, 0x01000193)
  return (hash >>> 0) % 1e9
}
