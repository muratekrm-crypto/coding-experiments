import { describe, it, expect } from 'vitest';
import {
  julianDay,
  sunTimes,
  sunHorizontal,
  skyState,
  sunEquatorial,
  moonEquatorial,
  equatorialToHorizontal,
  equatorialToWorldMatrix,
  horizontalToWorld,
  lstDeg,
  julianDayForLocalTime,
} from './astro.js';

const minutes = (h) => h * 60;

describe('astro: time bases', () => {
  it('J2000.0 epoch', () => {
    expect(julianDay(2000, 1, 1.5)).toBeCloseTo(2451545.0, 6);
  });
  it('one continuous night: 23:59 and 00:01 are two minutes apart', () => {
    const a = julianDayForLocalTime(23.99);
    const b = julianDayForLocalTime(0.01);
    expect((b - a) * 24).toBeCloseTo(0.02, 6);
  });
});

describe('astro: sun over San Francisco, late September', () => {
  const t = sunTimes();
  it('sunrise ≈ 07:02 PDT', () => {
    expect(Math.abs(minutes(t.sunrise) - minutes(7 + 2 / 60))).toBeLessThan(4);
  });
  it('solar noon ≈ 13:00 PDT', () => {
    expect(Math.abs(minutes(t.noon) - minutes(13))).toBeLessThan(4);
  });
  it('sunset ≈ 18:58 PDT', () => {
    expect(Math.abs(minutes(t.sunset) - minutes(18 + 58 / 60))).toBeLessThan(4);
  });
  it('noon elevation 50–53°', () => {
    const alt = sunHorizontal(t.noon).altitude;
    expect(alt).toBeGreaterThan(50);
    expect(alt).toBeLessThan(53);
  });
  it('sun rises in the east, sets in the west', () => {
    expect(sunHorizontal(t.sunrise).azimuth).toBeGreaterThan(85);
    expect(sunHorizontal(t.sunrise).azimuth).toBeLessThan(97);
    expect(sunHorizontal(t.sunset).azimuth).toBeGreaterThan(263);
    expect(sunHorizontal(t.sunset).azimuth).toBeLessThan(275);
  });
  it('world direction: afternoon sun is in the south-west (+Z south, −X west)', () => {
    const s = skyState(16.5).sun;
    expect(s.dir.y).toBeGreaterThan(0.3);
    expect(s.dir.x).toBeLessThan(0);
    expect(s.dir.z).toBeGreaterThan(0);
    expect(Math.hypot(s.dir.x, s.dir.y, s.dir.z)).toBeCloseTo(1, 9);
  });
  it('declination near the September equinox is slightly south', () => {
    const d = sunEquatorial(julianDay(2026, 9, 27.5)).dec;
    expect(d).toBeLessThan(0);
    expect(d).toBeGreaterThan(-3);
  });
});

describe('astro: moon', () => {
  it('total lunar eclipse 2025-09-07 18:12 UTC is a full moon', () => {
    const jd = julianDay(2025, 9, 7 + 18.2 / 24);
    const s = sunEquatorial(jd);
    const m = moonEquatorial(jd);
    const dl = (m.lambda - s.lambda + 360) % 360;
    expect(Math.abs(dl - 180)).toBeLessThan(1);
    expect(Math.abs(m.beta)).toBeLessThan(0.6); // eclipse → moon near the ecliptic node
  });
  it('total solar eclipse 2024-04-08 18:18 UTC is a new moon', () => {
    const jd = julianDay(2024, 4, 8 + 18.3 / 24);
    const s = sunEquatorial(jd);
    const m = moonEquatorial(jd);
    const dl = ((m.lambda - s.lambda + 540) % 360) - 180;
    expect(Math.abs(dl)).toBeLessThan(1);
  });
  it('distance within the lunar range', () => {
    for (let d = 0; d < 30; d += 3) {
      const km = moonEquatorial(julianDay(2026, 9, 1 + d)).distanceKm;
      expect(km).toBeGreaterThan(356000);
      expect(km).toBeLessThan(407000);
    }
  });
  it('sim night: Harvest Moon one day past full rises in the east after sunset', () => {
    const early = skyState(19.0).moon;
    const later = skyState(21.0).moon;
    expect(later.illumination).toBeGreaterThan(0.9);
    expect(early.altitude).toBeLessThan(later.altitude);
    expect(later.altitude).toBeGreaterThan(5);
    expect(later.azimuth).toBeGreaterThan(60);
    expect(later.azimuth).toBeLessThan(130);
    expect(later.waxing).toBe(false);
  });
  it('illumination follows the elongation (quarter ≈ half lit)', () => {
    // First quarter 2026-09-18 ~20:44 UTC
    const jd = julianDay(2026, 9, 18 + 20.7 / 24);
    const s = sunEquatorial(jd);
    const m = moonEquatorial(jd);
    const dl = (m.lambda - s.lambda + 360) % 360;
    expect(Math.abs(dl - 90)).toBeLessThan(6);
  });
});

describe('astro: star frame', () => {
  it('equatorial→world matrix agrees with equatorialToHorizontal', () => {
    const jd = julianDayForLocalTime(22);
    const lst = lstDeg(jd);
    const M = equatorialToWorldMatrix(lst);
    const stars = [
      [279.23, 38.78], // Vega
      [213.92, 19.18], // Arcturus
      [37.95, 89.26], // Polaris
      [101.29, -16.72], // Sirius
      [297.7, 8.87], // Altair
    ];
    for (const [ra, dec] of stars) {
      const r = (ra * Math.PI) / 180;
      const d = (dec * Math.PI) / 180;
      const s = [Math.cos(d) * Math.cos(r), Math.cos(d) * Math.sin(r), Math.sin(d)];
      const w = [
        M[0] * s[0] + M[3] * s[1] + M[6] * s[2],
        M[1] * s[0] + M[4] * s[1] + M[7] * s[2],
        M[2] * s[0] + M[5] * s[1] + M[8] * s[2],
      ];
      const h = equatorialToHorizontal(ra, dec, lst);
      const e = horizontalToWorld(h.altitude, h.azimuth);
      expect(w[0]).toBeCloseTo(e.x, 6);
      expect(w[1]).toBeCloseTo(e.y, 6);
      expect(w[2]).toBeCloseTo(e.z, 6);
    }
  });
  it('Polaris sits due north at the latitude altitude', () => {
    const lst = lstDeg(julianDayForLocalTime(22));
    const h = equatorialToHorizontal(37.95, 89.26, lst);
    expect(Math.abs(h.altitude - 37.77)).toBeLessThan(1);
    expect(Math.min(h.azimuth, 360 - h.azimuth)).toBeLessThan(1.2);
  });
});
