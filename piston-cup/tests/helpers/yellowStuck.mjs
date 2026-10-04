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
const dt = 1 / 60; let t = 0;
for (let i = 0; i < 60 * 100; i++) { physics.step(dt); race.update(dt); t += dt; }
console.log('phase', race.phase, 'phaseTime', race.phaseTime.toFixed(1), 'raceTime', race.raceTime.toFixed(1));
for (const c of race.cars) {
  const v = c.vehicle;
  if (v.speed < 6 || c.wreck || c.out) console.log(c.id, 'out', c.out, c.outReason, 'speed', v.speed.toFixed(1), 'wreck', JSON.stringify(c.wreck), 'stopped', c.stopped.toFixed(1), 's', v.s.toFixed(0), 'n', v.n.toFixed(1), 'frozen', v.frozen, 'inPit', c.inPit, 'flipped', v.flipped);
}
const run = race.standings.filter((c) => !c.out && !c.inPit);
let maxGap = 0; for (let i = 1; i < run.length; i++) maxGap = Math.max(maxGap, run[i - 1].dist - run[i].dist);
console.log('maxGap', maxGap.toFixed(0), 'running', run.length);
