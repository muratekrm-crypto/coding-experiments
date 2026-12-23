import { setLargeText } from './text.ts'

/** What the player chose. The app may change it at any time; it is read at every use. */
export interface Settings {
  /** Less motion: no shaking, no hit stop, no swinging in. */
  calm: boolean
  noFlash: boolean
  /** Small words are a fifth larger. */
  largeText: boolean
}

export function defaultSettings(): Settings {
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  let largeText = false
  return {
    calm,
    noFlash: calm,
    get largeText() { return largeText },
    set largeText(on) {
      largeText = on
      setLargeText(on)
    },
  }
}
