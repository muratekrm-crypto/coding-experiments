// The workbench: noise, filters, resonators and convolution, all at one sample rate.
import { between, dice, type Random } from '../../../src/audio/random.ts'

export { between, type Random }
export const RATE = 44100

export type Sound = Float64Array

export const seconds = (time: number): number => Math.round(time * RATE)
export const silence = (time: number): Sound => new Float64Array(seconds(time))
export const db = (decibels: number): number => 10 ** (decibels / 20)
export const cents = (amount: number): number => 2 ** (amount / 1200)
export const hertz = (midi: number): number => 440 * 2 ** ((midi - 69) / 12)

export const random = dice
export const gauss = (rnd: Random): number => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd())

export function noise(time: number, rnd: Random): Sound {
  return silence(time).map(() => gauss(rnd) * 0.33)
}

/** Fills a sound from a function of time in seconds. */
export const draw = (time: number, at: (t: number, i: number) => number): Sound => silence(time).map((_, i) => at(i / RATE, i))

export function add(into: Sound, sound: ArrayLike<number>, at = 0, gain = 1): Sound {
  const start = seconds(at)
  const end = Math.min(into.length, start + sound.length)
  for (let i = Math.max(0, start); i < end; i++) into[i]! += sound[i - start]! * gain
  return into
}
export const mix = (time: number, ...parts: [ArrayLike<number>, number?, number?][]): Sound =>
  parts.reduce((all, [sound, gain = 1, at = 0]) => add(all, sound, at, gain), silence(time))

export const peak = (sound: ArrayLike<number>): number => {
  let top = 0
  for (let i = 0; i < sound.length; i++) top = Math.max(top, Math.abs(sound[i]!))
  return top
}
export const toPeak = (sound: Sound, level = 1): Sound => {
  const gain = level / (peak(sound) || 1)
  return sound.map((x) => x * gain)
}

/** Raised-cosine edges, so that nothing begins or ends with a click. */
export function fade(sound: Sound, attack: number, release: number): Sound {
  const a = seconds(attack)
  const r = seconds(release)
  const n = sound.length
  return sound.map((x, i) => {
    const up = i < a ? 0.5 - 0.5 * Math.cos((Math.PI * i) / a) : 1
    const down = n - 1 - i < r ? 0.5 - 0.5 * Math.cos((Math.PI * (n - 1 - i)) / r) : 1
    return x * up * down
  })
}

type Kind = 'low' | 'high' | 'band' | 'peak' | 'lowshelf' | 'highshelf'
/** Second-order filter after the Audio EQ Cookbook. `at` may be a function of time for sweeps. */
export function filter(sound: Sound, kind: Kind, at: number | ((t: number) => number), q = 0.707, gain = 0): Sound {
  const out = new Float64Array(sound.length)
  const moving = typeof at === 'function'
  let [b0, b1, b2, a1, a2] = coefficients(kind, moving ? at(0) : at, q, gain)
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0
  for (let i = 0; i < sound.length; i++) {
    if (moving && i % 32 === 0) [b0, b1, b2, a1, a2] = coefficients(kind, at(i / RATE), q, gain)
    const x = sound[i]!
    const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2
    x2 = x1; x1 = x; y2 = y1; y1 = y
    out[i] = y
  }
  return out
}

function coefficients(kind: Kind, frequency: number, q: number, gain: number): [number, number, number, number, number] {
  const w = (2 * Math.PI * Math.min(Math.max(frequency, 5), RATE * 0.47)) / RATE
  const cos = Math.cos(w)
  const alpha = Math.sin(w) / (2 * q)
  const a = 10 ** (gain / 40)
  const s = 2 * Math.sqrt(a) * alpha
  const [b0, b1, b2, a0, a1, a2] = {
    low: [(1 - cos) / 2, 1 - cos, (1 - cos) / 2, 1 + alpha, -2 * cos, 1 - alpha],
    high: [(1 + cos) / 2, -1 - cos, (1 + cos) / 2, 1 + alpha, -2 * cos, 1 - alpha],
    band: [alpha, 0, -alpha, 1 + alpha, -2 * cos, 1 - alpha],
    peak: [1 + alpha * a, -2 * cos, 1 - alpha * a, 1 + alpha / a, -2 * cos, 1 - alpha / a],
    lowshelf: [
      a * (a + 1 - (a - 1) * cos + s), 2 * a * (a - 1 - (a + 1) * cos), a * (a + 1 - (a - 1) * cos - s),
      a + 1 + (a - 1) * cos + s, -2 * (a - 1 + (a + 1) * cos), a + 1 + (a - 1) * cos - s,
    ],
    highshelf: [
      a * (a + 1 + (a - 1) * cos + s), -2 * a * (a - 1 + (a + 1) * cos), a * (a + 1 + (a - 1) * cos - s),
      a + 1 - (a - 1) * cos + s, 2 * (a - 1 - (a + 1) * cos), a + 1 - (a - 1) * cos - s,
    ],
  }[kind] as [number, number, number, number, number, number]
  return [b0 / a0, b1 / a0, b2 / a0, a1 / a0, a2 / a0]
}

/** One way a body can ring: frequency, loudness, seconds until it has faded by 60 dB. */
export type Mode = [frequency: number, level: number, t60: number]

/** Hits a set of resonances with a force. This is how drums, bells, trays and coins sound. */
export function strike(force: Sound, modes: Mode[], time: number): Sound {
  const out = silence(time)
  for (const [frequency, level, t60] of modes) {
    if (frequency > RATE * 0.45) continue
    const r = 10 ** (-3 / (t60 * RATE))
    const w = (2 * Math.PI * frequency) / RATE
    const a1 = 2 * r * Math.cos(w)
    const a2 = -r * r
    const gain = level * Math.sin(w)
    let y1 = 0, y2 = 0
    for (let i = 0; i < out.length; i++) {
      const y = (i < force.length ? force[i]! * gain : 0) + a1 * y1 + a2 * y2
      y2 = y1; y1 = y
      out[i]! += y
    }
  }
  return out
}

/** The push of a finger, stick or coin: short and hard, or long and soft, never perfectly smooth. */
export function contact(width: number, rnd: Random, rough = 0.15): Sound {
  const n = Math.max(2, seconds(width))
  const pulse = Float64Array.from({ length: n }, (_, i) => Math.sin((Math.PI * (i + 0.5)) / n) ** 2 * (1 + rough * gauss(rnd)))
  const area = pulse.reduce((sum, x) => sum + x, 0)
  return pulse.map((x) => x / area)
}

/**
 * The impulse response of a body: a list of known resonances, and above them a dense crowd of random ones.
 * Here `level` is how many times louder than the direct sound the body answers at that frequency.
 */
export function body(modes: Mode[], crowd: { from: number; to: number; count: number; level: number; tilt: number; t60: number }, direct: number, seed: number): Sound {
  const rnd = random(seed)
  const many: Mode[] = Array.from({ length: crowd.count }, () => {
    const f = crowd.from * (crowd.to / crowd.from) ** rnd()
    return [f, crowd.level * (f / crowd.from) ** (crowd.tilt / 6) * between(rnd, -1, 1), crowd.t60 * (crowd.from / f) ** 0.6]
  })
  const answers = [...modes, ...many].map(([f, level, t60]): Mode => [f, (level * 13.8) / (t60 * RATE), t60])
  const out = strike(Float64Array.of(1), answers, 0.35)
  out[0]! += direct
  return fade(out, 0, 0.1)
}

/** Reads a sound at a moving position: small pitch bends. `position` returns seconds. */
export function warp(sound: Sound, position: (t: number) => number): Sound {
  return sound.map((_, i) => {
    const at = position(i / RATE) * RATE
    const k = Math.floor(at)
    if (k < 1 || k + 2 >= sound.length) return 0
    const x = at - k
    const [p, a, b, c] = [sound[k - 1]!, sound[k]!, sound[k + 1]!, sound[k + 2]!]
    return a + 0.5 * x * (b - p + x * (2 * p - 5 * a + 4 * b - c + x * (3 * (a - b) + c - p)))
  })
}
/** A struck or plucked skin or string starts sharp and settles. */
export const settle = (sound: Sound, sharp: number, time: number): Sound =>
  warp(sound, (t) => t + (cents(sharp) - 1) * time * (1 - Math.exp(-t / time)))

function fft(re: Float64Array, im: Float64Array): void {
  const n = re.length
  for (let i = 1, j = 0; i < n; i++) {
    let bit = n >> 1
    for (; j & bit; bit >>= 1) j ^= bit
    j ^= bit
    if (i < j) {
      ;[re[i], re[j]] = [re[j]!, re[i]!]
      ;[im[i], im[j]] = [im[j]!, im[i]!]
    }
  }
  for (let size = 2; size <= n; size *= 2) {
    const half = size / 2
    for (let k = 0; k < half; k++) {
      const wr = Math.cos((-2 * Math.PI * k) / size)
      const wi = Math.sin((-2 * Math.PI * k) / size)
      for (let i = k; i < n; i += size) {
        const j = i + half
        const xr = re[j]! * wr - im[j]! * wi
        const xi = re[j]! * wi + im[j]! * wr
        re[j] = re[i]! - xr; im[j] = im[i]! - xi
        re[i]! += xr; im[i]! += xi
      }
    }
  }
}

/** Sends a sound through a body or a room. The result keeps the length of the sound. */
export function through(sound: Sound, response: Sound): Sound {
  const n = 2 ** Math.ceil(Math.log2(sound.length + response.length))
  const [ar, ai, br, bi] = [new Float64Array(n), new Float64Array(n), new Float64Array(n), new Float64Array(n)]
  ar.set(sound)
  br.set(response)
  fft(ar, ai)
  fft(br, bi)
  for (let i = 0; i < n; i++) {
    const re = ar[i]! * br[i]! - ai[i]! * bi[i]!
    ai[i] = -(ar[i]! * bi[i]! + ai[i]! * br[i]!)
    ar[i] = re
  }
  fft(ar, ai)
  return ar.subarray(0, sound.length).map((x) => x / n)
}

/** The pitch of a steady tone in Hz, by the YIN method. */
export function pitch(sound: Sound, near: number, from = 0.3, length = 0.25): number {
  const start = Math.min(seconds(from), Math.max(0, sound.length - seconds(length) * 2))
  const size = Math.min(seconds(length), Math.floor((sound.length - start) / 2))
  const longest = Math.min(size, Math.ceil(RATE / (near / 1.5)))
  const shortest = Math.floor(RATE / (near * 1.5))
  const difference = (lag: number): number => {
    let sum = 0
    for (let i = start; i < start + size; i++) sum += (sound[i]! - sound[i + lag]!) ** 2
    return sum
  }
  let best = shortest
  let least = Infinity
  for (let lag = shortest; lag <= longest; lag++) {
    const d = difference(lag)
    if (d < least) { least = d; best = lag }
  }
  const [a, c] = [difference(best - 1), difference(best + 1)]
  const bend = a - 2 * least + c
  return RATE / (best + (bend ? (0.5 * (a - c)) / bend : 0))
}
