// What the theatre and the landlord are made of: biscuits, keys, crockery, stitches, cords, shutters, draughts and pigeons.
import { add, between, contact, draw, fade, filter, gauss, mix, noise, random, RATE, seconds, silence, strike, toPeak, type Mode, type Random, type Sound } from './dsp.ts'
import { bell, teeth, wood } from './metal.ts'
import { clap } from './skins.ts'

const bump = (x: number): number => (x <= 0 || x >= 1 ? 0 : Math.sin(Math.PI * x))
/** Seconds to the next of `rate` accidents a second. */
const wait = (rate: number, rnd: Random): number => -Math.log(1 - rnd()) / rate

/** A brittle thing gives way in one spot: a click that knows how thick the biscuit is. */
function crack(size: number, rnd: Random): Sound {
  const f = between(rnd, 1200, 2900) / size
  const modes: Mode[] = [[f, 1, 0.011 * size], [f * 1.63, 0.9, 0.008 * size], [f * 2.7, 0.8, 0.006 * size], [f * 4.4, 0.6, 0.004]]
  const flakes = fade(filter(noise(0.006 * size, rnd), 'high', 3200), 0.0002, 0.005 * size)
  return toPeak(mix(0.05, [toPeak(strike(contact(0.0002, rnd, 0.9), modes, 0.05))], [flakes, 0.7]))
}

/** The skull hears a bite from inside: everything dry also goes through the jaw. */
const jaw = (sound: Sound, much: number): Sound =>
  add(add(sound.slice(), toPeak(filter(sound, 'band', 310, 1.6)), 0, much), toPeak(filter(sound, 'band', 1150, 1.1)), 0, much * 0.8)

/**
 * A whole biscuit between two rows of teeth. One moment of resistance, the break, an avalanche of small breaks, and then
 * two slower grinds, because he enjoys it.
 */
export function crunch(seed: number): Sound {
  const rnd = random(seed)
  const out = silence(0.86)
  const avalanche = (at: number, time: number, count: number, loud: number): void => {
    for (let i = 0; i < count; i++) {
      const x = rnd() ** 1.7
      add(out, crack(between(rnd, 0.6, 1.5), rnd), at + x * time, loud * between(rnd, 0.25, 1) * (1 - 0.75 * x))
    }
  }
  add(out, crack(1.7, rnd), 0.004, 0.55)
  add(out, crack(2.2, rnd), 0.03, 1)
  add(out, crack(1.8, rnd), 0.038, 0.9)
  avalanche(0.03, 0.2, 95, 0.75)
  avalanche(0.33 + 0.02 * gauss(rnd), 0.13, 42, 0.42)
  avalanche(0.58 + 0.02 * gauss(rnd), 0.12, 30, 0.26)
  return toPeak(fade(jaw(toPeak(out), 0.55).map((x) => Math.tanh(3.4 * x)), 0.0004, 0.12))
}

/** Half a biscuit, or what is left in the cheek. */
export function munch(seed: number): Sound {
  const rnd = random(seed)
  const out = silence(0.34)
  add(out, crack(1.4, rnd), 0.002, 0.9)
  for (let i = 0; i < 26; i++) add(out, crack(between(rnd, 0.5, 1.1), rnd), 0.002 + 0.13 * rnd() ** 1.5, between(rnd, 0.1, 0.55))
  for (let i = 0; i < 9; i++) add(out, crack(between(rnd, 0.5, 0.9), rnd), 0.2 + 0.07 * rnd(), between(rnd, 0.08, 0.25))
  return toPeak(fade(jaw(toPeak(out), 0.6).map((x) => Math.tanh(2.6 * x)), 0.0004, 0.08))
}

/** Broken in two by hand: one dry crick, and a few crumbs that fall on the ledge. */
export function crick(seed: number): Sound {
  const rnd = random(seed)
  const out = silence(0.42)
  add(out, crack(0.75, rnd), 0.002, 0.45)
  add(out, crack(1, rnd), 0.012 + 0.004 * rnd(), 1)
  for (let i = 0; i < 6; i++) add(out, crack(between(rnd, 0.35, 0.6), rnd), 0.014 + 0.02 * rnd(), 0.4 * rnd())
  for (let i = 0; i < 4; i++) add(out, crack(0.4, rnd), between(rnd, 0.16, 0.36), between(rnd, 0.03, 0.1))
  return toPeak(fade(out, 0.0004, 0.06))
}

/** A ring with a dozen old keys. Long ones are low, and none of them is in tune. */
export function keys(seed: number): Sound {
  const rnd = random(seed)
  const all = random(4711)
  const bunch = Array.from({ length: 9 }, () => between(all, 1500, 4300))
  const time = 0.62
  const out = silence(time)
  for (let t = 0.002; t < 0.36; t += between(rnd, 0.018, 0.058)) {
    const f = bunch[Math.floor(rnd() * bunch.length)]! * between(rnd, 0.995, 1.005)
    const modes: Mode[] = [[f, 1, 0.2], [f * 1.47, 0.6, 0.14], [f * 2.31, 0.5, 0.09], [f * 0.43, 0.3, 0.06]]
    add(out, toPeak(strike(contact(0.0003, rnd, 0.4), modes, 0.24)), t, between(rnd, 0.3, 1) * bump((t + 0.09) / 0.5))
  }
  return toPeak(fade(filter(out, 'high', 700), 0.001, 0.18))
}

/** Thick white china, chipped: hardly any ring. */
const china = (rnd: Random, life: number): Sound => {
  const f = between(rnd, 1240, 1330)
  const modes: Mode[] = [[f, 1, life], [f * 1.9, 0.7, life * 0.7], [f * 2.83, 0.6, life * 0.5], [f * 4.2, 0.35, life * 0.3], [f * 0.41, 0.4, 0.04]]
  return toPeak(strike(contact(0.0005, rnd, 0.2), modes, life + 0.05))
}

/** The plate comes down on the ledge: once, and settles. */
export function plate(seed: number): Sound {
  const rnd = random(seed)
  const out = silence(0.4)
  add(out, wood(230, 0.06, 0.6, seed + 1), 0, 0.5)
  let gap = between(rnd, 0.05, 0.07)
  for (let t = 0.001, loud = 1; loud > 0.09; t += gap, gap *= 0.66, loud *= 0.45) add(out, china(rnd, 0.14), t, loud)
  return toPeak(fade(out, 0.0005, 0.1))
}

/** Crumbs, and nothing but crumbs, on a plate that is being shaken. */
export function crumbs(seed: number): Sound {
  const rnd = random(seed)
  const out = silence(0.55)
  for (let shake = 0; shake < 3; shake++) {
    for (let i = 0; i < 14; i++) {
      const at = shake * 0.135 + 0.075 * rnd()
      add(out, crack(between(rnd, 0.35, 0.8), rnd), at, between(rnd, 0.1, 0.5))
      if (rnd() < 0.4) add(out, china(rnd, 0.06), at, between(rnd, 0.06, 0.22))
    }
  }
  return toPeak(fade(filter(out, 'high', 500), 0.001, 0.08))
}

/** Threads that hold a number on the carpet: they give, one, two, three, and the last one lets go with a pluck. */
export function stitch(seed: number): Sound {
  const rnd = random(seed)
  const out = silence(0.26)
  const last = between(rnd, 0.075, 0.095)
  const pluck = (f: number, life: number): Sound => toPeak(strike(contact(0.0004, rnd, 0.5), [[f, 1, life], [f * 2.02, 0.6, life * 0.6], [f * 3.05, 0.5, life * 0.4], [f * 5.1, 0.4, 0.01]], 0.13))
  for (const at of [0.001, 0.034 * between(rnd, 0.8, 1.2), 0.058]) add(out, pluck(between(rnd, 640, 900), 0.018), at, between(rnd, 0.3, 0.5))
  add(out, pluck(between(rnd, 360, 430), 0.07), last, 1)
  add(out, fade(filter(noise(0.05, rnd), 'band', 5200, 0.9), 0.002, 0.045), last, 0.35)
  return toPeak(fade(out, 0.0005, 0.06))
}

/** Heavy wool that rolls out over boards and slaps down at the end of its way. */
export function unroll(seed: number): Sound {
  const rnd = random(seed)
  const time = 0.95
  const turns = (t: number): number => 9 + 17 * t
  let phase = 0
  const thump = filter(noise(time + 0.3, rnd), 'low', 260, 0.8)
  const wool = filter(filter(noise(time + 0.3, rnd), 'high', 500), 'low', 3400)
  const rolled = thump.map((x, i) => {
    const t = i / RATE
    phase += turns(t) / RATE
    const beat = Math.max(0, Math.sin(2 * Math.PI * phase)) ** 3
    return t > time ? 0 : (toneless(x, 3.4) * (0.25 + beat) + 0.32 * wool[i]! * (0.35 + 0.65 * beat)) * Math.min(1, t / 0.05) * (0.5 + 0.5 * (t / time)) * Math.min(1, (time - t) / 0.03)
  })
  const flap = mix(0.3, [wood(96, 0.1, 0.3, seed + 3)], [fade(filter(noise(0.07, rnd), 'band', 900, 0.5), 0.001, 0.065), 1.4])
  return toPeak(fade(mix(time + 0.3, [toPeak(rolled), 0.75], [toPeak(flap), 1, time - 0.02]), 0.01, 0.1))
}
const toneless = (x: number, gain: number): number => Math.tanh(x * gain)

/** A silk tassel brushes over the edge of the stage. */
export function tassel(seed: number): Sound {
  const rnd = random(seed)
  const time = between(rnd, 0.2, 0.26)
  const silk = filter(filter(noise(time, rnd), 'band', (t) => 2600 + 3800 * bump(t / time), 0.9), 'high', 1500)
  return toPeak(fade(silk.map((x, i) => x * bump(i / silk.length) ** 1.6 * (0.6 + 0.4 * Math.sin((2 * Math.PI * 41 * i) / RATE))), 0.01, 0.05))
}

/** The roller shutter of a shop: slats over an edge, faster while it falls, and iron on stone. */
export function shutter(seed: number): Sound {
  const rnd = random(seed)
  const time = 0.95
  const out = silence(1.5)
  for (let t = 0.01; t < time; t += 1 / (15 + 34 * (t / time) ** 1.4)) {
    const slat: Mode[] = [[between(rnd, 330, 420), 1, 0.05], [between(rnd, 820, 1050), 0.9, 0.05], [between(rnd, 1900, 2500), 0.7, 0.035], [between(rnd, 4200, 5200), 0.35, 0.02]]
    add(out, toPeak(strike(contact(0.0007, rnd, 0.6), slat, 0.1)), t, between(rnd, 0.25, 0.5) * (0.5 + 0.5 * (t / time)))
  }
  const slam: Mode[] = [[71, 1, 0.24], [143, 0.8, 0.2], [317, 0.7, 0.16], [655, 0.6, 0.15], [1130, 0.4, 0.13], [2380, 0.22, 0.09]]
  add(out, toPeak(strike(contact(0.0016, rnd, 0.5), slam.map(([f, a, t]) => [f * between(rnd, 0.97, 1.03), a, t]), 0.5)), time, 1)
  add(out, toPeak(strike(contact(0.0012, rnd, 0.5), slam.slice(2), 0.3)), time + 0.085, 0.3)
  return toPeak(fade(out, 0.003, 0.2))
}

/** The little bell on its spring over the door. Somebody has pushed the door open. */
export function doorbell(seed: number): Sound {
  const rnd = random(seed)
  const out = silence(1.15)
  let gap = between(rnd, 0.095, 0.115)
  for (let t = 0.002, i = 0, loud = 1; i < 6; i++, t += gap, gap *= between(rnd, 0.98, 1.12), loud *= 0.68) {
    add(out, bell((i % 2 ? 2489 : 2093) * between(rnd, 0.998, 1.002), 0.75, seed + i), t, loud * between(rnd, 0.85, 1))
  }
  return toPeak(fade(out, 0.0005, 0.35))
}

/** Three wooden legs pulled over boards, and put down. */
export function stool(seed: number): Sound {
  const rnd = random(seed)
  const time = between(rnd, 0.24, 0.3)
  const drag = teeth(time, (t) => 62 + 55 * bump(t / time), (t) => 430 + 160 * bump(t / time), seed)
  return toPeak(fade(mix(time + 0.24, [filter(drag, 'low', 2400), 0.45], [wood(158, 0.08, 0.6, seed + 1), 1, time + 0.02], [wood(172, 0.07, 0.5, seed + 2), 0.55, time + 0.065]), 0.004, 0.06))
}

/** A draught from the street: it comes, whistles through the gap, and is gone. */
export function gust(seed: number): Sound {
  const rnd = random(seed)
  const time = 1.05
  const shape = (t: number): number => bump(t / time) ** 1.4
  const air = filter(noise(time, rnd), 'band', (t) => 380 + 720 * shape(t), 1.1)
  const gap = filter(noise(time, rnd), 'band', (t) => 900 + 950 * shape(t) + 60 * Math.sin(19 * t), 14)
  return toPeak(fade(mix(time, [air], [gap, 0.9]).map((x, i) => x * shape(i / RATE)), 0.03, 0.2))
}

/** A whole audience. Everybody claps at their own speed, and some of them are near. */
export function applause(seed: number): Sound {
  const rnd = random(seed)
  const time = 2
  const out = silence(time + 0.3)
  const palms = Array.from({ length: 9 }, (_, i) => clap(1, seed * 13 + i))
  for (let person = 0; person < 48; person++) {
    const palm = palms[person % palms.length]!
    const near = between(rnd, 0.25, 1) ** 1.6
    const gap = between(rnd, 0.17, 0.27)
    const stop = time * between(rnd, 0.6, 1)
    for (let t = 0.3 * rnd() ** 2; t < stop; t += gap * between(rnd, 0.9, 1.1)) add(out, palm, t, near * between(rnd, 0.6, 1) * Math.min(1, (stop - t) / 0.7))
  }
  return toPeak(fade(out, 0.003, 0.5))
}

/** Skin slips off skin: a finger that cannot hold on. */
export function slip(seed: number): Sound {
  const rnd = random(seed)
  const time = between(rnd, 0.075, 0.105)
  const high = between(rnd, 1050, 1500)
  let phase = 0
  const squeak = draw(time, (t) => {
    phase += (high * (0.62 + 0.5 * (t / time) ** 1.6)) / RATE
    return (((phase % 1) * 2 - 1) + 0.6 * gauss(rnd)) * bump(t / time) ** 0.7
  })
  const off = fade(filter(noise(0.03, rnd), 'band', 1700, 0.8), 0.0005, 0.028)
  return toPeak(fade(mix(time + 0.08, [toPeak(filter(filter(squeak, 'band', 1900, 1.2), 'low', 5200)), 0.5], [toPeak(off), 1, time]), 0.004, 0.03))
}

/** Rope and leather under a pull: it complains, step by step, and holds. */
export function creak(seed: number): Sound {
  const rnd = random(seed)
  const time = between(rnd, 0.3, 0.38)
  const low = between(rnd, 300, 370)
  const strain = teeth(time, (t) => 48 + 120 * (t / time), (t) => low * (1 + 0.75 * (t / time)), seed)
  return toPeak(fade(mix(time + 0.05, [filter(strain, 'low', 1900)], [filter(strain, 'band', 2800, 1), 0.3]), 0.01, 0.05))
}

/** A coat that turns round faster than its owner. */
export function swish(seed: number): Sound {
  const rnd = random(seed)
  const time = between(rnd, 0.3, 0.38)
  const cloth = filter(noise(time, rnd), 'band', (t) => 500 + 1500 * bump(t / time) ** 1.5, 0.9)
  const hem = fade(filter(noise(0.05, rnd), 'band', 750, 0.7), 0.002, 0.045)
  return toPeak(fade(mix(time + 0.06, [cloth.map((x, i) => x * bump(i / cloth.length) ** 1.8)], [hem, 0.6, time - 0.05]), 0.01, 0.04))
}

/** A rung that falls into its notch: brass, a spring, wood behind it. */
export function latch(seed: number): Sound {
  const rnd = random(seed)
  const tongue: Mode[] = [[1420, 1, 0.05], [2310, 0.8, 0.045], [3870, 0.6, 0.03], [5900, 0.4, 0.02]]
  const hit = toPeak(strike(contact(0.0003, rnd, 0.3), tongue.map(([f, a, t]) => [f * between(rnd, 0.98, 1.02), a, t]), 0.12))
  const click = toPeak(strike(contact(0.0004, rnd, 0.4), [[2700, 1, 0.012], [4400, 0.6, 0.009]], 0.04))
  return toPeak(fade(mix(0.28, [click, 0.4], [hit, 1, 0.048], [wood(188, 0.09, 0.8, seed + 1), 0.5, 0.048], [hit, 0.18, 0.085]), 0.0004, 0.08))
}

/** Somewhere up in the arches. It has an opinion. */
export function coo(seed: number): Sound {
  const rnd = random(seed)
  const parts = [[0, 0.16, 440], [0.2, 0.34, 500], [0.62, 0.2, 430]] as const
  const out = silence(0.9)
  for (const [at, time, f] of parts) {
    let phase = 0
    const pitch = f * between(rnd, 0.97, 1.03)
    const throat = draw(time, (t) => {
      const x = t / time
      phase += (pitch * (1 + 0.09 * bump(x)) * (1 + 0.012 * Math.sin(2 * Math.PI * 27 * t))) / RATE
      return (Math.sin(2 * Math.PI * phase) + 0.12 * Math.sin(4 * Math.PI * phase)) * bump(x) ** 0.8 * (0.8 + 0.2 * Math.sin(2 * Math.PI * 27 * t))
    })
    add(out, throat, at)
  }
  return toPeak(fade(add(out, filter(noise(0.9, rnd), 'band', 470, 3).map((x, i) => x * Math.abs(out[i]!)), 0, 0.3), 0.01, 0.05))
}

/** Two bone dice shaken once in a hand and thrown on wood. */
export function rattle(seed: number): Sound {
  const rnd = random(seed)
  const out = silence(0.36)
  const bone = (loud: number, at: number): void => {
    const f = between(rnd, 1500, 2300)
    add(out, toPeak(strike(contact(0.00035, rnd, 0.3), [[f, 1, 0.02], [f * 1.7, 0.7, 0.014], [f * 2.8, 0.5, 0.009], [f * 0.4, 0.3, 0.02]], 0.06)), at, loud)
  }
  for (let t = 0.001; t < 0.15; t += between(rnd, 0.015, 0.03)) bone(between(rnd, 0.3, 0.75), t)
  for (let t = 0.17, gap = 0.045, loud = 1; loud > 0.15; t += gap, gap *= 0.7, loud *= 0.6) bone(loud, t)
  return toPeak(fade(out, 0.0004, 0.05))
}

/** A mouthful of something kind, from one glass into another. */
export function trickle(seed: number): Sound {
  const rnd = random(seed)
  const time = 0.42
  const out = silence(time)
  for (let t = 0.002; t < 0.27; t += wait(95, rnd)) {
    const f = between(rnd, 750, 1900) * (0.85 + 1.3 * t)
    const life = 24 / f
    add(out, draw(Math.min(0.09, life * 3), (x) => Math.sin(2 * Math.PI * f * x * (1 + 2 * x)) * Math.exp(-x / life)), t, between(rnd, 0.25, 1))
  }
  return toPeak(fade(filter(out, 'high', 350), 0.001, 0.08))
}

/** The lamp behind the cloth takes a deep breath. */
export function flare(seed: number): Sound {
  const rnd = random(seed)
  const time = 0.85
  const shape = (t: number): number => (t < 0.09 ? (t / 0.09) ** 2 : Math.exp(-(t - 0.09) / 0.2))
  const flutter = (t: number): number => 0.72 + 0.28 * Math.sin(2 * Math.PI * (17 - 6 * t) * t)
  const fire = filter(noise(time, rnd), 'low', (t) => 220 + 1500 * shape(t), 0.8)
  return toPeak(fade(fire.map((x, i) => x * shape(i / RATE) * flutter(i / RATE)), 0.01, 0.2))
}

/** One line of a receipt: a small wheel of figures, printed on thin paper. */
export function print(seed: number): Sound {
  const rnd = random(seed)
  const out = silence(0.17)
  for (let i = 0; i < 4; i++) add(out, wood(between(rnd, 900, 1050), 0.012, 0.9, seed + i), 0.001 + i * 0.026 + 0.004 * rnd(), i === 3 ? 1 : 0.45)
  return toPeak(fade(add(out, filter(noise(0.07, rnd), 'band', 5000, 0.8).map((x, i) => x * bump(i / seconds(0.07))), 0.08, 0.5), 0.0005, 0.03))
}

/** A match on its box, and a wick that takes it. */
export function match(seed: number): Sound {
  const rnd = random(seed)
  const scratch = teeth(0.16, (t) => 300 + 900 * t, () => 4200, seed)
  const catching = filter(noise(0.75, rnd), 'band', (t) => 5200 - 3300 * Math.min(1, t / 0.35), 0.7)
  const glow = catching.map((x, i) => { const t = i / RATE; return x * Math.min(1, t / 0.03) * Math.exp(-t / 0.16) })
  return toPeak(fade(mix(0.95, [scratch, 0.4], [toPeak(glow), 0.8, 0.15]), 0.002, 0.25))
}
