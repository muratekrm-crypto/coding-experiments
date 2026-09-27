// Cross-check the approach math against the airports system's real RUNWAYS (pure data module).
import { describe, it, expect } from 'vitest';
import { approachGuidance, selectApproach, runwayGeometry, runwayPosition } from './ils.js';
import { FALLBACK_RUNWAYS } from '../missions/fallback-runways.js';

let RUNWAYS = null;
try {
  ({ RUNWAYS } = await import('../../world/airports/runways.js'));
} catch {
  RUNWAYS = null;
}

describe.skipIf(!RUNWAYS?.length)('approach guidance on the real SFO / OAK runways', () => {
  const r28l = RUNWAYS?.find((r) => r.airport === 'SFO' && r.id === '28L');
  const r28r = RUNWAYS?.find((r) => r.airport === 'SFO' && r.id === '28R');

  it('is centred on the published glidepath of 28L and picks 28L over 28R', () => {
    const g = runwayGeometry(r28l);
    const dist = 4 * 1852;
    const x = g.gsX - g.dx * dist;
    const z = g.gsZ - g.dz * dist;
    const y = g.elevation + Math.tan((g.gsDeg * Math.PI) / 180) * dist;
    const a = approachGuidance(r28l, x, y, z);
    expect(Math.abs(a.locDots)).toBeLessThan(0.05);
    expect(Math.abs(a.gsDots)).toBeLessThan(0.05);
    expect(a.gsValid).toBe(true);
    expect(selectApproach(RUNWAYS, x, y, z, g.heading).runway).toBe(r28l);
    expect(selectApproach(RUNWAYS, x, y, z, g.heading).runway).not.toBe(r28r);
  });

  it('shows nothing at the spawns that are not on an approach (Golden Gate, downtown, bay tour)', async () => {
    const { SPAWNS } = await import('../../world/airports/spawns.js');
    const nothing = ['golden-gate', 'downtown', 'bay-tour'];
    for (const id of nothing) {
      const sp = SPAWNS.find((s) => s.id === id);
      if (!sp) continue;
      expect(selectApproach(RUNWAYS, sp.x, sp.alt, sp.z, sp.heading), id).toBe(null);
    }
    for (const id of ['final-28r', 'final-28l']) {
      const sp = SPAWNS.find((s) => s.id === id);
      if (!sp) continue;
      expect(selectApproach(RUNWAYS, sp.x, sp.alt, sp.z, sp.heading)?.runway?.id, id).toBe(id.slice(-3).toUpperCase());
    }
  });

  it('treats the whole pavement (incl. displaced threshold) as runway', () => {
    const g = runwayGeometry(r28l);
    const mid = runwayPosition(r28l, g.landX + g.dx * 800, g.landZ + g.dz * 800);
    expect(mid.onRunway).toBe(true);
    expect(Math.abs(mid.lateralM)).toBeLessThan(0.01);
    const off = runwayPosition(r28l, g.landX + g.rx * 60, g.landZ + g.rz * 60);
    expect(off.onRunway).toBe(false);
  });

  it('the UI fallback runways sit on the real ones (±60 m)', () => {
    for (const fb of FALLBACK_RUNWAYS) {
      const real = RUNWAYS.find((r) => r.airport === 'SFO' && r.id === fb.id);
      const gr = runwayGeometry(real);
      const gf = runwayGeometry(fb);
      expect(Math.hypot(gr.startX - gf.startX, gr.startZ - gf.startZ)).toBeLessThan(60);
      expect(Math.abs(gr.heading - gf.heading)).toBeLessThan(1);
    }
  });
});
