import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { loadLandcover } from './landcover.js';
import { WORLD_BOUNDS, latLonToLocal } from '../core/geo.js';

const file = (name) => fileURLToPath(new URL(`../../public/data/${name}`, import.meta.url));

describe('landcover.png', () => {
  let lc;
  const at = (lat, lon) => {
    const p = latLonToLocal(lat, lon);
    return lc.sample(p.x, p.z);
  };

  beforeAll(async () => {
    lc = await loadLandcover(readFileSync(file('landcover.png')));
  });

  it('matches its meta and WORLD_BOUNDS', () => {
    const meta = JSON.parse(readFileSync(file('landcover.json'), 'utf8'));
    expect(lc.width).toBe(2048);
    expect(lc.width).toBe(meta.width);
    expect(lc.height).toBe(meta.height);
    expect(lc.data.length).toBe(lc.width * lc.height * 4);
    expect(meta.bounds.minX).toBeCloseTo(WORLD_BOUNDS.minX, 3);
    expect(meta.bounds.maxZ).toBeCloseTo(WORLD_BOUNDS.maxZ, 3);
    // proportional height (square-ish pixels)
    expect(Math.abs(lc.height / lc.width - WORLD_BOUNDS.depth / WORLD_BOUNDS.width)).toBeLessThan(0.001);
  });

  it('alpha is always 255', () => {
    for (let i = 3; i < lc.data.length; i += 4 * 997) expect(lc.data[i]).toBe(255);
  });

  it('SFO (origin) is land, not water', () => {
    const s = lc.sample(0, 0);
    expect(s.water).toBeLessThan(0.1);
    expect(lc.isWater(0, 0)).toBe(false);
    // the runway 28L/28R area is developed
    expect(at(37.6160, -122.3700).water).toBeLessThan(0.1);
  });

  it('mid-bay, Pacific and Lake Merced are water', () => {
    expect(at(37.70, -122.30).water).toBeGreaterThan(0.95); // between SF and Oakland
    expect(at(37.60, -122.28).water).toBeGreaterThan(0.95); // south bay off SFO
    expect(at(37.70, -122.60).water).toBeGreaterThan(0.95); // Pacific
    expect(at(37.7270, -122.4930).water).toBeGreaterThan(0.5); // Lake Merced
    expect(at(37.8267, -122.4230).water).toBeLessThan(0.5); // Alcatraz is land
  });

  it('Golden Gate Park is vegetation, downtown is urban', () => {
    const ggp = at(37.7694, -122.4700);
    expect(ggp.vegetation).toBeGreaterThan(0.6);
    expect(ggp.water).toBeLessThan(0.1);
    expect(ggp.urban).toBeLessThan(0.4);
    const dt = at(37.7890, -122.4010);
    expect(dt.urban).toBeGreaterThan(0.6);
    expect(dt.vegetation).toBeLessThan(0.3);
    // Mt Tamalpais slopes are vegetated
    expect(at(37.9180, -122.5800).vegetation).toBeGreaterThan(0.5);
  });

  it('samples are clamped outside the bounds and in 0..1', () => {
    const s = lc.sample(WORLD_BOUNDS.minX - 5000, WORLD_BOUNDS.minZ - 5000);
    for (const v of [s.water, s.vegetation, s.urban]) {
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThanOrEqual(1);
    }
  });
});
