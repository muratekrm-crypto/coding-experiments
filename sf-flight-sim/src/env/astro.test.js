import { describe, it, expect } from 'vitest';
import {
  julianDay,
  sunPosition,
  moonPosition,
  sunEventTime,
  toDeg,
  equatorialToWorldMatrix,
} from './astro.js';

describe('julianDay', () => {
  it('matches the J2000 epoch', () => {
    expect(julianDay(2000, 1, 1, 12)).toBeCloseTo(2451545.0, 6);
  });
  it('handles January/February', () => {
    expect(julianDay(1987, 1, 27, 0)).toBeCloseTo(2446822.5, 6);
  });
});

describe('sun over San Francisco, late September', () => {
  // find solar noon numerically
  let noon = 12;
  let best = -1;
  for (let t = 11; t <= 15; t += 1 / 120) {
    const e = sunPosition(t).altitude;
    if (e > best) {
      best = e;
      noon = t;
    }
  }

  it('solar noon elevation is ~50-53°', () => {
    const el = toDeg(best);
    expect(el).toBeGreaterThan(49.5);
    expect(el).toBeLessThan(53);
  });

  it('solar noon is around 13:00 PDT', () => {
    expect(noon).toBeGreaterThan(12.8);
    expect(noon).toBeLessThan(13.2);
  });

  it('sun is due south at solar noon', () => {
    const az = toDeg(sunPosition(noon).azimuth);
    expect(az).toBeGreaterThan(178);
    expect(az).toBeLessThan(182);
  });

  it('sunrise ~07:03 and sunset ~18:56 PDT', () => {
    const rise = sunEventTime('rise');
    const set = sunEventTime('set');
    expect(rise).toBeGreaterThan(6.95);
    expect(rise).toBeLessThan(7.15);
    expect(set).toBeGreaterThan(18.8);
    expect(set).toBeLessThan(19.05);
  });

  it('sun rises in the east (slightly south) and sets in the west', () => {
    const rise = sunPosition(sunEventTime('rise'));
    const set = sunPosition(sunEventTime('set'));
    expect(toDeg(rise.azimuth)).toBeGreaterThan(88);
    expect(toDeg(rise.azimuth)).toBeLessThan(96);
    expect(toDeg(set.azimuth)).toBeGreaterThan(264);
    expect(toDeg(set.azimuth)).toBeLessThan(272);
  });

  it('world direction is a unit vector pointing up at noon and south', () => {
    const { dir } = sunPosition(13);
    expect(Math.hypot(dir.x, dir.y, dir.z)).toBeCloseTo(1, 6);
    expect(dir.y).toBeGreaterThan(0.7);
    expect(dir.z).toBeGreaterThan(0.5); // +Z = south
  });

  it('is deep below the horizon at midnight', () => {
    expect(toDeg(sunPosition(0.5).altitude)).toBeLessThan(-40);
  });

  it('refraction lifts the apparent sun near the horizon', () => {
    const p = sunPosition(sunEventTime('set'));
    expect(toDeg(p.apparentAltitude - p.altitude)).toBeGreaterThan(0.3);
  });
});

describe('moon', () => {
  it('is (nearly) full on the simulated date (Harvest Moon 2026-09-26)', () => {
    expect(moonPosition(21).illumination).toBeGreaterThan(0.9);
  });
  it('is up in the south-east sky late in the evening', () => {
    const m = moonPosition(23);
    expect(toDeg(m.altitude)).toBeGreaterThan(15);
    expect(toDeg(m.azimuth)).toBeGreaterThan(90);
    expect(toDeg(m.azimuth)).toBeLessThan(200);
  });
  it('is below the horizon around noon (opposite the sun)', () => {
    expect(toDeg(moonPosition(13).altitude)).toBeLessThan(-20);
  });
});

describe('star-field rotation', () => {
  it('points the celestial pole to the north at the latitude elevation', () => {
    const m = equatorialToWorldMatrix(22);
    // column 1 = image of the celestial pole
    const [x, y, z] = [m[3], m[4], m[5]];
    expect(toDeg(Math.asin(y))).toBeCloseTo(37.77, 1);
    expect(Math.abs(x)).toBeLessThan(1e-6);
    expect(z).toBeLessThan(0); // north = -Z
  });
});

describe('continuity through midnight', () => {
  it('moon does not jump between 23:59 and 00:01', () => {
    const a = moonPosition(23.99).dir;
    const b = moonPosition(0.01).dir;
    const ang = Math.acos(a.x * b.x + a.y * b.y + a.z * b.z);
    expect(toDeg(ang)).toBeLessThan(1);
  });
});
