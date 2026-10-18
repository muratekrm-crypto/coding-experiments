import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  MISSIONS,
  getMission,
  scoreLanding,
  scoreRings,
  parTime,
  ringCrossing,
  landingMetrics,
  touchdownGrade,
  missionSpeed,
  resolveGoldenGate,
  gateFromGGRef,
  normalizeGate,
  GOLDEN_GATE_FALLBACK,
  FALLBACK_28L,
} from './missions.js';
import { AIRCRAFT } from '../flight/aircraft-configs.js';
import { getRunway } from '../world/airports/runways.js';
import { GG_REF } from '../world/landmarks/refData.js';
import { loadLandcover } from '../data/landcover.js';
import { loadBuildings } from '../data/buildings.js';
import { dirFromHeading } from '../core/geo.js';
import { EventBus } from '../core/bus.js';
import { createMissionRunner } from './mission-runner.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '../../public/data');

describe('scoring', () => {
  it('perfect landing = 1000 points, 3 stars', () => {
    const r = scoreLanding({ fpm: 150, centrelineM: 0.5, aimErrorM: 20, iasKt: 141, vrefKt: 141 });
    expect(r.score).toBe(1000);
    expect(r.stars).toBe(3);
    expect(r.parts).toEqual({ rate: 250, centre: 250, aim: 250, speed: 250 });
  });

  it('each criterion degrades linearly to zero', () => {
    const base = { fpm: 150, centrelineM: 0, aimErrorM: 0, iasKt: 141, vrefKt: 141 };
    expect(scoreLanding({ ...base, fpm: 720 }).parts.rate).toBe(0);
    expect(scoreLanding({ ...base, fpm: 480 }).parts.rate).toBe(125);
    expect(scoreLanding({ ...base, fpm: 30 }).parts.rate).toBeLessThan(250); // flat touchdowns float
    expect(scoreLanding({ ...base, centrelineM: -13 }).parts.centre).toBe(125);
    expect(scoreLanding({ ...base, centrelineM: 30 }).parts.centre).toBe(0);
    expect(scoreLanding({ ...base, aimErrorM: 700 }).parts.aim).toBe(0);
    expect(scoreLanding({ ...base, aimErrorM: -355 }).parts.aim).toBe(125);
    expect(scoreLanding({ ...base, iasKt: 141 + 17.5 }).parts.speed).toBe(125);
    expect(scoreLanding({ ...base, iasKt: 100 }).parts.speed).toBe(0);
  });

  it('off the runway or crashed scores zero stars', () => {
    expect(scoreLanding({ fpm: 150, centrelineM: 0, aimErrorM: 0, iasKt: 141, vrefKt: 141, onRunway: false })).toMatchObject({ score: 0, stars: 0 });
    expect(scoreLanding({ fpm: 150, centrelineM: 0, aimErrorM: 0, iasKt: 141, vrefKt: 141, crashed: true }).stars).toBe(0);
  });

  it('star thresholds 850 / 650', () => {
    const s = (fpm) => scoreLanding({ fpm, centrelineM: 0, aimErrorM: 0, iasKt: 141, vrefKt: 141 }).stars;
    expect(s(240)).toBe(3);
    expect(s(500)).toBe(3); // 1000 - 115 = 885
    expect(s(600)).toBe(2);
    expect(scoreLanding({ fpm: 720, centrelineM: 24, aimErrorM: 0, iasKt: 141, vrefKt: 141 }).stars).toBe(1);
  });

  it('ring course score: rings + time bonus, stars', () => {
    expect(scoreRings({ hit: 5, total: 5, time: 60, par: 70 })).toEqual({ score: 1000, stars: 3 });
    const late = scoreRings({ hit: 5, total: 5, time: 105, par: 70 });
    expect(late.score).toBe(850);
    expect(late.stars).toBe(2);
    const miss = scoreRings({ hit: 4, total: 5, time: 70, par: 70 });
    expect(miss.score).toBe(800);
    expect(miss.stars).toBe(2);
    expect(scoreRings({ hit: 2, total: 5, time: 300, par: 70 }).stars).toBe(1);
    expect(scoreRings({ hit: 0, total: 5, time: 60, par: 70 })).toEqual({ score: 0, stars: 0 });
  });

  it('touchdown grades', () => {
    expect(touchdownGrade(60)).toBe('butter');
    expect(touchdownGrade(150)).toBe('smooth');
    expect(touchdownGrade(300)).toBe('firm');
    expect(touchdownGrade(500)).toBe('hard');
    expect(touchdownGrade(900)).toBe('veryHard');
  });

  it('landing metrics on SFO 28L', () => {
    const rw = getRunway('28L', 'SFO');
    const x = rw.threshold.x + rw.dir.x * 305 + -rw.dir.z * 2;
    const z = rw.threshold.z + rw.dir.z * 305 + rw.dir.x * 2;
    const m = landingMetrics(rw, x, z);
    expect(m.onRunway).toBe(true);
    expect(m.past).toBeCloseTo(305, 0);
    expect(m.aimErrorM).toBeCloseTo(0, 0);
    expect(m.centrelineM).toBeCloseTo(2, 1);
    // on 28R instead (parallel runway, ~230 m north): not on 28L
    const r = getRunway('28R', 'SFO');
    expect(landingMetrics(rw, r.threshold.x + r.dir.x * 400, r.threshold.z + r.dir.z * 400).onRunway).toBe(false);
    // the fallback 28L agrees with the published runway within a few metres
    expect(Math.hypot(FALLBACK_28L.threshold.x - rw.threshold.x, FALLBACK_28L.threshold.z - rw.threshold.z)).toBeLessThan(150);
  });
});

describe('ring crossing', () => {
  const ring = { x: 0, y: 50, z: 0, radius: 20, heading: 90 };
  it('detects a pass through the ring in the travel direction', () => {
    expect(ringCrossing(ring, { x: -5, y: 50, z: 3 }, { x: 5, y: 52, z: 3 })).toMatchObject({ hit: true });
    expect(ringCrossing(ring, { x: -5, y: 50, z: 30 }, { x: 5, y: 50, z: 30 })).toMatchObject({ hit: false });
    // wrong direction / no crossing
    expect(ringCrossing(ring, { x: 5, y: 50, z: 0 }, { x: -5, y: 50, z: 0 })).toBeNull();
    expect(ringCrossing(ring, { x: -50, y: 50, z: 0 }, { x: -10, y: 50, z: 0 })).toBeNull();
    // tolerance
    expect(ringCrossing(ring, { x: -5, y: 72, z: 0 }, { x: 5, y: 72, z: 0 }, 3).hit).toBe(true);
  });
  it('fast jets (4 m per frame) cannot tunnel through', () => {
    let hits = 0;
    let p = { x: -200, y: 50, z: 0 };
    for (let i = 0; i < 100; i++) {
      const n = { x: p.x + 4.2, y: 50, z: 0 };
      if (ringCrossing(ring, p, n)?.hit) hits++;
      p = n;
    }
    expect(hits).toBe(1);
  });
});

describe('Golden Gate gate', () => {
  it('uses the landmarks refData (towers) and matches the contract fallback', () => {
    const g = gateFromGGRef(GG_REF);
    expect(Math.hypot(g.x - GOLDEN_GATE_FALLBACK.x, g.z - GOLDEN_GATE_FALLBACK.z)).toBeLessThan(40);
    const r = resolveGoldenGate({ refData: { GG_REF } });
    expect(r.clearance).toBe(67);
    expect(r.passage).toBeGreaterThan(80);
    expect(r.passage).toBeLessThan(90);
    // nothing available -> contract fallback
    const fb = resolveGoldenGate({});
    expect(fb.x).toBe(GOLDEN_GATE_FALLBACK.x);
    expect(fb.z).toBe(GOLDEN_GATE_FALLBACK.z);
  });
  it('measures the deck underside with world.collide (probe) without under-reading it', () => {
    const deck = 67;
    const world = { collide: (x, y, z, r) => (Math.hypot(x - GOLDEN_GATE_FALLBACK.x, z - GOLDEN_GATE_FALLBACK.z) < 800 && y + r >= deck ? { name: 'deck' } : null), heightAt: () => -50 };
    const c = getMission('golden-gate').build({ world, refData: { GG_REF }, config: AIRCRAFT.b737 });
    const gate = c.rings.find((r) => r.label === 'gate');
    expect(gate.y).toBeGreaterThanOrEqual(29);
    expect(gate.y + gate.radius).toBeLessThan(deck - 8);
  });

  it('accepts several flyUnder shapes from the landmarks list', () => {
    const lm = { list: [{ id: 'golden-gate', name: { en: 'Golden Gate Bridge' }, x: -8790, z: -22030, flyUnder: { center: { x: -8780, z: -22020 }, clearanceM: 66, a: { x: -8610, z: -20732 }, b: { x: -8986, z: -23421 } } }] };
    const g = resolveGoldenGate({ landmarks: lm });
    expect(g.x).toBe(-8780);
    expect(g.clearance).toBe(66);
    expect(g.passage).toBeGreaterThan(80);
    expect(normalizeGate({ x: 1, z: 2, deckY: 70, passageHeading: 85 }).passage).toBe(85);
    expect(normalizeGate(null)).toBeNull();
    // arrays of gates on the landmark
    lm.list[0].flyUnder = [{ x: -8785, z: -22025, clearance: 67, axisDeg: 352 }];
    expect(resolveGoldenGate({ landmarks: lm }).x).toBe(-8785);
  });
});

// ---------------------------------------------------------------------------------------------
// Course safety against the REAL data (public/data): water under low rings, buildings clear.
describe('mission courses on real data', () => {
  let lc;
  let world;
  let buildings;
  beforeAll(async () => {
    lc = await loadLandcover(readFileSync(join(root, 'landcover.png')));
    const b = loadBuildings(readFileSync(join(root, 'buildings.bin')));
    // obstacle grid of building bounding circles (≥ 25 m tall)
    const cells = new Map();
    const C = 250;
    const list = [];
    for (let i = 0; i < b.count; i++) {
      if (b.height[i] < 25) continue;
      let r = 0;
      for (let k = 0; k < b.length[i]; k++) r = Math.max(r, Math.hypot(b.xs[b.start[i] + k] - b.cx[i], b.zs[b.start[i] + k] - b.cz[i]));
      const o = { x: b.cx[i], z: b.cz[i], r, h: b.height[i], name: b.names.get(i) ?? 'building' };
      list.push(o);
      const cx = Math.floor(o.x / C);
      const cz = Math.floor(o.z / C);
      const key = `${cx},${cz}`;
      if (!cells.has(key)) cells.set(key, []);
      cells.get(key).push(o);
    }
    buildings = list;
    const collide = (x, y, z, rad) => {
      const cx = Math.floor(x / C);
      const cz = Math.floor(z / C);
      for (let i = -2; i <= 2; i++)
        for (let j = -2; j <= 2; j++) {
          const cell = cells.get(`${cx + i},${cz + j}`);
          if (!cell) continue;
          for (const o of cell) if (y - rad < o.h && Math.hypot(x - o.x, z - o.z) < o.r + rad) return { name: o.name };
        }
      return null;
    };
    world = { collide, heightAt: () => 0 };
  }, 60000);

  const configs = ['c172', 'b737', 'fa18'].map((id) => AIRCRAFT[id]);
  const water = (x, z) => lc.sample(x, z).water;

  it('every course builds for every aircraft with sane rings and spawn', () => {
    for (const cfg of configs) {
      for (const m of MISSIONS) {
        const c = m.build({ world, landmarks: null, refData: { GG_REF }, config: cfg, runway: (id, ap) => getRunway(id, ap) });
        expect(c.spawn, m.id).toBeTruthy();
        expect(c.rings.length, m.id).toBe(m.ringCount);
        for (const r of c.rings) {
          expect(Number.isFinite(r.x) && Number.isFinite(r.y) && Number.isFinite(r.z) && Number.isFinite(r.heading), m.id).toBe(true);
          expect(r.radius, m.id).toBeGreaterThanOrEqual(13);
          expect(r.y - r.radius, `${m.id} ring above the water`).toBeGreaterThan(2);
        }
        if (c.rings.length) expect(parTime(c.spawn, c.rings, missionSpeed(cfg)), m.id).toBeGreaterThan(20);
      }
    }
  });

  it('low rings and the spawns of low courses are over open water', () => {
    for (const m of MISSIONS.filter((x) => x.id !== 'downtown' && x.id !== 'landing-28l')) {
      for (const cfg of configs) {
        const c = m.build({ world, refData: { GG_REF }, config: cfg });
        for (const r of c.rings) if (r.y < 160) expect(water(r.x, r.z), `${m.id}/${cfg.id} ring at ${Math.round(r.x)},${Math.round(r.z)}`).toBeGreaterThan(0.5);
        expect(water(c.spawn.x, c.spawn.z), `${m.id} spawn`).toBeGreaterThan(0.5);
        // straight legs between consecutive low rings stay over water (sampled every 50 m)
        for (let i = 1; i < c.rings.length; i++) {
          const a = c.rings[i - 1];
          const b = c.rings[i];
          if (Math.max(a.y, b.y) > 140) continue;
          const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 50);
          let wet = 0;
          for (let k = 0; k <= n; k++) wet += water(a.x + ((b.x - a.x) * k) / n, a.z + ((b.z - a.z) * k) / n) > 0.5 ? 1 : 0;
          expect(wet / (n + 1), `${m.id}/${cfg.id} leg ${i}`).toBeGreaterThan(0.9);
        }
      }
    }
  });

  it('downtown slalom keeps safe distances from the towers', () => {
    for (const cfg of configs) {
      const c = getMission('downtown').build({ world, config: cfg });
      const pts = [{ x: c.spawn.x, y: c.spawn.alt, z: c.spawn.z }, ...c.rings];
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1];
        const b = pts[i];
        const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 20);
        for (let k = 0; k <= n; k++) {
          const f = k / n;
          const hit = world.collide(a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f, a.z + (b.z - a.z) * f, 40);
          expect(hit, `${cfg.id} leg ${i} hits ${hit?.name}`).toBeNull();
        }
      }
      for (const r of c.rings) expect(world.collide(r.x, r.y, r.z, r.radius + 20), cfg.id).toBeNull();
    }
    // the course really goes round the named towers (within 1 km)
    const sf = buildings.find((b) => /salesforce tower/i.test(b.name));
    const c = getMission('downtown').build({ world, config: AIRCRAFT.c172 });
    expect(sf).toBeTruthy();
    expect(Math.min(...c.rings.map((r) => Math.hypot(r.x - sf.x, r.z - sf.z)))).toBeLessThan(1000);
  });

  it('Golden Gate course flies under the deck at mid-span, with clearance', () => {
    for (const cfg of configs) {
      const c = getMission('golden-gate').build({ world, refData: { GG_REF }, config: cfg });
      const gate = c.rings.find((r) => r.label === 'gate');
      expect(Math.hypot(gate.x - GOLDEN_GATE_FALLBACK.x, gate.z - GOLDEN_GATE_FALLBACK.z)).toBeLessThan(40);
      expect(gate.y + gate.radius).toBeLessThan(67 - 8); // top of the ring under the deck
      expect(gate.y - gate.radius).toBeGreaterThan(4);
      // ring plane is across the strait (travel roughly east, perpendicular to the ~355° deck)
      const d = dirFromHeading(gate.heading);
      expect(d.x).toBeGreaterThan(0.95);
    }
  });

  it('landing mission spawns on the 28L glide path, gear down', () => {
    const rw = getRunway('28L', 'SFO');
    const c = getMission('landing-28l').build({ config: AIRCRAFT.b737, runway: (id, ap) => getRunway(id, ap) });
    expect(c.landing.key).toBe('SFO:28L');
    expect(c.spawn.gearDown).toBe(true);
    const dist = Math.hypot(c.spawn.x - rw.threshold.x, c.spawn.z - rw.threshold.z);
    const gpH = rw.elevation + rw.ils.tchM + dist * Math.tan((rw.ils.glideslopeDeg * Math.PI) / 180);
    expect(Math.abs(c.spawn.alt - gpH)).toBeLessThan(10);
    expect(Math.abs(((c.spawn.heading - rw.headingTrue + 540) % 360) - 180)).toBeLessThan(1);
  });
});

describe('mission runner events', () => {
  // a fake ui/ctx: no scene (no 3D rings), a respawn that just moves the state
  function harness() {
    const events = [];
    const bus = new EventBus();
    for (const type of ['mission:start', 'mission:complete', 'mission:fail', 'mission:abort']) bus.on(type, (e) => events.push([type, e]));
    const state = { position: { x: 0, y: 300, z: 0 }, onGround: false, crashed: false, verticalSpeed: 0, ias: 70 };
    const ctx = { bus, settings: { aircraftId: 'b737' }, aircraft: { id: 'b737', config: AIRCRAFT.b737, sim: {}, state } };
    const ui = {
      ctx,
      t: (k) => k,
      loc: (v) => (typeof v === 'object' ? v.en : v),
      lang: () => 'en',
      toast() {},
      showResults() {},
      refData: null,
      findRunway: (id, ap) => getRunway(id, ap),
      respawnAt(sp) {
        state.position.x = sp.x;
        state.position.y = sp.alt ?? sp.y ?? 300;
        state.position.z = sp.z;
      },
    };
    return { runner: createMissionRunner(ui), events, state, ui };
  }

  it('a timeout or flying away is a mission:fail {id, reason}, never a mission:complete', () => {
    const { runner, events, state } = harness();
    expect(runner.start('landing-28l')).toBe(true);
    for (let i = 0; i < 700 && runner.active; i++) runner.update(1);
    const types = events.map(([t]) => t);
    expect(types).toContain('mission:fail');
    expect(types).not.toContain('mission:complete');
    const fail = events.find(([t]) => t === 'mission:fail')[1];
    expect(fail.id).toBe('landing-28l');
    expect(fail.reason).toBe('results.timeout');
    // flying 25 NM (east) away from the airport
    events.length = 0;
    runner.start('landing-28l');
    runner.update(0.1);
    state.position.x += 25 * 1852;
    runner.update(0.1);
    expect(events.filter(([t]) => t === 'mission:fail').map(([, e]) => e.reason)).toEqual(['results.tooFar']);
  });

  it('mission toasts are keyed: a restart replaces the start toast and an abort removes it', () => {
    const { runner, ui } = harness();
    const shown = [];
    const dismissed = [];
    ui.toast = (text, opts) => shown.push({ text, key: opts?.key });
    ui.dismissToast = (key) => dismissed.push(key);
    runner.start('golden-gate');
    runner.start('golden-gate'); // Backspace / "restart mission" within the toast's 4 s
    runner.start('landing-28l');
    expect(shown.length).toBe(3);
    expect(shown.every((s) => s.key === 'mission')).toBe(true);
    runner.abort();
    expect(dismissed).toContain('mission');
    expect(dismissed).toContain('ring');
  });

  it('a crash during a mission is a mission:fail with reason "crash"', () => {
    const { runner, events } = harness();
    runner.start('landing-28l');
    runner.onCrash();
    expect(events.at(-1)).toEqual(['mission:fail', { id: 'landing-28l', reason: 'crash' }]);
    expect(runner.lastFailed).toBe('landing-28l');
  });
});
