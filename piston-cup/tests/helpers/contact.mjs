import { Track } from '../../src/track/Track.js';
import { LAIS } from '../../src/data/trackdef.js';
import { ROSTER } from '../../src/data/roster.js';
import { buildSpec } from '../../src/physics/spec.js';
import { Vehicle } from '../../src/physics/Vehicle.js';
import { PhysicsWorld } from '../../src/physics/PhysicsWorld.js';
const track = new Track(LAIS);
const racer = ROSTER[3];
function scenario(name, aS, aN, aV, bS, bN, bV, secs = 3, steerHold = true) {
  const physics = new PhysicsWorld(track);
  const mk = (s, n, v) => { const x = new Vehicle(buildSpec(racer.perf, racer.archetype), track); physics.add(x); x.placeOnTrack(s, n, v); return x; };
  const A = mk(aS, aN, aV), B = mk(bS, bN, bV);
  const dt = 1 / 60; const log = [];
  for (let i = 0; i < secs * 60; i++) {
    // hold speed with a crude P controller and keep lane with a crude steer P-controller
    for (const [v, tv, tn] of [[A, aV, aN], [B, bV, bN]]) {
      v.input.throttle = Math.max(0, Math.min(1, 0.45 + (tv - v.speed) * 0.2)); v.input.brake = 0;
      const e = tn - v.n; v.input.steer = Math.max(-1, Math.min(1, e * 0.06 - v.slipAngle * 1.0));
    }
    physics.step(dt);
    if (i % 30 === 0) log.push(`t=${(i * dt).toFixed(1)} A[n=${A.n.toFixed(1)} v=${A.speed.toFixed(1)} slip=${A.slipAngle.toFixed(2)}] B[n=${B.n.toFixed(1)} v=${B.speed.toFixed(1)} slip=${B.slipAngle.toFixed(2)}]`);
  }
  console.log('== ' + name); console.log('  ' + log.join('\n  '));
  console.log('  damage A', JSON.stringify(Object.fromEntries(Object.entries(A.damage).map(([k, x]) => [k, +x.toFixed(2)]))), 'B', JSON.stringify(Object.fromEntries(Object.entries(B.damage).map(([k, x]) => [k, +x.toFixed(2)]))));
}
scenario('rear-end bump: B 5 m behind A, closing 3 m/s (A 60, B 63)', -250, -2, 60, -255, -2, 63);
scenario('side rub: B alongside A with 1.7 m lateral spacing (overlap) both 60 m/s', -250, -2, 60, -250, 0, 60);
