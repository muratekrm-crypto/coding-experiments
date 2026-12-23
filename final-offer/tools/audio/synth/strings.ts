// Plucked strings: every partial of the string rings and fades on its own, then the wood answers.
import { add, between, body, contact, fade, filter, gauss, hertz, mix, noise, random, RATE, seconds, settle, silence, strike, through, toPeak, type Random, type Sound } from './dsp.ts'

interface Course {
  /** Where the string is plucked, as a share of its length: near the bridge is thin and bright. */
  at: number
  /** Width of the plectrum as a share of the string. Wide is soft. */
  width: number
  /** Cents between the strings that are plucked together. */
  tuning: number[]
  /** How much sharper high partials are than whole multiples. */
  stiffness: number
  /** Seconds until a partial has faded by 60 dB. */
  t60: (frequency: number) => number
  /** Frequency above which the pluck has little to give. */
  bright: number
}

function string(f0: number, time: number, course: Course, rnd: Random): Sound {
  const out = silence(time)
  for (const detune of course.tuning) {
    const base = f0 * 2 ** ((detune + between(rnd, -0.4, 0.4)) / 1200)
    const late = between(rnd, 0, 0.0009)
    const at = course.at * between(rnd, 0.94, 1.06)
    for (let n = 1; n < 120; n++) {
      const f = base * n * Math.sqrt(1 + course.stiffness * n * n)
      if (f > 15000) break
      const shape = (Math.sin(Math.PI * n * at) / n) * (Math.sin(Math.PI * n * course.width) / (Math.PI * n * course.width))
      const level = shape / Math.sqrt(1 + (f / course.bright) ** 4)
      // Up and down motion loses its energy to the body fast, sideways motion slowly.
      for (const [share, life, shift] of [[0.72, 0.55, 0], [0.28, 1.5, 0.35]] as const) {
        ring(out, f + shift, level * share, course.t60(f) * life, late, rnd() * 0.3)
      }
    }
  }
  return out
}

function ring(out: Sound, f: number, level: number, t60: number, at: number, phase: number): void {
  const w = (2 * Math.PI * f) / RATE
  const r = 10 ** (-3 / (t60 * RATE))
  const c = r * Math.cos(w)
  const s = r * Math.sin(w)
  let x = level * Math.cos(phase)
  let y = level * Math.sin(phase)
  for (let i = seconds(at); i < out.length; i++) {
    out[i]! += x
    const next = x * c - y * s
    y = x * s + y * c
    x = next
  }
}

/** The plectrum slides over the wound string, lets go, and knocks on the wood. */
function plectrum(rnd: Random, tone: number, knock: number): Sound {
  const scrape = fade(filter(noise(0.012, rnd), 'band', tone, 0.8), 0.004, 0.006)
  return mix(0.06, [scrape, 0.12], [contact(0.0012, rnd, 0.5), knock, 0.006])
}

const udBody = body(
  [
    [108, 2.6, 0.16], [172, 1.8, 0.11], [214, 3.2, 0.12], [268, 1.9, 0.1], [331, 2.6, 0.09], [402, 2, 0.085], [487, 2.2, 0.075],
    [566, 1.7, 0.07], [664, 1.8, 0.06], [793, 1.5, 0.055], [921, 1.4, 0.05],
  ],
  { from: 1000, to: 9000, count: 90, level: 0.9, tilt: -4, t60: 0.03 },
  0.55, 11,
)

export function ud(midi: number, hard: number, seed: number): Sound {
  const rnd = random(seed)
  const f0 = hertz(midi)
  const time = Math.min(2.4, 1.15 + 160 / f0)
  const wound = f0 < 200
  const course: Course = {
    at: 0.155, width: 0.035 - 0.017 * hard, tuning: f0 < 90 ? [0] : [-1.6, 1.7], stiffness: wound ? 4e-5 : 9e-5,
    t60: (f) => (2.9 * (150 / f0) ** 0.42) / (1 + (f / 1450) ** 1.1), bright: 1200 + 7500 * hard * hard + f0,
  }
  const dry = settle(string(f0, time, course, rnd), 4 + 7 * hard, 0.06)
  const played = add(dry, plectrum(rnd, wound ? 1900 : 2700, 2 + 5 * hard), 0)
  // Wood radiates high tones better than low ones.
  const heard = filter(filter(through(played, udBody), 'highshelf', 1100, 0.6, 2 + 7 * hard), 'high', 55)
  return toPeak(fade(heard, 0.001, 0.25))
}

const kanunBody = body(
  [
    [238, 1.3, 0.09], [342, 1.9, 0.07], [455, 2, 0.06], [598, 2.2, 0.05], [760, 2, 0.045], [1010, 1.9, 0.04], [1330, 1.8, 0.035], [1720, 1.7, 0.03],
  ],
  { from: 1900, to: 13000, count: 90, level: 1, tilt: -3, t60: 0.018 },
  0.8, 23,
)

export function kanun(midi: number, hard: number, seed: number): Sound {
  const rnd = random(seed)
  const f0 = hertz(midi)
  const time = Math.min(2.1, 0.8 + 330 / f0)
  const course: Course = {
    at: 0.105, width: 0.014 - 0.006 * hard, tuning: [-2.2, 0.3, 2.6], stiffness: 5e-5,
    t60: (f) => (3.1 * (330 / f0) ** 0.4) / (1 + (f / 2600) ** 1.2), bright: 1800 + 7000 * hard * hard + f0,
  }
  const dry = settle(string(f0, time, course, rnd), 3 + 4 * hard, 0.05)
  const played = add(dry, plectrum(rnd, 4300, 1.2 + 3 * hard), 0)
  const heard = filter(filter(through(played, kanunBody), 'highshelf', 2200, 0.6, 1 + 6 * hard), 'high', 140)
  return toPeak(fade(heard, 0.0008, 0.2))
}

/** A string that snaps under tension. */
export function snap(seed: number): Sound {
  const rnd = random(seed)
  const course: Course = { at: 0.3, width: 0.004, tuning: [0], stiffness: 3e-4, t60: (f) => 0.5 / (1 + (f / 1800) ** 1.1), bright: 9000 }
  const twang = settle(string(hertz(43 + gauss(rnd)), 0.7, course, rnd), 900, 0.05)
  const crack = strike(contact(0.0007, rnd, 0.6), [[880, 0.7, 0.05], [1630, 0.8, 0.04], [2900, 0.8, 0.03], [4700, 0.6, 0.02]], 0.12)
  return toPeak(fade(mix(0.7, [toPeak(through(twang, udBody)), 0.8, 0.004], [toPeak(crack), 0.8]), 0.0005, 0.2))
}
