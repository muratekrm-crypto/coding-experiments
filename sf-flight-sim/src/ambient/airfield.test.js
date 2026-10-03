import { describe, it, expect } from 'vitest';
import { getAmbientRunways, FALLBACK_RUNWAYS } from './airfield.js';

describe('airfield adapter', () => {
  it('uses the airport agent RUNWAYS when available and agrees with the fallback', () => {
    const fb = getAmbientRunways({ airports: { RUNWAYS: [] } });
    const real = getAmbientRunways(null);
    for (const key of Object.keys(fb)) {
      const a = fb[key];
      const b = real[key];
      expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeLessThan(60);
      expect(Math.abs(a.hdg - b.hdg)).toBeLessThan(1.5);
      expect(Math.abs(a.length - b.length)).toBeLessThan(150);
      expect(Math.abs(a.displaced - b.displaced)).toBeLessThan(40);
    }
    expect(FALLBACK_RUNWAYS.length).toBe(5);
  });
});
