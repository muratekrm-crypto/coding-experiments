import { describe, it, expect } from 'vitest';
import { approachGeometry, selectApproach, glideslopeValid } from './ils.js';
import { fallbackRunways, normalizeRunways, runwaySegments } from './runways.js';
import { dirFromHeading, FT, NM } from '../core/geo.js';

// synthetic runway: threshold at origin, landing heading 270 (towards -X), 3000 m long
const end = { ident: '27', x: 0, z: 0, elev: 0, heading: 270, length: 3000, gsDeg: 3 };
const onPath = (distM) => ({ x: distM, y: Math.tan((3 * Math.PI) / 180) * (distM + 300), z: 0 });

describe('ILS geometry', () => {
  it('is centred on the extended centreline and glidepath', () => {
    const p = onPath(5000);
    const g = approachGeometry(end, p.x, p.y, p.z);
    expect(g.along).toBeCloseTo(5000, 6);
    expect(g.cross).toBeCloseTo(0, 6);
    expect(g.locDevDeg).toBeCloseTo(0, 6);
    expect(g.gsDevDeg).toBeCloseTo(0, 6);
    expect(g.gsDots).toBeCloseTo(0, 6);
  });
  it('signs: right of course -> +loc, high -> +gs', () => {
    // landing heading 270 (west): the right side is north (-Z)
    const g = approachGeometry(end, 5000, 400, -200);
    expect(g.cross).toBeGreaterThan(0);
    expect(g.locDevDeg).toBeGreaterThan(0);
    expect(g.gsDevDeg).toBeGreaterThan(0);
  });
  it('full scale deflection at 2.5° loc / 0.7° gs', () => {
    const along = 8000;
    const locDist = along + 3000;
    const cross = Math.tan((2.5 * Math.PI) / 180) * locDist;
    const g = approachGeometry(end, along, 0, -cross);
    expect(g.locDots).toBeCloseTo(2, 3);
    const low = approachGeometry(end, along, Math.tan((2.3 * Math.PI) / 180) * (along + 300), 0);
    expect(low.gsDots).toBeCloseTo(-2, 3);
  });
  it('works with arbitrary headings', () => {
    const e = { ...end, heading: 297.9 };
    const d = dirFromHeading(297.9);
    // 4 NM out on the approach side = opposite to the landing direction
    const x = -d.x * 4 * NM;
    const z = -d.z * 4 * NM;
    const g = approachGeometry(e, x, Math.tan((3 * Math.PI) / 180) * (4 * NM + 300), z);
    expect(g.along).toBeCloseTo(4 * NM, 3);
    expect(Math.abs(g.locDevDeg)).toBeLessThan(1e-6);
    expect(Math.abs(g.gsDevDeg)).toBeLessThan(1e-6);
    expect(glideslopeValid(g)).toBe(true);
  });
});

describe('approach selection', () => {
  const ends = fallbackRunways();
  it('has the 8 SFO runway ends with sane headings', () => {
    expect(ends).toHaveLength(8);
    const r28r = ends.find((e) => e.ident === '28R');
    expect(r28r.heading).toBeCloseTo(297.9, 0);
    expect(r28r.length / FT).toBeGreaterThan(11000);
    const r19l = ends.find((e) => e.ident === '19L');
    expect(r19l.heading).toBeGreaterThan(200);
    expect(r19l.heading).toBeLessThan(215);
  });
  it('picks 28R on a straight-in final from the east', () => {
    const r28r = ends.find((e) => e.ident === '28R');
    const d = dirFromHeading(r28r.heading);
    const pos = { x: r28r.x - d.x * 7000, y: 380, z: r28r.z - d.z * 7000 };
    const sel = selectApproach(ends, pos, r28r.heading);
    expect(sel?.end.ident).toBe('28R');
  });
  it('ignores runways far off the extended centreline (Golden Gate is not on the 10R approach)', () => {
    const gg = { x: -8766, y: 300, z: -22042 };
    expect(selectApproach(ends, gg, 70)).toBeNull();
    expect(selectApproach(ends, gg, 118)).toBeNull();
  });
  it('returns null when flying away or far away', () => {
    const r28r = ends.find((e) => e.ident === '28R');
    const d = dirFromHeading(r28r.heading);
    const pos = { x: r28r.x - d.x * 7000, y: 380, z: r28r.z - d.z * 7000 };
    expect(selectApproach(ends, pos, (r28r.heading + 180) % 360)).toBeNull();
    expect(selectApproach(ends, { x: 60000, y: 3000, z: 0 }, 270)).toBeNull();
  });
});

describe('runway normalisation', () => {
  it('accepts pairs with lat/lon ends', () => {
    const n = normalizeRunways([
      { name: '10L/28R', width: 61, ends: [{ ident: '28R', lat: 37.613534, lon: -122.357141 }, { ident: '10L', lat: 37.628735, lon: -122.393392 }] },
    ]);
    expect(n.map((e) => e.ident)).toEqual(['28R', '10L']);
    expect(n[0].heading).toBeCloseTo(297.9, 0);
    expect(n[0].width).toBe(61);
    expect(runwaySegments(n)).toHaveLength(1);
  });
  it('accepts single ends with threshold + heading + ils', () => {
    const n = normalizeRunways({ SFO: { runways: [{ ident: '28L', threshold: { x: 100, z: 50 }, heading: 298, length: 3400, ils: { freq: '109.55', glideslope: 3 } }] } });
    expect(n).toHaveLength(1);
    expect(n[0]).toMatchObject({ ident: '28L', x: 100, z: 50, heading: 298, length: 3400 });
    expect(n[0].ils.freq).toBe('109.55');
    expect(n[0].airport).toBe('SFO');
  });
  it('returns [] for garbage', () => {
    expect(normalizeRunways(null)).toEqual([]);
    expect(normalizeRunways(42)).toEqual([]);
    expect(normalizeRunways([{ foo: 1 }])).toEqual([]);
  });
});

// Integration with the airport agent's module when present (skipped otherwise).
const airportMod = import.meta.glob('../world/airports/runways.js');
describe('airport RUNWAYS module', () => {
  const loader = Object.values(airportMod)[0];
  it.skipIf(!loader)('normalises every runway end with ILS data', async () => {
    const mod = await loader();
    const n = normalizeRunways(mod.RUNWAYS);
    expect(n.length).toBeGreaterThanOrEqual(8);
    const r = n.find((e) => e.ident === '28R' && e.airport === 'SFO');
    expect(r).toBeTruthy();
    expect(r.heading).toBeGreaterThan(290);
    expect(r.heading).toBeLessThan(305);
    expect(r.width).toBeGreaterThan(40);
    expect(r.ils?.freq).toBeTruthy();
    expect(runwaySegments(n).length).toBe(n.length / 2);
  });
});
