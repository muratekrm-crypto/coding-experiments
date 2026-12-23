import type { Rng } from '../../engine/rng.ts';
import { addTone, finish, hit, hump, lerp, loopify, mixIn, Noise, PIECE, seconds, semis, smooth, SR, Svf, TAU, VOICE_SR, Wander, type Slow } from '../sfx/dsp.ts';
import { speak, SPEAKERS, type SpeakerId } from '../sfx/voice.ts';

// Things that live on air: accordion, the breath in a clarinet, and people.

type Buf = Float32Array<ArrayBuffer>;

/** The note the accordion loop is made at. */
export const REED_HZ = 440;

/** One key of a small accordion, held, as a loop: two reeds that beat four times a second, and a deep one under them. */
export function* reed(r: Rng): Slow<Buf> {
  const len = 2, out = seconds(len), sr = SR;
  // Whole numbers of turns in the loop, so that it has no seam.
  const reeds = [{ f: 440, g: 1 }, { f: 443.5, g: 0.85 }, { f: 220, g: 0.5 }];
  for (const v of reeds) {
    const top = Math.floor(9000 / v.f);
    for (let k = 1; k <= top; k++) {
      // Steel tongue in a slot: a narrow pulse. A wooden box takes the edge off and hums near 700.
      const f = v.f * k, g = (v.g * 0.5 * (1 + 0.8 * Math.exp(-(((f - 750) / 420) ** 2)))) / k ** 0.75 / (1 + (f / 3200) ** 2) * r.range(0.8, 1.2);
      const ph = r.next() * TAU, w = (TAU * f) / sr, c = 2 * Math.cos(w);
      let a = Math.sin(ph - w), b = Math.sin(ph);
      for (let i = 0; i < out.length; i++) {
        out[i]! += g * b;
        const x = c * b - a;
        a = b;
        b = x;
      }
      if (k % 2 === 0) yield;
    }
  }
  return out;
}

/** Air through a mouthpiece, as a loop. */
export function* wind(r: Rng): Slow<Buf> {
  const fade = 0.3, out = seconds(1.7 + fade), n = new Noise(r), a = new Svf(1500, 0.9), b = new Svf(3600, 0.8), w = new Wander(n, 9);
  for (let i = 0; i < out.length; i++) {
    const x = n.tick();
    out[i] = (a.tick(x) + 0.7 * b.tick(x)) * (0.85 + 0.15 * w.tick());
    if ((i & PIECE) === PIECE) yield;
  }
  yield;
  return loopify(out, fade);
}

/** Slow aimless movement, -1..1, as a loop: what keeps a lip from ever holding a note quite still. */
export function sway(r: Rng): Buf {
  const fade = 0.5, out = seconds(5 + fade, 8000), n = new Noise(r), a = new Wander(n, 3, 8000), b = new Wander(n, 11, 8000);
  for (let i = 0; i < out.length; i++) out[i] = 0.7 * a.tick() + 0.3 * b.tick();
  return loopify(out, fade, 8000);
}

/** What the band sings to: the tonic of the song, in Hz. */
const D = 293.66;

/** "Haa": the whole bus lets go, on the tonic, and slides off it as the air runs out. */
export function* haa(r: Rng, i: number): Slow<Buf> {
  const sr = VOICE_SR, out = seconds(1.3, sr);
  const who: [SpeakerId, number][] = i === 0
    ? [['usta', D / 2], ['abi', D / 2], ['genc', D / 2], ['abla', D], ['teyze', D]]
    : [['dede', D / 2], ['usta', D / 2], ['abi', D / 2], ['nine', D], ['abla', D]];
  for (const [id, hz] of who) {
    const me = SPEAKERS[id], up = 12 * Math.log2(hz / me.f0) + r.range(-0.18, 0.18), d = r.range(0.42, 0.52);
    const one = speak(r, me, [{ ph: 'h', d: 0.05, a: 0.9 }, { ph: 'a', d, a: 1 }, { ph: 'a', d: 0.2, a: 0.55 }, { ph: 'h', d: 0.3, a: 0.65 }],
      [[0, up + 1.5], [0.09, up], [0.05 + d * 0.75, up - 0.3], [0.05 + d + 0.35, up - 5]], { effort: 0.35, breath: 0.22, vibrato: 0.15, lag: 0.03 });
    mixIn(out, one, r.range(0, 0.014), hz > 200 ? 0.7 : 1, 1, sr);
    yield;
  }
  return finish(out, sr, 0.004, 0.1);
}

/** A reed that shuts by accident. */
export function squeak(r: Rng): Buf {
  const out = seconds(0.34), n = new Noise(r), f = r.range(1500, 1750), env = hump(0.012, 0.3, 0.12), w = new Wander(n, 25);
  addTone(out, 0, 0.3, (t) => f * semis(-3 + 5 * smooth(0, 0.07, t) - 9 * smooth(0.14, 0.3, t)) * (1 + 0.01 * w.tick()), (t) => env(t) * (0.8 + 0.2 * hit(0.01, 0.1)(t)), { h2: 0.3, h3: lerp(0.1, 0.3, r.next()) });
  return finish(out);
}
