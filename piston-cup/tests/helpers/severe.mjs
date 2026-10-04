import { Track } from '../../src/track/Track.js';
import { LAIS } from '../../src/data/trackdef.js';
import { ROSTER } from '../../src/data/roster.js';
import { buildSpec } from '../../src/physics/spec.js';
import { Vehicle } from '../../src/physics/Vehicle.js';
import { PhysicsWorld } from '../../src/physics/PhysicsWorld.js';
import { RaceManager } from '../../src/race/RaceManager.js';
import { Driver } from '../../src/ai/Driver.js';
const track = new Track(LAIS); const physics = new PhysicsWorld(track);
const race = new RaceManager({ track, physics, roster: ROSTER, playerId: 'lightning-mcqueen', options: { laps: 100, cautions: false, pits: false, opponents: 35, start: 'rolling' },
  createVehicle: (r) => { const v = new Vehicle(buildSpec(r.perf, r.archetype), track); physics.add(v); return v; } });
const pc = race.player; pc.driver = new Driver({ racer: pc.racer, vehicle: pc.vehicle, track, line: race.line, est: pc.vehicle, difficulty: 'pro', seed: 3 });
race.begin();
const dt = 1 / 60; let t = 0; const seen = new Set(); let shown = 0;
const hist = new Map();
for (let i = 0; i < 60 * 70 && shown < 6; i++) {
  physics.step(dt); race.update(dt); t += dt;
  for (const c of race.cars) { let h = hist.get(c.id); if (!h) hist.set(c.id, (h = [])); h.push({ t, s: c.vehicle.s, n: c.vehicle.n, v: c.vehicle.speed, thr: c.vehicle.input.throttle, brk: c.vehicle.input.brake, vT: c.driver.targetSpeed, st: c.driver.state, gap: c.driver.debug.aheadGap }); if (h.length > 90) h.shift(); }
  for (const c of race.cars) {
    const li = c.vehicle.lastImpact; const v = c.vehicle;
    if (li && li.type === 'car' && (li.speed || 0) > 5 && !seen.has(c.id + li.t) && shown < 6) {
      seen.add(c.id + li.t);
      // other car = nearest
      let o = null, od = 1e9; for (const d of race.cars) { if (d === c) continue; const dd = Math.hypot(d.vehicle.position.x - v.position.x, d.vehicle.position.z - v.position.z); if (dd < od) { od = dd; o = d; } }
      if (seen.has('pair' + o.id + c.id) || seen.has('pair' + c.id + o.id)) continue; seen.add('pair' + c.id + o.id); shown++;
      const ds = track.deltaS(v.s, o.vehicle.s), dn = o.vehicle.n - v.n;
      console.log(`=== t=${t.toFixed(2)} impact ${(li.speed).toFixed(1)} m/s: ${c.id} (v=${v.speed.toFixed(1)}) vs ${o.id} (v=${o.vehicle.speed.toFixed(1)}), other is ${ds.toFixed(1)} m ahead, ${dn.toFixed(1)} m left`);
      for (const who of [c, o]) { const h = hist.get(who.id).filter((x, k, a) => k % 15 === 0 || k === a.length - 1); console.log('  ' + who.id + ':', h.map((x) => `[${x.t.toFixed(1)} n=${x.n.toFixed(1)} v=${x.v.toFixed(0)} thr=${x.thr.toFixed(1)} brk=${x.brk.toFixed(1)} vT=${x.vT.toFixed(0)} ${x.st[0]} gap=${x.gap > 1e6 ? '-' : x.gap.toFixed(0)}]`).join(' ')); }
    }
  }
}
