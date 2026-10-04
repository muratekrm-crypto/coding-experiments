import { describe, it, expect } from 'vitest';
import { RUNWAYS, getRunway, finalApproachPoint } from '../world/airports/runways.js';
import { SPAWNS, getSpawn } from '../world/airports/spawns.js';
import { NM, FT, dirFromHeading } from '../core/geo.js';
import { approachGeometry, selectApproach, runwayFrame, APPROACH_RULES } from './approach.js';

const rw28R = getRunway('28R', 'SFO');
const rw28L = getRunway('28L', 'SFO');

/** Aircraft on the extended centreline of rw, distNM out, heightFt above the threshold, optional offsets. */
function onFinal(rw, distNM, { heightFt = null, crossM = 0, trackOff = 0, onGround = false, gs = 70 } = {}) {
  const p = finalApproachPoint(rw, distNM);
  const f = runwayFrame(rw);
  const x = p.x + -f.uz * crossM;
  const z = p.z + f.ux * crossM;
  const y = heightFt == null ? p.y : rw.elevation + heightFt * FT;
  return { x, y, z, trackDeg: (rw.headingTrue + trackOff + 360) % 360, onGround, groundSpeed: gs };
}

describe('approach geometry', () => {
  it('is centred on the glide path at the published final point', () => {
    const ac = onFinal(rw28R, 4);
    const g = approachGeometry(rw28R, ac.x, ac.y, ac.z);
    expect(g.along).toBeCloseTo(4 * NM, 0);
    expect(Math.abs(g.cross)).toBeLessThan(0.5);
    expect(Math.abs(g.locDevDeg)).toBeLessThan(0.01);
    expect(Math.abs(g.gsDevDeg)).toBeLessThan(0.08);
    expect(g.dmeNM).toBeGreaterThan(3.9);
  });

  it('signs: right of course -> locDev > 0, above the path -> gsDev > 0', () => {
    const right = onFinal(rw28R, 3, { crossM: 150 });
    const g1 = approachGeometry(rw28R, right.x, right.y, right.z);
    expect(g1.cross).toBeGreaterThan(140);
    expect(g1.locDevDeg).toBeGreaterThan(0);
    const high = onFinal(rw28R, 3, { heightFt: 1500 });
    const g2 = approachGeometry(rw28R, high.x, high.y, high.z);
    expect(g2.gsDevDeg).toBeGreaterThan(0.5);
    const low = onFinal(rw28R, 3, { heightFt: 500 });
    expect(approachGeometry(rw28R, low.x, low.y, low.z).gsDevDeg).toBeLessThan(-0.5);
  });

  it('uses the published localizer antenna beyond the stop end', () => {
    const f = runwayFrame(rw28R);
    expect(f.locDist).toBeGreaterThan(f.len);
    expect(f.locDist).toBeLessThan(f.len + 800);
  });
});

describe('approach selection rules (CONTRACTS: 12 NM, ±35° track, ±15° off axis, < 6000 ft)', () => {
  it('selects ILS 28R on the final-28r spawn with ident and frequency', () => {
    const s = getSpawn('final-28r');
    const sel = selectApproach(RUNWAYS, { x: s.x, y: s.alt, z: s.z, trackDeg: s.heading, onGround: false, groundSpeed: 70 }, null);
    expect(sel?.runway.id).toBe('28R');
    expect(sel.kind).toBe('ILS');
    expect(sel.ident).toBe(rw28R.ils.ident);
    expect(sel.freq).toBeCloseTo(111.7, 2);
    expect(Math.abs(sel.locDots)).toBeLessThan(0.1);
    expect(Math.abs(sel.gsDots)).toBeLessThan(0.3);
  });

  it('picks the parallel runway the aircraft is aligned with', () => {
    const sel = selectApproach(RUNWAYS, onFinal(rw28L, 5), null);
    expect(sel?.runway.id).toBe('28L');
  });

  it('shows NO approach at the golden-gate, downtown, bay-tour spawns or on the ground', () => {
    for (const id of ['golden-gate', 'downtown', 'bay-tour']) {
      const s = getSpawn(id);
      expect(s.id).toBe(id);
      const sel = selectApproach(RUNWAYS, { x: s.x, y: s.alt, z: s.z, trackDeg: s.heading, onGround: false, groundSpeed: 55 }, null);
      expect(sel, id).toBeNull();
    }
    for (const s of SPAWNS.filter((x) => x.onGround)) {
      const sel = selectApproach(RUNWAYS, { x: s.x, y: s.alt, z: s.z, trackDeg: s.heading, onGround: true, groundSpeed: 0 }, null);
      expect(sel, s.id).toBeNull();
    }
  });

  it('respects the distance, height, track and off-axis entry limits', () => {
    expect(selectApproach(RUNWAYS, onFinal(rw28R, 11.5), null)?.runway.id).toBe('28R');
    expect(selectApproach(RUNWAYS, onFinal(rw28R, 12.6), null)).toBeNull();
    expect(selectApproach(RUNWAYS, onFinal(rw28R, 8, { heightFt: 6400 }), null)).toBeNull();
    expect(selectApproach(RUNWAYS, onFinal(rw28R, 6, { trackOff: 30 }), null)?.runway.id).toBe('28R');
    expect(selectApproach(RUNWAYS, onFinal(rw28R, 6, { trackOff: 40 }), null)).toBeNull();
    // 18° off the extended centreline at 6 NM
    const off = Math.tan((18 * Math.PI) / 180) * 6 * NM;
    expect(selectApproach(RUNWAYS, onFinal(rw28R, 6, { crossM: off }), null)).toBeNull();
    const ok = Math.tan((12 * Math.PI) / 180) * 6 * NM;
    expect(selectApproach(RUNWAYS, onFinal(rw28R, 6, { crossM: ok }), null)).not.toBeNull();
    // flying away from the runway (reciprocal track)
    expect(selectApproach(RUNWAYS, onFinal(rw28R, 4, { trackOff: 180 }), null)).toBeNull();
  });

  it('has hysteresis: a selected approach survives small excursions past the entry limits', () => {
    const prev = selectApproach(RUNWAYS, onFinal(rw28R, 10), null);
    expect(prev).not.toBeNull();
    // 12.8 NM: outside the 12 NM entry limit but inside the 13.5 NM exit limit
    expect(selectApproach(RUNWAYS, onFinal(rw28R, 12.8), prev)?.key).toBe(prev.key);
    expect(selectApproach(RUNWAYS, onFinal(rw28R, 12.8), null)).toBeNull();
    // 40° track: entry fails, exit (45°) holds
    expect(selectApproach(RUNWAYS, onFinal(rw28R, 6, { trackOff: 40 }), prev)?.key).toBe(prev.key);
    // beyond the exit limits it drops
    expect(selectApproach(RUNWAYS, onFinal(rw28R, 14), prev)).toBeNull();
    expect(selectApproach(RUNWAYS, onFinal(rw28R, 6, { trackOff: 50 }), prev)).toBeNull();
    expect(APPROACH_RULES.exit.distNM).toBeGreaterThan(APPROACH_RULES.enter.distNM);
  });

  it('keeps guidance through the flare and the roll-out, drops it when slow on the ground', () => {
    const prev = selectApproach(RUNWAYS, onFinal(rw28R, 1), null);
    const f = runwayFrame(rw28R);
    const t = rw28R.threshold;
    const roll = { x: t.x + f.ux * 600, y: rw28R.elevation + 2, z: t.z + f.uz * 600, trackDeg: rw28R.headingTrue, onGround: true, groundSpeed: 55 };
    expect(selectApproach(RUNWAYS, roll, prev)?.key).toBe(prev.key);
    expect(selectApproach(RUNWAYS, { ...roll, groundSpeed: 8 }, prev)).toBeNull();
    // never newly selected while over the runway
    expect(selectApproach(RUNWAYS, { ...roll, onGround: false, y: 30 }, null)).toBeNull();
  });

  it('a landing mission forces its runway even off the angular gates', () => {
    const ac = onFinal(rw28L, 9, { trackOff: -60, heightFt: 3500 });
    expect(selectApproach(RUNWAYS, ac, null)).toBeNull();
    expect(selectApproach(RUNWAYS, ac, null, { missionRunway: 'SFO:28L' })?.runway.id).toBe('28L');
    const far = onFinal(rw28L, 30);
    expect(selectApproach(RUNWAYS, far, null, { missionRunway: 'SFO:28L' })).toBeNull();
  });

  it('RNAV for a runway without an ILS', () => {
    const rw = getRunway('10L', 'SFO');
    expect(rw.ils).toBeNull();
    const sel = selectApproach(RUNWAYS, onFinal(rw, 5), null);
    expect(sel?.runway.id).toBe('10L');
    expect(sel.kind).toBe('RNAV');
    expect(sel.ident).toBe('RW10L');
  });

  it('works with runway entries that only have a heading', () => {
    const d = dirFromHeading(90);
    const rw = { airport: 'X', id: '09', threshold: { x: 0, z: 0 }, headingTrue: 90, lengthM: 2000, elevation: 0, ils: null };
    const sel = selectApproach([rw], { x: -d.x * 5000, y: 300, z: 0, trackDeg: 90, onGround: false, groundSpeed: 60 }, null);
    expect(sel?.runway.id).toBe('09');
  });
});
