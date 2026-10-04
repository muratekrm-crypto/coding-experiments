// Run N random-qualifying full-field races headlessly and print incident statistics.  node tests/helpers/fieldStats.mjs [runs] [seconds]
import { Track } from '../../src/track/Track.js';
import { LAIS } from '../../src/data/trackdef.js';
import { ROSTER } from '../../src/data/roster.js';
import { buildSpec } from '../../src/physics/spec.js';
import { Vehicle } from '../../src/physics/Vehicle.js';
import { PhysicsWorld } from '../../src/physics/PhysicsWorld.js';
import { RaceManager } from '../../src/race/RaceManager.js';
import { Driver } from '../../src/ai/Driver.js';
const runs = Number(process.argv[2] || 3), secs = Number(process.argv[3] || 300);
const track = new Track(LAIS);
let tot = { retired: 0, cautions: 0, nan: 0 };
for (let r = 0; r < runs; r++) {
  const physics = new PhysicsWorld(track); const evs = [];
  const race = new RaceManager({ track, physics, roster: ROSTER, playerId: 'lightning-mcqueen', options: { laps: 200, cautions: true, pits: false, opponents: 35, start: 'rolling' },
    createVehicle: (rr) => { const v = new Vehicle(buildSpec(rr.perf, rr.archetype), track); physics.add(v); return v; }, onEvent: (t, p) => evs.push(t) });
  const pc = race.player; pc.driver = new Driver({ racer: pc.racer, vehicle: pc.vehicle, track, line: race.line, est: pc.vehicle, difficulty: 'pro', seed: 3 });
  race.begin(); const dt = 1 / 60; let nan = 0; const t0 = performance.now();
  for (let i = 0; i < 60 * secs; i++) { physics.step(dt); race.update(dt); if (i % 60 === 0) for (const c of race.cars) if (!c.out && !Number.isFinite(c.vehicle.speed + c.vehicle.position.x)) nan++; }
  const retired = evs.filter((e) => e === 'retire').length, cautions = evs.filter((e) => e === 'caution').length;
  const lead = race._leader();
  console.log(`run ${r}: retired ${retired}, cautions ${cautions}, nan-cars ${nan}, leader laps ${lead.lapsCompleted}, phase ${race.phase}, ${((performance.now() - t0) / (secs * 60)).toFixed(2)} ms/frame`);
  tot.retired += retired; tot.cautions += cautions; tot.nan += nan;
}
console.log('TOTAL per run: retired', (tot.retired / runs).toFixed(1), 'cautions', (tot.cautions / runs).toFixed(1), 'nan', tot.nan);
