import { describe, it, expect, beforeAll } from 'vitest';
import { createAtmosphere, EARTH, fitHorizon, rayleighPhase, miePhase } from './atmosphere.js';
import { skyState } from './astro.js';
import { computeLighting, nightFactorFor, luminance } from './lighting.js';

let atm;
beforeAll(() => {
  atm = createAtmosphere(EARTH);
});

describe('atmosphere model', () => {
  it('blue sky at noon, warm low sun', () => {
    const zen = atm.skyRadiance(10, 0, 1, 0, 0, 0.77, 0.64);
    expect(zen[2]).toBeGreaterThan(zen[1]);
    expect(zen[1]).toBeGreaterThan(zen[0]);
    const T = atm.sunTransmittance(10, Math.sin((3 * Math.PI) / 180));
    expect(T[0]).toBeGreaterThan(T[1]);
    expect(T[1]).toBeGreaterThan(T[2]);
    const Tnoon = atm.sunTransmittance(10, 0.77);
    expect(Tnoon[0]).toBeGreaterThan(0.85);
    expect(Tnoon[2]).toBeGreaterThan(0.6);
  });
  it('the planet shadows the sun below the horizon', () => {
    expect(atm.sunTransmittance(10, -0.1)).toEqual([0, 0, 0]);
  });
  it('horizon fit reproduces its samples', () => {
    const g = 0.78;
    const samples = [];
    for (let k = 0; k < 9; k++) {
      const c = Math.cos((k / 8) * Math.PI);
      samples.push({ cosTheta: c, rgb: [0.1 + 0.3 * rayleighPhase(c), 0.2 + 0.05 * miePhase(c, g), 0.3] });
    }
    const f = fitHorizon(samples, g);
    for (const s of samples) {
      const pr = rayleighPhase(s.cosTheta);
      const pm = miePhase(s.cosTheta, g);
      for (let i = 0; i < 3; i++) expect(f.a[i] + f.b[i] * pr + f.c[i] * pm).toBeCloseTo(s.rgb[i], 4);
    }
  });
});

describe('lighting model (display-scaled)', () => {
  it('nightFactor: 0 by day, ~1 after civil twilight', () => {
    expect(nightFactorFor(20)).toBe(0);
    expect(nightFactorFor(-10)).toBe(1);
    expect(nightFactorFor(0)).toBeGreaterThan(0.1);
    expect(nightFactorFor(0)).toBeLessThan(0.5);
  });
  it('noon: bright, near-white key light from the sun', () => {
    const L = computeLighting(atm, skyState(13));
    expect(L.keyIsSun).toBe(true);
    expect(L.key.intensity).toBeGreaterThan(3);
    expect(Math.min(...L.key.color)).toBeGreaterThan(0.7);
    expect(L.nightFactor).toBe(0);
  });
  it('golden hour: orange key light, exposure opens up', () => {
    const L = computeLighting(atm, skyState(18.5));
    expect(L.key.color[2]).toBeLessThan(0.45);
    expect(L.boost).toBeGreaterThan(1.8);
  });
  it('night: moonlight is the key, the sky reads deep blue, no golden wash', () => {
    const L = computeLighting(atm, skyState(22));
    expect(L.keyIsSun).toBe(false);
    expect(L.key.intensity).toBeGreaterThan(0.1);
    expect(L.key.intensity).toBeLessThan(1);
    expect(L.nightFactor).toBe(1);
    // zenith and horizon are blue-dominant and dark
    expect(L.zenith[2]).toBeGreaterThan(L.zenith[0] * 1.8);
    expect(luminance(L.zenith)).toBeLessThan(0.03);
    expect(L.horizon[2]).toBeGreaterThan(L.horizon[0]);
    // Karl at night: dark blue-grey
    expect(L.karl.lit[2]).toBeGreaterThan(L.karl.lit[0]);
    expect(luminance(L.karl.lit)).toBeLessThan(0.2);
  });
  it('clouds catch the afterglow just after ground sunset', () => {
    const L = computeLighting(atm, skyState(19.0));
    expect(L.sunElevation).toBeLessThan(0);
    expect(L.clouds.sun[0]).toBeGreaterThan(0.5);
    expect(L.clouds.sun[0]).toBeGreaterThan(L.clouds.sun[2] * 5);
  });
  it('Karl interior stays neutral at sunset (no pink soup)', () => {
    const L = computeLighting(atm, skyState(18.7));
    const d = L.karl.dim;
    const lum = luminance(d);
    for (const c of d) expect(Math.abs(c - lum) / lum).toBeLessThan(0.25);
  });
});
