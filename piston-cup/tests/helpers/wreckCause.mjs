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
const dt = 1 / 60; let t = 0; const hist = new Map(); const reported = new Set(); let shown = 0;
for (let i = 0; i < 60 * 80 && shown < 2; i++) {
  physics.step(dt); race.update(dt); t += dt;
  for (const c of race.cars) {
    const v = c.vehicle; let h = hist.get(c.id); if (!h) hist.set(c.id, (h = []));
    h.push({ t, slip: v.slipAngle, n: v.n, s: v.s, sp: v.speed, drafting: v.drafting, latG: v.latG, imp: v.lastImpact && v.lastImpact.type ? v.lastImpact.t : -1, impType: v.lastImpact && v.lastImpact.type, steer: v.input.steer, thr: v.input.throttle, brk: v.input.brake, esc: v.escActive });
    if (h.length > 240) h.shift();
    const wrecked = Math.abs(v.slipAngle) > 0.7 || v.flipped;
    if (wrecked && !reported.has(c.id) && race.phase === 'green') {
      reported.add(c.id); shown++;
      const tail = h.filter((x, k) => k % 20 === 0).slice(-9);
      console.log(`--- t=${t.toFixed(2)} ${c.id} lost it (slip ${v.slipAngle.toFixed(2)} flipped=${v.flipped}); last impact:`, v.lastImpact && v.lastImpact.type, v.lastImpact && v.lastImpact.t && (t - v.lastImpact.t).toFixed(2) + 's ago', 'drafting', v.drafting.toFixed(2));
      for (const x of tail) console.log(`   t=${x.t.toFixed(2)} s=${x.s.toFixed(0)} n=${x.n.toFixed(1)} v=${x.sp.toFixed(1)} slip=${x.slip.toFixed(3)} latG=${x.latG.toFixed(2)} steer=${x.steer.toFixed(2)} thr=${x.thr.toFixed(2)} brk=${x.brk.toFixed(2)} draft=${x.drafting.toFixed(2)} imp=${x.impType || '-'}@${x.imp.toFixed(2)} esc=${x.esc}`);
    }
  }
}
