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
const evs = []; const race = new RaceManager({ onEvent: (tp, pl) => evs.push([tp, pl && pl.car ? pl.car.id : '', race ? race.raceTime : 0]), track, physics, roster: ROSTER, playerId: 'lightning-mcqueen', options: { laps: 100, cautions: process.argv[4] !== 'off', pits: false, opponents: N - 1, start: 'rolling' },
  createVehicle: (r) => { const v = new Vehicle(buildSpec(r.perf, r.archetype), track); physics.add(v); return v; } });
const pc = race.player; pc.driver = new Driver({ racer: pc.racer, vehicle: pc.vehicle, track, line: race.line, est: pc.vehicle, difficulty: 'pro', seed: 3 });
race.begin();
const dt = 1 / 60; let t = 0; const t0 = performance.now();
const bad = (v) => !Number.isFinite(v.position.x + v.position.y + v.position.z + v.speed + v.rpm);
for (let i = 0; i < 60 * Number(process.argv[3] || 40); i++) {
  physics.step(dt); race.update(dt); t += dt;
  const b = race.cars.find((c) => bad(c.vehicle));
  if (b) { console.log('NaN at t=', t.toFixed(2), 'car', b.id, 'grid', b.grid, 'phase', race.phase, 's', b.vehicle.s, 'speed', b.vehicle.speed, 'input', JSON.stringify(b.vehicle.input)); break; }
  if (i % 600 === 0) { const stuck = race.cars.filter((c) => c.vehicle.speed < 8 && race.phase === 'green'); if (stuck.length) console.log('   slow cars:', stuck.map((c) => c.id + ' s=' + c.vehicle.s.toFixed(0) + ' n=' + c.vehicle.n.toFixed(1) + ' v=' + c.vehicle.speed.toFixed(1) + ' dmg=' + JSON.stringify(c.vehicle.damage && Object.fromEntries(Object.entries(c.vehicle.damage).map(([k,x])=>[k,+x.toFixed(2)]))) + ' flipped=' + c.vehicle.flipped).join(' | ')); const sp = race.cars.map((c) => c.vehicle.speed); console.log('t', t.toFixed(1), race.phase, 'speed min/max', Math.min(...sp).toFixed(1), Math.max(...sp).toFixed(1), 'leaderDist', race._leader().dist.toFixed(0)); }
}
console.log('events', evs.map((e) => e[0] + (e[1] ? ':' + e[1] : '') + '@' + e[2].toFixed(0)).join(' '));
console.log('wall ms/frame', ((performance.now() - t0) / (t * 60)).toFixed(2), 'for', N, 'cars');
