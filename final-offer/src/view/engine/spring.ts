export interface SpringOptions {
  /** Pull towards the target per second², 60 (slow lamp) to 600 (tight). */
  stiffness?: number
  /** Loss of speed per second. Below 2 × √stiffness it swings. */
  damping?: number
  value?: number
  target?: number
  /** Below this distance and speed it counts as still. Use about 0.0005 for angles, 0.05 for pixels. */
  precision?: number
  apply?(value: number): void
}

/** The bare physics, solved exactly: ten short steps end where one long step ends. */
export interface SpringState {
  value: number
  velocity: number
  target: number
  still: boolean
}

export function stepSpring(s: SpringState, stiffness: number, damping: number, precision: number, seconds: number): void {
  if (s.still) return
  const x = s.value - s.target
  const v = s.velocity
  const a = damping / 2
  const spread = stiffness - a * a
  const fade = Math.exp(-a * seconds)
  let offset: number
  let velocity: number
  if (spread > 1e-6) {
    const w = Math.sqrt(spread)
    const cos = Math.cos(w * seconds)
    const sin = Math.sin(w * seconds)
    const b = (v + a * x) / w
    offset = fade * (x * cos + b * sin)
    velocity = fade * ((b * w - a * x) * cos - (x * w + a * b) * sin)
  } else if (spread < -1e-6) {
    const w = Math.sqrt(-spread)
    const slow = -a + w
    const fast = -a - w
    const c = (v - fast * x) / (2 * w)
    const d = x - c
    offset = c * Math.exp(slow * seconds) + d * Math.exp(fast * seconds)
    velocity = c * slow * Math.exp(slow * seconds) + d * fast * Math.exp(fast * seconds)
  } else {
    const b = v + a * x
    offset = fade * (x + b * seconds)
    velocity = fade * (b - a * (x + b * seconds))
  }
  s.value = s.target + offset
  s.velocity = velocity
  // Speed counts in units per tenth of a second, so that a slow long swing is not cut off at its turning point.
  if (Math.abs(offset) < precision && Math.abs(velocity) < precision * 10) rest(s)
}

export function rest(s: SpringState): void {
  s.value = s.target
  s.velocity = 0
  s.still = true
}
