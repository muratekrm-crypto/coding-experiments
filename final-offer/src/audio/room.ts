// A small stone hall, computed: the first echoes from its walls, then a tail that loses its high tones first.
import { dice } from './random.ts'

const size = [11, 7.5, 5] as const // metres
const speaker = [3, 3.6, 1.6] as const
const listener = [7.5, 4.1, 1.5] as const
const t60 = 1.35
const speed = 343

export function room(ctx: BaseAudioContext): AudioBuffer {
  const rate = ctx.sampleRate
  const buffer = ctx.createBuffer(2, Math.round(rate * 1.7), rate)
  const sides = [buffer.getChannelData(0), buffer.getChannelData(1)] as const
  walls(sides, rate)
  sides.forEach((side, i) => tail(side, rate, 77 + i))
  // One unit of energy, so that "room 0.3" means the same whatever the hall is like.
  const energy = Math.sqrt(sides.reduce((sum, side) => sum + side.reduce((s, x) => s + x * x, 0), 0) / 2)
  for (const side of sides) for (let i = 0; i < side.length; i++) side[i]! /= energy
  return buffer
}

/** Mirror images of the source behind the walls, up to three bounces. */
function walls(sides: readonly [Float32Array, Float32Array], rate: number): void {
  const direct = Math.hypot(...listener.map((x, i) => x - speaker[i]!))
  const range = [-2, -1, 0, 1, 2]
  for (const i of range) for (const j of range) for (const k of range) {
    const bounces = Math.abs(i) + Math.abs(j) + Math.abs(k)
    if (!bounces || bounces > 3) continue
    const [x, y, z] = [i, j, k].map((n, axis) => n * size[axis]! + (n % 2 ? size[axis]! - speaker[axis]! : speaker[axis]!) - listener[axis]!) as [number, number, number]
    const way = Math.hypot(x, y, z)
    const at = Math.round(((way - direct) / speed) * rate)
    const loud = (direct / way) * 0.8 ** bounces * ((i + j + k) % 2 ? -1 : 1)
    const side = Math.max(-1, Math.min(1, (1.4 * y) / way))
    sides[0][at]! += loud * Math.sqrt((1 - side) / 2)
    sides[1][at]! += loud * Math.sqrt((1 + side) / 2)
  }
}

function tail(side: Float32Array, rate: number, seed: number): void {
  const random = dice(seed)
  const soften = 1 - Math.exp((-2 * Math.PI * 2600) / rate)
  const begin = 0.012 * rate
  let low = 0
  for (let i = 0; i < side.length; i++) {
    const t = i / rate
    const noise = random() + random() - 1
    low += (noise - low) * soften
    const grow = Math.min(1, Math.max(0, (i - begin) / (0.05 * rate)))
    const stop = Math.min(1, (side.length - i) / (0.2 * rate))
    side[i]! += grow * stop * 0.05 * (low * 1.6 * 10 ** ((-3 * t) / t60) + (noise - low) * 0.5 * 10 ** ((-3 * t) / (t60 * 0.42)))
  }
}
