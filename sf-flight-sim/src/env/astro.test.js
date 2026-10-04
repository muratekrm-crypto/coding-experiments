import { describe, it, expect } from 'vitest';
import { skyState, sunTimes, sunElevationAt, formatClock, julianDayForClock } from './astro.js';

describe('astro: San Francisco, late September 2026 (PDT clock)', () => {
  const t = sunTimes();

  it('solar noon elevation is ~50–53 deg at ~13:00 PDT', () => {
    expect(t.noonElevation).toBeGreaterThan(50);
    expect(t.noonElevation).toBeLessThan(53);
    expect(Math.abs(t.noon - 13.0)).toBeLessThan(5 / 60);
  });

  it('sunrise ~07:03 and sunset ~18:59', () => {
    expect(Math.abs(t.sunrise - (7 + 3 / 60))).toBeLessThan(4 / 60);
    expect(Math.abs(t.sunset - (18 + 59 / 60))).toBeLessThan(4 / 60);
    expect(formatClock(t.sunrise)).toMatch(/^07:0\d$/);
  });

  it('the sun rises in the east, culminates south and sets in the west', () => {
    const rise = skyState(t.sunrise);
    const noon = skyState(t.noon);
    const set = skyState(t.sunset);
    expect(rise.sunAzimuth).toBeGreaterThan(80);
    expect(rise.sunAzimuth).toBeLessThan(100);
    expect(Math.abs(noon.sunAzimuth - 180)).toBeLessThan(3);
    expect(set.sunAzimuth).toBeGreaterThan(260);
    expect(set.sunAzimuth).toBeLessThan(280);
    // world frame: east = +X, south = +Z
    expect(rise.sunDir.x).toBeGreaterThan(0.9);
    expect(noon.sunDir.z).toBeGreaterThan(0.5);
  });

  it('the moon is just past full (waning gibbous), rises in the east after sunset and is up all night', () => {
    const s = skyState(22);
    expect(s.moonIllumination).toBeGreaterThan(0.9);
    expect(s.moonPhase).toBeGreaterThan(0.5);
    expect(s.moonPhase).toBeLessThan(0.6);
    expect(skyState(19).moonElevation).toBeLessThan(0);
    expect(skyState(20).moonElevation).toBeGreaterThan(0);
    expect(skyState(20).moonAzimuth).toBeGreaterThan(60);
    expect(skyState(20).moonAzimuth).toBeLessThan(110);
    expect(skyState(2).moonElevation).toBeGreaterThan(40);
  });

  it('is continuous through midnight (one evening + the following morning)', () => {
    const a = skyState(23.99);
    const b = skyState(0.01);
    expect(Math.abs(a.sunElevation - b.sunElevation)).toBeLessThan(0.2);
    expect(Math.abs(a.moonElevation - b.moonElevation)).toBeLessThan(0.3);
    expect(julianDayForClock(0.01) - julianDayForClock(23.99)).toBeCloseTo(0.02 / 24, 6);
  });

  it('night is dark (sun well below the horizon at 22:00 and 04:00)', () => {
    expect(sunElevationAt(22)).toBeLessThan(-25);
    expect(sunElevationAt(4)).toBeLessThan(-25);
  });

  it('celestial matrix is a rotation (orthonormal columns)', () => {
    const c = skyState(21).celestial;
    const col = (i) => [c[3 * i], c[3 * i + 1], c[3 * i + 2]];
    const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    for (let i = 0; i < 3; i++) {
      expect(dot(col(i), col(i))).toBeCloseTo(1, 6);
      for (let j = i + 1; j < 3; j++) expect(dot(col(i), col(j))).toBeCloseTo(0, 6);
    }
    // the north celestial pole sits ~37.8 deg above the northern horizon
    const pole = col(2);
    expect(Math.asin(pole[1]) * (180 / Math.PI)).toBeCloseTo(37.77, 1);
    expect(pole[2]).toBeLessThan(0); // north = -Z
  });
});
