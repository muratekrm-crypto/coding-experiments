import { describe, it, expect } from 'vitest';
import { buildMarineField, fallbackHeight, MARINE_GRID, createMarineLayer } from './marine.js';
import { envFogValue } from './fog.js';

const g = MARINE_GRID;
const penAt = (field, x, z) => {
  const n = g.n;
  const i = Math.floor(((x - g.minX) / (g.maxX - g.minX)) * n);
  const j = Math.floor(((z - g.minZ) / (g.maxZ - g.minZ)) * n);
  return field.pen[j * n + i];
};

describe('marine penetration field (fallback geography)', () => {
  const field = buildMarineField(fallbackHeight);

  it('is 0 on the western edge and grows inland', () => {
    expect(penAt(field, g.minX + 10, -20000)).toBeLessThan(0.01);
    const ocean = penAt(field, -20000, -15000);
    const beach = penAt(field, -11000, -15000);
    const inland = penAt(field, -3000, -15000);
    expect(ocean).toBeLessThan(beach);
    expect(beach).toBeLessThan(inland);
  });

  it('pours through the Golden Gate: the Bay behind the Gate is reached before equally distant land', () => {
    const bay = penAt(field, -4000, -22500); // near Alcatraz, via the strait
    const land = penAt(field, -4000, -15500); // same longitude, over the city
    expect(bay).toBeLessThan(land);
  });

  it('values are finite and clamped to [0, 1]', () => {
    for (let i = 0; i < field.pen.length; i += 97) {
      expect(field.pen[i]).toBeGreaterThanOrEqual(0);
      expect(field.pen[i]).toBeLessThanOrEqual(1);
    }
  });
});

describe('marine layer controller', () => {
  const m = createMarineLayer(envFogValue);
  m.build(fallbackHeight, 'fallback');

  it('is absent when fog is 0', () => {
    m.update({ fog: 0, steps: 5, windDrift: { x: 0, y: 0 } });
    expect(envFogValue.marineA.x).toBe(0);
    expect(m.densityAt(-20000, 50, -15000)).toBe(0);
  });

  it('thick fog covers the ocean near the surface but not high above', () => {
    m.update({ fog: 1, steps: 5, windDrift: { x: 0, y: 0 } });
    expect(m.densityAt(-20000, 40, -15000)).toBeGreaterThan(0.8);
    expect(m.densityAt(-20000, 1500, -15000)).toBe(0);
    expect(m.visibilityAt(-20000, 40, -15000)).toBeLessThan(500);
  });

  it('keeps the East Bay clear even at full fog', () => {
    m.update({ fog: 1, steps: 5, windDrift: { x: 0, y: 0 } });
    expect(m.densityAt(12000, 50, -20000)).toBe(0);
  });

  it('the bank creeps inland as the fog setting grows', () => {
    m.update({ fog: 0.3, steps: 5, windDrift: { x: 0, y: 0 } });
    const reachLow = envFogValue.marineA.z;
    m.update({ fog: 0.9, steps: 5, windDrift: { x: 0, y: 0 } });
    expect(envFogValue.marineA.z).toBeGreaterThan(reachLow);
  });
});
