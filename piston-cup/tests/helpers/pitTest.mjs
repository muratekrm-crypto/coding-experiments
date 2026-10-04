import { Track } from '../../src/track/Track.js';
import { LAIS } from '../../src/data/trackdef.js';
import { ROSTER } from '../../src/data/roster.js';
import { buildSpec } from '../../src/physics/spec.js';
import { Vehicle } from '../../src/physics/Vehicle.js';
import { PhysicsWorld } from '../../src/physics/PhysicsWorld.js';
import { RaceManager } from '../../src/race/RaceManager.js';
import { Driver } from '../../src/ai/Driver.js';
const track = new Track(LAIS); const physics = new PhysicsWorld(track); const evs = [];
const race = new RaceManager({ track, physics, roster: ROSTER, playerId: 'lightning-mcqueen', options: { laps: 60, cautions: false, pits: true, opponents: 7, start: 'rolling' },
  createVehicle: (r) => { const v = new Vehicle(buildSpec(r.perf, r.archetype), track); v.options = Object.assign(v.options || {}, { fuelScale: 5, tireWearScale: 5 }); physics.add(v); return v; },
  onEvent: (t, p) => evs.push([t, p && p.car ? p.car.id : '', race.raceTime]) });
const pc = race.player; pc.driver = new Driver({ racer: pc.racer, vehicle: pc.vehicle, track, line: race.line, est: pc.vehicle, difficulty: 'pro', seed: 3 });
race.begin();
const dt = 1 / 60; const secs = Number(process.argv[2] || 240);
for (let i = 0; i < 60 * secs; i++) { physics.step(dt); race.update(dt); }
const pits = evs.filter((e) => e[0] === 'pit-start').length, ends = evs.filter((e) => e[0] === 'pit-end').length;
console.log('pit-start', pits, 'pit-end', ends, 'events:', evs.filter((e) => /pit|crash|caution/.test(e[0])).map((e) => e[0] + ':' + e[1] + '@' + e[2].toFixed(0)).join(' '));
for (const c of race.cars) console.log(c.id.padEnd(20), 'fuel', c.vehicle.fuel.toFixed(1), '/', c.vehicle.spec.fuelCapacity, 'wear', (c.vehicle.tireWear ?? 0).toFixed(2), 'inPit', c.inPit, 'plan', c.pitPlan ? c.pitPlan.phase : '-', 'laps', c.lapsCompleted, 'out', c.out);
