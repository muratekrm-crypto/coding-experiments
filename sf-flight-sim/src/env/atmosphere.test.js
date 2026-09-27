import { describe, it, expect } from 'vitest';
import { createAtmosphere, acesFilmic, nightSkyRadiance } from './atmosphere.js';

const DEG = Math.PI / 180;
const atmo = createAtmosphere();

describe('sky LUT', () => {
  it('noon zenith is blue and horizon is brighter than zenith', () => {
    atmo.compute(50 * DEG);
    const z = atmo.zenith;
    expect(z[2]).toBeGreaterThan(z[1]);
    expect(z[1]).toBeGreaterThan(z[0]);
    const lum = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    expect(lum(atmo.horizon)).toBeGreaterThan(lum(z));
  });

  it('sunset horizon toward the sun is red/orange, away from it much darker', () => {
    atmo.compute(0.5 * DEG);
    const s = atmo.horizonSun;
    expect(s[0]).toBeGreaterThan(s[1]);
    expect(s[1]).toBeGreaterThan(s[2]);
    expect(s[0]).toBeGreaterThan(atmo.horizonAnti[0] * 2);
  });

  it('deep night falls back to the (dark, bluish) night floor', () => {
    atmo.compute(-30 * DEG);
    const n = nightSkyRadiance(Math.PI / 2, [0, 0, 0]);
    for (let c = 0; c < 3; c++) expect(atmo.zenith[c]).toBeCloseTo(n[c], 3);
    expect(atmo.zenith[2]).toBeGreaterThan(atmo.zenith[0]);
  });

  it('produces only finite, non-negative values', () => {
    for (const el of [-10, -4, 0, 2, 20, 70]) {
      const lut = atmo.compute(el * DEG);
      for (let i = 0; i < lut.length; i++) {
        expect(Number.isFinite(lut[i])).toBe(true);
        expect(lut[i]).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it('bilinear sample matches the stored zenith', () => {
    atmo.compute(30 * DEG);
    const v = atmo.sample(Math.PI / 2, 0);
    for (let c = 0; c < 3; c++) expect(v[c]).toBeCloseTo(atmo.zenith[c], 2);
  });
});

describe('sunlight', () => {
  it('is bright and near-white at noon, reddened and weak at the horizon, zero below', () => {
    const noon = atmo.sunIrradiance(50 * DEG);
    const low = atmo.sunIrradiance(2 * DEG);
    const set = atmo.sunIrradiance(-2 * DEG);
    expect(noon[1]).toBeGreaterThan(2.5);
    expect(noon[2] / noon[0]).toBeGreaterThan(0.7);
    expect(low[2] / low[0]).toBeLessThan(0.2);
    expect(Math.max(...set)).toBeLessThan(1e-3);
  });

  it('clouds at altitude stay lit a little longer than the ground', () => {
    const ground = atmo.sunIrradiance(0.2 * DEG);
    const aloft = atmo.sunIrradiance(0.2 * DEG, [0, 0, 0], 1500);
    expect(aloft[0]).toBeGreaterThan(ground[0]);
  });

  it('haze setting dims the low sun', () => {
    const a = createAtmosphere();
    const clear = a.sunIrradiance(5 * DEG);
    a.setHaze(2.8);
    const hazy = a.sunIrradiance(5 * DEG);
    expect(hazy[1]).toBeLessThan(clear[1]);
  });
});

describe('acesFilmic', () => {
  it('matches three.js ACES: black stays black, bright saturates to 1', () => {
    expect(acesFilmic([0, 0, 0])).toEqual([0, 0, 0]);
    const w = acesFilmic([50, 50, 50]);
    for (const v of w) expect(v).toBeCloseTo(1, 1);
    const mid = acesFilmic([0.18, 0.18, 0.18]);
    expect(mid[0]).toBeGreaterThan(0.15);
    expect(mid[0]).toBeLessThan(0.35);
  });
});
