// Pure camera math (no DOM, no renderer) — unit tested in camera.test.js.

export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);

/**
 * Critically damped spring towards `target` (Unity-style SmoothDamp). Frame-rate independent,
 * never overshoots. `vel` is an object { v } holding the velocity between calls.
 */
export function smoothDamp(cur, target, vel, smoothTime, dt, maxSpeed = Infinity) {
  if (dt <= 0) return cur;
  const st = Math.max(1e-4, smoothTime);
  const omega = 2 / st;
  const x = omega * dt;
  const exp = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
  let change = cur - target;
  const maxChange = maxSpeed * st;
  change = clamp(change, -maxChange, maxChange);
  const t = cur - change;
  const temp = (vel.v + omega * change) * dt;
  vel.v = (vel.v - omega * temp) * exp;
  let out = t + (change + temp) * exp;
  if (target - cur > 0 === out > target) {
    out = target;
    vel.v = 0;
  }
  return out;
}

/** Wrap an angle to (-π, π]. */
export function wrapAngle(a) {
  a %= 2 * Math.PI;
  if (a <= -Math.PI) a += 2 * Math.PI;
  else if (a > Math.PI) a -= 2 * Math.PI;
  return a;
}

/** smoothDamp for angles (takes the short way round). */
export function smoothDampAngle(cur, target, vel, smoothTime, dt) {
  const t = cur + wrapAngle(target - cur);
  return smoothDamp(cur, t, vel, smoothTime, dt);
}

/** Exponential approach (for simple easing): returns the new value. */
export function approach(cur, target, rate, dt) {
  return target + (cur - target) * Math.exp(-rate * dt);
}

/**
 * Highest ground/water under a small footprint around (x, z) so a camera sitting next to a
 * slope or a runway edge never dips below it.
 * @param {{groundAt:(x:number,z:number,out?:object)=>{height:number}}} world
 */
const _g = { height: 0, type: 'ground', friction: 0.8 };
export function groundHeightAround(world, x, z, r = 1.5) {
  if (!world?.groundAt) return 0;
  let h = world.groundAt(x, z, _g).height;
  if (r > 0) {
    h = Math.max(h, world.groundAt(x + r, z, _g).height, world.groundAt(x - r, z, _g).height, world.groundAt(x, z + r, _g).height, world.groundAt(x, z - r, _g).height);
  }
  return Number.isFinite(h) ? h : 0;
}

/**
 * Keep a camera position above ground + clearance (mutates pos). Returns true if it was clamped.
 * Water counts as ground (groundAt returns 0 there).
 */
export function clampAboveGround(pos, world, clearance = 1.5, footprint = 1.5) {
  const h = groundHeightAround(world, pos.x, pos.z, footprint) + clearance;
  if (!(pos.y >= h)) {
    pos.y = h;
    return true;
  }
  return false;
}

/** Offset vector (x, y, z) for yaw (0 = camera south of target, i.e. looking north), pitch (up), distance. */
export function sphericalOffset(yaw, pitch, dist, out = { x: 0, y: 0, z: 0 }) {
  const cp = Math.cos(pitch);
  out.x = Math.sin(yaw) * cp * dist;
  out.y = Math.sin(pitch) * dist;
  out.z = Math.cos(yaw) * cp * dist;
  return out;
}

/** Yaw (for sphericalOffset) of the direction opposite to horizontal vector (dx, dz): "behind". */
export function yawBehind(dx, dz) {
  return Math.atan2(-dx, -dz);
}

/** Vertical FOV (degrees) that frames an object of radius r at distance d with `fill` screen fraction. */
export function fovToFrame(r, d, fill = 0.35, min = 3, max = 60) {
  if (d <= 0) return max;
  const half = Math.atan(r / fill / Math.max(d, 1e-3));
  return clamp((2 * half * 180) / Math.PI, min, max);
}

/** Index of the nearest spot (by horizontal distance) with hysteresis relative to `currentIdx`. */
export function pickSpot(spots, x, z, currentIdx = -1, hysteresis = 0.75) {
  let best = -1;
  let bestD = Infinity;
  for (let i = 0; i < spots.length; i++) {
    const d = Math.hypot(spots[i].x - x, spots[i].z - z);
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  if (currentIdx >= 0 && currentIdx < spots.length && best !== currentIdx) {
    const dc = Math.hypot(spots[currentIdx].x - x, spots[currentIdx].z - z);
    if (bestD > dc * hysteresis) return currentIdx;
  }
  return best;
}

/** Should the camera snap (teleport) instead of smoothing? True on big jumps (reset/respawn). */
export function isTeleport(prev, next, speed, dt) {
  if (!prev) return true;
  const d = Math.hypot(next.x - prev.x, next.y - prev.y, next.z - prev.z);
  return d > Math.max(250, (speed + 50) * Math.max(dt, 1 / 30) * 6);
}

/**
 * Place a flyby camera ahead of the aircraft path.
 * @returns {{x:number,y:number,z:number}}
 */
export function flybyPoint(pos, vel, radius, side = 1, upBias = 0.3) {
  const sp = Math.hypot(vel.x, vel.y, vel.z);
  let dx;
  let dy;
  let dz;
  if (sp > 3) {
    dx = vel.x / sp;
    dy = vel.y / sp;
    dz = vel.z / sp;
  } else {
    dx = 0;
    dy = 0;
    dz = -1;
  }
  const lead = Math.max(sp * 3.2, 0) + radius * 4 + 20;
  // horizontal perpendicular (right of travel)
  let px = -dz;
  let pz = dx;
  const pl = Math.hypot(px, pz) || 1;
  px /= pl;
  pz /= pl;
  const lateral = radius * 2.2 + 12;
  return {
    x: pos.x + dx * lead + px * lateral * side,
    y: pos.y + dy * lead + radius * upBias,
    z: pos.z + dz * lead + pz * lateral * side,
  };
}
