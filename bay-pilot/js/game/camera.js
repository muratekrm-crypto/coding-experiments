import { THREE } from '../engine.js';
import { damp, clamp, lerp, DEG, wrapPi } from '../core/geo.js';
import { EYE } from '../aircraft/plane.js';

// Views: cockpit, chase, wing, fly-by, plus a slow orbit for the menu.
export const VIEWS = [['kokpit', 'Kokpit'], ['takip', 'Takip'], ['kanat', 'Kanat'], ['gecis', 'Dışarıdan']];
const E = new THREE.Euler(0, 0, 0, 'YXZ'), q = new THREE.Quaternion(), v = new THREE.Vector3(), u = new THREE.Vector3(), M = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0);

export class Rig {
  constructor(engine, model) { this.e = engine; this.m = model; this.mode = 'takip'; this.yaw = 0; this.pitch = 0; this.zoom = 1; this.held = false; this.idle = 9; this.head = [0, 0, 0]; this.q = new THREE.Quaternion(); this.first = true; this.spot = new THREE.Vector3(); this.spotOn = false; this.shake = 0; this.orbit = { x: 0, y: 0, z: 0, r: 900, h: 260, a: 0, w: 0.02 }; this.t = 0; this.lookY = 0; this.lookP = 0; this.quick = 0; }
  set(mode) { if (mode === this.mode) return; this.mode = mode; this.first = true; this.yaw = this.pitch = 0; this.spotOn = false; this.zoom = 1; this.m.cockpit = mode === 'kokpit'; }
  next() { const i = VIEWS.findIndex(k => k[0] === this.mode); this.set(VIEWS[(i + 1) % VIEWS.length][0]); return VIEWS.find(k => k[0] === this.mode)[1]; }
  drag(dx, dy) { const s = 0.0042 * this.zoom; this.yaw = wrapPi(this.yaw + dx * s * (this.mode === 'kokpit' ? 1 : -1)); this.pitch = clamp(this.pitch + dy * s * (this.mode === 'kokpit' ? -1 : 1), -1.2, 1.25); this.idle = 0; }
  wheel(d) { this.zoom = clamp(this.zoom * Math.exp(d * 0.0012), 0.35, this.mode === 'takip' ? 5 : 1.25); }

  update(dt, f) {
    const e = this.e, m = this.m, c = this.e.canvas, asp = c.clientWidth / Math.max(1, c.clientHeight); this.t += dt; if (!this.held) this.idle += dt; if (this.idle > (this.mode === 'kokpit' ? 1.6 : 3)) { this.yaw = damp(this.yaw, 0, 2.2, dt); this.pitch = damp(this.pitch, 0, 2.2, dt); }
    m.cockpit = this.mode === 'kokpit'; const vfov = h => 2 * Math.atan(Math.tan(h * DEG / 2) / asp) / DEG; let fov = clamp(vfov(94), 50, 68); const g = f.gForce, t = this.t;
    if (this.mode === 'kokpit') {
      const H = this.head, buzz = (f.rpm > 300 ? 0.0004 : 0) + f.buffet * 0.006 + (f.onGround ? Math.min(f.gs / 30, 1) * 0.0022 : 0); H[0] = damp(H[0], clamp(g[0] * -0.035, -0.05, 0.05), 5, dt); H[1] = damp(H[1], clamp((1 - g[1]) * 0.022, -0.045, 0.045), 5, dt); H[2] = damp(H[2], clamp(g[2] * -0.03, -0.05, 0.05), 5, dt);
      v.set(EYE[0] + H[0] + Math.sin(t * 91) * buzz * 0.6, EYE[1] + H[1] + Math.sin(t * 117 + 1) * buzz, EYE[2] + H[2]); const ay = this.yaw + this.lookY; if (Math.abs(ay) > 1) v.x += clamp(-ay * 0.06, -0.12, 0.2); v.applyQuaternion(m.quat); e.pos.copy(m.pos).add(v); const lean = clamp(-f.bank * 0.08, -0.05, 0.05);
      E.set(-9.5 * DEG * (1 - Math.min(1, Math.abs(ay) * 0.9)) + this.pitch + this.lookP, -ay, lean); q.setFromEuler(E); e.quat.copy(m.quat).multiply(q); fov = clamp(vfov(96), 50, 72); e.near = 0.8;
    } else if (this.mode === 'takip') {
      // follows the flight path rather than the nose, and leans a little into turns
      const spd = clamp(f.gs / 50, 0, 1), hd = f.hdg + wrapPi(f.track - f.hdg) * 0.5 * spd * (f.gs > 8 ? 1 : 0); E.set(clamp(f.pitch, -1, 1) * 0.55 - 0.06, -hd, -f.bank * 0.22); q.setFromEuler(E); if (this.first) this.q.copy(q); else this.q.slerp(q, 1 - Math.exp(-3.6 * dt)); E.set(-this.pitch, -this.yaw, 0); q.setFromEuler(E); e.quat.copy(this.q).multiply(q); const D = 12.2 * this.zoom * (asp < 0.8 ? 1.35 : 1); v.set(0, 2.1 + D * 0.055, D).applyQuaternion(e.quat); e.pos.copy(m.pos).add(v); fov = clamp(vfov(80), 44, 62); e.near = 0.8;
    } else if (this.mode === 'kanat') {
      const s = this.side || 1; v.set(-4.75 * s, 1.72, 2.7).applyQuaternion(m.quat); e.pos.copy(m.pos).add(v); E.set(-0.17 + this.pitch * -1, -0.62 * s + this.yaw, 0); q.setFromEuler(E); e.quat.copy(m.quat).multiply(q); fov = clamp(vfov(84), 46, 64);
    } else if (this.mode === 'gecis') {
      const d = v.subVectors(m.pos, this.spot).length(); if (!this.spotOn || (d > 420 && v.dot(u.fromArray(f.vel)) > 0) || d > 900) { const V = Math.max(f.gs, 12), a = f.track, s = (this.flip = !this.flip) ? 1 : -1, ah = clamp(V * 3.1, 26, 210), lat = 16 + Math.random() * 26; this.spot.set(m.pos.x + Math.sin(a) * ah + Math.cos(a) * lat * s, 0, m.pos.z - Math.cos(a) * ah + Math.sin(a) * lat * s); const gy = e.world.surface(this.spot.x, this.spot.z, m.pos.y); this.spot.y = Math.max(gy + 2.2, m.pos.y + f.vel[1] * 3 + (Math.random() - 0.35) * 14); const top = e.city.topAt(this.spot.x, this.spot.z, this.spot.y); if (top > this.spot.y - 2) this.spot.y = top + 6; this.spotOn = true; }
      e.pos.copy(this.spot); v.subVectors(m.pos, this.spot); const dist = v.length(); u.copy(v).multiplyScalar(-1); M.lookAt(u, ZERO, UP); q.setFromRotationMatrix(M); if (this.first) e.quat.copy(q); else e.quat.slerp(q, 1 - Math.exp(-9 * dt)); fov = clamp(2 * Math.atan(9.5 * this.zoom / dist) / DEG * (asp < 1 ? 1.6 : 1), 6, 62);
    } else if (this.mode === 'tur') { // menu: slow circle round a place
      const o = this.orbit; o.a += o.w * dt; const x = o.x + Math.sin(o.a) * o.r, z = o.z - Math.cos(o.a) * o.r; let y = Math.max(o.h, e.world.ground(x, z) + 45); const top = e.city.topAt(x, z, 1e4); if (top > y - 25) y = top + 25; this.oy = this.first ? y : damp(this.oy, y, 1.2, dt); e.pos.set(x, this.oy, z); const p = Math.atan2(this.oy - o.y, o.r); E.set(-p + (o.tilt || 0), -(o.a + Math.PI) + (asp > 1.25 ? -(o.shift ?? 0.24) : 0), 0); e.quat.setFromEuler(E); fov = asp < 1 ? 62 : o.fov || 46; e.near = 0.8;
    }
    if (this.mode !== 'kokpit' && this.mode !== 'tur') { const gy = e.world.surface(e.pos.x, e.pos.z, e.pos.y) + 1.3; if (e.pos.y < gy) e.pos.y = gy; }
    if (this.shake > 0.002) { this.shake *= Math.exp(-3 * dt); E.set((Math.random() - 0.5) * this.shake * 0.06, (Math.random() - 0.5) * this.shake * 0.06, 0); q.setFromEuler(E); e.quat.multiply(q); }
    e.fov = clamp(fov * (this.mode === 'takip' || this.mode === 'gecis' ? 1 : this.zoom), 4, 95); this.first = false;
  }
}
const ZERO = new THREE.Vector3();
