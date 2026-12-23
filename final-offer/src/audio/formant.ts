// A small mouth: a buzzing throat, breath, four resonances that move between vowels, a nose, two lips.
// Pure arithmetic, so that the game, the sample bank and the tests all use the same one.
import type { Random } from './random.ts'

/** How a voice is built. Pitch, speed and melody are in the plan, not here. */
export interface Mouth {
  /** Size of the head: 1 is a grown man, above is smaller and brighter. */
  tract: number
  /** 0 mumbles behind closed teeth, 1 speaks to the last row. */
  open: number
  /** Air that is not turned into tone, 0 to 1. */
  breath: number
  /** Through the nose, 0 to 1. */
  nose: number
  /** Uneven vocal cords, 0 to 1. */
  rough: number
  /** Dark and round (0) or pressed and sharp (1). */
  edge: number
}

export interface Syllable {
  at: number
  length: number
  /** Hz at the beginning and at the end. */
  from: number
  to: number
  loud: number
  consonant: string
  vowel: string
  /** The mouth shuts in the middle of it. */
  cut?: true
}

type Shape = [f1: number, f2: number, f3: number]
const vowels: Record<string, Shape> = {
  a: [720, 1150, 2500], e: [500, 1800, 2500], i: [290, 2250, 2950], o: [500, 870, 2400], u: [320, 800, 2250],
  ö: [400, 1450, 2250], ü: [280, 1700, 2200], ı: [380, 1300, 2400],
}
/** Where the resonances come from when a consonant opens into its vowel. */
const places: Record<string, Shape> = {
  m: [250, 950, 2150], n: [260, 1500, 2450], b: [220, 750, 2200], d: [250, 1700, 2600], g: [250, 1950, 2300],
  w: [290, 620, 2150], y: [270, 2200, 2900], l: [330, 1250, 2650], r: [380, 1250, 1650], h: [0, 0, 0], s: [300, 1700, 2600], t: [280, 1800, 2650], p: [240, 750, 2200], k: [280, 1950, 2350], v: [260, 900, 2250],
}
const nasal = 'mn'
const stopped = 'bdgptk'
const airy: Record<string, number> = { h: 0.5, s: 0.9, t: 0.35, k: 0.3, p: 0.25, v: 0.15 }
const neutral: Shape = [430, 1400, 2450]

const blend = (a: number, b: number, x: number): number => a + (b - a) * x
const smooth = (x: number): number => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x))

interface Moment { shape: Shape; loud: number; voice: number; air: number; hiss: number; nose: number; pitch: number }

/** What the mouth is doing `t` seconds into a syllable. */
function moment(s: Syllable, mouth: Mouth, t: number): Moment {
  const target = (vowels[s.vowel] ?? neutral).map((f, i) => blend(neutral[i]!, f, 0.35 + 0.65 * mouth.open)) as Shape
  target[0] *= 0.72 + 0.28 * mouth.open
  const place = places[s.consonant]
  const onset = !place ? 0.012 : Math.min(s.length * 0.42, nasal.includes(s.consonant) ? 0.07 : stopped.includes(s.consonant) ? 0.045 : 0.055)
  const glide = onset + Math.min(0.05, s.length * 0.3)
  const opened = smooth((t - onset * 0.6) / (glide - onset * 0.6))
  const from = place && place[0] ? place : target
  const x = Math.min(1, Math.max(0, t / s.length))
  const closing = smooth((x - 0.62) / 0.38)
  const start = !place || !stopped.includes(s.consonant) ? smooth(t / 0.02) : t < onset ? 0.12 : 0.12 + 0.88 * smooth((t - onset) / 0.012)
  const hum = nasal.includes(s.consonant) ? blend(0.45, 1, opened) : 1
  const burst = airy[s.consonant] ?? 0
  return {
    shape: target.map((f, i) => blend(from[i]!, f, opened)) as Shape,
    loud: s.loud * start * hum * (s.cut ? 1 : 1 - 0.94 * closing ** 1.6),
    voice: 'hstkp'.includes(s.consonant) ? smooth((t - onset * 0.7) / 0.03) : 1,
    air: s.consonant === 'h' ? 0.9 * (1 - opened) : 0,
    hiss: t < onset ? burst * smooth(t / 0.01) * (s.consonant === 'h' ? 0 : 1) : 0,
    nose: Math.max(mouth.nose, nasal.includes(s.consonant) ? 1 - opened : 0),
    pitch: s.from * (s.to / s.from) ** smooth(x),
  }
}

/** A row of two-pole resonances with unity gain at 0 Hz that can be retuned while they ring. */
export function resonances(count: number, rate: number) {
  const [a, b, c, y1, y2] = Array.from({ length: 5 }, () => new Float64Array(count)) as [Float64Array, Float64Array, Float64Array, Float64Array, Float64Array]
  return {
    tune(n: number, f: number, width: number): void {
      const r = Math.exp((-Math.PI * width) / rate)
      b[n] = 2 * r * Math.cos((2 * Math.PI * Math.min(f, rate * 0.46)) / rate)
      c[n] = -r * r
      a[n] = 1 - b[n]! - c[n]!
    },
    next(n: number, x: number): number {
      const y = a[n]! * x + b[n]! * y1[n]! + c[n]! * y2[n]!
      y2[n] = y1[n]!
      y1[n] = y
      return y
    },
  }
}

export function speak(plan: Syllable[], mouth: Mouth, rate: number, random: Random): Float32Array {
  const last = plan.at(-1)
  const out = new Float32Array(Math.ceil((last ? last.at + last.length + 0.06 : 0) * rate))
  const [NOSE_LOW, NOSE_HIGH, TEETH] = [4, 5, 6]
  const row = resonances(7, rate)
  row.tune(3, 3500 * mouth.tract, 220 * (1 + 0.8 * mouth.breath))
  row.tune(NOSE_LOW, 260 * mouth.tract, 70)
  row.tune(NOSE_HIGH, 1050 * mouth.tract, 160)
  row.tune(TEETH, 4600 * Math.min(1.3, mouth.tract), 1500)
  const widths = [70, 95, 140].map((w) => w * (1 + 0.8 * mouth.breath))
  // The cords open slowly and shut fast; the shutting is what one hears.
  const wide = 0.72 - 0.24 * mouth.edge
  const sharp = 0.45 + 0.5 * mouth.edge
  let k = 0
  let phase = 0, jitter = 1, shimmer = 1, soft = 0, hissed = 0, loud = 0, before = 0
  let now: Moment = { shape: neutral, loud: 0, voice: 1, air: 0, hiss: 0, nose: 0, pitch: 100 }
  for (let i = 0; i < out.length; i++) {
    if (i % 40 === 0) {
      const t = i / rate
      while (k + 1 < plan.length && t >= plan[k + 1]!.at) k++
      const s = plan[k]
      now = s && t >= s.at && t < s.at + s.length ? moment(s, mouth, t - s.at) : { ...now, loud: 0, hiss: 0 }
      for (let n = 0; n < 3; n++) row.tune(n, now.shape[n]! * mouth.tract, widths[n]!)
    }
    phase += (now.pitch * jitter) / rate
    if (phase >= 1) {
      phase -= 1
      jitter = 1 + (random() - 0.5) * (0.012 + 0.09 * mouth.rough)
      shimmer = 1 + (random() - 0.5) * (0.06 + 0.6 * mouth.rough)
    }
    const p = phase / wide
    const flow = p < 1 ? 6.75 * p * p * (1 - p) : 0
    const buzz = ((flow - soft) * sharp * wide * rate * shimmer * now.voice) / (7 * now.pitch)
    soft += (flow - soft) * sharp
    const noise = random() * 2 - 1
    loud += (now.loud - loud) * 0.02
    hissed += (now.hiss - hissed) * 0.02
    let x = (buzz * (1 - 0.35 * mouth.breath) + noise * (mouth.breath * (0.25 + flow) * 0.5 + now.air)) * loud
    const nose = row.next(NOSE_HIGH, row.next(NOSE_LOW, x)) * 0.9
    x = row.next(3, row.next(2, row.next(1, row.next(0, x))))
    out[i] = x * (1 - 0.6 * now.nose) + nose * now.nose + (row.next(TEETH, noise) * 0.9 - before) * hissed * 0.12
    before = noise * 0.3
  }
  return level(out, rate)
}

/** Takes away the rumble below the voice and brings the loudest spot to 1. */
function level(sound: Float32Array, rate: number): Float32Array {
  const keep = 1 - (2 * Math.PI * 70) / rate
  let last = 0, y = 0, top = 1e-9
  for (let i = 0; i < sound.length; i++) {
    y = keep * (y + sound[i]! - last)
    last = sound[i]!
    sound[i] = y
    top = Math.max(top, Math.abs(y))
  }
  const edge = Math.min(sound.length, Math.round(rate * 0.01))
  for (let i = 0; i < sound.length; i++) sound[i] = (sound[i]! / top) * Math.min(1, i / 40, (sound.length - 1 - i) / edge)
  return sound
}
