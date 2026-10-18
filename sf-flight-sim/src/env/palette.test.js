import { describe, it, expect } from 'vitest';
import { computePalette, nightFactorFor, exposureFor, fogTimeScale, twilightFor, NIGHT } from './palette.js';
import { transmittance, transmittanceAt, skyRadiance, ATMOSPHERE } from './atmosphere.js';
import { FOG_WARM_LIMIT, hazeForLevel } from './fogShader.js';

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

  it('the cloud layer keeps a red afterglow after sea-level sunset (horizon dip), then loses the sun', () => {
    // above the horizon: the same as the sea-level formula
    for (const el of [1, 5, 20]) {
      const a = transmittanceAt(1800, el);
      const b = transmittance(1800, el);
      for (let c = 0; c < 3; c++) expect(a[c]).toBeCloseTo(b[c], 2);
    }
    // the sun just set at sea level: 1.8 km up it still shines, deep red
    const glow = transmittanceAt(1800, -1.1);
    expect(transmittance(0, -1.3)[0]).toBe(0);
    expect(glow[0]).toBeGreaterThan(0.01);
    expect(glow[0]).toBeGreaterThan(glow[1] * 8);
    // ... and is gone below the dipped horizon (~ -1.4 deg + refraction)
    expect(transmittanceAt(1800, -2.1)[0]).toBe(0);
    // the higher, the longer
    expect(transmittanceAt(300, -1.1)[0]).toBeLessThan(glow[0]);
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

  describe('sunset / dawn: the blanket stays luminous and is never brown', () => {
    // three.js ACESFilmicToneMapping + sRGB output, as the fog top reaches the screen
    const display = (c, exposure) => {
      const inM = [[0.59719, 0.35458, 0.04823], [0.076, 0.90834, 0.01566], [0.0284, 0.13383, 0.83777]];
      const outM = [[1.60475, -0.53108, -0.07367], [-0.10208, 1.10813, -0.00605], [-0.00327, -0.07276, 1.07602]];
      const mul = (M, x) => M.map((r) => r[0] * x[0] + r[1] * x[1] + r[2] * x[2]);
      let v = mul(inM, c.map((x) => (x * exposure) / 0.6));
      v = v.map((x) => (x * (x + 0.0245786) - 0.000090537) / (x * (0.983729 * x + 0.432951) + 0.238081));
      return mul(outM, v).map((x) => {
        const s = Math.min(1, Math.max(0, x));
        return s <= 0.0031308 ? 12.92 * s : 1.055 * Math.pow(s, 1 / 2.4) - 0.055;
      });
    };
    const hsv = (c) => {
      const mx = Math.max(...c);
      const mn = Math.min(...c);
      let h = 0;
      if (mx - mn > 1e-9) {
        if (mx === c[0]) h = (60 * ((c[1] - c[2]) / (mx - mn)) + 360) % 360;
        else if (mx === c[1]) h = 60 * ((c[2] - c[0]) / (mx - mn)) + 120;
        else h = 60 * ((c[0] - c[1]) / (mx - mn)) + 240;
      }
      return { h, s: (mx - mn) / Math.max(mx, 1e-9), v: mx };
    };
    // the QA rule: a warm hue at a low value with some saturation reads as brown
    const isBrown = (d) => {
      const q = hsv(d);
      return q.h >= 15 && q.h <= 40 && q.v < 0.5 && q.s > 0.12;
    };
    // fogShader.js: the top forward-scatters the low sky toward a grazing viewer (peach-clamped,
    // desaturated by topSkySat); evaluated toward the sun, across and away from it
    const withSky = (p, azOffset) => {
      const I = ATMOSPHERE.sunIrradiance;
      const az = Math.atan2(p.sunDir.x, -p.sunDir.z) + azOffset;
      const el = Math.atan(0.05);
      const dir = { x: Math.sin(az) * Math.cos(el), y: Math.sin(el), z: -Math.cos(az) * Math.cos(el) };
      const sky = p.sunElevation > -12 ? skyRadiance(dir, p.sunDir, 60, [I, I, I]).slice() : [0, 0, 0];
      const f = sky.map((v) => v * p.fog.topSky * 0.62); // graze at a ~17 deg look-down
      if (f[0] > f[2]) f[1] = Math.max(f[1], f[2] + 0.5 * (f[0] - f[2]));
      const L = lum(f);
      return p.fog.colTop.map((v, i) => v + L + (f[i] - L) * p.fog.topSkySat);
    };
    const SUNSET = [18.75, 18.8, 18.85, 18.9, 18.95, 19.0, 19.05, 19.1, 19.2];
    const DAWN = [6.85, 6.9, 6.95, 7.0, 7.05, 7.1, 7.15, 7.2];

    it('top luminance stays near the horizon radiance from 2 deg above to 3 deg below the horizon', () => {
      for (const h of [...SUNSET, ...DAWN]) {
        const p = computePalette(h, { altitude: 60 });
        if (p.sunElevation > 2 || p.sunElevation < -3) continue;
        expect(lum(p.fog.colTop), `t=${h} el=${p.sunElevation.toFixed(2)}`).toBeGreaterThan(lum(p.horizon) * 1.1);
      }
    });

    it('no brown on screen: base top, shaded faces, and the top with the forward-scattered sky in every direction', () => {
      for (const h of [...SUNSET, ...DAWN, 18.3, 18.5, 18.7, 19.3, 19.5, 6.5, 6.7, 7.5]) {
        const p = computePalette(h, { altitude: 60 });
        const cols = { top: p.fog.colTop, shade: p.fog.colShade, sun: withSky(p, 0), side: withSky(p, Math.PI / 2), away: withSky(p, Math.PI) };
        for (const [k, c] of Object.entries(cols)) {
          const d = display(c, p.exposure);
          const q = hsv(d);
          expect(isBrown(d), `t=${h} ${k}: rgb ${d.map((x) => Math.round(x * 255))} h${q.h.toFixed(0)} s${q.s.toFixed(2)} v${q.v.toFixed(2)}`).toBe(false);
        }
      }
    });

    // fogShader.js envFogApply along a GRAZING ray over an opaque Karl blanket seen from above (camera
    // at hc, fog top at ft, hit at horizontal distance d): fog top (+ sun glow + forward-scattered low
    // sky) seen through the altitude haze, + the haze in-scatter of the sky-view LUT, + the warm limiter
    const lutAt = (p, dir, alt) => {
      const I = ATMOSPHERE.sunIrradiance;
      const c = p.sunElevation > -12 ? skyRadiance(dir, p.sunDir, alt, [I, I, I]).slice() : [0, 0, 0];
      const el = Math.asin(Math.min(1, Math.max(0, dir.y)));
      const hzw = 1 - el / (Math.PI / 2);
      for (let i = 0; i < 3; i++) {
        const night = NIGHT.skyZenith[i] + (NIGHT.skyHorizon[i] - NIGHT.skyZenith[i]) * hzw ** 3 + NIGHT.cityGlow[i] * Math.exp(-el * 9);
        c[i] += p.nightFactor * night + p.twilight * (NIGHT.twilightZenith[i] + (NIGHT.twilightHorizon[i] - NIGHT.twilightZenith[i]) * hzw * hzw);
      }
      return c;
    };
    const smoothstep = (a, b, x) => {
      const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
      return t * t * (3 - 2 * t);
    };
    const expInt = (y0, y1, d, H) => {
      const e0 = Math.exp(-Math.max(y0, -60) / H);
      if (Math.abs(y1 - y0) < 1) return d * e0;
      return (d * H * (e0 - Math.exp(-Math.max(y1, -60) / H))) / (y1 - y0);
    };
    const grazing = (h, azOffset, d, { hc = 700, ft = 200, level = 0.85, limiter = true } = {}) => {
      const p = computePalette(h, { altitude: 60 });
      const az = Math.atan2(p.sunDir.x, -p.sunDir.z) + azOffset;
      const dep = Math.atan2(hc - ft, d);
      const rd = { x: Math.sin(az) * Math.cos(dep), y: -Math.sin(dep), z: -Math.cos(az) * Math.cos(dep) };
      const alt = Math.round(hc / 200) * 200; // the LUT follows the camera in 200 m steps
      // fog top where the ray enters (flat top): colTop + forward glow + forward-scattered low sky
      const k = p.key.dir;
      const kn = Math.hypot(k.x, Math.max(k.y, 0.02), k.z);
      const glow = Math.max((rd.x * k.x + rd.y * Math.max(k.y, 0.02) + rd.z * k.z) / kn, 0) ** 8;
      let top = p.fog.colTop.map((v, i) => v + p.fog.sunGlow[i] * glow);
      if (p.fog.topSky > 0) {
        const graze = 1 - smoothstep(0.08, 0.7, -rd.y);
        const n = Math.hypot(rd.x, 0.05, rd.z);
        const f = lutAt(p, { x: rd.x / n, y: 0.05 / n, z: rd.z / n }, alt).map((v) => v * p.fog.topSky * graze);
        if (f[0] > f[2]) f[1] = Math.max(f[1], f[2] + 0.5 * (f[0] - f[2]));
        const L = lum(f);
        top = top.map((v, i) => v + L + (f[i] - L) * p.fog.topSkySat);
      }
      // altitude haze between the camera and the fog top
      const len = Math.hypot(d, hc - ft);
      const hz = hazeForLevel(level);
      const Th = ATMOSPHERE.rayleighScattering.map((b) => Math.exp(-(b * hz.rayleigh * expInt(hc, ft, len, ATMOSPHERE.rayleighScaleHeight) + hz.mie * expInt(hc, ft, len, ATMOSPHERE.mieScaleHeight))));
      const sky = lutAt(p, { x: rd.x, y: 0, z: rd.z }, alt); // (below the horizon the LUT clamps to it)
      let c = top.map((v, i) => v * Th[i] + sky[i] * (1 - Th[i]));
      if (limiter) {
        const W = FOG_WARM_LIMIT;
        const Y = lum(c);
        const warm = smoothstep(0, W.warmRange, (c[0] - c[2]) / Math.max(Y, 1e-6));
        const kw = warm * (1 - smoothstep(W.lo, W.hi, Y * p.exposure)) * W.cap;
        const cl = lum(W.cool);
        c = c.map((v, i) => v + ((W.cool[i] * Y) / cl - v) * kw);
      }
      return display(c, p.exposure);
    };
    const fmt = (d) => {
      const q = hsv(d);
      return `rgb ${d.map((x) => Math.round(x * 255))} h${q.h.toFixed(0)} s${q.s.toFixed(2)} v${q.v.toFixed(2)}`;
    };

    it('the far blanket along 10-25 km grazing rays (top + forward sky + haze in-scatter) is never brown at dusk / dawn', () => {
      for (const h of [18.95, 19.0, 19.05, 19.1, 6.95, 7.0, 7.05, 7.1]) {
        for (const azOff of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
          for (const d of [10000, 15000, 20000, 25000]) {
            const c = grazing(h, azOff, d);
            expect(isBrown(c), `t=${h} az+${((azOff * 180) / Math.PI).toFixed(0)} ${d / 1000} km: ${fmt(c)}`).toBe(false);
          }
        }
      }
    });

    it('(control) the same rays without the shader limiter reproduce the QA brown band; bright golden fog keeps its peach', () => {
      let brown = 0;
      for (const h of [19.05, 7.0]) for (const d of [10000, 15000, 20000, 25000]) if (isBrown(grazing(h, 0, d, { limiter: false }))) brown++;
      expect(brown).toBeGreaterThanOrEqual(5);
      // golden hour, toward the sun: luminous peach survives the limiter
      for (const d of [10000, 20000]) {
        const q = hsv(grazing(18.75, 0, d));
        expect(q.s, `18:45 ${d / 1000} km`).toBeGreaterThan(0.18);
        expect(q.v).toBeGreaterThan(0.8);
      }
    });

    it('cools after sunset: lavender -> blue-hour grey, never peach in the dark', () => {
      for (const h of [19.0, 19.05, 19.1, 19.2, 19.3, 6.9, 7.0]) {
        const p = computePalette(h, { altitude: 60 });
        const top = p.fog.colTop;
        expect(top[2], `t=${h}`).toBeGreaterThanOrEqual(top[0] * 0.99); // not warm
        expect(sat(top), `t=${h}`).toBeLessThan(0.16);
      }
    });

    it('the on-screen brightness of the tops never crashes (<= 1.5x darker per 3 minutes)', () => {
      for (const [a, b] of [[17.5, 20.5], [5.5, 8]]) {
        let prev = null;
        for (let h = a; h <= b + 1e-9; h += 0.05) {
          const p = computePalette(h, { altitude: 60 });
          const y = lum(p.fog.colTop) * p.exposure;
          if (prev !== null) expect(prev / y, `t=${h.toFixed(2)}`).toBeLessThan(1.5);
          prev = y;
        }
      }
    });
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
