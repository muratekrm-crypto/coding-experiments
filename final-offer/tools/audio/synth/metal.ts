// Metal, glass, amber and wood: small hard things that ring in many crooked tones at once.
import { add, between, contact, fade, filter, gauss, mix, noise, random, silence, strike, toPeak, type Mode, type Random, type Sound } from './dsp.ts'

/** Tones of a round plate. `spread` mistunes them the way hammering does. */
function plate(lowest: number, count: number, t60: number, tilt: number, spread: number, rnd: Random): Mode[] {
  const ratios = [1, 1.73, 2.33, 3.91, 4.11, 6.3, 6.71, 7.34, 9.4, 10.2, 11.6, 13.1, 14.9, 16.2, 18.3, 20.1, 22.7, 25.2, 28.4, 31.5]
  return ratios.slice(0, count).map((ratio, i) => {
    const f = lowest * ratio * (1 + spread * gauss(rnd))
    return [f, (i + 1) ** tilt * between(rnd, 0.6, 1.3), t60 / (1 + f / 5200)]
  })
}

/** Finger cymbals: two small discs, nearly the same, beating against each other. */
export function zil(lowest: number, open: boolean, seed: number): Sound {
  const rnd = random(seed)
  const time = open ? 1.9 : 0.3
  const modes = plate(lowest, 9, open ? 3.2 : 0.22, -0.3, 0.01, rnd)
  const pair = modes.flatMap(([f, a, t]): Mode[] => [[f, a, t], [f * (1 + between(rnd, 0.0012, 0.003)), a * 0.8, t * 0.85]])
  const ring = strike(contact(0.00012, rnd, 0.3), pair, time)
  const kiss = fade(filter(noise(0.012, rnd), 'high', 5000), 0.0005, 0.011)
  return toPeak(fade(mix(time, [toPeak(ring)], [kiss, 0.2]), 0.0006, time * 0.4))
}

/** Hikmet's copper tray, tapped with a tea spoon: on the rim it rings, in the middle it talks. */
export function tray(where: 'rim' | 'middle' | 'held', hard: number, seed: number): Sound {
  const rnd = random(seed)
  const life = { rim: 0.95, middle: 0.5, held: 0.11 }[where]
  const time = { rim: 0.9, middle: 0.6, held: 0.18 }[where]
  const modes = plate(where === 'middle' ? 298 : 421, 20, life, where === 'rim' ? -0.25 : -0.6, 0.02, random(900 + where.length))
  const spoon: Mode[] = [[4150, 0.5, 0.09], [7300, 0.35, 0.05]]
  const ring = strike(contact(0.0006 - 0.0004 * hard, rnd, 0.2), [...modes.map(([f, a, t]): Mode => [f, a * between(rnd, 0.6, 1.4), t]), ...spoon], time)
  return toPeak(fade(ring, 0.0004, time * 0.4))
}

/** One coin landing among others. */
function coin(rnd: Random): Sound {
  const f = between(rnd, 3300, 5600)
  const modes: Mode[] = [[f, 1, 0.24], [f * 1.51, 0.7, 0.18], [f * 2.27, 0.55, 0.12], [f * 0.52, 0.22, 0.08]]
  return toPeak(strike(contact(0.00012, rnd, 0.2), modes.map(([a, b, c]) => [a, b * between(rnd, 0.5, 1.2), c]), 0.3))
}
/** A handful: every coin bounces once or twice, each time faster and quieter. */
export function coins(count: number, seed: number): Sound {
  const rnd = random(seed)
  const spread = 0.05 + count * 0.028
  const out = silence(spread + 0.75)
  for (let i = 0; i < count; i++) {
    let at = i === 0 ? 0 : between(rnd, 0, spread)
    let gap = between(rnd, 0.05, 0.11)
    let loud = between(rnd, 0.4, 1)
    const one = coin(rnd)
    while (loud > 0.08 && at < spread + 0.4) {
      add(out, one, at, loud)
      at += gap
      gap *= 0.62
      loud *= 0.5
    }
  }
  return toPeak(fade(filter(out, 'high', 1300), 0.0005, 0.2))
}

/** Two amber beads meet on a thread. */
export function bead(size: number, seed: number): Sound {
  const rnd = random(seed)
  const f = (2650 / size) * between(rnd, 0.93, 1.07)
  const modes: Mode[] = [[f, 1, 0.028], [f * 1.62, 0.65, 0.02], [f * 2.41, 0.4, 0.014], [f * 0.46, 0.45, 0.034]]
  const knock = toPeak(filter(strike(contact(0.0003 * size, rnd, 0.2), modes, 0.12), 'high', 400))
  const thread = fade(filter(noise(0.03, rnd), 'band', 3900, 1), 0.01, 0.018)
  return toPeak(fade(mix(0.16, [thread, 0.12], [knock, 1, 0.012], [knock, 0.3, 0.012 + between(rnd, 0.016, 0.026)]), 0.002, 0.03))
}

/** A thin tea glass, touched by a spoon or by its saucer. */
export function glass(seed: number, lowest = 2050, life = 0.5): Sound {
  const rnd = random(seed)
  const f = lowest * between(rnd, 0.96, 1.05)
  const modes: Mode[] = [[f, 1, life], [f * 1.008, 0.6, life * 0.8], [f * 2.32, 0.55, life * 0.6], [f * 4.25, 0.35, life * 0.35], [f * 6.1, 0.18, life * 0.2]]
  return toPeak(fade(filter(strike(contact(0.00014, rnd, 0.2), modes, life + 0.15), 'high', lowest * 0.6), 0.0004, 0.15))
}

/** The bell of a shop till: a small brass dome with its clapper. */
export function bell(lowest: number, time: number, seed: number): Sound {
  const rnd = random(seed)
  const modes: Mode[] = [[lowest, 1, time * 1.1], [lowest * 1.004, 0.7, time], [lowest * 2.76, 0.6, time * 0.6], [lowest * 5.4, 0.4, time * 0.35], [lowest * 8.93, 0.25, time * 0.2]]
  return toPeak(fade(strike(contact(0.00016, rnd, 0.1), modes, time), 0.0004, time * 0.35))
}

/** Wood on wood: a stamp, a stool, a door. */
export function wood(lowest: number, life: number, hard: number, seed: number): Sound {
  const rnd = random(seed)
  const ratios = [1, 1.58, 2.24, 2.92, 3.47, 4.36, 5.61, 7.2]
  const modes = ratios.map((ratio, i): Mode => [lowest * ratio * between(rnd, 0.97, 1.03), (i + 1) ** -0.7 * between(rnd, 0.6, 1.2), life / (1 + i * 0.35)])
  const knock = toPeak(strike(contact(0.003 - 0.0022 * hard, rnd, 0.3), modes, life + 0.12))
  const dust = fade(filter(noise(0.03, rnd), 'band', lowest * 5, 0.6), 0.0005, 0.028)
  return toPeak(fade(mix(life + 0.12, [knock], [dust, 0.18 * hard]), 0.0004, 0.06))
}

/** A row of teeth dragged over an edge: ratchets, zips, curtain rings. */
export function teeth(time: number, rate: (t: number) => number, tone: (t: number) => number, seed: number): Sound {
  const rnd = random(seed)
  const out = silence(time + 0.05)
  for (let t = 0; t < time; t += 1 / rate(t) * between(rnd, 0.88, 1.12)) {
    const f = tone(t)
    const tick = strike(contact(0.0006, rnd, 0.4), [[f, 1, 0.018], [f * 1.7, 0.6, 0.012], [f * 2.9, 0.35, 0.008]], 0.04)
    add(out, toPeak(tick), t, between(rnd, 0.55, 1) * Math.sin(Math.PI * Math.min(1, (t + 0.012) / (time * 1.05))) ** 0.5)
  }
  return toPeak(fade(filter(out, 'high', 380), 0.001, 0.03))
}
