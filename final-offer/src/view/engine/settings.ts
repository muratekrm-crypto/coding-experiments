/** What the player chose. The app may change it at any time; it is read at every use. */
export interface Settings {
  /** Less motion: no shaking, no hit stop, no swinging in. */
  calm: boolean
  noFlash: boolean
}

export function defaultSettings(): Settings {
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  return { calm, noFlash: calm }
}
