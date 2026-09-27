import { describe, it, expect } from 'vitest';
import { RUNWAYS, RUNWAY_STRIPS, getRunway, approachInfo, PAPI_DISTANCE_M } from './runways.js';
import { SPAWNS, getSpawn } from './spawns.js';
import { createAirportSurface, RegionGrid } from './surfaces.js';
import { FLATTEN_ZONES, pointInZone } from './flatten.js';
import { papiUnitAngles, papiState, papiUnitWhite, papiReading, eyeAngleDeg } from './papi.js';
import { latLonToLocal, FT, NM } from '../../core/geo.js';
import { AIRPORT_DATA } from './airport-data.js';

const angDiff = (a, b) => Math.abs(((a - b + 540) % 360) - 180);

describe('runway geometry vs published FAA data', () => {
  const published = {
    '28R': { len: 11870, hdg: 297.8 },
    '10L': { len: 11870, hdg: 117.8 },
    '28L': { len: 11381, hdg: 297.8 },
    '10R': { len: 11381, hdg: 117.8 },
    '1R': { len: 8650, hdg: 27.8 },
    '19L': { len: 8650, hdg: 207.8 },
    '1L': { len: 7650, hdg: 27.8 },
    '19R': { len: 7650, hdg: 207.8 },
  };
  for (const [id, p] of Object.entries(published)) {
    it(`SFO ${id}: length, true heading, width, elevation`, () => {
      const r = getRunway(id);
      expect(r).toBeTruthy();
      expect(Math.abs(r.lengthM - p.len * FT)).toBeLessThan(1);
      expect(angDiff(r.headingTrue, p.hdg)).toBeLessThan(0.5);
      expect(r.widthM).toBeCloseTo(200 * FT, 0);
      expect(r.elevation).toBeCloseTo(13 * FT, 0);
      // threshold → end distance matches the declared landing distance
      const d = Math.hypot(r.end.x - r.threshold.x, r.end.z - r.threshold.z);
      expect(Math.abs(d - r.landingDistanceM)).toBeLessThan(0.5);
    });
  }

  it('reciprocal ends share the same strip and point in opposite directions', () => {
    for (const s of RUNWAY_STRIPS) {
      const [a, b] = s.ends.map((e) => getRunway(e.id, s.airport));
      expect(angDiff(a.headingTrue, (b.headingTrue + 180) % 360)).toBeLessThan(0.01);
      expect(Math.hypot(a.start.x - b.end.x, a.start.z - b.end.z)).toBeLessThan(0.01);
    }
  });

  it('runway numbers agree with magnetic headings (variation ~13.5° E)', () => {
    for (const r of RUNWAYS) {
      const mag = (r.headingTrue - 13.5 + 360) % 360;
      const num = Number(r.id.replace(/[LRC]/, '')) * 10;
      expect(angDiff(mag, num)).toBeLessThan(8);
    }
  });

  it('28R threshold lies at the known position on the bay shore (±40 m)', () => {
    // FAA: RWY 28R end ≈ 37°36'48.8"N 122°21'26.3"W (pavement end; threshold displaced ~300 ft)
    const r = getRunway('28R');
    const ref = latLonToLocal(37.61355, -122.35730);
    expect(Math.hypot(r.start.x - ref.x, r.start.z - ref.z)).toBeLessThan(40);
    expect(r.displacedM).toBeGreaterThan(50);
    expect(r.als).toBe('ALSF-2');
    expect(r.ils.real).toBe(true);
  });

  it('parallel runway separation is 750 ft for 28L/28R', () => {
    const a = getRunway('28R');
    const b = getRunway('28L');
    // perpendicular distance of 28L's threshold from 28R's centerline
    const dx = b.threshold.x - a.threshold.x;
    const dz = b.threshold.z - a.threshold.z;
    const perp = Math.abs(dx * -a.dir.z + dz * a.dir.x);
    expect(Math.abs(perp - 750 * FT)).toBeLessThan(15);
  });

  it('Oakland 12/30 is 10,520 ft', () => {
    const r = getRunway('30', 'OAK');
    expect(Math.abs(r.lengthM - 10520 * FT)).toBeLessThan(1);
    expect(r.widthM).toBeCloseTo(150 * FT, 0);
  });

  it('getRunway accepts leading zeros', () => {
    expect(getRunway('01R')).toBe(getRunway('1R'));
  });
});

describe('approach guidance', () => {
  it('on the 3° path: zero vertical and lateral deviation', () => {
    const r = getRunway('28R');
    const d = 3 * NM;
    const x = r.threshold.x - r.dir.x * d;
    const z = r.threshold.z - r.dir.z * d;
    const y = r.elevation + r.ils.tchM + d * Math.tan((3 * Math.PI) / 180);
    const info = approachInfo(r, x, y, z);
    expect(info.distanceM).toBeCloseTo(d, 3);
    expect(Math.abs(info.verticalDevM)).toBeLessThan(0.01);
    expect(Math.abs(info.verticalDevDeg)).toBeLessThan(0.01);
    expect(Math.abs(info.lateralM)).toBeLessThan(0.01);
    // 100 m right of course → positive lateral deviation
    const right = approachInfo(r, x - r.dir.z * 100, y, z + r.dir.x * 100);
    expect(right.lateralM).toBeCloseTo(100, 3);
    expect(right.lateralDevDeg).toBeGreaterThan(0);
  });
});

describe('spawns', () => {
  const surf = { SFO: createAirportSurface('SFO'), OAK: createAirportSurface('OAK') };
  it('keeps the required ids', () => {
    for (const id of ['sfo-28r', 'sfo-01r', 'final-28r', 'golden-gate', 'downtown', 'oak-30', 'sfo-ramp']) {
      expect(getSpawn(id).id).toBe(id);
    }
    expect(getSpawn('nope').id).toBe('sfo-28r');
  });
  it('ground spawns sit on pavement with the runway heading', () => {
    for (const s of SPAWNS.filter((p) => p.onGround)) {
      const hit = surf.SFO.sample(s.x, s.z) ?? surf.OAK.sample(s.x, s.z);
      expect(hit, s.id).toBeTruthy();
      expect(s.alt).toBeCloseTo(hit.height, 5);
    }
    expect(surf.SFO.sample(getSpawn('sfo-28r').x, getSpawn('sfo-28r').z).type).toBe('runway');
    expect(angDiff(getSpawn('sfo-28r').heading, 297.8)).toBeLessThan(0.3);
    expect(angDiff(getSpawn('sfo-01r').heading, 27.8)).toBeLessThan(0.3);
    expect(surf.SFO.sample(getSpawn('sfo-ramp').x, getSpawn('sfo-ramp').z).type).toBe('apron');
  });
  it('final-28r is 4 nm out on the glide path', () => {
    const s = getSpawn('final-28r');
    const r = getRunway('28R');
    const info = approachInfo(r, s.x, s.alt, s.z);
    expect(info.distanceM).toBeCloseTo(4 * NM, 0);
    expect(Math.abs(info.verticalDevM)).toBeLessThan(0.5);
    expect(s.alt / FT).toBeGreaterThan(1250);
    expect(s.alt / FT).toBeLessThan(1400);
  });
});

describe('paved surfaces', () => {
  const sfo = createAirportSurface('SFO');
  it('runway centers and ends are runway', () => {
    for (const r of RUNWAYS.filter((q) => q.airport === 'SFO')) {
      const mx = (r.threshold.x + r.end.x) / 2;
      const mz = (r.threshold.z + r.end.z) / 2;
      const hit = sfo.sample(mx, mz);
      expect(hit?.type).toBe('runway');
      expect(hit.height).toBe(AIRPORT_DATA.SFO.elevation);
      // just inside the edge vs just outside the edge (sideways from the threshold + 600 m)
      const px = r.threshold.x + r.dir.x * 600;
      const pz = r.threshold.z + r.dir.z * 600;
      const n = { x: -r.dir.z, z: r.dir.x };
      expect(sfo.sample(px + n.x * (r.widthM / 2 - 1), pz + n.z * (r.widthM / 2 - 1))?.type).toBe('runway');
    }
  });
  it('taxiway centerlines are taxiway or apron, the bay is not paved', () => {
    let taxi = 0;
    let total = 0;
    for (const line of AIRPORT_DATA.SFO.taxiLines) {
      for (let i = 0; i + 1 < line.length; i += 2) {
        const hit = sfo.sample(line[i], line[i + 1]);
        total++;
        if (hit && (hit.type === 'taxiway' || hit.type === 'apron')) taxi++;
      }
    }
    expect(taxi / total).toBeGreaterThan(0.97);
    // open water east of the 28 thresholds, and far away
    const r = getRunway('28R');
    expect(sfo.sample(r.start.x - r.dir.x * 600, r.start.z - r.dir.z * 600)).toBeNull();
    expect(sfo.sample(20000, 20000)).toBeNull();
    // the grass infield between 28L and 28R, 1 km from the thresholds
    const a = getRunway('28L');
    const mid = { x: (r.threshold.x + a.threshold.x) / 2 + r.dir.x * 1000, z: (r.threshold.z + a.threshold.z) / 2 + r.dir.z * 1000 };
    const infield = sfo.sample(mid.x, mid.z);
    expect(infield === null || infield.type !== 'runway').toBe(true);
  });
  it('RegionGrid matches brute-force point-in-polygon', () => {
    const ring = [0, 0, 100, 0, 100, 100, 50, 40, 0, 100];
    const hole = [20, 10, 30, 10, 30, 20, 20, 20];
    const g = new RegionGrid([ring, hole], 7);
    const pip = (x, z, r) => {
      let inside = false;
      for (let i = 0, j = r.length / 2 - 1; i < r.length / 2; j = i++) {
        const [xi, zi, xj, zj] = [r[i * 2], r[i * 2 + 1], r[j * 2], r[j * 2 + 1]];
        if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
      }
      return inside;
    };
    let seed = 1;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 5000; i++) {
      const x = rnd() * 130 - 15;
      const z = rnd() * 130 - 15;
      expect(g.contains(x, z)).toBe(pip(x, z, ring) !== pip(x, z, hole));
    }
  });
  it('is fast', () => {
    const t0 = performance.now();
    for (let i = 0; i < 100000; i++) sfo.sample(-2000 + (i % 400) * 11, -1500 + Math.floor(i / 400) * 13);
    expect(performance.now() - t0).toBeLessThan(400);
  });
});

describe('flatten zones', () => {
  it('cover every runway corner incl. blast pads, just below the pavement', () => {
    for (const s of RUNWAY_STRIPS) {
      const zone = FLATTEN_ZONES.find((z) => z.airport === s.airport);
      expect(zone.height).toBeLessThan(s.elevation);
      expect(s.elevation - zone.height).toBeLessThan(0.3);
      for (const t of [-s.ends[0].stopway, s.lengthM + s.ends[1].stopway]) {
        for (const side of [-1, 1]) {
          const x = s.a.x + s.u.x * t - s.u.z * (s.widthM / 2) * side;
          const z = s.a.z + s.u.z * t + s.u.x * (s.widthM / 2) * side;
          expect(pointInZone(zone, x, z), `${s.ref} corner`).toBe(true);
        }
      }
    }
  });
  it('keeps the export shape', () => {
    for (const z of FLATTEN_ZONES) {
      expect(typeof z.name).toBe('string');
      expect(typeof z.height).toBe('number');
      expect(z.blend).toBeGreaterThan(0);
      expect(Array.isArray(z.polygon[0])).toBe(true);
      expect(z.polygon[0].length).toBe(2);
    }
  });
});

describe('PAPI colour logic', () => {
  it('unit angles for a 3° glide slope', () => {
    const a = papiUnitAngles(3);
    expect(a[0]).toBeCloseTo(2.5, 5);
    expect(a[1]).toBeCloseTo(2 + 5 / 6, 5);
    expect(a[2]).toBeCloseTo(3 + 1 / 6, 5);
    expect(a[3]).toBeCloseTo(3.5, 5);
  });
  it('on slope = 2 white (outer) + 2 red (inner)', () => {
    expect(papiState(3.0)).toEqual([true, true, false, false]);
    expect(papiReading(3.0)).toBe('on slope');
  });
  it('high / low readings', () => {
    expect(papiState(3.3)).toEqual([true, true, true, false]);
    expect(papiState(4.0)).toEqual([true, true, true, true]);
    expect(papiState(2.7)).toEqual([true, false, false, false]);
    expect(papiState(2.0)).toEqual([false, false, false, false]);
    expect(papiReading(4.0)).toBe('too high');
    expect(papiReading(2.0)).toBe('too low');
  });
  it('smooth transition band', () => {
    expect(papiUnitWhite(3.5, 3.5)).toBeCloseTo(0.5, 5);
    expect(papiUnitWhite(3.6, 3.5)).toBe(1);
    expect(papiUnitWhite(3.4, 3.5)).toBe(0);
  });
  it('eye angle from a PAPI unit and the geometry of the bar', () => {
    expect(eyeAngleDeg(0, 0, 0, 1000, 1000 * Math.tan((3 * Math.PI) / 180), 0)).toBeCloseTo(3, 6);
    const r = getRunway('28R');
    expect(r.papi.side).toBe('left');
    // bar is left of the runway: cross product of dir and (papi - threshold) is negative (left)
    const vx = r.papi.x - r.threshold.x;
    const vz = r.papi.z - r.threshold.z;
    expect(vx * -r.dir.z + vz * r.dir.x).toBeLessThan(0);
    expect(PAPI_DISTANCE_M).toBeGreaterThan(250);
    expect(PAPI_DISTANCE_M).toBeLessThan(400);
  });
});

describe('obstacles (tower, parked airliners, masts, piers)', async () => {
  const THREE = await import('three');
  const { buildStructures } = await import('./structures.js');
  const { TOWER_LATLON } = await import('./index.js');
  const surfaces = { SFO: createAirportSurface('SFO'), OAK: createAirportSurface('OAK') };
  const u = (v) => ({ value: v });
  const shared = { night: u(0), time: u(0), sockDroop: u(0.5), sockWind: u(0.5) };
  const tower = latLonToLocal(TOWER_LATLON.lat, TOWER_LATLON.lon);
  const st = buildStructures({ data: AIRPORT_DATA, runways: RUNWAYS, surfaces, shared, tower });

  it('the control tower is solid up to ~67 m and empty above', () => {
    expect(st.obstacles.test(tower.x, 30, tower.z, 1)?.name).toMatch(/tower/);
    expect(st.obstacles.test(tower.x + 9, 60, tower.z, 1)?.name).toMatch(/tower/);
    expect(st.obstacles.test(tower.x, 120, tower.z, 1)).toBeNull();
  });
  it('parked airliners block their fuselage and wings, not the open apron', () => {
    const g = AIRPORT_DATA.SFO.gates.find((q) => q.occupied && q.type === 'narrow');
    expect(st.obstacles.test(g.x, 4 + 3, g.z, 0.5)).toBeTruthy();
    expect(st.obstacles.test(g.x, 4 + 40, g.z, 0.5)).toBeNull();
    const r = getRunway('28R');
    expect(st.obstacles.test(r.threshold.x, 5, r.threshold.z, 2)).toBeNull();
    expect(st.planeCount).toBeGreaterThan(20);
    expect(THREE.REVISION).toBeTruthy();
  });
  it('approach-light piers are low obstacles over the bay', () => {
    const r = getRunway('28R');
    const p = { x: r.threshold.x - r.dir.x * 500, z: r.threshold.z - r.dir.z * 500 };
    expect(st.obstacles.test(p.x, 4.5, p.z, 1)?.name).toMatch(/pier/);
    expect(st.obstacles.test(p.x, 30, p.z, 1)).toBeNull();
  });
  it('ground spawns are clear of obstacles (ramp stand between parked airliners)', () => {
    for (const s of SPAWNS.filter((p) => p.onGround)) expect(st.obstacles.test(s.x, s.alt + 2, s.z, 8), s.id).toBeNull();
  });
  it('windsocks were placed off the pavement', () => {
    expect(st.sockSites.length).toBeGreaterThanOrEqual(5);
    for (const s of st.sockSites) expect(surfaces.SFO.sample(s.x, s.z) ?? surfaces.OAK.sample(s.x, s.z)).toBeNull();
  });
});

describe('airfield signs', async () => {
  const { collectSigns } = await import('./signs.js');
  const surfaces = { SFO: createAirportSurface('SFO'), OAK: createAirportSurface('OAK') };
  const signs = collectSigns({ strips: RUNWAY_STRIPS, data: AIRPORT_DATA, surfaces });
  it('every hold line gets a holding-position sign off the pavement', () => {
    const holds = signs.filter((s) => s.kind === 'hold');
    expect(holds.length).toBeGreaterThan(60);
    for (const s of holds) expect(surfaces.SFO.sample(s.x, s.z) ?? surfaces.OAK.sample(s.x, s.z)).toBeNull();
  });
  it('the designator printed first belongs to the threshold on the viewer’s left', () => {
    for (const s of signs.filter((q) => q.kind === 'hold')) {
      const [first, second] = s.text.split('-');
      const a = RUNWAYS.find((r) => r.id === first && Math.hypot(r.start.x - s.x, r.start.z - s.z) < 5000);
      const b = RUNWAYS.find((r) => r.id === second && r.pair === a.pair && r.airport === a.airport);
      // viewer faces -face (toward the runway); left of direction v is (v.z, -v.x)
      const v = { x: -s.face.x, z: -s.face.z };
      const left = { x: v.z, z: -v.x };
      const pa = (a.threshold.x - s.x) * left.x + (a.threshold.z - s.z) * left.z;
      const pb = (b.threshold.x - s.x) * left.x + (b.threshold.z - s.z) * left.z;
      expect(pa).toBeGreaterThan(pb);
    }
  });
  it('distance remaining signs count down in thousands of feet', () => {
    const drs = signs.filter((s) => s.kind === 'drs');
    expect(drs.length).toBeGreaterThan(20);
    for (const s of drs) expect(Number(s.text)).toBeGreaterThanOrEqual(1);
  });
});
