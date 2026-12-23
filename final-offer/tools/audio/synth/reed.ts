// The reed flute: breath blown across the rim of a tube. A jet of air flips in and out of the tube,
// the tube sends it back a moment later, and whatever does not become tone stays as breath.
import { add, draw, fade, filter, gauss, hertz, noise, pitch, random, RATE, silence, toPeak, type Random, type Sound } from './dsp.ts'

interface Breath {
  time: number
  attack: number
  release: number
  /** Turbulence of the jet. */
  noise: number
  /** How far the jet aims past the rim: gives the reed its strong second partial. */
  aim: number
  /** Travel time of the jet as a share of one swing. A half is the calm low register. */
  travel: number
}

function tube(f0: number, breath: Breath, rnd: Random): Sound {
  const over = 2
  const rate = RATE * over
  const out = silence(breath.time)
  const size = 8192
  const bore = new Float64Array(size)
  const jet = new Float64Array(size)
  const loop = rate / f0
  let write = 0
  let low = 0, last = 0, still = 0, hiss = 0, wander = 0, drift = 0
  const read = (line: Float64Array, delay: number): number => {
    const at = write - delay + size
    const k = Math.floor(at)
    const x = at - k
    return line[k % size]! * (1 - x) + line[(k + 1) % size]! * x
  }
  // The open end lets high partials escape instead of sending them back.
  const pole = Math.exp((-2 * Math.PI * 8 * f0) / rate)
  for (let i = 0; i < out.length * over; i++) {
    const t = i / rate
    const up = Math.min(1, t / breath.attack)
    const down = Math.min(1, Math.max(0, (breath.time - t) / breath.release))
    if (i % 64 === 0) wander += 0.05 * gauss(rnd) - 0.02 * wander
    drift += 0.0006 * (wander - drift)
    hiss += 0.3 * (gauss(rnd) - hiss)
    const chiff = 0.5 * Math.exp(-(((t - breath.attack * 0.7) / (breath.attack * 0.5)) ** 2))
    const pressure = Math.sin((up * Math.PI) / 2) * down * (0.88 + 0.12 * Math.min(1, t / 0.6) + 0.3 * drift + 0.25 * chiff)
    const turbulence = hiss * breath.noise * (1 + 2.5 * chiff)

    low = (1 - pole) * read(bore, loop - pole / (1 - pole)) + pole * low
    still = low - last + 0.998 * still
    last = low
    jet[write] = -still
    const x = 1.6 * read(jet, loop * breath.travel) + breath.aim + turbulence
    const push = pressure * Math.tanh(x)
    bore[write] = 0.3 * push + 0.86 * still
    write = (write + 1) % size
    if (i % over === 0) out[i / over] = 0.7 * still + 0.3 * push + 0.12 * turbulence * pressure
  }
  return out
}

/** Blows the tube, listens how far off it is, and cuts it to length until it is in tune. */
function tuned(f0: number, breath: Breath, seed: number): Sound {
  let cut = f0
  let sound = tube(cut, breath, random(seed))
  for (let i = 0; i < 6; i++) {
    const off = f0 / pitch(sound, f0, breath.time * 0.4, 0.2)
    if (Math.abs(1200 * Math.log2(off)) < 0.7) break
    cut *= off
    sound = tube(cut, breath, random(seed))
  }
  return sound
}

export function ney(midi: number, seed: number, time = 2.7): Sound {
  const rnd = random(seed)
  const f0 = hertz(midi)
  const breath: Breath = { time, attack: 0.055, release: 0.16, noise: 0.45 + 0.1 * rnd(), aim: 0.6, travel: 0.36 }
  const tone = tuned(f0, breath, seed)
  // Air that misses the rim: soft, wide, strongest at the start.
  const air = filter(filter(noise(time, rnd), 'band', 2400, 0.5), 'low', 7000)
  const around = draw(time, (t) => 0.028 * Math.min(1, t / 0.03) * (0.6 + 1.6 * Math.exp(-t / 0.05)) * Math.min(1, (time - t) / 0.2))
  // The rim is sharper on one side: that bends the wave and doubles the octave.
  const bent = toPeak(tone).map((x) => 0.8 * x + 0.42 * x * x)
  const all = add(bent, air.map((x, i) => x * around[i]!))
  return toPeak(fade(filter(filter(all, 'highshelf', 5200, 0.6, -7), 'high', f0 * 0.6), 0.004, 0.09))
}
