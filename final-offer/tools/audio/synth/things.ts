// Everything on and around the counter that is not an instrument: hide, paper, tea, cloth, doors, people.
import { pick } from '../../../src/audio/random.ts'
import { speak, type Mouth, type Syllable } from '../../../src/audio/formant.ts'
import { add, between, contact, draw, fade, filter, gauss, mix, noise, random, RATE, seconds, silence, strike, toPeak, type Mode, type Random, type Sound } from './dsp.ts'
import { bell, coins, glass, teeth, wood } from './metal.ts'
import { clap } from './skins.ts'

/** Friction: noise that catches and lets go `grain` times a second, inside an envelope. */
function rub(time: number, low: number, high: number, grain: number, shape: (x: number) => number, rnd: Random): Sound {
  const base = filter(filter(noise(time, rnd), 'high', low), 'low', high)
  let catching = 1
  const step = Math.max(1, Math.round(RATE / grain))
  return base.map((x, i) => {
    if (i % step === 0) catching += (between(rnd, 0.25, 1.4) - catching) * 0.8
    return x * catching * shape(i / base.length)
  })
}
const arch = (rise: number) => (x: number): number => (x < rise ? Math.sin((Math.PI * x) / (2 * rise)) : Math.cos((Math.PI * (x - rise)) / (2 * (1 - rise)))) ** 1.5

/** A slide of stiff hide drawn across the wood. */
export function slide(seed: number): Sound {
  const rnd = random(seed)
  const time = between(rnd, 0.1, 0.15)
  return toPeak(fade(rub(time, between(rnd, 900, 1300), between(rnd, 5200, 7000), 190, arch(0.35), rnd), 0.004, 0.03))
}

/** Picked up between two fingers: a short whisper and the edge letting go. */
export function lift(seed: number): Sound {
  const rnd = random(seed)
  const whisper = rub(0.09, 1800, 7500, 260, arch(0.7), rnd)
  const edge = strike(contact(0.0007, rnd, 0.4), [[1150, 0.6, 0.02], [2300, 0.5, 0.014], [3900, 0.3, 0.009]], 0.05)
  return toPeak(fade(mix(0.12, [toPeak(whisper), 0.7], [toPeak(filter(edge, 'high', 600)), 0.5, 0.05 * between(rnd, 0.8, 1.2)]), 0.003, 0.03))
}

/** A slide comes down flat on the counter. */
export function put(seed: number): Sound {
  const rnd = random(seed)
  const board: Mode[] = [[172, 0.8, 0.07], [331, 0.9, 0.055], [540, 0.6, 0.04], [910, 0.6, 0.03], [1540, 0.5, 0.02], [2600, 0.4, 0.012]]
  const knock = toPeak(filter(strike(contact(0.0016, rnd, 0.5), board.map(([f, a, t]) => [f * between(rnd, 0.93, 1.07), a, t]), 0.16), 'high', 110))
  const leaf = fade(rub(0.05, 1300, 8000, 400, (x) => (1 - x) ** 2, rnd), 0.0005, 0.02)
  return toPeak(fade(mix(0.17, [knock], [toPeak(leaf), 0.55]), 0.0006, 0.05))
}

/** The smallest sound in the game: a fingertip on dry hide. */
export function touch(seed: number): Sound {
  const rnd = random(seed)
  const f = between(rnd, 1250, 1750)
  const dry = strike(contact(0.0009, rnd, 0.4), [[f, 1, 0.016], [f * 1.9, 0.5, 0.01], [f * 0.46, 0.5, 0.02]], 0.05)
  const skin = fade(filter(noise(0.018, rnd), 'band', 4200, 0.8), 0.002, 0.014)
  return toPeak(fade(mix(0.055, [toPeak(filter(dry, 'high', 480)), 0.8], [skin, 0.5]), 0.0008, 0.02))
}

export function shuffle(seed: number): Sound {
  const rnd = random(seed)
  const out = silence(0.78)
  let t = 0.005
  for (let i = 0; i < 17; i++) {
    add(out, touch(seed * 31 + i), t, between(rnd, 0.35, 0.7))
    add(out, slide(seed * 57 + i), Math.max(0, t - 0.01), between(rnd, 0.12, 0.22))
    t += 0.045 - 0.0014 * i + 0.004 * gauss(rnd)
  }
  add(out, put(seed + 5), 0.6, 0.9)
  return toPeak(fade(out, 0.002, 0.05))
}

export function paper(seed: number): Sound {
  const rnd = random(seed)
  const out = silence(0.34)
  const folds = 7 + Math.floor(rnd() * 5)
  for (let i = 0; i < folds; i++) {
    const f = between(rnd, 2200, 6200)
    const snap = strike(contact(0.0004, rnd, 0.8), [[f, 1, 0.008], [f * 1.4, 0.7, 0.006], [f * 0.55, 0.5, 0.01]], 0.03)
    add(out, toPeak(snap), between(rnd, 0, 0.27) ** 1.1, between(rnd, 0.15, 0.7))
  }
  const crackle = toPeak(filter(out, 'high', 1200))
  return toPeak(fade(add(crackle, toPeak(rub(0.3, 2400, 11000, 130, arch(0.3), rnd)), 0, 0.35), 0.004, 0.06))
}

/** A receipt torn off: fibres giving way, faster and faster. */
export function tear(seed: number): Sound {
  const rnd = random(seed)
  const fibres = rub(0.24, 1500, 12000, 700, (x) => (0.35 + 0.65 * x) * (x > 0.93 ? (1 - x) / 0.07 : 1), rnd)
  return toPeak(fade(mix(0.28, [toPeak(fibres), 0.8], [teeth(0.22, (t) => 160 + 900 * t, (t) => 2600 + 6000 * t, seed), 0.5]), 0.003, 0.03))
}

/** Tea falling into a small glass. Every bubble sings by its size, and the glass sings higher as it fills. */
export function pour(seed: number): Sound {
  const rnd = random(seed)
  const time = 1.25
  const out = silence(time)
  for (let t = 0.03; t < time - 0.3; t += -Math.log(1 - rnd()) / 210) {
    const f = between(rnd, 620, 2600) * (0.75 + 0.5 * (t / time))
    const life = 26 / f
    const drop = draw(Math.min(0.08, life * 3), (x) => Math.sin(2 * Math.PI * f * x * (1 + 1.6 * x)) * Math.exp(-x / life))
    add(out, drop, t, between(rnd, 0.1, 1) ** 2 * Math.min(1, t / 0.12))
  }
  const stream = filter(filter(noise(time, rnd), 'band', (t) => 700 * (1 + 1.5 * (t / time) ** 2), 5), 'high', 400)
  const flow = (t: number): number => Math.min(1, t / 0.1) * Math.min(1, Math.max(0, (time - 0.25 - t) / 0.12))
  const splash = filter(noise(time, rnd), 'band', 4200, 0.6)
  return toPeak(fade(mix(time, [toPeak(out)], [stream.map((x, i) => x * flow(i / RATE)), 1.5], [splash.map((x, i) => x * flow(i / RATE)), 0.12]), 0.01, 0.1))
}

/** The last of the tea, and the glass back on its saucer. */
export function sip(seed: number): Sound {
  const rnd = random(seed)
  const slurp = filter(filter(noise(0.34, rnd), 'band', (t) => 1100 + 4200 * t, 2.2), 'high', 700)
  const wet = slurp.map((x, i) => x * (0.45 + 0.55 * Math.abs(Math.sin(Math.PI * 34 * (i / RATE) + 2 * Math.sin(i / 2600)))) * arch(0.6)(i / slurp.length))
  return toPeak(fade(mix(0.95, [toPeak(wet), 0.42], [glass(seed + 1, 1720, 0.3), 0.8, 0.42], [glass(seed + 2, 2480, 0.2), 0.35, 0.47]), 0.005, 0.1))
}

/** A word swallowed: the throat closes, a bubble goes down. */
export function gulp(seed: number): Sound {
  const rnd = random(seed)
  const size = between(rnd, 0.9, 1.12)
  const bubble = (time: number, from: number, to: number): Sound => {
    let phase = 0
    return draw(time, (t) => {
      phase += (2 * Math.PI * size * from * (to / from) ** (t / time)) / RATE
      return Math.sin(phase) * Math.sin((Math.PI * t) / time) ** 0.7 * Math.exp((-2.2 * t) / time)
    })
  }
  const throat = strike(contact(0.006, rnd, 0.1), [[140, 1, 0.07], [310, 0.5, 0.05], [620, 0.2, 0.03]], 0.12)
  return toPeak(fade(mix(0.24, [toPeak(throat), 0.55], [bubble(0.075, 260, 780), 0.9, 0.02], [bubble(0.05, 420, 1050), 0.45, 0.105]), 0.003, 0.05))
}

/** Air drawn in through a few open mouths, and then held. */
export function gasp(people: number, time: number, seed: number): Sound {
  const rnd = random(seed)
  const out = silence(time + 0.05)
  for (let i = 0; i < people; i++) {
    const size = between(rnd, 0.9, 1.25)
    const length = time * between(rnd, 0.82, 1)
    const air = noise(length, rnd)
    const mouth = mix(length, [filter(air, 'band', (t) => size * (520 + (330 * t) / length), 5), 0.8], [filter(air, 'band', (t) => size * (1450 + (420 * t) / length), 6), 0.8], [filter(air, 'band', 2900 * size, 4), 0.55], [filter(air, 'high', 4200), 0.12])
    const drawn = mouth.map((x, k) => { const y = k / mouth.length; return x * y ** 0.8 * (y > 0.88 ? ((1 - y) / 0.12) ** 0.7 : 1) })
    add(out, toPeak(drawn), (time - length) * rnd(), between(rnd, 0.6, 1))
  }
  return toPeak(fade(filter(out, 'low', 6500), 0.01, 0.02))
}

/** A slipper on wool. */
export function slipper(seed: number): Sound {
  const rnd = random(seed)
  const wool = rub(0.11, 350, 2300, 150, arch(0.25), rnd)
  const heel = strike(contact(0.009, rnd, 0.1), [[92, 1, 0.07], [148, 0.6, 0.05], [260, 0.3, 0.03]], 0.13)
  return toPeak(fade(mix(0.17, [toPeak(heel), 0.6], [toPeak(wool), 0.75, 0.015]), 0.002, 0.04))
}

/** Heavy cloth on brass rings. */
export function curtain(seed: number): Sound {
  const rnd = random(seed)
  const time = 1.5
  const cloth = mix(time, [toPeak(rub(time, 160, 1500, 16, arch(0.4), rnd))], [toPeak(rub(time, 1500, 6000, 24, arch(0.45), rnd)), 0.3])
  const rings = silence(time)
  for (let i = 0; i < 22; i++) {
    const f = between(rnd, 2100, 3300)
    add(rings, toPeak(strike(contact(0.0002, rnd), [[f, 1, 0.07], [f * 1.8, 0.7, 0.05], [f * 2.9, 0.4, 0.03]], 0.12)), 0.1 + (i / 22) * 1.05 + 0.02 * gauss(rnd), between(rnd, 0.15, 0.6))
  }
  return toPeak(fade(mix(time, [cloth], [rings, 0.3]), 0.05, 0.3))
}

/** The shop door: the hinge complains, the wood closes, the little bell has the last word. */
export function door(seed: number): Sound {
  const rnd = random(seed)
  const hinge = teeth(0.42, (t) => 38 + 150 * t, (t) => 700 + 420 * Math.sin(5 * t), seed)
  const slam = mix(0.5, [wood(88, 0.22, 0.7, seed + 1), 1], [wood(210, 0.09, 0.9, seed + 2), 0.4, 0.012])
  return toPeak(fade(mix(1.9, [filter(hinge, 'low', 2600), 0.2], [slam, 1, 0.44], [bell(2093 * between(rnd, 0.99, 1.01), 1, seed + 3), 0.22, 0.5], [bell(2093, 0.8, seed + 4), 0.13, 0.63]), 0.003, 0.4))
}

/** A rubber stamp the size of a fist. */
export const stamp = (seed: number): Sound =>
  toPeak(fade(mix(0.4, [wood(74, 0.17, 0.5, seed), 1], [wood(196, 0.07, 0.9, seed + 1), 0.55, 0.002], [paper(seed + 2), 0.16, 0.01]), 0.0005, 0.12))

/** The till: a lever, two bells that agree, a drawer full of change. */
export const till = (seed: number): Sound =>
  toPeak(fade(mix(1.5, [teeth(0.07, () => 110, () => 1900, seed), 0.35], [bell(1760, 1.2, seed + 1), 0.8, 0.07], [bell(2637, 0.9, seed + 2), 0.45, 0.075], [wood(120, 0.13, 0.7, seed + 3), 0.7, 0.13], [coins(6, seed + 4), 0.4, 0.15]), 0.001, 0.4))

const folk = (rnd: Random, high: boolean): Mouth => ({ tract: high ? between(rnd, 1.12, 1.25) : between(rnd, 0.94, 1.06), open: 1, breath: between(rnd, 0.1, 0.35), nose: 0, rough: between(rnd, 0.05, 0.25), edge: between(rnd, 0.5, 0.9) })

/** People: "hey!" when it went well, "ooh" when it might. */
export function crowd(people: number, what: 'cheer' | 'ooh', seed: number): Sound {
  const rnd = random(seed)
  const time = what === 'cheer' ? 0.75 + people * 0.05 : 1.25
  const out = silence(time + 0.5)
  for (let i = 0; i < people; i++) {
    const high = i % 2 === 1
    const base = (high ? 270 : 155) * between(rnd, 0.85, 1.2)
    const length = time * between(rnd, 0.7, 1)
    const word: Syllable = what === 'cheer'
      ? { at: 0, length, from: base * 1.25, to: base * between(rnd, 0.9, 1.5), loud: 1, consonant: pick(rnd, ['h', 'y', 'h']), vowel: pick(rnd, 'eaa') }
      : { at: 0, length, from: base * 0.95, to: base * between(rnd, 0.72, 0.85), loud: 1, consonant: '', vowel: pick(rnd, 'uuo') }
    const voice = Float64Array.from(speak([word], folk(rnd, high), RATE, rnd))
    add(out, fade(voice, what === 'ooh' ? 0.18 : 0.02, 0.2), between(rnd, 0, 0.13), between(rnd, 0.5, 1) / Math.sqrt(people))
  }
  if (what === 'cheer') for (let t = 0.12; t < time; t += between(rnd, 0.05, 0.6 / people + 0.06)) add(out, clap(1, seed + seconds(t)), t, between(rnd, 0.1, 0.3) * (1 - t / (time + 0.3)))
  return toPeak(fade(filter(out, 'high', 120), 0.003, 0.4))
}
