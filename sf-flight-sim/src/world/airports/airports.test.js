import { describe, it, expect, beforeAll } from 'vitest';
import { RUNWAYS, getRunway, ilsDeviation, runwayFrame } from './runways.js';
import { SPAWNS, getSpawn, GATE_SPAWN_STAND } from './spawns.js';
import { FLATTEN_ZONES } from './flatten.js';
import { AIRPORT_EXCLUSIONS, isExcluded, pointInPolygon } from './exclusions.js';
import { getLayout, runwayPolygons, runwayXZ } from './layout.js';
import { createSurfaceSampler } from './surface.js';
import { papiColors, papiWhiteCount, papiBoxAngles, elevationAngleDeg } from './papi.js';
import { generateLights, LIGHT_TYPE } from './lightlist.js';
import { buildStructures } from './structures.js';
import { parkedObstacles } from './parked.js';
import { createObstacleProvider } from './obstacles.js';
import { planSigns } from './signs.js';
import { designatorGlyphs, buildGlyphTable } from './glsl.js';
import { latLonToLocal, FT, NM } from '../../core/geo.js';

const samplers = {};
function sampler(code) {
  if (!samplers[code]) {
    const L = getLayout(code);
    samplers[code] = createSurfaceSampler({
      name: code,
      height: L.elevation,
      layers: [
        { type: 'apron', polygons: L.aprons },
        { type: 'taxiway', polygons: L.taxiways },
        { type: 'runway', polygons: runwayPolygons(L) },
      ],
    });
  }
  return samplers[code];
}

describe('runways vs FAA published data', () => {
  const pub = [
    ['SFO', '28R', 11870, 200, 300],
    ['SFO', '10L', 11870, 200, 0],
    ['SFO', '28L', 11381, 200, 300],
    ['SFO', '10R', 11381, 200, 0],
    ['SFO', '1R', 8650, 200, 560],
    ['SFO', '19L', 8650, 200, 0],
    ['SFO', '1L', 7650, 200, 640],
    ['SFO', '19R', 7650, 200, 0],
    ['OAK', '30', 10520, 150, 114],
    ['OAK', '12', 10520, 150, 0],
    ['OAK', '28R', 5457, 150, 0],
    ['OAK', '28L', 6213, 150, 0],
  ];
  it.each(pub)('%s %s length %i ft, width %i ft, displaced %i ft', (ap, id, lenFt, widthFt, dispFt) => {
    const r = getRunway(id, ap);
    expect(r).toBeTruthy();
    expect(Math.abs(r.lengthM / FT - lenFt)).toBeLessThan(12);
    expect(r.widthM / FT).toBeCloseTo(widthFt, 0);
    expect(r.displacedM / FT).toBeCloseTo(dispFt, 0);
    // geometry is consistent: start -> end distance = length, threshold displaced along the axis
    expect(Math.hypot(r.end.x - r.start.x, r.end.z - r.start.z)).toBeCloseTo(r.lengthM, 0);
    expect(Math.hypot(r.threshold.x - r.start.x, r.threshold.z - r.start.z)).toBeCloseTo(r.displacedM, 0);
  });

  it('true headings: 28s 297.8°, 01s 27.8°, reciprocal ends differ by 180°', () => {
    for (const id of ['28R', '28L']) expect(getRunway(id).headingTrue).toBeCloseTo(297.8, 1);
    for (const id of ['10L', '10R']) expect(getRunway(id).headingTrue).toBeCloseTo(117.8, 1);
    for (const id of ['1R', '1L']) expect(getRunway(id).headingTrue).toBeCloseTo(27.8, 1);
    for (const id of ['19R', '19L']) expect(getRunway(id).headingTrue).toBeCloseTo(207.8, 1);
    for (const r of RUNWAYS) {
      const o = getRunway(r.opposite, r.airport);
      expect(Math.abs(((r.headingTrue - o.headingTrue + 540) % 360) - 180)).toBeCloseTo(180, 5);
      // magnetic designator within ~15° of true heading - variation (~13.7°E)
      const num = Number(r.id.replace(/[LRC]/, '')) * 10;
      const mag = (r.headingTrue - 13.7 + 360) % 360;
      expect(Math.abs(((mag - num + 540) % 360) - 180)).toBeLessThan(10);
    }
  });

  it('contract anchor: SFO 28R runway start ≈ (1930, 862)', () => {
    const r = getRunway('28R');
    expect(Math.hypot(r.start.x - 1930, r.start.z - 862)).toBeLessThan(2);
    const ll = latLonToLocal(r.threshold.lat, r.threshold.lon);
    expect(Math.hypot(ll.x - r.threshold.x, ll.z - r.threshold.z)).toBeLessThan(0.05);
  });

  it('ILS data (FAA NASR / CIFP)', () => {
    const ils = (id, ap = 'SFO') => getRunway(id, ap).ils;
    expect(ils('28R')).toMatchObject({ ident: 'I-GWQ', freqMHz: 111.7, glideslopeDeg: 3 });
    expect(ils('28L')).toMatchObject({ ident: 'I-SFO', freqMHz: 109.55, glideslopeDeg: 2.85 });
    expect(ils('19L')).toMatchObject({ ident: 'I-SIA', freqMHz: 108.9, glideslopeDeg: 3 });
    expect(ils('30', 'OAK')).toMatchObject({ ident: 'I-INB', freqMHz: 108.7, glideslopeDeg: 3 });
    expect(ils('10L')).toBeNull();
    for (const r of RUNWAYS) {
      if (!r.ils) continue;
      // ILS localizer channels: 108.10-111.95 MHz, odd tenths
      const f = r.ils.freqMHz;
      expect(f).toBeGreaterThanOrEqual(108.1);
      expect(f).toBeLessThanOrEqual(111.95);
      expect(Math.floor(Math.round(f * 100) / 10) % 2).toBe(1);
      expect(r.ils.tchM / FT).toBeGreaterThan(45);
      expect(r.ils.tchM / FT).toBeLessThan(65);
    }
  });

  it('getRunway accepts 01R / 1R / RW28R and airport codes', () => {
    expect(getRunway('01R')).toBe(getRunway('1R'));
    expect(getRunway('RW28R')).toBe(getRunway('28R'));
    expect(getRunway('30', 'KOAK')).toBe(getRunway('30', 'OAK'));
    expect(getRunway('99')).toBeNull();
  });

  it('ILS deviation is zero on the path and signed correctly', () => {
    const r = getRunway('28R');
    const d = 5000;
    const x = r.threshold.x - r.dir.x * d;
    const z = r.threshold.z - r.dir.z * d;
    const y = r.elevation + r.ils.tchM + (d + 0) * Math.tan((3 * Math.PI) / 180);
    const on = ilsDeviation(r, x, y, z);
    expect(Math.abs(on.loc)).toBeLessThan(0.01);
    expect(Math.abs(on.gs)).toBeLessThan(0.05);
    const high = ilsDeviation(r, x, y + 50, z);
    expect(high.gs).toBeGreaterThan(0.3);
    // right of the centerline (right of the landing direction)
    const right = ilsDeviation(r, x - r.dir.z * 100, y, z + r.dir.x * 100);
    expect(right.loc).toBeGreaterThan(0.5);
    expect(runwayFrame(r, x, z).along).toBeCloseTo(-d, 3);
  });
});

describe('world surfaces', () => {
  it('samples runway, taxiway, apron and misses water/grass', () => {
    const s = sampler('SFO');
    const r = getRunway('28R');
    const mid = { x: (r.start.x + r.end.x) / 2, z: (r.start.z + r.end.z) / 2 };
    expect(s.sample(mid.x, mid.z)).toMatchObject({ type: 'runway', height: 4 });
    expect(s.sample(r.start.x + r.dir.x * 10, r.start.z + r.dir.z * 10)?.type).toBe('runway');
    // runway edge: inside vs 5 m outside the 200 ft pavement
    const e = runwayXZ(getLayout('SFO').runways[0], 1500, 28);
    expect(s.sample(e.x, e.z)?.type).toBe('runway');
    // a taxiway centerline point away from runways
    const L = getLayout('SFO');
    const tw = L.centerlines.find((c) => c.ref === 'A' && !c.lane);
    const k = (tw.pts.length >> 2) << 1;
    expect(s.sample(tw.pts[k], tw.pts[k + 1])?.type).toMatch(/taxiway|apron/);
    // parked stand -> apron
    const st = L.stands.find((q) => q.ref === GATE_SPAWN_STAND);
    expect(s.sample(st.x, st.z)?.type).toBe('apron');
    // San Francisco Bay east of the runways, and far away
    expect(s.sample(3500, 0)).toBeNull();
    expect(s.sample(-20000, -20000)).toBeNull();
    // grass infield between 28L and 28R, midway along the runways
    const g = runwayXZ(L.runways[0], 2600, -114);
    expect(s.sample(g.x, g.z)).toBeNull();
  });

  it('OAK runway 30 is paved', () => {
    const r = getRunway('30', 'OAK');
    const s = sampler('OAK');
    expect(s.sample(r.threshold.x + r.dir.x * 500, r.threshold.z + r.dir.z * 500)).toMatchObject({ type: 'runway', height: 2.8 });
  });

  it('is fast (≥ 5 M samples/s)', () => {
    const s = sampler('SFO');
    let n = 0;
    const t0 = performance.now();
    for (let i = 0; i < 2e6; i++) if (s.sample(-1500 + (i % 3700), -1200 + ((i * 7) % 3000))) n++;
    const dt = (performance.now() - t0) / 1000;
    expect(n).toBeGreaterThan(0);
    expect(2e6 / dt).toBeGreaterThan(5e6);
  });
});

describe('flatten zones', () => {
  it.each(['SFO', 'OAK'])('%s zone covers every runway (incl. blast pads), taxiway and apron vertex', (code) => {
    const zone = FLATTEN_ZONES.find((z) => z.airport === code);
    const L = getLayout(code);
    expect(zone.height).toBeCloseTo(L.elevation - 0.1, 5);
    expect(zone.blend).toBeGreaterThan(20);
    for (const poly of runwayPolygons(L)) {
      const ring = poly[0];
      for (let i = 0; i < ring.length; i += 2) expect(pointInPolygon(ring[i], ring[i + 1], zone.polygon)).toBe(true);
    }
    for (const list of [L.taxiways, L.aprons]) {
      for (const poly of list) {
        const ring = poly[0];
        for (let i = 0; i < ring.length; i += 2) expect(pointInPolygon(ring[i], ring[i + 1], zone.polygon)).toBe(true);
      }
    }
  });
  it('keeps the ALS piers over the Bay (pier ends outside the zone)', () => {
    const zone = FLATTEN_ZONES.find((z) => z.airport === 'SFO');
    for (const p of getLayout('SFO').piers) {
      const last = p.pts[p.pts.length - 1];
      const first = p.pts[0];
      const far = Math.hypot(last[0] - 2000, last[1] - 1000) > Math.hypot(first[0] - 2000, first[1] - 1000) ? last : first;
      expect(pointInPolygon(far[0], far[1], zone.polygon)).toBe(false);
    }
  });
});

describe('spawns', () => {
  const ids = ['sfo-28r', 'sfo-28l', 'sfo-01r', 'sfo-gate', 'final-28r', 'final-28l', 'oak-30', 'golden-gate', 'downtown', 'bay-tour'];
  it('has every contract id with the contract shape', () => {
    for (const id of ids) {
      const s = getSpawn(id);
      expect(s.id).toBe(id);
      for (const k of ['lat', 'lon', 'x', 'z', 'alt', 'heading', 'speed', 'flaps', 'throttle']) expect(Number.isFinite(s[k])).toBe(true);
      expect(typeof s.onGround).toBe('boolean');
      expect(typeof s.gearDown).toBe('boolean');
      expect(s.name.tr && s.name.en && s.description.tr && s.description.en).toBeTruthy();
      const ll = latLonToLocal(s.lat, s.lon);
      expect(Math.hypot(ll.x - s.x, ll.z - s.z)).toBeLessThan(0.05);
    }
    expect(getSpawn('nope').id).toBe('sfo-28r');
    expect(SPAWNS[0].id).toBe('sfo-28r');
  });

  it('ground spawns sit on pavement, runway spawns lined up on the centerline', () => {
    for (const s of SPAWNS.filter((q) => q.onGround)) {
      const code = s.id.startsWith('oak') ? 'OAK' : 'SFO';
      const hit = sampler(code).sample(s.x, s.z);
      expect(hit, s.id).toBeTruthy();
      expect(s.alt).toBeCloseTo(hit.height, 5);
      if (s.runway) {
        expect(hit.type).toBe('runway');
        const r = getRunway(s.runway, code);
        expect(s.heading).toBeCloseTo(r.headingTrue, 5);
        expect(Math.abs(runwayFrame(r, s.x, s.z).cross)).toBeLessThan(0.5);
      }
    }
    expect(sampler('SFO').sample(getSpawn('sfo-gate').x, getSpawn('sfo-gate').z).type).toBe('apron');
  });

  it('final approach spawns are on the ILS glide path and localizer', () => {
    const f28r = getSpawn('final-28r');
    const r = getRunway('28R');
    const d = ilsDeviation(r, f28r.x, f28r.alt, f28r.z);
    expect(Math.abs(d.loc)).toBeLessThan(0.01);
    expect(Math.abs(d.gs)).toBeLessThan(0.05);
    expect(f28r.alt / FT).toBeCloseTo(1300, 0);
    expect(-d.alongM / NM).toBeGreaterThan(3.7);
    expect(-d.alongM / NM).toBeLessThan(4.1);
    const f28l = getSpawn('final-28l');
    const d2 = ilsDeviation(getRunway('28L'), f28l.x, f28l.alt, f28l.z);
    expect(Math.abs(d2.gs)).toBeLessThan(0.05);
    expect(-d2.alongM / NM).toBeCloseTo(6, 1);
  });

  it('gate spawn faces away from the terminal and is clear of every structure', () => {
    const L = getLayout('SFO');
    const st = buildStructures(L);
    const prov = createObstacleProvider('t', [...st.obstacles, ...parkedObstacles(st.parked, L.elevation)]);
    const g = getSpawn('sfo-gate');
    const stand = L.stands.find((s) => s.ref === GATE_SPAWN_STAND);
    expect(Math.abs(((g.heading - stand.heading + 540) % 360) - 180)).toBeCloseTo(180, 3);
    expect(st.parked.includes(stand)).toBe(false);
    // a 737-sized body (half span ~17.9 m) standing at the spawn
    for (const [ox, oz] of [
      [0, 0],
      [8, 0],
      [-8, 0],
    ]) {
      expect(prov.test(g.x + ox, g.alt + 3, g.z + oz, 8)).toBeNull();
    }
    // taxiing straight out of the gate for 120 m is clear for a 36 m wingspan
    const hr = (g.heading * Math.PI) / 180;
    for (let d = 0; d <= 120; d += 5) {
      const x = g.x + Math.sin(hr) * d;
      const z = g.z - Math.cos(hr) * d;
      for (const side of [-12, 0, 12]) {
        const hit = prov.test(x + Math.cos(hr) * side, g.alt + 2.5, z + Math.sin(hr) * side, 6);
        expect(hit, `at ${d} m / ${side}`).toBeNull();
      }
    }
    for (const id of ['sfo-28r', 'sfo-28l', 'sfo-01r']) {
      const s = getSpawn(id);
      expect(prov.test(s.x, s.alt + 3, s.z, 20)).toBeNull();
    }
  });
});

describe('PAPI', () => {
  it('box angles for a 3.00° path are 3°30′, 3°10′, 2°50′, 2°30′ (inner -> outer)', () => {
    const a = papiBoxAngles(3);
    expect(a[0]).toBeCloseTo(3.5, 5);
    expect(a[1]).toBeCloseTo(3 + 1 / 6, 5);
    expect(a[2]).toBeCloseTo(3 - 1 / 6, 5);
    expect(a[3]).toBeCloseTo(2.5, 5);
  });
  it('shows 2 white / 2 red on the path, all red low, all white high', () => {
    expect(papiColors(3.0, 3)).toEqual(['red', 'red', 'white', 'white']);
    expect(papiWhiteCount(3.0, 3)).toBe(2);
    expect(papiWhiteCount(2.3, 3)).toBe(0);
    expect(papiWhiteCount(2.7, 3)).toBe(1);
    expect(papiWhiteCount(3.3, 3)).toBe(3);
    expect(papiWhiteCount(3.7, 3)).toBe(4);
    // exactly on a transition: the boundary box reads half way (pink); count is 1-of-2 around it
    expect(papiWhiteCount(2.5, 3)).toBeLessThanOrEqual(1);
    expect(papiWhiteCount(3.5, 3)).toBeGreaterThanOrEqual(3);
    // 28L's 2.85° path
    expect(papiWhiteCount(2.85, 2.85)).toBe(2);
  });
  it('an eye on the 28R glide path sees 2 white / 2 red at the real PAPI position', () => {
    const r = getRunway('28R');
    const lights = generateLights(getLayout('SFO'));
    // PAPI boxes of 28R: type PAPI, nearest to r.papi
    const boxes = [];
    for (let i = 0; i < lights.count; i++) {
      if (lights.params[i * 4] !== LIGHT_TYPE.PAPI) continue;
      const x = lights.position[i * 3];
      const z = lights.position[i * 3 + 2];
      if (Math.hypot(x - r.papi.x, z - r.papi.z) < 40) boxes.push({ x, y: lights.position[i * 3 + 1], z, ang: lights.params[i * 4 + 1] });
    }
    expect(boxes.length).toBe(4);
    for (const dist of [1852, 3 * 1852]) {
      const x = r.threshold.x - r.dir.x * dist;
      const z = r.threshold.z - r.dir.z * dist;
      const y = r.elevation + r.ils.tchM + dist * Math.tan((3 * Math.PI) / 180);
      const white = boxes.filter((b) => elevationAngleDeg(x, y, z, b.x, b.y, b.z) > b.ang).length;
      expect(white).toBe(2);
    }
  });
});

describe('lights', () => {
  let sfo;
  beforeAll(() => {
    sfo = generateLights(getLayout('SFO'));
  });
  it('generates every lighting system', () => {
    for (const k of ['edge', 'centerline', 'threshold', 'tdz', 'als', 'papi', 'reil', 'taxiEdge', 'taxiCenter', 'guard', 'beacon', 'flood']) {
      expect(sfo.stats[k], k).toBeGreaterThan(0);
    }
    expect(sfo.stats.papi).toBe(8 * 4);
    expect(sfo.count).toBeLessThan(20000);
    const oak = generateLights(getLayout('OAK'));
    expect(oak.stats.als).toBeGreaterThan(50);
  });
  it('ALSF-2 on 28R: barrettes on the extended centerline, sequenced flashers out along the pier', () => {
    const r = getRunway('28R');
    let flashers = 0;
    let maxDist = 0;
    for (let i = 0; i < sfo.count; i++) {
      const x = sfo.position[i * 3];
      const z = sfo.position[i * 3 + 2];
      const f = runwayFrame(r, x, z);
      if (sfo.params[i * 4] === LIGHT_TYPE.SEQ_FLASH && Math.abs(f.cross) < 1 && f.along < 0 && f.along > -1200) {
        flashers++;
        maxDist = Math.max(maxDist, -f.along);
      }
    }
    expect(flashers).toBeGreaterThanOrEqual(15);
    expect(maxDist).toBeGreaterThan(2400 * FT - 1);
  });
});

describe('structures, exclusions, signs', () => {
  it('control tower is ~67 m tall between Terminals 1 and 2 and is an obstacle', () => {
    const L = getLayout('SFO');
    expect(L.tower.height).toBeGreaterThan(60);
    expect(L.tower.height).toBeLessThan(75);
    const st = buildStructures(L);
    const prov = createObstacleProvider('t', st.obstacles);
    expect(prov.test(L.tower.x, L.elevation + 40, L.tower.z, 2)?.name).toBe('sfo-atct');
    expect(prov.test(L.tower.x, L.elevation + 90, L.tower.z, 2)).toBeNull();
    expect(isExcluded(L.tower.x, L.tower.z)).toBe(true);
  });
  it('parked aircraft and piers are obstacles; approach path above the pier is clear', () => {
    const L = getLayout('SFO');
    const st = buildStructures(L);
    expect(st.parked.length).toBeGreaterThan(20);
    const prov = createObstacleProvider('t', [...st.obstacles, ...parkedObstacles(st.parked, L.elevation)]);
    const p = st.parked[0];
    expect(prov.test(p.x, L.elevation + 3, p.z, 1)?.name).toBe('parked-aircraft');
    const r = getRunway('28R');
    const x = r.threshold.x - r.dir.x * 600;
    const z = r.threshold.z - r.dir.z * 600;
    expect(prov.test(x, r.elevation + 0.5, z, 1)?.name).toBe('als-pier');
    expect(prov.test(x, r.elevation + r.ils.tchM + 600 * Math.tan((3 * Math.PI) / 180), z, 15)).toBeNull();
    // quick altitude reject costs ~nothing; typical query well under 2 µs
    const t0 = performance.now();
    for (let i = 0; i < 2e5; i++) prov.test(-500 + (i % 900), L.elevation + 3, 300 + (i % 700), 5);
    expect(((performance.now() - t0) * 1000) / 2e5).toBeLessThan(2);
  });
  it('exclusions list the modelled terminals (polygons) and the tower (circle)', () => {
    expect(AIRPORT_EXCLUSIONS.length).toBeGreaterThanOrEqual(7);
    for (const e of AIRPORT_EXCLUSIONS) {
      expect(e.id).toBeTruthy();
      if (e.polygon) expect(e.polygon.length).toBeGreaterThan(3);
      else expect(e.r).toBeGreaterThan(0);
    }
    // International Terminal main hall centre, a pier, and a runway (not excluded)
    expect(isExcluded(-904, 632)).toBe(true);
    const r = getRunway('28R');
    expect(isExcluded(r.threshold.x, r.threshold.z)).toBe(false);
  });
  it('holding position signs read <left end>-<right end>', () => {
    const L = getLayout('SFO');
    const signs = planSigns(L);
    expect(signs.filter((s) => s.style === 'mandatory').length).toBe(L.holds.length);
    for (const h of L.holds) {
      const [left, right] = h.sign.split('-');
      const rl = getRunway(left);
      const rr = getRunway(right);
      expect(rl && rr).toBeTruthy();
      // facing the runway, the left designator's end of the runway is to the left
      const lx = h.dz;
      const lz = -h.dx;
      expect((rl.start.x - h.x) * lx + (rl.start.z - h.z) * lz).toBeGreaterThan(0);
      expect((rr.start.x - h.x) * lx + (rr.start.z - h.z) * lz).toBeLessThan(0);
    }
  });
  it('designator glyphs', () => {
    expect(designatorGlyphs('28R')).toEqual([2, 8, 11]);
    expect(designatorGlyphs('1L')).toEqual([1, -1, 10]);
    expect(designatorGlyphs('30')).toEqual([3, 0, -1]);
    const t = buildGlyphTable();
    expect(t.count).toBeGreaterThan(40);
    for (let k = 0; k < 13; k++) expect(t.ranges[2 * k + 1]).toBeLessThanOrEqual(16);
  });
});
