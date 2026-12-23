// Drums: a hand or a stick pushes a skin, the skin rings in its own modes, the pot below adds its air.
import { add, between, contact, draw, fade, filter, gauss, mix, noise, random, settle, silence, strike, toPeak, type Mode, type Random, type Sound } from './dsp.ts'

/** Modes of a round skin (circles, lines): frequency compared with the lowest, and the shape along the radius. */
const skin: [ratio: number, lines: number, zero: number][] = [
  [1, 0, 2.405], [1.594, 1, 3.832], [2.136, 2, 5.136], [2.296, 0, 5.52], [2.653, 3, 6.38], [2.918, 1, 7.016], [3.156, 4, 7.588],
  [3.501, 2, 8.417], [3.6, 0, 8.654], [3.652, 5, 8.771], [4.06, 3, 9.761], [4.154, 6, 9.936], [4.231, 1, 10.173], [4.61, 4, 11.065],
  [4.832, 2, 11.62], [4.903, 0, 11.79], [5.132, 5, 12.339], [5.412, 3, 13.015],
]

function bessel(order: number, x: number): number {
  let sum = 0
  for (let i = 0; i < 64; i++) sum += Math.cos(order * ((Math.PI * (i + 0.5)) / 64) - x * Math.sin((Math.PI * (i + 0.5)) / 64))
  return sum / 64
}

/** What a skin sings when it is touched at `radius` (0 the middle, 1 the rim). */
function sung(lowest: number, radius: number, life: number, loss: number, rnd: Random): Mode[] {
  return skin.map(([ratio, lines, zero]) => {
    const f = lowest * ratio * between(rnd, 0.994, 1.006)
    return [f, bessel(lines, zero * radius) * (lines === 0 ? 1.1 : 1), life / (1 + (f / loss) ** 1.1)]
  })
}

/** Darbuka, deep: the flat fingers in the middle, the clay pot breathing out. */
export function dum(hard: number, seed: number): Sound {
  const rnd = random(seed)
  const push = contact(0.0052 - 0.0022 * hard, rnd)
  const pot: Mode[] = [[84, 1.15, 0.42], [171, 0.95, 0.24], [262, 0.3, 0.14]]
  const ring = strike(push, [...pot, ...sung(196, between(rnd, 0.05, 0.2), 0.2, 420, rnd).map(([f, a, t]): Mode => [f, a * 0.34, t])], 0.62)
  const flesh = fade(filter(noise(0.03, rnd), 'band', 900 + 900 * hard, 0.7), 0.001, 0.026)
  return toPeak(fade(mix(0.62, [toPeak(settle(ring, 130 + 90 * hard, 0.035))], [flesh, 0.1 + 0.2 * hard]), 0.0004, 0.15))
}

/** Darbuka, rim: one stiff finger, bright, with the long note of the edge in it. */
export function tek(hard: number, seed: number): Sound {
  const rnd = random(seed)
  const push = contact(0.0007 - 0.0004 * hard, rnd, 0.3)
  const edge: Mode[] = [[392, 0.62, 0.2], [588, 0.75, 0.17], [783, 0.62, 0.13], [985, 0.5, 0.1]]
  const pot: Mode[] = [[1480, 0.6, 0.06], [2350, 0.8, 0.045], [3420, 0.9, 0.035], [5100, 0.8, 0.025], [6900, 0.6, 0.018]]
  const modes = [...edge, ...pot].map(([f, a, t]): Mode => [f * between(rnd, 0.992, 1.008), a * between(rnd, 0.75, 1.25), t])
  const skinModes = sung(388, between(rnd, 0.82, 0.94), 0.14, 1300, rnd).map(([f, a, t]): Mode => [f, a * 0.4, t])
  const click = fade(filter(noise(0.008, rnd), 'high', 2600), 0.0003, 0.007)
  const rung = filter(strike(push, [...modes, ...skinModes], 0.3), 'high', 260)
  return toPeak(fade(mix(0.3, [toPeak(settle(rung, 25, 0.02))], [click, 0.2 + 0.4 * hard]), 0.0003, 0.08))
}

/** Darbuka, left hand: the same edge, a softer finger, a little darker and shorter. */
export function ka(hard: number, seed: number): Sound {
  const rnd = random(seed)
  const push = contact(0.0016 - 0.0005 * hard, rnd, 0.3)
  const modes: Mode[] = [[418, 0.7, 0.13], [631, 0.7, 0.11], [842, 0.5, 0.085], [1190, 0.32, 0.06], [1890, 0.3, 0.04], [2870, 0.24, 0.03]]
  const ring = strike(push, modes.map(([f, a, t]) => [f * between(rnd, 0.99, 1.01), a * between(rnd, 0.7, 1.3), t]), 0.22)
  const flesh = fade(filter(noise(0.014, rnd), 'band', 2100, 0.8), 0.0006, 0.012)
  return toPeak(fade(mix(0.22, [toPeak(filter(ring, 'high', 240))], [flesh, 0.3]), 0.0004, 0.06))
}

/** Darbuka, slap: the whole hand stays on the skin. */
export function slap(seed: number): Sound {
  const rnd = random(seed)
  const modes: Mode[] = [[310, 0.6, 0.05], [540, 0.6, 0.045], [905, 0.75, 0.04], [1420, 0.8, 0.035], [2230, 0.7, 0.03], [3600, 0.5, 0.02]]
  const ring = strike(contact(0.0011, rnd, 0.6), modes.map(([f, a, t]) => [f * between(rnd, 0.96, 1.04), a, t]), 0.2)
  const palm = fade(filter(noise(0.035, rnd), 'band', 1500, 0.6), 0.0004, 0.033)
  return toPeak(fade(mix(0.2, [toPeak(filter(ring, 'high', 200))], [palm, 0.7]), 0.0004, 0.05))
}

/** Frame drum: wide and low, with a gut cord that buzzes against the skin. */
export function frame(radius: number, hard: number, seed: number): Sound {
  const rnd = random(seed)
  const push = contact(radius < 0.5 ? 0.0062 - 0.002 * hard : 0.0021 - 0.0007 * hard, rnd)
  const modes = sung(97, radius, 0.8, radius < 0.5 ? 240 : 620, rnd)
  const ring = toPeak(settle(strike(push, modes, 0.95), 70 + 40 * hard, 0.05))
  const cord = filter(filter(noise(0.95, rnd), 'band', 1900, 0.5), 'high', 700)
  const buzz = ring.map((x, i) => cord[i]! * Math.max(0, x - 0.1) * 0.9)
  const flesh = fade(filter(noise(0.03, rnd), 'band', radius < 0.5 ? 700 : 1800, 0.6), 0.001, 0.028)
  return toPeak(fade(mix(0.95, [ring], [buzz], [flesh, radius < 0.5 ? 0.12 : 0.3]), 0.0005, 0.25))
}

/** The big drum: a wooden mallet, a cow's worth of skin, and the floor that feels it. */
export function davul(hard: number, seed: number): Sound {
  const rnd = random(seed)
  const push = contact(0.007 - 0.003 * hard, rnd)
  const low: Mode[] = [[51, 1.1, 1.15], [77, 0.85, 0.8], [103, 0.35, 0.5]]
  const modes = sung(82, between(rnd, 0.1, 0.25), 0.6, 260, rnd).map(([f, a, t]): Mode => [f, a * 0.85, t])
  const ring = toPeak(settle(strike(push, [...low, ...modes], 1.7), 190 + 120 * hard, 0.045))
  const mallet = strike(contact(0.0013, rnd, 0.4), [[340, 0.8, 0.05], [720, 0.7, 0.035], [1350, 0.5, 0.025], [2500, 0.35, 0.015]], 0.12)
  return toPeak(fade(mix(1.7, [ring], [toPeak(mallet), 0.16 + 0.22 * hard]).map((x) => Math.tanh(1.5 * x)), 0.0005, 0.5))
}

/** A roll of fingertips that grows, for the breath before something happens. */
export function flutter(time: number, seed: number): Sound {
  const rnd = random(seed)
  const out = silence(time)
  for (let t = 0; t < time - 0.2; t += between(rnd, 0.046, 0.058)) add(out, rnd() < 0.5 ? tek(0.3, seed + t * 1e4) : ka(0.5, seed + t * 1e4), t, (0.25 + (0.75 * t) / time) * (1 + 0.15 * gauss(rnd)))
  return toPeak(fade(out, 0.05, 0.1))
}

/** Clapping: cupped palms, a few people, never quite together. */
export function clap(people: number, seed: number): Sound {
  const rnd = random(seed)
  const out = silence(0.32)
  for (let i = 0; i < people; i++) {
    const palm = between(rnd, 780, 1500)
    const air = draw(0.16, (t) => Math.exp(-t / between(rnd, 0.011, 0.012)) * gauss(rnd))
    const cupped = mix(0.16, [filter(air, 'band', palm, 2.2)], [filter(air, 'band', palm * 2.3, 1.6), 0.55], [filter(air, 'high', 3500), 0.12])
    add(out, toPeak(cupped), i === 0 ? 0.001 : between(rnd, 0, 0.022), between(rnd, 0.6, 1))
  }
  return toPeak(fade(out, 0.0004, 0.1))
}
