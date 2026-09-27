// Per-mode camera update functions. Each takes (rig, dt) and positions rig.camera directly.
// All scratch math reuses rig.scratch (Vector3/Euler) — no per-frame allocations. Every mode that
// reads the player checks for its absence and returns without touching the camera (§9: "when no
// aircraft exists, keep the camera where it is").
import { placeLocal } from '../core/geo.js';

const D2R = Math.PI / 180;
// Resting head pitch in the cockpit (radians, negative = look down) so the instrument panel is
// in view while the horizon stays in the upper part of the screen. The F/A-18 flies off its HUD.
const COCKPIT_REST_PITCH = { c172: -0.15, a320: -0.15, f18: -0.03 };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ------------------------------------------------------------------------------------ cockpit
export function updateCockpit(rig, dt) {
  const { engine, camera, scratch: S } = rig;
  const p = engine.aircraft?.player;
  if (!p?.pose || !p?.state || !p?.def) return;
  const st = rig.cockpit;
  const input = engine.input;
  const sens = (engine.settings.get('mouseSensitivity') || 1) * 0.0026;
  if (input.cameraEnabled && input.mouse.dragging) {
    st.yaw = clamp(st.yaw - input.mouse.dx * sens, -1.55, 1.55);
    st.pitch = clamp(st.pitch - input.mouse.dy * sens, -0.9, 0.9);
  } else {
    const k = 1 - Math.exp(-dt * 5);
    const rest = COCKPIT_REST_PITCH[p.typeId] ?? -0.08;
    st.yaw += (0 - st.yaw) * k;
    st.pitch += (rest - st.pitch) * k;
  }
  if (input.cameraEnabled && input.mouse.wheel) {
    camera.fov = clamp(camera.fov - input.mouse.wheel * 2.2, 32, 80);
    camera.updateProjectionMatrix();
  }
  if (engine.aircraft.getEyePosition) engine.aircraft.getEyePosition(S.v1);
  else { const eye = p.def.geometry.eye; S.v1.set(eye[0], eye[1], eye[2]).applyQuaternion(p.pose.quaternion).add(p.pose.position); }
  const turb = engine.env.weather?.turbulence || 0;
  // state.accel = body specific-force (m/s^2, includes gravity) — deviation from 1 g is the
  // "how hard is the seat pushing the pilot right now" signal for head jitter.
  const accel = p.state.accel;
  const gDev = accel ? Math.max(0, accel.length() / 9.81 - 1) : Math.max(0, (p.state.gLoad ?? 1) - 1);
  const amp = turb * 0.012 + Math.min(gDev, 3) * 0.011;
  const t = engine.time.t;
  if (amp > 0.0005) {
    S.v1.x += Math.sin(t * 13.1) * amp * 0.5;
    S.v1.y += Math.sin(t * 17.7 + 1.3) * amp * 0.35;
    S.v1.z += Math.sin(t * 11.3 + 2.1) * amp * 0.5;
  }
  camera.position.copy(S.v1);
  const jY = amp * Math.sin(t * 13.1) * 0.6, jP = amp * Math.sin(t * 17.7 + 1.3) * 0.5, jR = amp * Math.sin(t * 9.3 + 2.1) * 0.5;
  S.euler.set(st.pitch + jP, st.yaw + jY, jR, 'YXZ');
  S.q1.setFromEuler(S.euler);
  camera.quaternion.copy(p.pose.quaternion).multiply(S.q1);
}

// -------------------------------------------------------------------------------------- chase
export function updateChase(rig, dt) {
  const { engine, camera, scratch: S } = rig;
  const p = engine.aircraft?.player;
  if (!p?.pose || !p?.state) return;
  const st = rig.chase;
  const input = engine.input;
  if (input.cameraEnabled) {
    if (input.mouse.wheel) st.dist = clamp(st.dist - input.mouse.wheel * (st.dist * 0.12 + 1), st.minDist, st.maxDist);
    if (input.mouse.dragging) {
      st.yaw -= input.mouse.dx * 0.0038;
      st.pitch = clamp(st.pitch - input.mouse.dy * 0.003, -0.6, 0.85);
    }
  }
  if (!input.mouse.dragging) {
    const k = 1 - Math.exp(-dt * 1.3);
    st.yaw += (0 - st.yaw) * k;
    st.pitch += (0.14 - st.pitch) * k;
  }
  const bankBias = clamp((p.state.roll || 0) / 45, -1, 1) * 0.3;
  const baseYawRad = (p.state.heading + 180) * D2R + st.yaw + bankBias;
  const horiz = st.dist * Math.cos(st.pitch);
  const targetPos = S.v2.set(
    p.pose.position.x + Math.sin(baseYawRad) * horiz,
    p.pose.position.y + st.dist * Math.sin(st.pitch) + st.dist * 0.16,
    p.pose.position.z - Math.cos(baseYawRad) * horiz,
  );
  const ground = engine.world.getGround(targetPos.x, targetPos.z);
  if (targetPos.y < ground.height + 2.2) targetPos.y = ground.height + 2.2;
  if (rig._instant) rig.chasePos.copy(targetPos); else rig.chasePos.lerp(targetPos, 1 - Math.exp(-dt * 4.5));
  camera.position.copy(rig.chasePos);
  // Aim a little above the aircraft so it sits in the lower-center of the frame (more sky ahead,
  // and it doesn't disappear directly behind the HUD's attitude indicator, which is screen-centered).
  S.v3.copy(p.pose.position).addScaledVector(p.state.velocity, 0.15);
  S.v3.y += horiz * 0.3;
  camera.lookAt(S.v3);
}

// -------------------------------------------------------------------------------------- orbit
export function updateOrbit(rig, dt) {
  const { engine, camera, scratch: S } = rig;
  const p = engine.aircraft?.player;
  if (!p?.pose) return;
  const st = rig.orbit;
  const input = engine.input;
  if (input.cameraEnabled) {
    if (input.mouse.wheel) st.dist = clamp(st.dist - input.mouse.wheel * (st.dist * 0.12 + 1), 6, 500);
    if (input.mouse.dragging) {
      st.yaw -= input.mouse.dx * 0.0038;
      st.pitch = clamp(st.pitch - input.mouse.dy * 0.0038, -1.4, 1.4);
    }
  }
  const horiz = st.dist * Math.cos(st.pitch);
  const targetPos = S.v2.set(
    p.pose.position.x + Math.sin(st.yaw) * horiz,
    p.pose.position.y + st.dist * Math.sin(st.pitch),
    p.pose.position.z - Math.cos(st.yaw) * horiz,
  );
  const ground = engine.world.getGround(targetPos.x, targetPos.z);
  if (targetPos.y < ground.height + 2) targetPos.y = ground.height + 2;
  if (rig._instant) camera.position.copy(targetPos); else camera.position.lerp(targetPos, 1 - Math.exp(-dt * 8));
  camera.lookAt(p.pose.position);
}

// ------------------------------------------------------------------------------------- flyby
export function updateFlyby(rig, dt) {
  const { engine, camera, scratch: S } = rig;
  const p = engine.aircraft?.player;
  if (!p?.pose || !p?.state) return;
  const st = rig.flyby;
  const pos = p.pose.position;
  const vel = p.state.velocity;
  const speed = Math.max(15, vel.length());
  const dir = speed > 1 ? S.v1.copy(vel).normalize() : S.v1.set(0, 0, -1).applyQuaternion(p.pose.quaternion);
  const regenerate = () => {
    st.side *= -1;
    const ahead = clamp(speed * 4.5, 100, 600);
    S.v3.set(-dir.z, 0, dir.x).normalize().multiplyScalar(st.side * ahead * 0.32);
    st.point.copy(pos).addScaledVector(dir, ahead).add(S.v3);
    st.point.y = pos.y + ahead * 0.1;
    const ground = engine.world.getGround(st.point.x, st.point.z);
    if (st.point.y < ground.height + 15) st.point.y = ground.height + 15;
  };
  if (!st.ready || rig._instant) { regenerate(); st.ready = true; } else {
    S.v2.copy(pos).sub(st.point);
    if (S.v2.dot(dir) > 25) regenerate();
  }
  camera.position.copy(st.point);
  camera.lookAt(pos);
}

// --------------------------------------------------------------------------------------- free
export function updateFree(rig, dt) {
  const { engine, camera, scratch: S } = rig;
  const st = rig.free;
  const input = engine.input;
  if (rig._instant) {
    st.pos.copy(camera.position);
    S.euler.setFromQuaternion(camera.quaternion, 'YXZ');
    st.yaw = S.euler.y; st.pitch = S.euler.x;
  }
  if (input.cameraEnabled) {
    if (input.mouse.dragging) {
      st.yaw -= input.mouse.dx * 0.0032;
      st.pitch = clamp(st.pitch - input.mouse.dy * 0.0032, -1.5, 1.5);
    }
    const gp = input.gamepad;
    if (gp) { st.yaw -= (gp.axes[2] || 0) * dt * 1.7; st.pitch = clamp(st.pitch - (gp.axes[3] || 0) * dt * 1.7, -1.5, 1.5); }
    const fast = input.shift ? 8 : 1;
    const step = 22 * fast * dt;
    const fwd = S.v1.set(0, 0, -1).applyQuaternion(camera.quaternion);
    const right = S.v3.set(1, 0, 0).applyQuaternion(camera.quaternion);
    if (input.isDown('KeyW')) st.pos.addScaledVector(fwd, step);
    if (input.isDown('KeyS')) st.pos.addScaledVector(fwd, -step);
    if (input.isDown('KeyD')) st.pos.addScaledVector(right, step);
    if (input.isDown('KeyA')) st.pos.addScaledVector(right, -step);
    if (input.isDown('KeyE')) st.pos.y += step;
    if (input.isDown('KeyQ')) st.pos.y -= step;
  }
  camera.position.copy(st.pos);
  S.euler.set(st.pitch, st.yaw, 0, 'YXZ');
  camera.quaternion.setFromEuler(S.euler);
}

// --------------------------------------------------------------------------------- cinematic
const CINE_SPOTS = [
  { key: 'goldenGateCenter', height: 230, radius: 340, tilt: 0.12 },
  { key: 'transamerica', height: 260, radius: 260, tilt: 0.18 },
  { key: 'alcatraz', height: 150, radius: 260, tilt: 0.12 },
  { key: 'sfo', height: 180, radius: 420, tilt: 0.05 },
];
export function updateCinematic(rig, dt) {
  const { camera, scratch: S } = rig;
  const st = rig.cinematic;
  st.t += dt;
  const CYCLE = 20;
  const idx = Math.floor(st.t / CYCLE) % CINE_SPOTS.length;
  const spot = CINE_SPOTS[idx];
  if (!spot._pos) spot._pos = placeLocal(spot.key) || { x: 0, z: 0 };
  const localT = st.t % CYCLE;
  const angle = idx * 2.1 + localT * 0.10;
  const radius = spot.radius + Math.sin(localT * 0.27) * 22;
  const height = spot.height + Math.sin(localT * 0.19 + 1) * 16;
  const target = spot._pos;
  S.v2.set(target.x + Math.sin(angle) * radius, height, target.z + Math.cos(angle) * radius);
  S.v3.set(target.x, height * spot.tilt, target.z);
  if (rig._instant || !st.ready) { camera.position.copy(S.v2); st.ready = true; } else camera.position.lerp(S.v2, 1 - Math.exp(-dt * 0.55));
  camera.lookAt(S.v3);
}
