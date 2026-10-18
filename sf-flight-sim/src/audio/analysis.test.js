import { describe, it, expect } from 'vitest';
import { rms, peak, countNonFinite, toDb, powerSpectrum, dominantFrequency, bandPower, toneProminence, harmonicity, localClickScore, hfSpikeDb, maxDropDb, maxRiseDb, stft, spectralCentroid } from './analysis.js';
import { pinkNoise, rng } from './buffers.js';

const SR = 44100;
const sine = (f, sec, a = 0.5) => Float32Array.from({ length: Math.round(sec * SR) }, (_, i) => a * Math.sin((2 * Math.PI * f * i) / SR));

describe('signal analysis (used by the offline render checks)', () => {
  it('levels', () => {
    const x = sine(1000, 0.5, 0.5);
    expect(rms(x)).toBeCloseTo(0.5 / Math.SQRT2, 3);
    expect(peak(x)).toBeCloseTo(0.5, 3);
    expect(toDb(1)).toBe(0);
    const y = x.slice();
    y[10] = NaN;
    y[11] = Infinity;
    expect(countNonFinite(y)).toBe(2);
  });
  it('spectra: dominant frequency, band power, tone prominence, harmonic comb, centroid', () => {
    const x = sine(440, 1);
    const sp = powerSpectrum(x, SR, { n: 8192 });
    expect(dominantFrequency(sp, 50, 5000)).toBeCloseTo(440, 0);
    expect(bandPower(sp, 400, 480)).toBeGreaterThan(bandPower(sp, 1000, 2000) * 1e4);
    const noisy = pinkNoise(SR).map((v, i) => v * 0.2 + x[i] * 0.2);
    expect(toneProminence(powerSpectrum(noisy, SR, { n: 8192 }), 440)).toBeGreaterThan(15);
    expect(toneProminence(powerSpectrum(pinkNoise(SR), SR, { n: 8192 }), 440)).toBeLessThan(8);
    const comb = Float32Array.from({ length: SR }, (_, i) => [1, 2, 3, 4, 5].reduce((a, k) => a + Math.sin((2 * Math.PI * 80 * k * i) / SR) / k, 0));
    const cs = powerSpectrum(comb, SR, { n: 16384 });
    expect(harmonicity(cs, 80)).toBeGreaterThan(0.9);
    expect(harmonicity(cs, 87)).toBeLessThan(0.3);
    expect(spectralCentroid(powerSpectrum(sine(3000, 1), SR))).toBeGreaterThan(spectralCentroid(powerSpectrum(sine(300, 1), SR)));
    const st = stft(x, SR, { n: 2048, cols: 50 });
    expect(st.cols).toBe(50);
    expect(st.db.length).toBe(50 * 1024);
  });
  it('LPC click detector: quiet for a clean tone over a noise floor, flags a small impulse and a small step', () => {
    const r = rng(3);
    // 0.3 tone + a −66 dBFS noise floor
    const base = Float32Array.from({ length: SR }, (_, i) => 0.3 * Math.sin((2 * Math.PI * 220 * i) / SR) + 0.0005 * (r() * 2 - 1));
    expect(localClickScore(base).score).toBeLessThan(8);
    const imp = base.slice();
    imp[22050] += 0.005; // −46 dBFS tick under a −13 dBFS tone
    expect(localClickScore(imp).score).toBeGreaterThan(10);
    const step = base.slice();
    for (let i = 30000; i < step.length; i++) step[i] += 0.01;
    const st = localClickScore(step);
    expect(st.score).toBeGreaterThan(15);
    expect(Math.abs(st.at - 30000)).toBeLessThan(64);
  });
  it('transition checks: HF burst and hard cut', () => {
    const noise = pinkNoise(SR * 2).map((v) => v * 0.1);
    expect(hfSpikeDb(noise, SR, 0.9, 1.1, [[0.2, 0.8]])).toBeLessThan(3);
    const click = noise.slice();
    click[SR] += 0.5;
    expect(hfSpikeDb(click, SR, 0.9, 1.1, [[0.2, 0.8]])).toBeGreaterThan(6);
    // smooth fade (τ = 8 ms) vs a hard cut
    const fade = noise.slice();
    for (let i = SR; i < fade.length; i++) fade[i] *= Math.exp(-(i - SR) / (0.008 * SR));
    const cut = noise.slice();
    for (let i = SR; i < cut.length; i++) cut[i] = 0;
    expect(maxDropDb(fade, SR, 0.95, 1.2, [[0.2, 0.8]])).toBeLessThan(15);
    expect(maxDropDb(cut, SR, 0.95, 1.2, [[0.2, 0.8]])).toBeGreaterThan(40);
  });
  it('transition checks: step onset vs smooth fade-in after silence', () => {
    const noise = pinkNoise(SR * 2).map((v) => v * 0.1);
    // silence until 1 s, then the sound switched on at once (a resume without a ramp) …
    const step = noise.map((v, i) => (i < SR ? 0 : v));
    // … or faded in (τ = 40 ms, like the cut fade) / ramped by the source (τ = 80 ms)
    const ramp = (tau) => noise.map((v, i) => (i < SR ? 0 : v * (1 - Math.exp(-(i - SR) / (tau * SR)))));
    expect(maxRiseDb(step, SR, 0.9, 1.5, [[1.6, 1.9]])).toBeGreaterThan(30);
    expect(maxRiseDb(ramp(0.04), SR, 0.9, 1.5, [[1.6, 1.9]])).toBeLessThan(12);
    expect(maxRiseDb(ramp(0.08), SR, 0.9, 1.5, [[1.6, 1.9]])).toBeLessThan(12);
    // steady noise rises only by its own envelope fluctuation
    expect(maxRiseDb(noise, SR, 0.2, 1.8, [[0.2, 1.8]])).toBeLessThan(10);
  });
});
