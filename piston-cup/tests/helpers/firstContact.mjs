import { Track } from '../../src/track/Track.js';
import { LAIS } from '../../src/data/trackdef.js';
import { ROSTER } from '../../src/data/roster.js';
import { buildSpec } from '../../src/physics/spec.js';
import { Vehicle } from '../../src/physics/Vehicle.js';
import { PhysicsWorld } from '../../src/physics/PhysicsWorld.js';
import { RaceManager } from '../../src/race/RaceManager.js';
import { Driver } from '../../src/ai/Driver.js';
const track = new Track(LAIS); const physics = new PhysicsWorld(track);
const N = Number(process.argv[2] || 36);
const race = new RaceManager({ track, physics, roster: ROSTER, playerId: 'lightning-mcqueen', options: { laps: 100, cautions: false, pits: false, opponents: N - 1, start: 'rolling' },
  createVehicle: (r) => { const v = new Vehicle(buildSpec(r.perf, r.archetype), track); physics.add(v); return v; } });
const pc = race.player; pc.driver = new Driver({ racer: pc.racer, vehicle: pc.vehicle, track, line: race.line, est: pc.vehicle, difficulty: 'pro', seed: 3 });
race.begin();
const dt = 1 / 60; let t = 0; let greenAt = null; const seen = new Set(); let shown = 0;
for (let i = 0; i < 60 * 45 && shown < 8; i++) {
  physics.step(dt); race.update(dt); t += dt;
  if (race.phase === 'green' && greenAt === null) { greenAt = t; console.log('GREEN at', t.toFixed(2)); }
  for (const c of race.cars) {
    const li = c.vehicle.lastImpact;
    if (li && li.type && li.t !== undefined && !seen.has(c.id + li.t) && shown < 8) {
      seen.add(c.id + li.t); shown++;
      const v = c.vehicle;
      console.log(`t=${t.toFixed(2)} ${li.type} impact speed=${(li.speed || 0).toFixed(1)} car=${c.id} s=${v.s.toFixed(0)} n=${v.n.toFixed(1)} v=${v.speed.toFixed(1)} state=${c.driver && c.driver.state} steer=${v.input.steer.toFixed(2)} thr=${v.input.throttle.toFixed(2)} brk=${v.input.brake.toFixed(2)} vT=${c.driver && c.driver.targetSpeed.toFixed(1)} lane=${c.driver && c.driver.lane.toFixed(1)} aheadGap=${c.driver && c.driver.debug.aheadGap.toFixed(1)}`);
    }
  }
}
