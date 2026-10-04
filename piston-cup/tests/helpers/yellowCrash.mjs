import { Track } from '../../src/track/Track.js';
import { LAIS } from '../../src/data/trackdef.js';
import { ROSTER } from '../../src/data/roster.js';
import { buildSpec } from '../../src/physics/spec.js';
import { Vehicle } from '../../src/physics/Vehicle.js';
import { PhysicsWorld } from '../../src/physics/PhysicsWorld.js';
import { RaceManager } from '../../src/race/RaceManager.js';
import { Driver } from '../../src/ai/Driver.js';
const track = new Track(LAIS); const physics = new PhysicsWorld(track);
const race = new RaceManager({ track, physics, roster: ROSTER, playerId: 'lightning-mcqueen', options: { laps: 100, cautions: true, pits: false, opponents: 35, start: 'rolling' },
  createVehicle: (r) => { const v = new Vehicle(buildSpec(r.perf, r.archetype), track); physics.add(v); return v; } });
const pc = race.player; pc.driver = new Driver({ racer: pc.racer, vehicle: pc.vehicle, track, line: race.line, est: pc.vehicle, difficulty: 'pro', seed: 3 });
race.begin();
const dt = 1 / 60; let t = 0; const seen = new Set(); let shown = 0;
const T0 = Number(process.argv[2] || 36), T1 = Number(process.argv[3] || 60);
for (let i = 0; i < 60 * T1; i++) {
  physics.step(dt); race.update(dt); t += dt;
  if (t < T0) continue;
  for (const c of race.cars) {
    const li = c.vehicle.lastImpact; const v = c.vehicle;
    if (li && li.type && !seen.has(c.id + li.t) && shown < 14) {
      seen.add(c.id + li.t); shown++;
      console.log(`t=${t.toFixed(2)} [${race.phase}] ${li.type} imp=${(li.speed || 0).toFixed(1)} ${c.id} s=${v.s.toFixed(0)} n=${v.n.toFixed(1)} v=${v.speed.toFixed(1)} thr=${v.input.throttle.toFixed(2)} brk=${v.input.brake.toFixed(2)} vT=${c.driver.targetSpeed.toFixed(1)} aheadGap=${c.driver.debug.aheadGap.toFixed(1)} state=${c.driver.state} slip=${v.slipAngle.toFixed(2)} dmg=${Math.max(...Object.values(v.damage)).toFixed(2)}`);
    }
  }
}
