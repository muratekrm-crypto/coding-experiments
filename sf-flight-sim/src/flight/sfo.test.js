// Flight model against the REAL airport geometry (airport agent's public exports: RUNWAYS, SPAWNS,
// createAirportSurface + the SFO/OAK pavement data) on the shared World. The terrain is a flat stub
// just below the pavement, so this checks runway alignment, surfaces, spawns and the scripted
// approach without needing the browser. Skips cleanly if the airport modules are not there.
import { describe, it, expect, vi, afterEach } from 'vitest';

// physics-heavy scenarios: generous timeouts (the CPU is shared with other jobs)
vi.setConfig({ testTimeout: 60000 });
// these scenarios are long synchronous loops: hand the event loop back to Vitest between tests
// (on a loaded CPU its worker RPC times out when a whole file runs without a macrotask break)
afterEach(() => new Promise((resolve) => setTimeout(resolve, 0)));
import { World } from '../core/world.js';
import { AIRCRAFT, createFlightSim } from './index.js';
import { createRecordingBus } from './testing/mock-world.js';
import { neutralControls, KT, DEG, clamp } from './testing/harness.js';

let airports = null;
try {
  const [runways, spawns, surfaces, sfo, oak] = await Promise.all([
    import('../world/airports/runways.js'),
    import('../world/airports/spawns.js'),
    import('../world/airports/surfaces.js'),
    import('../world/airports/data/sfo.js'),
    import('../world/airports/data/oak.js'),
  ]);
  airports = { ...runways, ...spawns, ...surfaces, SFO: sfo.SFO, OAK: oak.OAK };
} catch (err) {
  console.warn('[sfo.test] airport modules unavailable, skipping:', err.message);
}

function makeWorld() {
  const world = new World();
  // flat land 0.1 m below the airfields, open water elsewhere (the Bay)
  const fields = [airports.SFO, airports.OAK];
  world.terrain = {
    getHeight(x, z) {
      for (const f of fields) {
        const b = f.bounds;
        if (x > b.minX - 300 && x < b.maxX + 300 && z > b.minZ - 300 && z < b.maxZ + 300) return f.elevation - 0.1;
      }
      return -5;
    },
    isWater(x, z) {
      return this.getHeight(x, z) < 0;
    },
    bounds: { minX: -30000, maxX: 30000, minZ: -30000, maxZ: 30000 },
  };
  for (const f of fields) world.addSurface(airports.createAirportSurface(f, airports.RUNWAYS.filter((r) => r.airport === f.id)));
  return world;
}

function make(id, wind) {
  const world = makeWorld();
  const bus = createRecordingBus();
  const settings = { flightAssist: true, wind };
  const sim = createFlightSim({ config: AIRCRAFT[id], world, bus, settings });
  return { sim, state: sim.state, world, bus, settings, cfg: AIRCRAFT[id] };
}

const IDS = ['c172', 'b737', 'fa18'];
const d = airports ? describe : describe.skip;

d('real airports', () => {
  for (const spawnId of ['sfo-28r', 'sfo-01r', 'oak-30']) {
    for (const id of IDS) {
      it(`${spawnId} ${id}: throttle + pitch take-off stays within ±15 m in an 8 kt crosswind`, () => {
        const spawn = airports.getSpawn(spawnId);
        const rw = airports.getRunway(spawn.runway, spawn.airport);
        let worst = 0;
        for (const side of [90, -90]) {
          const h = make(id, { speedKt: 8, fromDeg: (rw.headingTrue + side + 360) % 360 });
          h.sim.reset(spawn);
          const st = h.state;
          expect(st.groundType).toBe('runway');
          const c = neutralControls({ throttle: 1, flapsDetent: st.flapsDetent });
          const x0 = st.position.x;
          const z0 = st.position.z;
          const rx = -rw.dir.z;
          const rz = rw.dir.x;
          const target = id === 'c172' ? 8 : 12;
          let liftoff = false;
          for (let t = 0; t < 120; t += 1 / 60) {
            if (st.ias > h.cfg.vSpeeds.vr * KT) c.pitch = clamp((target - st.pitch) * 0.1 - st.angularVelocity.x * 0.4, -1, 1);
            if (st.onGround || st.altitudeAGL < 5) worst = Math.max(worst, Math.abs((st.position.x - x0) * rx + (st.position.z - z0) * rz));
            if (!st.onGround) liftoff = true;
            h.sim.update(1 / 60, c);
            if (st.crashed || st.altitudeAGL > 100) break;
          }
          expect(st.crashed).toBe(false);
          expect(liftoff).toBe(true);
        }
        expect(worst).toBeLessThan(15);
      });
    }
  }

  for (const id of IDS) {
    it(`final-28r ${id}: scripted ILS approach lands on 28R and stops on the centreline`, () => {
      const h = make(id, { speedKt: 8, fromDeg: 280 });
      const spawn = airports.getSpawn('final-28r');
      h.sim.reset(spawn);
      const st = h.state;
      const rw = airports.getRunway('28R', 'SFO');
      const hdg = rw.headingTrue;
      const fx = rw.dir.x;
      const fz = rw.dir.z;
      const rx = -fz;
      const rz = fx;
      const aim = { x: rw.threshold.x + fx * 300, z: rw.threshold.z + fz * 300 };
      const vapp = (h.cfg.vSpeeds.vref + 5) * KT;
      const c = neutralControls({ throttle: st.throttle, flapsDetent: h.cfg.flapDetents.length - 1, gearDown: true });
      let td = null;
      h.bus.on('aircraft:touchdown', (e) => (td ??= e));
      const wrap = (a) => ((((a + 180) % 360) + 360) % 360) - 180;
      let maxOff = 0;
      let stopped = false;
      for (let t = 0; t < 400; t += 1 / 60) {
        const dx = st.position.x - aim.x;
        const dz = st.position.z - aim.z;
        const along = -(dx * fx + dz * fz);
        const cross = dx * rx + dz * rz;
        const gsAlt = rw.elevation + Math.max(along, 0) * Math.tan(3 * DEG) + h.cfg.gearHeight;
        if (st.onGround) {
          c.throttle = 0;
          c.pitch = 0;
          c.roll = 0;
          c.brake = st.groundSpeed > 3 ? 0.7 : 1;
          c.speedbrake = 1;
          maxOff = Math.max(maxOff, Math.abs(cross));
          if (st.groundSpeed < 0.5) {
            stopped = true;
            break;
          }
        } else {
          const agl = st.altitudeAGL;
          const trk = (Math.atan2(st.velocity.x, -st.velocity.z) * 180) / Math.PI;
          const trkCmd = hdg - clamp(cross * 0.35, -25, 25);
          const bankCmd = clamp(wrap(trkCmd - trk) * 2.5, -25, 25);
          c.roll = clamp((bankCmd - st.roll) * 0.06, -1, 1);
          let vsCmd = clamp((gsAlt - st.position.y) * 0.25 - Math.tan(3 * DEG) * st.groundSpeed, -8, 4);
          if (agl < 12) vsCmd = -0.6 - agl * 0.08;
          c.pitch = clamp((vsCmd - st.verticalSpeed) * 0.08 - st.angularVelocity.x * 0.3, -1, 1);
          c.throttle = agl < 8 ? 0 : clamp(c.throttle + (vapp - st.ias) * 0.02 * (1 / 60) * 10, 0.05, 1);
        }
        h.sim.update(1 / 60, c);
        if (st.crashed) break;
      }
      expect(st.crashed).toBe(false);
      expect(td).not.toBeNull();
      expect(td.runway).toMatchObject({ airport: 'SFO', id: '28R' });
      expect(td.verticalSpeed).toBeGreaterThan(-3);
      expect(stopped).toBe(true);
      expect(maxOff).toBeLessThan(10);
      expect(st.groundType).toBe('runway');
    });
  }

  it('every spawn resets cleanly for every aircraft and flies/sits for 10 s', () => {
    for (const spawn of airports.SPAWNS) {
      for (const id of IDS) {
        const h = make(id, { speedKt: 8, fromDeg: 280 });
        h.sim.reset(spawn);
        const st = h.state;
        if (spawn.onGround) {
          expect(st.onGround).toBe(true);
          expect(['runway', 'taxiway', 'apron']).toContain(st.groundType);
        } else {
          expect(st.ias / KT).toBeGreaterThanOrEqual(1.3 * h.cfg.stallSpeeds[st.flapsDetent] - 0.5);
        }
        const c = neutralControls({ throttle: st.throttle, flapsDetent: st.flapsDetent, gearDown: st.gearDown, parkingBrake: st.parkingBrake });
        const y0 = st.position.y;
        for (let i = 0; i < 600; i++) h.sim.update(1 / 60, c);
        expect(st.crashed, `${spawn.id} ${id}: ${st.crashReason}`).toBe(false);
        if (!spawn.onGround) expect(Math.abs(st.position.y - y0)).toBeLessThan(30);
        else expect(st.groundSpeed).toBeLessThan(0.05);
      }
    }
  });
});
