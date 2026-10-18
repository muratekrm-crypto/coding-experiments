import { describe, it, expect } from 'vitest';
import { computePalette, nightFactorFor, exposureFor, fogTimeScale, twilightFor } from './palette.js';
import { transmittance, skyRadiance, ATMOSPHERE } from './atmosphere.js';

const lum = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
const sat = (c) => (Math.max(...c) - Math.min(...c)) / Math.max(1e-9, Math.max(...c));

describe('atmosphere model', () => {
  it('noon sun is bright and slightly warm; the sunset sun is red', () => {
    const noon = transmittance(0, 50);
    expect(noon[0]).toBeGreaterThan(0.85);
    expect(noon[2]).toBeLessThan(noon[0]);
    const set = transmittance(0, 2);
    expect(set[0]).toBeGreaterThan(set[1] * 2);
    expect(set[1]).toBeGreaterThan(set[2]);
    expect(transmittance(0, -3)[0]).toBe(0);
  });

  it('noon sky is blue at the zenith and brighter toward the horizon', () => {
    const sun = { x: 0, y: Math.sin((50 * Math.PI) / 180), z: Math.cos((50 * Math.PI) / 180) };
    const E = [ATMOSPHERE.sunIrradiance, ATMOSPHERE.sunIrradiance, ATMOSPHERE.sunIrradiance];
    const zen = skyRadiance({ x: 0, y: 1, z: 0 }, sun, 0, E);
    const hor = skyRadiance({ x: 1, y: 0.03, z: 0 }, sun, 0, E);
    expect(zen[2]).toBeGreaterThan(zen[0] * 2.5);
    expect(lum(hor)).toBeGreaterThan(lum(zen) * 2);
  });
});

describe('palette', () => {
  it('day vs night', () => {
    const noon = computePalette(13);
    const night = computePalette(22.5);
    expect(noon.nightFactor).toBe(0);
    expect(night.nightFactor).toBe(1);
    expect(noon.key.isMoon).toBe(false);
    expect(night.key.isMoon).toBe(true);
    expect(noon.key.intensity).toBeGreaterThan(2.8);
    expect(noon.key.intensity).toBeLessThan(3.8);
    // moonlight: a fraction of the sun, bluish
    expect(night.key.intensity).toBeGreaterThan(0.1);
    expect(night.key.intensity).toBeLessThan(0.8);
    expect(night.key.color[2]).toBeGreaterThanOrEqual(night.key.color[0]);
  });

  it('night sky is deep blue (blue dominant, dark) — not a golden wash', () => {
    const p = computePalette(22.5);
    expect(p.zenith[2]).toBeGreaterThan(p.zenith[0] * 2);
    expect(lum(p.zenith)).toBeLessThan(0.01);
    expect(p.exposure).toBeLessThan(2.2);
  });

  it('lights come on around sunset; blue hour peaks after it', () => {
    expect(nightFactorFor(10)).toBe(0);
    expect(nightFactorFor(-1)).toBeGreaterThan(0.2);
    expect(nightFactorFor(-10)).toBe(1);
    expect(twilightFor(-5)).toBeGreaterThan(0.5);
    expect(twilightFor(5)).toBe(0);
    expect(twilightFor(-14)).toBe(0);
  });

  it('exposure: day ~1, lifted at dusk, moderate at night', () => {
    expect(exposureFor(50)).toBeCloseTo(0.95, 2);
    expect(exposureFor(-4)).toBeGreaterThan(exposureFor(30));
    expect(exposureFor(-30)).toBeLessThan(exposureFor(-4));
    for (let e = -20; e < 60; e += 0.5) expect(Math.abs(exposureFor(e + 0.5) - exposureFor(e))).toBeLessThan(0.1);
  });

  it('fog interior is a luminous NEUTRAL grey at every hour; tops only softly tinted at sunset', () => {
    for (const h of [8, 11, 13, 16.5, 18.3, 18.8, 19.3, 21, 23, 3, 6.5]) {
      const p = computePalette(h);
      expect(sat(p.fog.colBottom)).toBeLessThan(0.1);
      expect(sat(p.fog.colTop)).toBeLessThan(0.35);
    }
    const noon = computePalette(13);
    expect(lum(noon.fog.colBottom)).toBeGreaterThan(0.2); // luminous
    const sunset = computePalette(18.8);
    expect(sunset.fog.colTop[0]).toBeGreaterThan(sunset.fog.colTop[2]); // peach on the tops
  });

  it('golden-hour / sunset fog tops are luminous peach (never darker than the horizon, never brown/pink)', () => {
    const hue = (c) => {
      const mx = Math.max(...c);
      const mn = Math.min(...c);
      if (mx - mn < 1e-9) return 0;
      if (mx === c[0]) return (60 * ((c[1] - c[2]) / (mx - mn)) + 360) % 360;
      if (mx === c[1]) return 60 * ((c[2] - c[0]) / (mx - mn)) + 120;
      return 60 * ((c[0] - c[1]) / (mx - mn)) + 240;
    };
    for (const h of [17.5, 18.0, 18.3, 18.5, 18.7, 18.8]) {
      const p = computePalette(h, { altitude: 60 });
      const top = p.fog.colTop;
      // a sunlit top is at least as bright as the open horizon sky next to it
      expect(lum(top), `t=${h}`).toBeGreaterThanOrEqual(lum(p.horizon) * 0.95);
      // warm but soft: peach hue (not pink < 20 deg, not yellow > 45 deg), modest saturation
      expect(top[0]).toBeGreaterThanOrEqual(top[1]);
      expect(top[1]).toBeGreaterThanOrEqual(top[2]);
      expect(hue(top), `t=${h}`).toBeGreaterThan(20);
      expect(hue(top), `t=${h}`).toBeLessThan(45);
      expect(sat(top)).toBeLessThan(0.35);
      // the shaded billow faces stay lighter than half the top (no dark brown mottling)
      expect(lum(p.fog.colShade)).toBeGreaterThan(lum(top) * 0.45);
    }
  });

  it('low sun: the fog top forward-scatters the low sky (golden hour -> sunset only)', () => {
    for (const h of [9, 13, 16.5, 21, 23, 3]) expect(computePalette(h).fog.topSky, `t=${h}`).toBe(0);
    for (const h of [18.5, 18.7, 18.85]) {
      const s = computePalette(h).fog.topSky;
      expect(s, `t=${h}`).toBeGreaterThan(0.2);
      expect(s, `t=${h}`).toBeLessThanOrEqual(0.35);
    }
    // smooth in time (no pop while the clock animates)
    for (let h = 17; h < 19.5; h += 0.02) {
      expect(Math.abs(computePalette(h + 0.02).fog.topSky - computePalette(h).fog.topSky)).toBeLessThan(0.05);
    }
  });

  it('night fog blanket stays dim (a moonlit layer, not a dusk-bright sheet)', () => {
    for (const h of [21.5, 22, 23, 1]) {
      const p = computePalette(h, { altitude: 60 });
      expect(lum(p.fog.colTop)).toBeLessThan(0.07); // noon: ~0.88
      expect(lum(p.fog.colTop)).toBeGreaterThan(0.005); // still readable under the moon / city glow
    }
  });

  it('fog thickness modulation stays within ±10 % (thickest early morning)', () => {
    let lo = Infinity;
    let hi = -Infinity;
    for (let h = 0; h < 24; h += 0.25) {
      lo = Math.min(lo, fogTimeScale(h));
      hi = Math.max(hi, fogTimeScale(h));
    }
    expect(lo).toBeGreaterThanOrEqual(0.9 - 1e-9);
    expect(hi).toBeLessThanOrEqual(1.1 + 1e-9);
    expect(fogTimeScale(4)).toBeGreaterThan(fogTimeScale(16));
  });
});
