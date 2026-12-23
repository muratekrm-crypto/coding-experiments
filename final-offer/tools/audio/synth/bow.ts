// The bowed string: rosin grips the string, lets it slip once in every swing, and a violin body answers.
import { body, draw, fade, filter, gauss, hertz, noise, pitch, random, RATE, silence, through, toPeak, type Random, type Sound } from './dsp.ts'

interface Stroke {
  time: number
  attack: number
  release: number
  /** Speed of the bow and how hard it presses. */
  speed: number
  press: number
  /** Where the bow touches, as a share of the string. */
  at: number
  /** Vibrato in cents and Hz; it arrives late, as with a real hand. */
  shake: number
  rate: number
  /** Brightness of the string, 0 to 1. */
  gut: number
}

function bowed(f0: number, stroke: Stroke, rnd: Random): Sound {
  const over = 2
  const rate = RATE * over
  const out = silence(stroke.time)
  const size = 8192
  const bridge = new Float64Array(size)
  const nut = new Float64Array(size)
  let write = 0
  let low = 0, grit = 0, wander = 0, sway = 0
  const read = (line: Float64Array, delay: number): number => {
    const at = write - delay + size
    const k = Math.floor(at)
    const x = at - k
    return line[k % size]! * (1 - x) + line[(k + 1) % size]! * x
  }
  const pole = 0.72 - 0.35 * stroke.gut
  const phase = rnd() * 6
  for (let i = 0; i < out.length * over; i++) {
    const t = i / rate
    if (i % 64 === 0) wander += 0.05 * gauss(rnd) - 0.02 * wander
    sway += 0.0005 * (wander - sway)
    const late = Math.min(1, Math.max(0, (t - 0.22) / 0.35))
    const shake = stroke.shake * late * Math.sin(2 * Math.PI * stroke.rate * t + phase) + 2.2 * sway
    const loop = rate / (f0 * 2 ** (shake / 1200))
    const up = Math.min(1, t / stroke.attack)
    const down = Math.min(1, Math.max(0, (stroke.time - t) / stroke.release))
    const speed = stroke.speed * up ** 0.6 * down ** 0.8 * (1 + 0.03 * sway + 0.05 * late * Math.sin(2 * Math.PI * stroke.rate * t + phase - 0.6))

    grit += 0.5 * (gauss(rnd) - grit)
    low = (1 - pole) * read(bridge, loop * stroke.at) + pole * low
    const fromBridge = -0.97 * low
    const fromNut = -read(nut, loop * (1 - stroke.at) - pole / (1 - pole) - 0.5)
    const slip = speed - (fromBridge + fromNut)
    // Rosin: sticks when the string moves with the bow, lets go when it runs away.
    const grip = Math.min(1, (Math.abs(slip * (5 - 4 * stroke.press)) + 0.75) ** -4)
    const pull = slip * grip * (1 + 0.16 * grit * (1 - grip))
    nut[write] = fromBridge + pull
    bridge[write] = fromNut + pull
    write = (write + 1) % size
    if (i % over === 0) out[i / over] = low + 0.012 * grit * speed
  }
  return out
}

function tuned(f0: number, stroke: Stroke, seed: number): Sound {
  let cut = f0
  const straight = { ...stroke, shake: 0 }
  for (let i = 0; i < 6; i++) {
    const off = f0 / pitch(bowed(cut, { ...straight, time: 0.9 }, random(seed)), f0, 0.35, 0.2)
    if (Math.abs(1200 * Math.log2(off)) < 0.7) break
    cut *= off
  }
  return bowed(cut, stroke, random(seed))
}

const violinBody = body(
  [
    [276, 2.4, 0.11], [405, 1.6, 0.09], [462, 2.9, 0.08], [551, 2.6, 0.075], [700, 1.4, 0.06], [860, 1.6, 0.05], [1050, 1.5, 0.045],
    [1220, 1.6, 0.04], [2250, 1.6, 0.012], [2700, 1.7, 0.01], [3200, 1.3, 0.009],
  ],
  { from: 1300, to: 9000, count: 130, level: 0.9, tilt: -3, t60: 0.025 },
  0.35, 37,
)

const celloBody = body(
  [[98, 2.2, 0.2], [176, 2.4, 0.16], [205, 1.8, 0.14], [290, 1.6, 0.1], [410, 1.3, 0.08], [620, 1.1, 0.06], [880, 1, 0.05]],
  { from: 950, to: 5000, count: 60, level: 0.6, tilt: -6, t60: 0.03 },
  0.4, 41,
)

export function violin(midi: number, seed: number, time = 2.7): Sound {
  const rnd = random(seed)
  const f0 = hertz(midi)
  const stroke: Stroke = { time, attack: 0.05, release: 0.12, speed: 0.085, press: 0.5, at: 0.127, shake: 16, rate: 5.4 + 0.5 * rnd(), gut: 0.55 }
  const hair = filter(filter(noise(time, rnd), 'band', 3300, 0.6), 'high', 1200)
  const raw = toPeak(tuned(f0, stroke, seed), 0.9)
  const scratch = draw(time, (t) => 0.02 * (0.35 + 1.4 * Math.exp(-t / 0.035)) * Math.min(1, (time - t) / 0.15))
  const heard = filter(through(raw.map((x, i) => x + hair[i]! * scratch[i]!), violinBody), 'highshelf', 800, 0.6, 7)
  return toPeak(fade(filter(heard, 'high', f0 * 0.7), 0.006, 0.08))
}

/** Low, slow and dark: the sound the room itself makes. */
export function drone(midi: number, seed: number, time = 6): Sound {
  const stroke: Stroke = { time, attack: 0.5, release: 1.4, speed: 0.08, press: 0.45, at: 0.14, shake: 3, rate: 0.7, gut: 0.15 }
  const raw = tuned(hertz(midi), stroke, seed)
  return toPeak(fade(filter(filter(through(raw, celloBody), 'low', 1500, 0.6), 'high', 45), 0.35, 1.3))
}
