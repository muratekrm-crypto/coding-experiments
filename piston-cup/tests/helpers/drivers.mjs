// Scripted test drivers (pure pursuit + speed control) used by tests/physics.test.mjs.
const _c = {};

// Steer toward a world point using pure pursuit + understeer feed-forward; returns the curvature asked for.
export function steerTo(v, tx, tz) {
  const m = v._m, sp = Math.max(4, Math.abs(v.speed));
  const dx = tx - v.position.x, dz = tz - v.position.z;
  const lx = dx * m[0] + dz * m[2], fz = dx * m[6] + dz * m[8];
  const k = 2 * lx / (lx * lx + fz * fz);
  const delta = Math.atan(v.wheelbase * k) + v.understeerGradient * sp * sp * k;
  v.input.steer = v.steerInputFor(delta, sp);
  return k;
}

// Follow the lateral line nFn(s) on a Track with a lookahead proportional to speed.
export function followLine(v, track, nFn) {
  const sp = Math.max(5, v.speed);
  const L = Math.max(12, sp * 0.42);
  const s1 = v.s + L;
  const p = track.worldFromTrack(s1, nFn(s1), _c);
  return steerTo(v, p.x, p.z);
}

// PI speed controller (called once per 1/60 s frame); brakes only for large overspeed.
export function speedControl(v, target, dt = 1 / 60) {
  const e = target - v.speed;
  v._sci = Math.max(-0.4, Math.min(1, (v._sci || 0) + e * dt * 0.25));
  v.input.throttle = Math.max(0, Math.min(1, 0.05 + 0.4 * e + v._sci));
  v.input.brake = e < -2 ? Math.min(1, (-e - 2) * 0.15) : 0;
}

// Drive a circle of radius R centred at (cx, cz) counter-clockwise (left turn).
export function followCircle(v, cx, cz, R) {
  const sp = Math.max(4, v.speed);
  const ang = Math.atan2(v.position.x - cx, v.position.z - cz);
  const L = Math.max(8, sp * 0.4);
  const a2 = ang + L / R;   // left-hand circle: atan2(x - cx, z - cz) increases along the path
  return steerTo(v, cx + R * Math.sin(a2), cz + R * Math.cos(a2));
}
