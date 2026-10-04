import { Track } from '../../src/track/Track.js';
import { LAIS } from '../../src/data/trackdef.js';
import { ROSTER } from '../../src/data/roster.js';
import { buildSpec } from '../../src/physics/spec.js';
import { Vehicle } from '../../src/physics/Vehicle.js';
import { PhysicsWorld } from '../../src/physics/PhysicsWorld.js';
import { RaceManager } from '../../src/race/RaceManager.js';
import { PitPlan } from '../../src/race/Pit.js';
const track = new Track(LAIS); const physics = new PhysicsWorld(track);
const race = new RaceManager({ track, physics, roster: ROSTER, playerId: 'the-king', options: { laps: 60, cautions: false, pits: true, opponents: 0, preset: 'field', start: 'rolling' },
  createVehicle: (r) => { const v = new Vehicle(buildSpec(r.perf, r.archetype), track); physics.add(v); return v; } });
const { Driver } = await import('../../src/ai/Driver.js');
const c = race.player; c.driver = new Driver({ racer: c.racer, vehicle: c.vehicle, track, line: race.line, est: c.vehicle, difficulty: 'pro', seed: 3 });
race.begin();
const dt = 1 / 60; let t = 0; let planned = false;
for (let i = 0; i < 60 * 150; i++) {
  physics.step(dt); race.update(dt); t += dt;
  if (!planned && race.phase === 'green' && t > 25) { c.pitPlan = new PitPlan(track, track.pit.boxes[5], c.driver); c.driver.pit = c.pitPlan; planned = true; console.log('pit plan created at t', t.toFixed(1), 'stall s', track.pit.boxes[5].s.toFixed(0), 'stopN', c.pitPlan.stopN.toFixed(1)); }
  if (c.pitPlan && i % 30 === 0) { const v = c.vehicle; console.log(`t=${t.toFixed(1)} phase=${c.pitPlan.phase} rel=${track.deltaS(0, v.s).toFixed(0)} n=${v.n.toFixed(1)} v=${v.speed.toFixed(1)} vT=${c.driver.targetSpeed.toFixed(1)} stopDist=${c.pitPlan.stopDist(v.s).toFixed(1)} thr=${v.input.throttle.toFixed(2)} brk=${v.input.brake.toFixed(2)} inPit=${c.inPit} nSm=${c.driver.nSmooth.toFixed(1)} tgtN=${c.pitPlan.targetN(v.s, v).toFixed(1)} steer=${v.input.steer.toFixed(2)} slip=${v.slipAngle.toFixed(2)}`); }
  if (c.pitPlan && c.pitPlan.done) { console.log('plan done'); break; }
}
