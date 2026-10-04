import { describe, it, expect } from 'vitest';
import { rng, whiteNoise, pinkNoise, brownNoise, pistonCycles, lfoNoise, crackle, clackerLoop, shakerLoop, harmonicTable, loopable } from './buffers.js';
import { powerSpectrum, bandPower, rms, peak } from './analysis.js';

const SR = 44100;
const mean = (x) => x.reduce((a, b) => a + b, 0) / x.length;
/** wrap-around step |x[n-1] − x[0]| relative to the typical sample-to-sample step */
function seam(x) {
  let s = 0;
  for (let i = 1; i < x.length; i++) s += Math.abs(x[i] - x[i - 1]);
  return Math.abs(x[x.length - 1] - x[0]) / (s / (x.length - 1));
}

describe('procedural buffers', () => {
  it('rng is deterministic per seed and uniform in [0, 1)', () => {
    const a = rng(5);
    const b = rng(5);
    const c = rng(6);
    const xs = Array.from({ length: 1000 }, () => a());
    expect(xs.every((v, i) => v === (i === 0 ? xs[0] : v))).toBe(true);
    expect(b()).toBe(xs[0]);
    expect(c()).not.toBe(xs[0]);
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...xs)).toBeLessThan(1);
    expect(mean(xs)).toBeCloseTo(0.5, 1);
  });

  it('noise beds: bounded, zero-mean, seamless loops, correct spectral tilt', () => {
    const w = whiteNoise(SR);
    const p = pinkNoise(SR * 2);
    const br = brownNoise(SR * 2);
    for (const x of [w, p, br]) {
      expect(peak(x)).toBeLessThanOrEqual(1);
      expect(Math.abs(mean(x))).toBeLessThan(0.02);
      expect(seam(x)).toBeLessThan(6); // the wrap is no bigger than an ordinary step
    }
    // tilt: power in 100–200 Hz vs 1600–3200 Hz (same octave width)
    const tilt = (x) => {
      const sp = powerSpectrum(x, SR, { n: 8192 });
      return 10 * Math.log10(bandPower(sp, 100, 200) / bandPower(sp, 1600, 3200));
    };
    expect(Math.abs(tilt(w) + 12)).toBeLessThan(3); // white: -3 dB/oct per band → 4 oct → -12 dB
    expect(Math.abs(tilt(p))).toBeLessThan(3); // pink: equal power per octave
    expect(Math.abs(tilt(br) - 12)).toBeLessThan(3); // brown (1/f² PSD): band power -3 dB/oct → +12 dB
  });

  it('loopable cross-fades the tail into the head', () => {
    const src = new Float32Array(1100).map((_, i) => Math.sin(i * 0.37) + (i >= 1000 ? 5 : 0));
    const out = loopable(src, 1000);
    expect(out.length).toBe(1000);
    expect(out[0]).toBeCloseTo(src[1000], 6); // starts exactly where the generated tail continues
  });

  it('piston firing cycles: 4 firings per cycle at the right rate, uneven pulses, seamless', () => {
    const c = pistonCycles({ sampleRate: SR, rpm: 1200, cycles: 8, uneven: 1, seed: 3 });
    expect(c.fireHz).toBe(40);
    expect(c.length).toBe(Math.round(((8 * 4) / 40) * SR));
    // count envelope peaks (firings)
    const env = c.env;
    const thr = 0.25;
    let n = 0;
    for (let i = 1; i < env.length; i++) if (env[i] >= thr && env[i - 1] < thr) n++;
    expect(n).toBeGreaterThanOrEqual(30);
    expect(n).toBeLessThanOrEqual(33);
    // uneven: per-firing peak amplitudes differ
    const per = env.length / 32;
    const peaks = Array.from({ length: 32 }, (_, k) => peak(env, Math.floor(k * per), Math.floor((k + 1) * per)));
    const mu = mean(peaks);
    const sd = Math.sqrt(mean(peaks.map((v) => (v - mu) ** 2)));
    expect(sd / mu).toBeGreaterThan(0.05);
    // smooth power cycle is much more even
    const s = pistonCycles({ sampleRate: SR, rpm: 1200, cycles: 8, uneven: 0, seed: 3 });
    const sp = Array.from({ length: 32 }, (_, k) => peak(s.env, Math.floor(k * per), Math.floor((k + 1) * per)));
    const mus = mean(sp);
    expect(Math.sqrt(mean(sp.map((v) => (v - mus) ** 2))) / mus).toBeLessThan(sd / mu);
    expect(Math.abs(mean(c.exc))).toBeLessThan(0.01);
    expect(peak(c.exc)).toBeLessThanOrEqual(0.9 + 1e-6);
  });

  it('control and texture loops are bounded and non-degenerate', () => {
    const l = lfoNoise({ sampleRate: 8000, seconds: 4 });
    expect(peak(l)).toBeCloseTo(1, 5);
    expect(seam(l)).toBeLessThan(3);
    const cr = crackle({ sampleRate: SR, seconds: 1 });
    expect(peak(cr)).toBeLessThanOrEqual(0.95 + 1e-6);
    // sparse: most samples are near zero, a few are large
    const small = cr.filter((v) => Math.abs(v) < 0.02).length / cr.length;
    expect(small).toBeGreaterThan(0.5);
    for (const x of [clackerLoop({ sampleRate: SR }), shakerLoop({ sampleRate: SR })]) {
      expect(x.length).toBe(SR);
      expect(rms(x)).toBeGreaterThan(0.01);
      expect(peak(x)).toBeLessThanOrEqual(0.9 + 1e-6);
    }
  });

  it('harmonic tables: buzzsaw is irregular blade-to-blade, prop rolls off', () => {
    const b = harmonicTable('buzzsaw', 72, 5);
    const p = harmonicTable('prop', 40);
    expect(b.real.length).toBe(73);
    expect(b.real[0]).toBe(0);
    const mag = (t, k) => Math.hypot(t.real[k], t.imag[k]);
    expect(mag(p, 1)).toBeGreaterThan(mag(p, 10));
    // buzzsaw: neighbouring orders differ (random blade amplitudes) and the hump sits around order ~10
    const diffs = [];
    for (let k = 6; k < 16; k++) diffs.push(Math.abs(mag(b, k) - mag(b, k + 1)) / mag(b, k));
    expect(Math.max(...diffs)).toBeGreaterThan(0.1);
    expect(mag(b, 10)).toBeGreaterThan(mag(b, 60));
  });
});
