import { describe, it, expect } from 'vitest';
import { fft, mulberry32, smoothstep, finite, valueNoise1D } from './dsp.js';
import { rms, peakAbs, countNonFinite, maxAbsStep, powerSpectrum, peakFrequency, bandPower, spectralCentroid } from './analysis.js';
import { whiteNoise, pinkNoise, brownNoise, smoothRandom, crackleNoise, loopCrossfade, normalizeRms, NOISE_RMS } from './buffers.js';
import { waveCoefficients, harmonicCoefficients, evalWave, getCoefficients, WAVE_DEFS, pistonCycleFn, softClipCurve } from './waves.js';

const SR = 44100;
const sine = (hz, n, amp = 1) => Float32Array.from({ length: n }, (_, i) => amp * Math.sin((2 * Math.PI * hz * i) / SR));

describe('dsp helpers', () => {
  it('fft of a pure tone peaks at the right bin', () => {
    const n = 1024;
    const re = new Float64Array(n);
    const im = new Float64Array(n);
    for (let i = 0; i < n; i++) re[i] = Math.cos((2 * Math.PI * 37 * i) / n);
    fft(re, im);
    const mag = Array.from({ length: n / 2 }, (_, k) => Math.hypot(re[k], im[k]));
    expect(mag.indexOf(Math.max(...mag))).toBe(37);
    expect(mag[37]).toBeCloseTo(n / 2, 6);
  });

  it('mulberry32 is deterministic and uniform-ish', () => {
    const a = mulberry32(42);
    const b = mulberry32(42);
    let s = 0;
    for (let i = 0; i < 10000; i++) {
      const x = a();
      expect(x).toBe(b());
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
      s += x;
    }
    expect(s / 10000).toBeCloseTo(0.5, 1);
  });

  it('smoothstep / finite / valueNoise1D', () => {
    expect(smoothstep(0, 1, -1)).toBe(0);
    expect(smoothstep(0, 1, 2)).toBe(1);
    expect(smoothstep(0, 1, 0.5)).toBeCloseTo(0.5);
    expect(finite(NaN, 3)).toBe(3);
    expect(finite(undefined, 2)).toBe(2);
    expect(finite(1.5, 2)).toBe(1.5);
    for (let t = 0; t < 20; t += 0.37) {
      const v = valueNoise1D(t, 1);
      expect(Math.abs(v)).toBeLessThanOrEqual(1);
      // continuity
      expect(Math.abs(valueNoise1D(t + 1e-4, 1) - v)).toBeLessThan(0.01);
    }
  });
});

describe('analysis', () => {
  it('measures level, peak, NaN and steps', () => {
    const x = sine(1000, SR, 0.5);
    expect(rms(x)).toBeCloseTo(0.5 / Math.SQRT2, 3);
    expect(peakAbs(x)).toBeCloseTo(0.5, 3);
    expect(countNonFinite(x)).toBe(0);
    const y = Float32Array.from(x);
    y[100] = NaN;
    expect(countNonFinite(y)).toBe(1);
    expect(maxAbsStep(x)).toBeLessThan(0.08);
  });

  it('finds the dominant frequency with sub-bin accuracy', () => {
    const x = sine(80, SR * 2);
    const spec = powerSpectrum(x, SR, { size: 16384 });
    expect(peakFrequency(spec, 20, 500).hz).toBeCloseTo(80, 0);
    const y = sine(1966.4, SR);
    expect(peakFrequency(powerSpectrum(y, SR), 1000, 3000).hz).toBeCloseTo(1966.4, 0);
  });

  it('band power and centroid respond to spectral balance', () => {
    const lo = sine(200, SR);
    const hi = sine(4000, SR);
    const sLo = powerSpectrum(lo, SR);
    const sHi = powerSpectrum(hi, SR);
    expect(bandPower(sLo, 100, 300)).toBeGreaterThan(bandPower(sLo, 3000, 5000) * 1e6);
    expect(spectralCentroid(sHi)).toBeGreaterThan(spectralCentroid(sLo) * 10);
  });
});

describe('noise buffers', () => {
  it('have the expected spectral tilt (white flat, pink −3 dB/oct, brown −6 dB/oct)', () => {
    const n = SR * 2;
    const tilt = (x) => {
      const s = powerSpectrum(x, SR, { size: 8192 });
      return 10 * Math.log10(bandPower(s, 200, 400) / bandPower(s, 3200, 6400));
    };
    // bands are one octave wide: white has 16x more bins up high → ≈ −12 dB; pink ≈ 0; brown ≈ +12
    expect(tilt(whiteNoise(n, 1))).toBeCloseTo(-12, 0);
    expect(Math.abs(tilt(pinkNoise(n, 1)))).toBeLessThan(2);
    expect(tilt(brownNoise(n, 1))).toBeGreaterThan(9);
  });

  it('loop crossfade makes the wrap point continuous', () => {
    const src = brownNoise(12000, 3);
    const loop = loopCrossfade(src, 10000, 500);
    const jump = Math.abs(loop[0] - loop[loop.length - 1]);
    expect(jump).toBeLessThan(maxAbsStep(loop) * 1.5);
    normalizeRms(loop);
    expect(rms(loop)).toBeCloseTo(NOISE_RMS, 4);
  });

  it('smooth random and crackle stay in range', () => {
    const w = smoothRandom(4000 * 8, 4000, 20, 1);
    expect(peakAbs(w)).toBeCloseTo(1, 5);
    expect(maxAbsStep(w)).toBeLessThan(0.05);
    expect(Math.abs(w[0] - w[w.length - 1])).toBeLessThan(0.05); // periodic
    const c = crackleNoise(SR, SR, 50, 2);
    expect(peakAbs(c)).toBeCloseTo(0.9, 5);
    expect(countNonFinite(c)).toBe(0);
  });
});

describe('periodic waves', () => {
  it('waveCoefficients reproduces the (AC-normalised) function', () => {
    const fn = (t) => Math.sin(2 * Math.PI * t) + 0.5 * Math.cos(2 * Math.PI * 3 * t) + 0.25;
    let pk = 0;
    for (let i = 0; i < 256; i++) pk = Math.max(pk, Math.abs(fn(i / 256) - 0.25));
    const c = waveCoefficients(fn, 8, 256);
    expect(c.imag[1]).toBeCloseTo(1 / pk, 3); // AC part normalised to peak 1
    expect(c.real[3]).toBeCloseTo(0.5 / pk, 3);
    expect(c.mean).toBeCloseTo(0.25 / pk, 3);
    for (let t = 0; t < 1; t += 0.1) expect(evalWave(c.real, c.imag, t) + c.mean).toBeCloseTo(fn(t) / pk, 3);
  });

  it('harmonicCoefficients are peak-normalised', () => {
    const c = harmonicCoefficients([1, 0.5, 0.25]);
    let p = 0;
    for (let i = 0; i < 1000; i++) p = Math.max(p, Math.abs(evalWave(c.real, c.imag, i / 1000)));
    expect(p).toBeCloseTo(1, 2);
  });

  it('piston cycle: firing order dominates, uneven cylinders leave sub-orders', () => {
    const c = getCoefficients('pistonIdle');
    const mag = (k) => Math.hypot(c.real[k], c.imag[k]);
    // cycle = 2 revolutions, 4 cylinders → firing is the 4th cycle harmonic
    expect(mag(4)).toBeGreaterThan(mag(1) * 2);
    expect(mag(4)).toBeGreaterThan(mag(2) * 2);
    expect(mag(8)).toBeGreaterThan(mag(5) * 2);
    expect(mag(1)).toBeGreaterThan(0.005); // lope present
    // perfectly even engine → no sub-orders at all
    const even = waveCoefficients(pistonCycleFn({ amps: [1, 1, 1, 1], offsets: [0, 0, 0, 0], width: 0.02 }), 16);
    expect(Math.hypot(even.real[1], even.imag[1])).toBeLessThan(1e-6);
  });

  it('every wave builds finite coefficients; envelopes are non-negative with their mean', () => {
    for (const name of Object.keys(WAVE_DEFS)) {
      const c = getCoefficients(name);
      expect(c.real.every(Number.isFinite) && c.imag.every(Number.isFinite)).toBe(true);
    }
    for (const name of ['pistonEnv', 'thumpEnv']) {
      const c = getCoefficients(name);
      for (let i = 0; i < 200; i++) expect(evalWave(c.real, c.imag, i / 200) + c.mean).toBeGreaterThan(-0.08);
    }
  });

  it('soft clip curve is odd, monotonic and bounded', () => {
    const c = softClipCurve(2.5, 101);
    expect(c[0]).toBeCloseTo(-1);
    expect(c[100]).toBeCloseTo(1);
    expect(c[50]).toBeCloseTo(0);
    for (let i = 1; i < c.length; i++) expect(c[i]).toBeGreaterThan(c[i - 1]);
  });
});

describe('A-weighting', () => {
  it('matches the standard curve and measures sine levels', async () => {
    const { aWeight, aWeightedDb } = await import('./analysis.js');
    const db = (f) => 10 * Math.log10(aWeight(f));
    expect(db(1000)).toBeCloseTo(0, 1);
    expect(db(100)).toBeCloseTo(-19.1, 0);
    expect(db(50)).toBeCloseTo(-30.2, 0);
    expect(db(4000)).toBeCloseTo(1.0, 0);
    const x = sine(1000, SR * 2, 0.5);
    expect(aWeightedDb(powerSpectrum(x, SR, { size: 8192 }))).toBeCloseTo(20 * Math.log10(0.5 / Math.SQRT2), 0);
    const low = sine(50, SR * 2, 0.5);
    expect(aWeightedDb(powerSpectrum(low, SR, { size: 8192 }))).toBeLessThan(20 * Math.log10(0.5 / Math.SQRT2) - 25);
  });
});

describe('Gate (sleeping gain stage)', () => {
  it('connects on demand, sleeps only after staying silent, never cuts immediately', async () => {
    const { Gate } = await import('./nodes.js');
    const calls = [];
    const param = { value: 0, minValue: -1e9, maxValue: 1e9, setTargetAtTime: (v, t) => calls.push(['target', v, t]), setValueAtTime: (v, t) => calls.push(['value', v, t]), cancelScheduledValues: () => {} };
    const node = { gain: param, conns: 0, connect() { this.conns++; }, disconnect() { this.conns = 0; } };
    const g = new Gate(node, [{}, {}], { idle: 0.5 });
    g.set(0, 0);
    expect(node.conns).toBe(0); // starts asleep
    g.set(0.3, 0.1);
    expect(node.conns).toBe(2); // wakes, feeding both destinations
    g.set(0, 0.2, true); // snap to silence: still connected (may be audible until the snap)
    expect(node.conns).toBe(2);
    g.set(0, 0.5);
    expect(node.conns).toBe(2);
    g.set(0, 0.8); // silent for > idle
    expect(node.conns).toBe(0);
    g.set(0.1, 0.9);
    expect(node.conns).toBe(2);
  });
});
