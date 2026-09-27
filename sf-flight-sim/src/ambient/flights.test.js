import { describe, it, expect } from 'vitest';
import { resolveRunways, runwayFrame } from './airfields.js';
import { RUNWAYS } from '../world/airports/runways.js';
import { buildArrivalTrack, buildDepartureTrack, createFlightTraffic } from './flights.js';
import { createPlayerSnapshot } from './conflict.js';
import { NM, KT } from '../core/geo.js';

const DEG = Math.PI / 180;
const fallback = resolveRunways(null);
const real = resolveRunways(RUNWAYS);

describe('runway resolution', () => {
  it('fallback runway ends match the airport data within a few meters', () => {
    for (const k of ['SFO 28L', 'SFO 28R', 'SFO 1L', 'SFO 1R', 'OAK 30']) {
      const a = fallback.get(k);
      const b = real.get(k);
      expect(b.source).toBe('airports');
      expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeLessThan(5);
      expect(Math.hypot(a.sx - b.sx, a.sz - b.sz)).toBeLessThan(5);
      expect(Math.abs(a.heading - b.heading)).toBeLessThan(0.1);
    }
  });
});

describe('ILS arrivals', () => {
  for (const key of ['SFO 28L', 'SFO 28R', 'OAK 30']) {
    for (const type of ['airliner', 'regional', 'heavy']) {
      it(`${key} ${type}: 3° glide path, gear/flaps, flare, rollout, exit`, () => {
        const r = real.get(key);
        const tr = buildArrivalTrack(r, type, 1, key);
        const o = {};
        const f = {};
        const samples = [];
        for (let tau = 0; tau <= tr.duration; tau += 0.5) {
          tr.sample(tau, o);
          runwayFrame(r, o.x, o.z, f);
          samples.push({ tau, along: f.along, cross: f.cross, h: o.y - r.elevation, v: o.speed, gear: o.gear, flaps: o.flaps, ground: o.ground, fade: o.fade, pitch: o.fpa + o.aoa });
        }
        // glide path between 10 nm and 1 nm: height = TCH + d·tan(gs) (±6 m), on the centreline
        const onGs = samples.filter((s) => s.along < -1 * NM && s.along > -10 * NM);
        expect(onGs.length).toBeGreaterThan(100);
        for (const s of onGs) {
          const expected = r.tch - s.along * Math.tan(r.gs * DEG);
          expect(Math.abs(s.h - expected)).toBeLessThan(6);
          expect(Math.abs(s.cross)).toBeLessThan(1);
        }
        // slope between 6 nm and 2 nm = the published glideslope angle (±0.1°)
        const at = (d) => onGs.reduce((best, s) => (Math.abs(s.along + d) < Math.abs(best.along + d) ? s : best));
        const a = at(6 * NM);
        const b = at(2 * NM);
        const angle = Math.atan2(a.h - b.h, b.along - a.along) / DEG;
        expect(Math.abs(angle - r.gs)).toBeLessThan(0.1);
        // threshold crossing height ≈ TCH
        const thr = samples.reduce((best, s) => (Math.abs(s.along) < Math.abs(best.along) ? s : best));
        expect(Math.abs(thr.h - r.tch)).toBeLessThan(3);
        // configuration: gear down by 5 nm, full flaps by 3.5 nm
        expect(at(5 * NM).gear).toBeGreaterThan(0.99);
        expect(at(3.4 * NM).flaps).toBeGreaterThan(0.99);
        expect(samples[0].gear).toBeLessThan(0.01);
        // approach speed on short final
        const vapp = at(2 * NM).v / KT;
        expect(vapp).toBeGreaterThan(125);
        expect(vapp).toBeLessThan(160);
        // touchdown in the touchdown zone, nose-up flare
        const td = samples.find((s) => s.ground > 0.5);
        expect(td.along).toBeGreaterThan(250);
        expect(td.along).toBeLessThan(700);
        expect(td.pitch).toBeGreaterThan(3);
        // rollout: decelerates to taxi speed before the end of the runway, then exits and fades
        const slow = samples.find((s) => s.ground > 0.5 && s.v < 30 * KT);
        expect(slow.along).toBeLessThan(r.lda - 300);
        const last = samples.at(-1);
        expect(last.fade).toBeLessThan(0.05);
        expect(Math.abs(last.cross)).toBeGreaterThan(80); // off the runway
      });
    }
  }
});

describe('departures', () => {
  for (const key of ['SFO 1R', 'SFO 1L', 'SFO 28R', 'OAK 30']) {
    it(`${key}: line-up, rotation at Vr, lift-off on the runway, gear up, climb`, () => {
      const r = real.get(key);
      const tr = buildDepartureTrack(r, key === 'SFO 28R' ? 'heavy' : 'airliner', 0, key);
      const o = {};
      let liftoff = null;
      let gearUp = null;
      let maxPitch = 0;
      let prevY = -Infinity;
      for (let tau = 0; tau <= tr.duration; tau += 0.25) {
        tr.sample(tau, o);
        const along = (o.x - r.sx) * r.ux + (o.z - r.sz) * r.uz;
        if (!liftoff && o.ground < 0.5) liftoff = { tau, along, v: o.speed };
        if (liftoff && !gearUp && o.gear < 0.01) gearUp = tau;
        maxPitch = Math.max(maxPitch, o.fpa + o.aoa);
        if (liftoff && tau > liftoff.tau + 5) expect(o.y).toBeGreaterThanOrEqual(prevY - 1e-6);
        prevY = o.y;
      }
      expect(liftoff).not.toBeNull();
      expect(liftoff.along).toBeLessThan(r.length - 300);
      expect(liftoff.v).toBeGreaterThan(tr.meta.vr * 0.98);
      expect(gearUp - liftoff.tau).toBeGreaterThan(3);
      expect(gearUp - liftoff.tau).toBeLessThan(15);
      expect(maxPitch).toBeGreaterThan(12);
      expect(maxPitch).toBeLessThan(20);
      // stationary at the line-up point before the roll
      tr.sample(tr.meta.eventTime - 1, o);
      expect(o.speed).toBe(0);
    });
  }
});

describe('scheduler', () => {
  function crossings(seed, hours = 2, player = null) {
    const ft = createFlightTraffic({ runways: real, seed });
    const seen = new Map(); // id -> first time the flight is past the threshold
    const byRunway = { '28L': [], '28R': [] };
    const f = {};
    for (let T = 0; T < hours * 3600; T += 1) {
      ft.update(T, player, 13);
      for (let i = 0; i < ft.count; i++) {
        const a = ft.flights[i];
        if (!(a.runwayId in byRunway) || seen.has(a.id) || (a.phase !== 'landing' && a.phase !== 'final' && a.phase !== 'rollout')) continue;
        const r = real.get(a.runway);
        runwayFrame(r, a.x, a.z, f);
        if (f.along > 0 && f.along < 400 && a.y - r.elevation < 60) {
          seen.set(a.id, T);
          byRunway[a.runwayId].push(T);
        }
      }
    }
    return { ft, byRunway };
  }

  it('arrivals on each SFO runway are spaced ~2.5 min apart, never closer than 90 s', () => {
    const { byRunway } = crossings(1, 2);
    for (const rw of ['28L', '28R']) {
      const t = byRunway[rw];
      expect(t.length).toBeGreaterThan(35); // ≥ 35 of the 48 slots in 2 h (busy daytime)
      const gaps = t.slice(1).map((v, i) => v - t[i]);
      expect(Math.min(...gaps)).toBeGreaterThanOrEqual(90);
      const mean = gaps.reduce((a, b) => a + b, 0) / gaps.length;
      expect(mean).toBeGreaterThan(140);
      expect(mean).toBeLessThan(200);
    }
  });

  it('is deterministic for a seed and differs between seeds', () => {
    const snap = (seed) => {
      const ft = createFlightTraffic({ runways: real, seed });
      const out = [];
      for (const T of [0, 137.5, 1000, 4321]) {
        ft.update(T, null, 15);
        for (let i = 0; i < ft.count; i++) {
          const a = ft.flights[i];
          out.push(`${a.id}:${a.callsign}:${a.x.toFixed(3)}:${a.y.toFixed(3)}:${a.z.toFixed(3)}:${a.heading.toFixed(3)}`);
        }
      }
      return out.join('|');
    };
    expect(snap(7)).toBe(snap(7));
    expect(snap(7)).not.toBe(snap(8));
  });

  it('independent of frame rate: the same time gives the same state', () => {
    const a = createFlightTraffic({ runways: real, seed: 3 });
    const b = createFlightTraffic({ runways: real, seed: 3 });
    for (let T = 0; T <= 600; T += 1 / 60) a.update(T, null, 12);
    for (let T = 0; T <= 600; T += 0.5) b.update(T, null, 12);
    a.update(600.5, null, 12);
    b.update(600.5, null, 12);
    expect(a.count).toBe(b.count);
    for (let i = 0; i < a.count; i++) {
      expect(a.flights[i].id).toBe(b.flights[i].id);
      expect(a.flights[i].x).toBeCloseTo(b.flights[i].x, 6);
      expect(a.flights[i].y).toBeCloseTo(b.flights[i].y, 6);
    }
  });

  it('traffic is thinner at night', () => {
    const count = (hour) => {
      const ft = createFlightTraffic({ runways: real, seed: 5 });
      let sum = 0;
      for (let T = 0; T < 3600; T += 10) sum += ft.update(T, null, hour);
      return sum;
    };
    expect(count(3)).toBeLessThan(count(13) * 0.5);
  });

  it('never lands on the runway the player occupies: skips spawns and goes around', () => {
    const r = real.get('SFO 28L');
    const p = createPlayerSnapshot();
    Object.assign(p, { valid: true, x: r.x + r.ux * 300, y: r.elevation + 1.2, z: r.z + r.uz * 300, vx: 0, vz: 0, agl: 0, heading: r.heading, onGround: true });
    const ft = createFlightTraffic({ runways: real, seed: 1 });
    const f = {};
    let landedOn28L = 0;
    let landedOn28R = 0;
    let departures = 0;
    for (let T = 0; T < 1800; T += 0.5) {
      ft.update(T, p, 13);
      for (let i = 0; i < ft.count; i++) {
        const a = ft.flights[i];
        if (a.onGround && a.phase === 'rollout') {
          if (a.runwayId === '28L') landedOn28L++;
          if (a.runwayId === '28R') landedOn28R++;
        }
        if (a.phase === 'takeoff' && (a.runwayId === '1L' || a.runwayId === '1R')) departures++;
        // nothing on the ground within 150 m of the player
        if (a.onGround) {
          runwayFrame(r, a.x, a.z, f);
          expect(Math.hypot(a.x - p.x, a.z - p.z)).toBeGreaterThan(150);
        }
      }
    }
    expect(landedOn28L).toBe(0);
    expect(landedOn28R).toBeGreaterThan(0);
    expect(departures).toBeGreaterThan(0);
    expect(ft.stats.goArounds + ft.stats.skipped).toBeGreaterThan(0);
  });

  it('a player on the 28R final only affects 28R — 28L arrivals keep landing next to them', () => {
    const r = real.get('SFO 28R');
    const p = createPlayerSnapshot();
    const d = 4 * NM;
    Object.assign(p, { valid: true, x: r.x - r.ux * d, y: 400, z: r.z - r.uz * d, vx: r.ux * 75, vz: r.uz * 75, agl: 400, heading: r.heading, onGround: false });
    const ft = createFlightTraffic({ runways: real, seed: 1 });
    let on28L = 0;
    let on28R = 0;
    for (let T = 0; T < 900; T += 1) {
      ft.update(T, p, 13);
      for (let i = 0; i < ft.count; i++) {
        const a = ft.flights[i];
        if (a.phase === 'rollout' && a.runwayId === '28L') on28L++;
        if (a.phase === 'rollout' && a.runwayId === '28R') on28R++;
      }
    }
    expect(on28L).toBeGreaterThan(0);
    expect(on28R).toBe(0);
  });

  it('departures hold (and eventually give up) while the player sits on their runway', () => {
    const r = real.get('SFO 1R');
    const p = createPlayerSnapshot();
    Object.assign(p, { valid: true, x: r.sx + r.ux * 900, y: 5, z: r.sz + r.uz * 900, vx: 0, vz: 0, agl: 0, heading: r.heading, onGround: true });
    const ft = createFlightTraffic({ runways: real, seed: 2 });
    let rolling = 0;
    for (let T = 0; T < 1200; T += 0.5) {
      ft.update(T, p, 13);
      for (let i = 0; i < ft.count; i++) {
        const a = ft.flights[i];
        if (a.runwayId === '1R' && a.phase === 'takeoff' && a.speed > 5) rolling++;
      }
    }
    expect(rolling).toBe(0);
  });
});
