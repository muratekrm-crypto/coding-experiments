import { describe, it, expect, beforeAll } from 'vitest';
import {
  buildKarlMapSync,
  karlTopAt,
  karlLevelWeights,
  karlSigma,
  karlProfile,
  karlDiurnal,
  isOpenOcean,
  KARL_LEVELS,
  KARL_GRID,
} from './karl.js';
import { createMockTerrain, mockHeight } from './mockTerrain.js';
import { createMarineField } from './marine.js';

let map;
beforeAll(() => {
  map = buildKarlMapSync(createMockTerrain());
});

const top = (level, x, z) => {
  const w = [0, 0, 0];
  w[level] = 1;
  return karlTopAt(map, w, x, z);
};

describe('karl: level weights & density', () => {
  it('no fog at 0, pure levels at the level values, blends between, a bit more above the top level', () => {
    expect(karlLevelWeights(0)).toEqual([0, 0, 0]);
    for (let l = 0; l < 3; l++) {
      const w = karlLevelWeights(KARL_LEVELS[l].fog);
      expect(w[l]).toBeCloseTo(1, 9);
    }
    const w = karlLevelWeights(0.5);
    expect(w[0] + w[1]).toBeCloseTo(1, 6);
    expect(w[0]).toBeGreaterThan(0);
    expect(w[1]).toBeGreaterThan(0);
    expect(karlLevelWeights(1)[2]).toBeGreaterThan(1);
  });
  it('thicker fog = denser fog (visibility ~200–350 m inside Karl)', () => {
    expect(3.912 / karlSigma(1)).toBeLessThan(260);
    expect(3.912 / karlSigma(1)).toBeGreaterThan(150);
    expect(3.912 / karlSigma(0.3)).toBeGreaterThan(250);
    expect(3.912 / karlSigma(0.3)).toBeLessThan(500);
    // the offshore bank seen from above is nearly opaque even at the default setting
    expect(Math.exp(-karlSigma(0.35) * KARL_LEVELS[0].inversion)).toBeLessThan(0.15);
  });
  it('diurnal cycle: gentle (±10 %), thinnest mid-afternoon, thickest before dawn', () => {
    expect(karlDiurnal(14)).toBeCloseTo(0.9, 6);
    expect(karlDiurnal(2)).toBeCloseTo(1.1, 6);
    expect(karlDiurnal(8)).toBeCloseTo(1, 6);
  });
  it('soft top profile', () => {
    expect(karlProfile(0, 200)).toBe(1);
    expect(karlProfile(250, 200)).toBe(0);
    expect(karlProfile(200 - 17.5, 200)).toBeCloseTo(0.5, 5);
  });
  it('geography: open ocean vs the Bay', () => {
    expect(isOpenOcean(-20000, -10000)).toBe(true); // off Ocean Beach
    expect(isOpenOcean(-8766, -22042)).toBe(false); // under the Golden Gate Bridge
    expect(isOpenOcean(0, -10000)).toBe(false); // the Bay
    expect(isOpenOcean(-20000, -30000)).toBe(true); // off the Marin coast
    expect(isOpenOcean(-7460, -20335)).toBe(false); // Crissy Field is Bay water
    expect(isOpenOcean(-10500, -19800)).toBe(false); // off Baker Beach: the strait
  });
});

describe('karl: terrain-shaped marine layer (mock coast)', () => {
  it('sits at the inversion height over the open Pacific', () => {
    for (let l = 0; l < 3; l++) expect(top(l, -25000, -10000)).toBeCloseTo(KARL_LEVELS[l].inversion, 0);
  });
  it('pours through the strait between the headlands at the middle level, not the coastal one', () => {
    expect(top(1, -8000, -22100)).toBeGreaterThan(100);
    expect(top(1, -8000, -22100)).toBeLessThan(KARL_LEVELS[1].inversion + 1);
    expect(top(0, -8000, -22100)).toBeLessThan(20);
  });
  it('thins with distance into the Bay; thin fog stays near the Gate', () => {
    const near = top(2, -3000, -20000);
    const far = top(2, 8000, -12000);
    expect(near).toBeGreaterThan(far);
    expect(top(0, 8000, -12000)).toBeLessThan(40); // light fog does not reach the East Bay shore
  });
  it('the 780 m summit stands above every level; the 280 m hill only above the thin level', () => {
    for (let l = 0; l < 3; l++) expect(top(l, -13000, -33500)).toBeLessThan(mockHeight(-13000, -33500));
    expect(top(0, -9000, -17200)).toBeLessThan(mockHeight(-9000, -17200));
  });
  it('covers the low coastal neighbourhood (Outer Sunset) but not far inland at the thin level', () => {
    expect(top(1, -11000, -16000)).toBeGreaterThan(mockHeight(-11000, -16000) + 20);
    expect(top(0, -5000, -3000)).toBeLessThan(mockHeight(-5000, -3000) + 5);
  });
  it('produces an RGBA8 map with urban glow only on land', () => {
    const { nx, nz } = KARL_GRID;
    expect(map.rgba.length).toBe(nx * nz * 4);
    let urbanOnWater = 0;
    for (let c = 0; c < nx * nz; c++) if (map.water[c] && map.rgba[c * 4 + 3] > 200) urbanOnWater++;
    expect(urbanOnWater).toBe(0);
  });
});

describe('marine field: density & visibility queries', () => {
  it('dense inside the layer, zero above it, zero with fog off', () => {
    const f = createMarineField();
    f.setMap(map);
    f.setFog(0.8);
    const s = f.densityAt(-25000, 50, -10000);
    expect(s).toBeGreaterThan(0.005);
    expect(f.densityAt(-25000, 900, -10000)).toBe(0);
    f.setFog(0);
    expect(f.densityAt(-25000, 50, -10000)).toBe(0);
  });
  it('visibility: hundreds of meters in Karl, tens of km above it', () => {
    const f = createMarineField();
    f.setMap(map);
    f.setFog(0.8);
    expect(f.visibilityAt(-25000, 40, -10000)).toBeLessThan(1000);
    expect(f.visibilityAt(-25000, 2000, -10000)).toBeGreaterThan(20000);
  });
  it('is fast enough for per-frame queries (a few per frame; < 10 µs each even on a loaded CPU)', () => {
    const f = createMarineField();
    f.setMap(map);
    f.setFog(0.6);
    let s = 0;
    for (let i = 0; i < 20000; i++) s += f.densityAt(-20000 + i * 0.3, 80, -15000); // warm-up (JIT)
    const t0 = performance.now();
    for (let i = 0; i < 100000; i++) s += f.densityAt(-20000 + i * 0.3, 80, -15000);
    expect((performance.now() - t0) / 100000).toBeLessThan(0.01);
    expect(s).toBeGreaterThan(0);
  });
});
