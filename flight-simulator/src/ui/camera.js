// Cameras: chase (smoothed, follows heading and pitch but not roll), cockpit (pilot's eye), orbit (mouse) and fly-by
// (a fixed spot ahead of the aircraft that it thunders past).
import * as THREE from 'three';
import { groundAt } from '../sim/flight.js';

export const CAMS = ['chase', 'cockpit', 'orbit', 'flyby'];
export const cam = { mode: 'chase', yaw: 0.6, pitch: 0.18, dist: 1, flyby: null, pos: new THREE.Vector3(), look: new THREE.Vector3(), init: false };
const v = new THREE.Vector3(), w = new THREE.Vector3(), fwd = new THREE.Vector3(), up = new THREE.Vector3(), q = new THREE.Quaternion(), m = new THREE.Matrix4();

export function sizeOf(spec) { return Math.max(spec.dims.L, spec.dims.span * 0.8); }
/** place the camera for this frame */
export function updateCamera(camera, P, ac, dt, mouse) {
  const spec = ac.spec, size = sizeOf(spec);
  fwd.set(0, 0, -1).applyQuaternion(P.q); up.set(0, 1, 0).applyQuaternion(P.q);
  if (mouse.wheel) cam.dist = Math.max(0.35, Math.min(6, cam.dist * Math.pow(1.12, mouse.wheel)));
  camera.near = cam.mode === 'cockpit' ? 0.15 : Math.max(0.3, size * 0.02);
  if (cam.mode === 'cockpit') {
    const e = spec.eye || defaultEye(spec);
    v.set(e[0], e[1], e[2] - spec.cg * spec.fuse.L).applyQuaternion(P.q).add(P.pos);
    camera.position.copy(v); camera.quaternion.copy(P.q);
    camera.quaternion.multiply(q.setFromEuler(new THREE.Euler(cam.lookPitch || 0, cam.lookYaw || 0, 0, 'YXZ')));
    cam.lookYaw = (cam.lookYaw || 0) * Math.exp(-dt * 0.8); cam.lookPitch = (cam.lookPitch || 0) * Math.exp(-dt * 0.8);
    if (mouse.dx || mouse.dy) { cam.lookYaw = Math.max(-2.2, Math.min(2.2, (cam.lookYaw || 0) - mouse.dx * 0.004)); cam.lookPitch = Math.max(-0.9, Math.min(0.9, (cam.lookPitch || 0) - mouse.dy * 0.004)); }
    camera.updateProjectionMatrix(); cam.init = false; return;
  }
  if (cam.mode === 'orbit') {
    cam.yaw -= mouse.dx * 0.005; cam.pitch = Math.max(-0.2, Math.min(1.45, cam.pitch + mouse.dy * 0.004));
    const d = (size * 1.35 + 6) * cam.dist;
    v.set(Math.sin(cam.yaw) * Math.cos(cam.pitch), Math.sin(cam.pitch), Math.cos(cam.yaw) * Math.cos(cam.pitch)).multiplyScalar(d).add(P.pos);
    v.y = Math.max(v.y, groundAt(v.x, v.z) + 1.2);
    camera.position.copy(v); camera.lookAt(P.pos); camera.updateProjectionMatrix(); cam.init = false; return;
  }
  if (cam.mode === 'flyby') {
    const V = P.vel.length();
    if (!cam.flyby || P.pos.distanceTo(cam.flyby) > Math.max(900, V * 9) || (cam.flyby && v.copy(cam.flyby).sub(P.pos).dot(P.vel) < -V * V * 2.5)) {
      const dir = V > 5 ? P.vel.clone().normalize() : fwd.clone();
      const side = new THREE.Vector3(-dir.z, 0, dir.x).normalize();
      cam.flyby = P.pos.clone().addScaledVector(dir, Math.max(250, V * 5)).addScaledVector(side, size * 1.2 + 15).add(new THREE.Vector3(0, size * 0.3 + 4, 0));
      cam.flyby.y = Math.max(cam.flyby.y, groundAt(cam.flyby.x, cam.flyby.z) + 2);
    }
    camera.position.copy(cam.flyby); camera.lookAt(P.pos);
    camera.fov = Math.max(12, Math.min(55, 2 * Math.atan(size * 0.9 / camera.position.distanceTo(P.pos)) * 180 / Math.PI * 2.2));
    camera.updateProjectionMatrix(); return;
  }
  // chase: behind and above along the flight direction; follows pitch, ignores roll; springs smoothly
  camera.fov = 55;
  const d = (size * 1.25 + 7) * cam.dist, hgt = size * 0.26 + 2;
  const hd = w.copy(fwd); const flat = Math.hypot(hd.x, hd.z) > 0.2;
  if (!flat) hd.set(0, 0, -1);
  const dir = hd.normalize();
  const target = v.copy(P.pos).addScaledVector(dir, -d).add(w.set(0, hgt, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), 0));
  target.y = Math.max(target.y, groundAt(target.x, target.z) + 1.0);
  if (!cam.init) { cam.pos.copy(target); cam.init = true; }
  const k = 1 - Math.exp(-dt * 6);
  cam.pos.lerp(target, k);
  // stay at a sensible distance even when the spring lags (high speed)
  const off = w.copy(cam.pos).sub(P.pos), len = off.length(); if (len > d * 1.4) cam.pos.copy(P.pos).addScaledVector(off, d * 1.4 / len);
  camera.position.copy(cam.pos);
  cam.look.copy(P.pos).addScaledVector(fwd, size * 0.35).addScaledVector(up, size * 0.05);
  m.lookAt(camera.position, cam.look, new THREE.Vector3(0, 1, 0)); camera.quaternion.setFromRotationMatrix(m);
  camera.updateProjectionMatrix();
}
export function defaultEye(spec) {
  if (spec.canopy) return [0, spec.canopy.y + 0.15, (spec.canopy.pilots || [(spec.canopy.z0 + spec.canopy.z1) / 2])[0] - 0.1];
  const F = spec.fuse; return [-(F.W * 0.14), F.H * 0.26, F.L * (F.L > 20 ? 0.055 : 0.3)];
}
