// Airport subsystem unit tests (pure JS layer: runways, spawns, surfaces, PAPI, flatten, obstacles,
// lights, exclusions). Run: npx vitest run src/world/airports
import { describe, it, expect } from 'vitest';
import { RUNWAYS, getRunway, runwayFrame, glidePathHeight, onRunway, runwayAt } from './runways.js';
import { SPAWNS, getSpawn } from './spawns.js';
import { FLATTEN_ZONES } from './flatten.js';
import { AIRPORT_EXCLUSIONS } from './exclusions.js';
import { papiFor, papiIndication, viewerAngleDeg } from './papi.js';
import { buildAirfield, buildAirfieldObstacles, buildAllLights, AIRPORT_DATA } from './airfield.js';
import { LIGHT, STRIDE, approachLightLayout } from './layout.js';
import { FT, NM, latLonToLocal } from '../../core/geo.js';
import { buildStructuresGeometry, K } from './structures.js';
import { itbHallRect, itbRoofShape, ITB_ARM_ROOF } from './shapes.js';
import { buildVergeField } from './verge.js';
import { signText, reverseSignText } from './signs.js';

const FAA = {
  SFO: { '10L': [11870, 200], '28R': [11870, 200], '10R': [11381, 200], '28L': [11381, 200], '01R': [8650, 200], '19L': [8650, 200], '01L': [7650, 200], '19R': [7650, 200] },
  OAK: { 12: [10520, 150], 30: [10520, 150] },
};

function pointInPoly(poly, x, z) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i];
    const [xj, zj] = poly[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

const toPairs = (ring) => {
  const out = [];
  for (let i = 0; i < ring.length; i += 2) out.push([ring[i], ring[i + 1]]);
  return out;
};

const fields = { SFO: buildAirfield('SFO'), OAK: buildAirfield('OAK') };

describe('runways', () => {
  it('match FAA lengths and widths', () => {
    for (const [ap, ends] of Object.entries(FAA)) {
      for (const [id, [lenFt, widFt]] of Object.entries(ends)) {
        const rw = getRunway(id, ap);
        expect(rw, `${ap} ${id}`).toBeTruthy();
        expect(Math.abs(rw.lengthM / FT - lenFt)).toBeLessThan(lenFt * 0.0015 + 2);
        expect(rw.widthM).toBeCloseTo(widFt * FT, 3);
      }
    }
  });

  it('have the real true headings (28s 297.8°, 01s 27.8°) and opposite ends 180° apart', () => {
    expect(getRunway('28R').headingTrue).toBeCloseTo(297.8, 0);
    expect(getRunway('28L').headingTrue).toBeCloseTo(297.8, 0);
    expect(getRunway('01R').headingTrue).toBeCloseTo(27.8, 0);
    expect(getRunway('1L').headingTrue).toBeCloseTo(27.8, 0);
    for (const rw of RUNWAYS) {
      const o = getRunway(rw.opposite, rw.airport);
      expect(Math.abs(((rw.headingTrue - o.headingTrue + 360) % 360) - 180)).toBeLessThan(0.05);
    }
  });

  it('carry SFO field elevation, displaced thresholds and the real ILS data', () => {
    const r = getRunway('28R');
    expect(r.elevation).toBeCloseTo(13 * FT, 3);
    expect(r.displacedM).toBeCloseTo(300 * FT, 1);
    expect(r.ils).toMatchObject({ ident: 'I-GWQ', freqMHz: 111.7, glideslopeDeg: 3 });
    expect(getRunway('28L').ils).toMatchObject({ ident: 'I-SFO', freqMHz: 109.55, glideslopeDeg: 2.85 });
    expect(getRunway('19L').ils?.ident).toBe('I-SIA');
    expect(getRunway('30', 'OAK').ils?.ident).toBe('I-INB');
    expect(getRunway('10L').ils).toBeNull();
    // contract reference: SFO 28R physical end ≈ (1930, 862)
    expect(Math.hypot(r.start.x - 1930, r.start.z - 862)).toBeLessThan(5);
    // landing threshold ≈ the FAA lat/lon
    const t = latLonToLocal(37.6139194, -122.3580583);
    expect(Math.hypot(r.threshold.x - t.x, r.threshold.z - t.z)).toBeLessThan(0.5);
  });

  it('runway frame / onRunway / runwayAt are consistent', () => {
    const r = getRunway('28R');
    const f = runwayFrame(r, r.threshold.x + r.dir.x * 500 - r.dir.z * 10, r.threshold.z + r.dir.z * 500 + r.dir.x * 10);
    expect(f.along).toBeCloseTo(500, 6);
    expect(f.cross).toBeCloseTo(10, 6);
    expect(onRunway(r, r.threshold.x + r.dir.x * 100, r.threshold.z + r.dir.z * 100)).toBe(true);
    expect(runwayAt(r.threshold.x + r.dir.x * 100, r.threshold.z + r.dir.z * 100, 300).id).toBe('28R');
    expect(runwayAt(r.threshold.x + r.dir.x * 100, r.threshold.z + r.dir.z * 100, 120).id).toBe('10L');
    expect(glidePathHeight(r, 0)).toBeCloseTo(r.elevation + 55 * FT, 3);
  });
});

describe('surfaces', () => {
  it('hit runways, taxiways and aprons at the pavement height and miss grass / water', () => {
    const s = fields.SFO.surface;
    const r = getRunway('28R');
    const on = s.sample(r.threshold.x + r.dir.x * 800, r.threshold.z + r.dir.z * 800);
    expect(on).toMatchObject({ type: 'runway' });
    expect(on.height).toBeCloseTo(r.elevation, 5);
    // blast pad beyond the physical end is paved (runway type)
    expect(s.sample(r.start.x - r.dir.x * 40, r.start.z - r.dir.z * 40)?.type).toBe('runway');
    // between the parallel runways (≈ 230 m apart) the infield is grass
    const mid = { x: (r.threshold.x + getRunway('28L').threshold.x) / 2 - r.dir.x * 1500, z: (r.threshold.z + getRunway('28L').threshold.z) / 2 - r.dir.z * 1500 };
    expect(s.sample(mid.x - r.dir.z * 0, mid.z)).toBeNull();
    // far out in the Bay
    expect(s.sample(4000, 3000)).toBeNull();
    // the gate spawn stands on the apron, every taxi centreline point is paved
    const g = getSpawn('sfo-gate');
    expect(['apron', 'taxiway']).toContain(s.sample(g.x, g.z)?.type);
    let paved = 0;
    let total = 0;
    for (const t of AIRPORT_DATA.SFO.taxiLines) {
      for (let i = 0; i < t.pts.length; i += 2) {
        total++;
        if (s.sample(t.pts[i], t.pts[i + 1])) paved++;
      }
    }
    expect(paved / total).toBeGreaterThan(0.97);
  });

  it('is fast and allocation-free enough for the physics loop', () => {
    const s = fields.SFO.surface;
    let n = 0;
    let us = Infinity;
    for (let run = 0; run < 4; run++) {
      const t0 = performance.now();
      n = 0;
      for (let i = 0; i < 200000; i++) if (s.sample(-1800 + (i % 1000) * 3.8, -1900 + Math.floor(i / 1000) * 18)) n++;
      if (run > 0) us = Math.min(us, ((performance.now() - t0) * 1000) / 200000);
    }
    expect(n).toBeGreaterThan(1000);
    expect(us).toBeLessThan(2);
  });
});

describe('PAPI', () => {
  const view = (rw, deg, dist = 1500) => {
    const p = papiFor(rw);
    // viewer on the extended centreline at `deg` above the bar (as seen from the bar centre)
    const cx = p.units.reduce((a, u) => a + u.x, 0) / 4;
    const cz = p.units.reduce((a, u) => a + u.z, 0) / 4;
    const x = cx - rw.dir.x * dist;
    const z = cz - rw.dir.z * dist;
    return { p, v: { x, y: p.units[0].y + Math.tan((deg * Math.PI) / 180) * dist, z } };
  };

  it('shows 2 white / 2 red on the 3.0° path, all red low, all white high (28R)', () => {
    const rw = getRunway('28R');
    const ind = (deg) => {
      const { p, v } = view(rw, deg);
      return papiIndication(p, v);
    };
    expect(ind(3.0)).toBe('WWRR');
    expect(ind(2.4)).toBe('RRRR');
    expect(ind(2.5).replace(/W/g, '').length).toBeGreaterThanOrEqual(3); // at/below 2.5° at most 1 white
    expect(ind(2.7)).toBe('WRRR');
    expect(ind(3.3)).toBe('WWWR');
    expect(ind(3.5).replace(/R/g, '').length).toBeGreaterThanOrEqual(3);
    expect(ind(3.6)).toBe('WWWW');
  });

  it('follows the 2.85° ILS of 28L and sits left of the runway near the TCH aim point', () => {
    const rw = getRunway('28L');
    const { p, v } = view(rw, 2.85);
    expect(papiIndication(p, v)).toBe('WWRR');
    const u = p.units[3];
    const f = runwayFrame(rw, u.x, u.z);
    expect(f.cross).toBeLessThan(-rw.widthM / 2);
    expect(f.along).toBeGreaterThan(250);
    expect(f.along).toBeLessThan(400);
    // the on-path ray crosses the threshold at the TCH
    const atThr = p.units[0].y + Math.tan((rw.glidePathDeg * Math.PI) / 180) * p.distM;
    expect(atThr - rw.elevation).toBeCloseTo(rw.tchM, 1);
    expect(viewerAngleDeg(u, { x: u.x + 100, y: u.y, z: u.z })).toBeCloseTo(0, 6);
  });
});

describe('spawns', () => {
  const ids = ['sfo-28r', 'sfo-28l', 'sfo-01r', 'sfo-gate', 'final-28r', 'final-28l', 'oak-30', 'golden-gate', 'downtown', 'bay-tour'];

  it('has every contract id with tr/en names, sfo-28r first (default)', () => {
    expect(SPAWNS.map((s) => s.id)).toEqual(ids);
    expect(getSpawn('nope').id).toBe('sfo-28r');
    for (const s of SPAWNS) {
      for (const k of ['tr', 'en']) {
        expect(s.name[k]?.length).toBeGreaterThan(3);
        expect(s.description[k]?.length).toBeGreaterThan(20);
      }
      for (const k of ['lat', 'lon', 'x', 'z', 'alt', 'heading', 'speed', 'throttle']) expect(Number.isFinite(s[k]), `${s.id}.${k}`).toBe(true);
      const p = latLonToLocal(s.lat, s.lon);
      expect(Math.hypot(p.x - s.x, p.z - s.z)).toBeLessThan(0.01);
    }
  });

  it('puts ground spawns on pavement, lined up on the centreline', () => {
    for (const id of ['sfo-28r', 'sfo-28l', 'sfo-01r', 'oak-30']) {
      const s = getSpawn(id);
      const rw = getRunway(s.runway, s.airport);
      expect(fields[s.airport].surface.sample(s.x, s.z)?.type).toBe('runway');
      expect(s.onGround).toBe(true);
      expect(s.alt).toBeCloseTo(rw.elevation, 3);
      expect(Math.abs(runwayFrame(rw, s.x, s.z).cross)).toBeLessThan(0.01);
      expect(s.heading).toBeCloseTo(rw.headingTrue, 3);
      // near the physical start: (almost) the full length ahead
      const fromStart = runwayFrame(rw, s.x, s.z).along + rw.displacedM;
      expect(fromStart).toBeGreaterThan(20);
      expect(fromStart).toBeLessThan(100);
    }
    const g = getSpawn('sfo-gate');
    expect(g.onGround).toBe(true);
    expect(fields.SFO.surface.sample(g.x, g.z)).not.toBeNull();
  });

  it('puts final-28r at 4 NM and final-28l at 6 NM exactly on the glide path', () => {
    for (const [id, rid, nm] of [['final-28r', '28R', 4], ['final-28l', '28L', 6]]) {
      const s = getSpawn(id);
      const rw = getRunway(rid);
      const f = runwayFrame(rw, s.x, s.z);
      expect(f.along).toBeCloseTo(-nm * NM, 3);
      expect(Math.abs(f.cross)).toBeLessThan(0.01);
      expect(s.alt).toBeCloseTo(glidePathHeight(rw, nm * NM), 3);
      expect(s.gearDown).toBe(true);
      expect(s.onGround).toBe(false);
    }
  });

  it('puts the scenic spawns where they belong', () => {
    const gg = getSpawn('golden-gate');
    expect(gg.alt / FT).toBeCloseTo(1000, 0);
    expect(gg.x).toBeLessThan(-12000); // west of the bridge, over the Pacific
    // heading points at the bridge mid-span within 3°
    const h = (Math.atan2(-8791 - gg.x, -(-22042 - gg.z)) * 180) / Math.PI;
    expect(Math.abs(((h - gg.heading + 540) % 360) - 180)).toBeLessThan(3);
    expect(getSpawn('downtown').alt / FT).toBeCloseTo(2000, 0);
    expect(getSpawn('bay-tour').alt / FT).toBeCloseTo(1500, 0);
  });
});

describe('flatten zones', () => {
  it('cover every runway incl. blast pads, PAPIs and terminals at pavement − 0.1 m', () => {
    for (const rw of RUNWAYS) {
      const zones = FLATTEN_ZONES.filter((z) => z.airport === rw.airport);
      expect(zones.length).toBeGreaterThan(0);
      for (const z of zones) expect(z.height).toBeCloseTo(rw.elevation - 0.1, 3);
      const hw = rw.widthM / 2;
      const pts = [];
      for (let a = -rw.displacedM - 20; a <= rw.ldaM; a += 25) for (const c of [-hw - 5, 0, hw + 5]) pts.push([a, c]);
      for (const [a, c] of pts) {
        const x = rw.threshold.x + rw.dir.x * a - rw.dir.z * c;
        const z = rw.threshold.z + rw.dir.z * a + rw.dir.x * c;
        expect(zones.some((zone) => pointInPoly(zone.polygon, x, z)), `${rw.airport} ${rw.id} ${a},${c}`).toBe(true);
      }
      const papi = papiFor(rw);
      for (const u of papi.units) expect(zones.some((zone) => pointInPoly(zone.polygon, u.x, u.z))).toBe(true);
    }
    for (const t of AIRPORT_DATA.SFO.terminals) {
      const ring = t.poly[0][0];
      for (let i = 0; i < ring.length; i += 2) expect(FLATTEN_ZONES.some((zone) => pointInPoly(zone.polygon, ring[i], ring[i + 1]))).toBe(true);
    }
  });

  it('covers every apron / taxiway vertex (the pavement never floats over water)', () => {
    for (const id of ['SFO', 'OAK']) {
      const zones = FLATTEN_ZONES.filter((z) => z.airport === id);
      let miss = 0;
      for (const layer of ['aprons', 'taxiways', 'shoulders']) {
        for (const poly of AIRPORT_DATA[id][layer]) {
          const ring = poly[0];
          for (let i = 0; i < ring.length; i += 2) if (!zones.some((z) => pointInPoly(z.polygon, ring[i], ring[i + 1]))) miss++;
        }
      }
      expect(miss).toBe(0);
    }
  });
});

describe('obstacles', () => {
  const obs = { SFO: buildAirfieldObstacles(fields.SFO), OAK: buildAirfieldObstacles(fields.OAK) };

  it('hits the tower, terminals and parked airliners; misses the open runway', () => {
    const t = fields.SFO.tower;
    const e = fields.SFO.elevation;
    expect(obs.SFO.test(t.x, e + 30, t.z, 2)?.name).toBe('airport-tower');
    expect(obs.SFO.test(t.x, e + 80, t.z, 2)).toBeNull();
    const itb = AIRPORT_DATA.SFO.terminals.find((x) => x.role === 'itb');
    const ring = itb.poly[0][0];
    let cx = 0;
    let cz = 0;
    for (let i = 0; i < ring.length; i += 2) {
      cx += ring[i];
      cz += ring[i + 1];
    }
    cx /= ring.length / 2;
    cz /= ring.length / 2;
    expect(obs.SFO.test(cx, e + 10, cz, 1)?.name).toBe('airport-terminal');
    const parked = fields.SFO.stands.find((s) => s.parked);
    const mid = { x: parked.nose.x - parked.heading.x * 15, z: parked.nose.z - parked.heading.z * 15 };
    expect(obs.SFO.test(mid.x, e + 3.2, mid.z, 0.5)?.name).toBe('parked-aircraft');
    const r = getRunway('28R');
    for (let a = 0; a < r.ldaM; a += 50) {
      expect(obs.SFO.test(r.threshold.x + r.dir.x * a, e + 2, r.threshold.z + r.dir.z * a, 3)).toBeNull();
    }
    expect(obs.SFO.test(r.threshold.x - r.dir.x * 500, 4, r.threshold.z - r.dir.z * 500, 1)?.name).toBe('als-pier');
  });

  it('keeps the gate spawn clear: 737 wingspan on paved lane, chase camera boom outside every building', () => {
    const g = getSpawn('sfo-gate');
    const e = fields.SFO.elevation;
    const hx = Math.sin((g.heading * Math.PI) / 180);
    const hz = -Math.cos((g.heading * Math.PI) / 180);
    expect(fields.SFO.surface.sample(g.x, g.z)?.type).toBe('taxiway');
    // the stand it was pushed back from is empty
    const stand = fields.SFO.stands.find((s) => s.ref === g.gate);
    expect(stand).toBeTruthy();
    expect(stand.parked).toBeNull();
    // fuselage (±25 m) and wings (±19 m) clear of everything
    for (let a = -25; a <= 25; a += 5) {
      for (let c = -19; c <= 19; c += 19) {
        const x = g.x + hx * a - hz * c;
        const z = g.z + hz * a + hx * c;
        expect(obs.SFO.test(x, e + 3, z, 1.5), `along ${a} cross ${c}`).toBeNull();
      }
    }
    // chase / orbit camera up to 90 m behind (and a bit to the sides), 2–30 m up: never inside a building
    for (let back = 0; back <= 90; back += 6) {
      for (const side of [-15, 0, 15]) {
        for (let y = 2; y <= 30; y += 4) {
          const x = g.x - hx * back - hz * side;
          const z = g.z - hz * back + hx * side;
          expect(obs.SFO.test(x, e + y, z, 1), `back ${back} side ${side} y ${y}`).toBeNull();
        }
      }
    }
  });

  it('covers every rendered terminal, wing-roof and tower vertex (what you see is what you hit)', () => {
    const f = fields.SFO;
    const g = buildStructuresGeometry(f);
    const P = g.attributes.position.array;
    const W = g.attributes.aWall.array;
    const t = f.tower;
    const miss = {};
    const total = {};
    for (let i = 0; i < P.length / 3; i++) {
      const x = P[3 * i];
      const y = P[3 * i + 1];
      const z = P[3 * i + 2];
      const kind = W[4 * i + 2];
      let cat = null;
      if (kind === K.metalRoof || kind === K.soffit) cat = 'itb-roof';
      else if (Math.hypot(x - t.x, z - t.z) < 14 && y > f.elevation + 15) cat = 'tower';
      else if (kind === K.glass || kind === K.roof) cat = 'terminal';
      if (!cat) continue;
      total[cat] = (total[cat] ?? 0) + 1;
      if (!obs.SFO.test(x, y, z, 0.5)) miss[cat] = (miss[cat] ?? 0) + 1;
    }
    expect(total['itb-roof']).toBeGreaterThan(1000);
    expect(total.tower).toBeGreaterThan(200);
    expect(miss).toEqual({});
    // everything else that stands higher than a taxiing wing (jet bridges, mast heads, rooftop plant…)
    let high = 0;
    let missHigh = 0;
    for (let i = 0; i < P.length / 3; i++) {
      if (P[3 * i + 1] < f.elevation + 2.5) continue;
      high++;
      if (!obs.SFO.test(P[3 * i], P[3 * i + 1], P[3 * i + 2], 0.3)) missHigh++;
    }
    expect(high).toBeGreaterThan(20000);
    expect(missHigh).toBe(0);
    g.dispose();
  });

  it('keeps jet-bridge volumes on the bridge (no phantom slab over the stand)', () => {
    const e = fields.SFO.elevation;
    const s = fields.SFO.stands.find((q) => q.parked === 'narrow');
    // between the parked aircraft's nose and the facade (the normal points away from the terminal)
    const ahead = { x: s.nose.x - s.normal.x * 4, z: s.nose.z - s.normal.z * 4 };
    expect(obs.SFO.test(ahead.x, e + 3, ahead.z, 0.5)).toBeNull();
    // the bridge tunnel midpoint is solid, 2 m above its roof is not
    const br = s.bridge;
    const mid = { x: (br.ax + br.bx) / 2, z: (br.az + br.bz) / 2 };
    expect(obs.SFO.test(mid.x, e + (5 + br.floor) / 2 + 1.45, mid.z, 0.3)?.name).toBe('jet-bridge');
    expect(obs.SFO.test(mid.x, e + (5 + br.floor) / 2 + 2 * 1.45 + 2, mid.z, 0.3)).toBeNull();
  });

  it('fills the International Terminal up to its roof without a solid slab above it', () => {
    const e = fields.SFO.elevation;
    const itb = AIRPORT_DATA.SFO.terminals.find((q) => q.role === 'itb');
    const rect = itbHallRect(itb);
    const shape = itbRoofShape(rect, e);
    const ring = itb.poly[0][0];
    let x0 = Infinity;
    let x1 = -Infinity;
    let z0 = Infinity;
    let z1 = -Infinity;
    for (let i = 0; i < ring.length; i += 2) {
      x0 = Math.min(x0, ring[i]);
      x1 = Math.max(x1, ring[i]);
      z0 = Math.min(z0, ring[i + 1]);
      z1 = Math.max(z1, ring[i + 1]);
    }
    let holes = 0;
    let phantom = 0;
    let n = 0;
    for (let x = x0; x <= x1; x += 7) {
      for (let z = z0; z <= z1; z += 7) {
        if (!itb.poly.some((p) => pointInPoly(toPairs(p[0]), x, z))) continue;
        const px = x - rect.cx;
        const pz = z - rect.cz;
        const a = px * rect.ax + pz * rect.az;
        const r = Math.abs(a) < rect.ha + 4 ? shape.atLocal(a, -px * rect.az + pz * rect.ax) : null;
        const top = r ? shape.soffit(x, z) : e + ITB_ARM_ROOF;
        for (let y = e + 1; y < top - 0.3; y += 2) if (!obs.SFO.test(x, y, z, 0.05)) holes++;
        n++;
        if (obs.SFO.test(x, (r ? r.hi : top) + 4, z, 0.05)) phantom++;
      }
    }
    expect(n).toBeGreaterThan(300);
    expect(holes).toBe(0);
    expect(phantom / n).toBeLessThan(0.05);
  });

  it('answers queries in well under 2 µs', () => {
    // best of 3 (the CI box is shared): warm-up run first
    let best = Infinity;
    for (let run = 0; run < 4; run++) {
      const t0 = performance.now();
      for (let i = 0; i < 100000; i++) obs.SFO.test(-1500 + (i % 300) * 10, 5 + (i % 7) * 10, -1500 + Math.floor(i / 300) * 10, 3);
      if (run > 0) best = Math.min(best, ((performance.now() - t0) * 1000) / 100000);
    }
    expect(best).toBeLessThan(2);
  });
});

describe('lights', () => {
  const L = buildAllLights([fields.SFO, fields.OAK]);
  const arr = L.list.toArray();

  it('packs every light with sane values', () => {
    expect(arr.length).toBe(L.list.count * STRIDE);
    expect(L.list.count).toBeGreaterThan(5000);
    let bad = 0;
    for (let i = 0; i < arr.length; i++) if (!Number.isFinite(arr[i])) bad++;
    expect(bad).toBe(0);
    expect(L.stats.papi).toBeGreaterThan(8 * 8);
    expect(L.stats.beacon).toBe(4);
  });

  it('gives 28L/28R an ALSF-2 with a 15-flasher rabbit running toward the threshold', () => {
    for (const id of ['28R', '28L']) {
      const als = L.als.find((a) => a.airport === 'SFO' && a.runway === id);
      expect(als.kind).toBe('ALSF2');
      expect(als.lengthM).toBeCloseTo(2400 * FT, 1);
      expect(als.pierM).toBeGreaterThan(600);
    }
    expect(approachLightLayout('ALSF2').stations.filter((s) => s.kind === 'flasher')).toHaveLength(15);
    // rabbit phases: farthest flasher fires first
    const rw = getRunway('28R');
    const fl = [];
    for (let i = 0; i < L.list.count; i++) {
      if (arr[i * STRIDE + 12] !== LIGHT.RABBIT) continue;
      const f = runwayFrame(rw, arr[i * STRIDE], arr[i * STRIDE + 2]);
      if (Math.abs(f.cross) < 1 && f.along < 0 && f.along > -800) fl.push([f.along, arr[i * STRIDE + 13]]);
    }
    expect(fl).toHaveLength(15);
    fl.sort((a, b) => a[0] - b[0]);
    for (let i = 1; i < fl.length; i++) expect(fl[i][1]).toBeGreaterThan(fl[i - 1][1]);
  });

  it('builds ALS piers under the over-water stations', () => {
    const segs = fields.SFO.piers.segments.map((s) => s.runway).sort();
    expect(segs).toEqual(['19L', '28L', '28R']);
  });
});

describe('grass verges', () => {
  const v = buildVergeField(fields.SFO);
  const at = (x, z) => v.data[Math.floor((z - v.minZ) / v.res) * v.W + Math.floor((x - v.minX) / v.res)] / 255;

  it('tint the imagery right beside the runway shoulders and fade out ~15 m away', () => {
    const r = getRunway('28R');
    const edge = r.widthM / 2 + 12; // paved shoulder (pipeline: 12 m at SFO)
    let near = 0;
    let far = 0;
    let n = 0;
    for (let a = 300; a < r.ldaM - 300; a += 97) {
      for (const side of [-1, 1]) {
        const p = (c) => ({ x: r.threshold.x + r.dir.x * a - r.dir.z * c * side, z: r.threshold.z + r.dir.z * a + r.dir.x * c * side });
        const pn = p(edge + 3);
        const pf = p(edge + 26);
        if (fields.SFO.surface.sample(pf.x, pf.z) || fields.SFO.surface.sample(pn.x, pn.z)) continue; // taxiway there
        n++;
        near += at(pn.x, pn.z);
        far += at(pf.x, pf.z);
      }
    }
    expect(n).toBeGreaterThan(10);
    expect(near / n).toBeGreaterThan(0.5);
    expect(far / n).toBeLessThan(0.05);
  });

  it('stay inside the flatten zone (never over the Bay)', () => {
    let outside = 0;
    const zone = FLATTEN_ZONES.find((z) => z.airport === 'SFO');
    for (let y = 0; y < v.H; y += 3) {
      for (let x = 0; x < v.W; x += 3) {
        if (!v.data[y * v.W + x]) continue;
        if (!pointInPoly(zone.polygon, v.minX + (x + 0.5) * v.res, v.minZ + (y + 0.5) * v.res)) outside++;
      }
    }
    expect(outside).toBe(0);
    expect(v.height).toBeCloseTo(zone.height, 6);
  });
});

describe('hold-position signs', () => {
  it('name the runway end on the viewer’s left first (front faces), US style without leading zeros', () => {
    expect(signText('01R-19L')).toBe('1R-19L');
    expect(signText('10L-28R')).toBe('10L-28R');
    expect(reverseSignText('10L-28R')).toBe('28R-10L');
    let n = 0;
    for (const id of ['SFO', 'OAK']) {
      for (const h of AIRPORT_DATA[id].holds) {
        const [leftId, rightId] = h.label.split('-');
        const L = getRunway(leftId, id);
        const R = getRunway(rightId, id);
        // the viewer at the hold faces the runway along (dx, dz); left of that is (dz, -dx)
        const lx = h.dz;
        const lz = -h.dx;
        // runway end `X` lies where its landing threshold is (start of its landing direction)
        expect((L.threshold.x - h.x) * lx + (L.threshold.z - h.z) * lz, `${id} ${h.label} @${h.x},${h.z}`).toBeGreaterThan((R.threshold.x - h.x) * lx + (R.threshold.z - h.z) * lz);
        n++;
      }
    }
    expect(n).toBeGreaterThan(60);
  });
});

describe('ctx.airports routing data (documented shapes)', () => {
  it('taxiPaths: { ref, kind, pts } with a flat [x0, z0, x1, z1, …] polyline on the airfield', () => {
    for (const id of ['SFO', 'OAK']) {
      const lines = AIRPORT_DATA[id].taxiLines; // what index.js exposes as ctx.airports.taxiPaths[id]
      expect(lines.length).toBeGreaterThan(50);
      const b = AIRPORT_DATA[id].bounds;
      for (const t of lines) {
        expect(Object.keys(t).sort()).toEqual(['kind', 'pts', 'ref']);
        expect(typeof t.ref).toBe('string');
        expect(['taxiway', 'taxilane']).toContain(t.kind);
        expect(t.pts.length % 2).toBe(0);
        expect(t.pts.length).toBeGreaterThanOrEqual(4);
        for (let i = 0; i < t.pts.length; i += 2) {
          expect(t.pts[i]).toBeGreaterThan(b.minX - 200);
          expect(t.pts[i]).toBeLessThan(b.maxX + 200);
          expect(t.pts[i + 1]).toBeGreaterThan(b.minZ - 200);
          expect(t.pts[i + 1]).toBeLessThan(b.maxZ + 200);
        }
      }
      expect(lines.some((t) => t.ref === 'M5')).toBe(id === 'SFO');
    }
  });

  it('stands: unit heading toward the terminal, nose standOff in front of the facade', () => {
    for (const s of fields.SFO.stands) {
      expect(Math.hypot(s.heading.x, s.heading.z)).toBeCloseTo(1, 3);
      expect(s.heading.x).toBeCloseTo(-s.normal.x, 6);
      expect(Math.hypot(s.nose.x - s.facade.x, s.nose.z - s.facade.z)).toBeGreaterThan(5);
      expect([null, 'narrow', 'wide']).toContain(s.parked);
      for (const k of ['ax', 'az', 'bx', 'bz', 'floor']) expect(Number.isFinite(s.bridge[k])).toBe(true);
    }
  });
});

describe('exclusions', () => {
  it('cover the SFO terminals and the control tower (the airport renders them)', () => {
    const t = AIRPORT_DATA.SFO.tower;
    expect(AIRPORT_EXCLUSIONS.some((e) => e.polygon && pointInPoly(e.polygon, t.x, t.z))).toBe(true);
    // every terminal's area centroid (what the city tests) is covered by a polygon or a circle
    for (const term of AIRPORT_DATA.SFO.terminals) {
      const ring = term.poly[0][0];
      let a = 0;
      let cx = 0;
      let cz = 0;
      for (let i = 0, n = ring.length / 2; i < n; i++) {
        const j = (i + 1) % n;
        const k = ring[2 * i] * ring[2 * j + 1] - ring[2 * j] * ring[2 * i + 1];
        a += k;
        cx += (ring[2 * i] + ring[2 * j]) * k;
        cz += (ring[2 * i + 1] + ring[2 * j + 1]) * k;
      }
      cx /= 3 * a;
      cz /= 3 * a;
      const hit = AIRPORT_EXCLUSIONS.some((e) => (e.polygon ? pointInPoly(e.polygon, cx, cz) : Math.hypot(e.x - cx, e.z - cz) <= e.r));
      expect(hit, term.name).toBe(true);
    }
    const roles = new Set(AIRPORT_DATA.SFO.terminals.map((x) => x.role));
    for (const r of ['itb', 'itb-a', 'itb-g', 't1', 't2', 't3']) expect(roles.has(r)).toBe(true);
    expect(AIRPORT_EXCLUSIONS.length).toBeGreaterThanOrEqual(6);
  });
});
