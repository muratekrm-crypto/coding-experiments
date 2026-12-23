import * as THREE from '../../vendor/three.min.js';
import { U } from '../render/uniforms.js';
import { buildPlane, PART, HINGE, EYE } from './plane.js';
import { planeMaterials } from './planemat.js';
import { Gauges } from './gauges.js';
import { damp, clamp } from '../core/geo.js';

const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1), t1 = new THREE.Matrix4(), t2 = new THREE.Matrix4(), v = new THREE.Vector3();
const D = Math.PI / 180;

// Poses the aeroplane from the flight state and feeds its lamps and shadows.
export class PlaneModel {
  constructor(engine, world) {
    this.e = engine; this.w = world; const m = this.mats = planeMaterials(engine), g = this.group = new THREE.Group(), { out, inn, glass } = buildPlane(), geo = b => { const o = b.build({ solid: null }, null).children[0].geometry; o.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 1.4), 7.5); return o; };
    this.gOut = geo(out); this.gIn = geo(inn); const add = (geom, mat, order, scene) => { const q = new THREE.Mesh(geom, mat); q.renderOrder = order; q.frustumCulled = false; scene.add(q); return q; };
    this.outer = add(this.gOut, m.outer, -6, g); this.inner = add(this.gIn, m.inner, -7, g); this.gauges = new Gauges(engine, m.u); g.add(this.gauges.mesh); engine.scene.add(g);
    const over = this.over = new THREE.Group(); this.glass = add(geo(glass), m.glass, 30, over); const disc = new THREE.CircleGeometry(0.98, 40); disc.translate(0, -0.08, -2.415); disc.deleteAttribute('uv'); disc.deleteAttribute('normal'); this.disc = add(disc, m.prop, 29, over); engine.over.add(over);
    const q = new THREE.PlaneGeometry(16, 14, 1, 1); q.rotateX(-Math.PI / 2); q.translate(0, 0, 1.2); q.deleteAttribute('uv'); q.deleteAttribute('normal'); this.blob = add(q, m.blob, 8, engine.scene);
    this.sh = []; for (const c of engine.shadows.c) { if (c.i > 2) continue; const s = new THREE.Group(); s.add(new THREE.Mesh(this.gOut, m.shadow)); if (c.i === 0) s.add(new THREE.Mesh(this.gIn, m.shadow)); for (const k of s.children) k.frustumCulled = false; c.scene.add(s); this.sh[c.i] = s; }
    // x, y, z, r, g, b, intensity, blink, size, dx, dy, dz, cone, always, phase
    this.lampAt = [[-5.5, 1.02, -0.08], [5.5, 1.02, -0.08], [0, 0.21, 5.5], [0, 1.41, 5.32], [-5.52, 1.02, 0.08], [5.52, 1.02, 0.08], [-3, 0.93, -0.5]]; const nav = [[1, 0.06, 0.04], [0.05, 1, 0.25], [1, 1, 1], [1, 0.05, 0.03], [1, 1, 1], [1, 1, 1], [1, 0.96, 0.86]], I = [1.4, 1.4, 1, 6, 26, 26, 30];
    this.lamps = world.lights.add(this.lampAt.map((_, i) => [0, -900, 0, ...nav[i], I[i], i === 3 ? 1.35 : 0, i === 6 ? 0.12 : 0.05, 0, 0, 0, i === 6 ? 0.9 : -2, 1, i === 3 ? 0 : 0.3])); this.lights = { nav: true, strobe: true, land: false };
    this.pos = new THREE.Vector3(); this.quat = new THREE.Quaternion(); this.prop = 0; this.spin = [0, 0, 0]; this.comp = [0, 0, 0]; this.slow = 0; this.cockpit = false; this.pilot = true; this.s = { a: 0, e: 0, r: 0, f: 0 }; this.eye = new THREE.Vector3(...EYE);
  }
  hinge(p, angle, axis, o) { const h = HINGE[p]; o ||= h[0]; axis ||= h[1]; const m = this.mats.u.uPart.value[p]; m.makeRotationAxis(axis, angle); t1.makeTranslation(-o.x, -o.y, -o.z); m.multiply(t1); t2.makeTranslation(o.x, o.y, o.z); m.premultiply(t2); return m; }

  // f: Flight, dt: frame time
  pose(f, dt) {
    this.pos.fromArray(f.pos); this.quat.set(f.q[0], f.q[1], f.q[2], f.q[3]); const d = f.d, s = this.s, P = this.mats.u.uPart.value; this.f = f; s.a = d.a; s.e = d.e; s.r = d.r; s.f = f.flap;
    // flaps slide back a little as they droop
    for (const p of [PART.flapL, PART.flapR]) { this.hinge(p, s.f * D, X); const m = P[p].elements, k = s.f / 30; m[14] += 0.11 * k; m[13] -= 0.015 * k; }
    this.hinge(PART.ailL, (s.a > 0 ? -s.a * 20 : -s.a * 15) * D, X); this.hinge(PART.ailR, (s.a > 0 ? s.a * 15 : s.a * 20) * D, X); this.hinge(PART.elev, (s.e > 0 ? -s.e * 28 : -s.e * 23) * D, X); this.hinge(PART.rud, -s.r * 17 * D);
    // wheels: spin, spring travel, nose wheel steering
    const wy = [-1.295, -1.21, -1.21], wx = [0, -1.27, 1.27], wz = [-1.27, 0.46, 0.46], R = [0.19, 0.21, 0.21]; for (let i = 0; i < 3; i++) { this.comp[i] = damp(this.comp[i], Math.min(f.wheelC[i], 0.2), 40, dt); this.spin[i] = (this.spin[i] + f.wheelW[i] * dt) % (2 * Math.PI); v.set(wx[i], wy[i], wz[i]); const m = this.hinge(PART.wheelN + i, -this.spin[i], X, v), q = P[PART.fairN + i].identity(); if (i === 0) { const st = -s.r * 0.35; t1.makeTranslation(0, 0, 1.27); t2.makeRotationY(st); t2.multiply(t1); t1.makeTranslation(0, 0, -1.27); t2.premultiply(t1); m.premultiply(t2); q.copy(t2); } m.elements[13] += this.comp[i]; q.elements[13] += this.comp[i]; }
    // propeller: real blades while slow, blurred disc when fast
    const w = f.rpm / 60 * 2 * Math.PI; this.prop = (this.prop + w * dt) % (2 * Math.PI); this.slow = (this.slow + dt * 5.3) % (2 * Math.PI); const blur = clamp((f.rpm - 90) / 160, 0, 1); v.set(0, -0.08, 0); this.hinge(PART.prop, -this.prop, Z, v); this.hinge(PART.blade, -this.prop, Z, v); if (blur >= 1) P[PART.blade].makeScale(0, 0, 0); this.mats.u.uProp.value.set(this.prop, Math.min(w / 110, 3.2), blur * (this.cockpit ? 0.9 : 1.75), this.slow); this.disc.visible = blur > 0;
    // cockpit controls
    for (const [p, x] of [[PART.yokeL, -0.25], [PART.yokeR, 0.25]]) { v.set(x, -0.125, 0); this.hinge(p, -s.a * 1.15, Z, v).elements[14] += s.e * 0.085; } P[PART.thr].makeTranslation(0, 0, (1 - f.thr) * 0.075); P[PART.mix].makeTranslation(0, 0, (1 - f.ctl.mix) * 0.075); P[PART.flapH].makeTranslation(0, -0.075 * f.flap / 30, 0); this.hinge(PART.trim, f.ctl.trim * 2.5); if (this.cockpit || !this.pilot) P[PART.pilot].makeScale(0, 0, 0); else P[PART.pilot].identity();
  }
  toWorld(p, out) { return out.set(p[0], p[1], p[2]).applyQuaternion(this.quat).add(this.pos); }

  update(dt, cam, e) {
    const u = this.mats.u, f = this.f; if (!f) return; for (const g of [this.group, this.over]) { g.position.subVectors(this.pos, cam); g.quaternion.copy(this.quat); } u.uPit.value.x = this.cockpit ? 1 : 0; u.tDepth.value = e.pipe.depth; const T = U.uTime.value % 1.25, flash = this.lights.strobe && (T < 0.05 || (T > 0.16 && T < 0.21)) ? 1 : 0, agl = f.agl ?? 100, night = U.uNight.value; u.uState.value.set(Math.max(0, agl - 1.42), this.lights.land ? 1 : 0, this.lights.nav ? 0.15 + night : 0, flash); u.uDome.value.set(0.020, 0.0125, 0.0075).multiplyScalar(night);
    e.focus = this.pos; this.disc.renderOrder = v.subVectors(cam, this.pos).applyQuaternion(t3.copy(this.quat).invert()).z > -2.4 ? 29 : 31;
    this.blob.visible = agl < 9; if (this.blob.visible) { const gy = f.env.ground(this.pos.x, this.pos.z, this.pos.y); this.blob.position.set(this.pos.x - cam.x, gy - cam.y, this.pos.z - cam.z); this.blob.rotation.y = -f.hdg; }
    // lamps
    const A = this.lamps.g.attributes, p = A.position.array, a = A.aPar.array, d = A.aDir.array; this.lampAt.forEach((q, i) => { this.toWorld(q, v); v.toArray(p, i * 3); const on = i < 3 ? this.lights.nav : i === 3 ? this.lights.strobe : i < 6 ? flash : this.lights.land; a[i * 4] = on ? [0.005, 0.005, 0.004, 0.025, 1.6, 1.6, 24][i] * (i === 6 ? 1 : 0.12 + 0.88 * night) : 0; }); // by day the lamps only just show
    const L = e.terrain.u.uLL.value; v.set(0.10, -0.085, -1).normalize().applyQuaternion(this.quat); d[24] = v.x; d[25] = v.y; d[26] = v.z; L[1].set(v.x, v.y, v.z, 0); this.toWorld([-3, 0.93, -0.5], v); L[0].set(v.x, v.y, v.z, this.lights.land && agl < 400 ? 42 : 0); A.position.needsUpdate = A.aPar.needsUpdate = A.aDir.needsUpdate = true;
    if (this.cockpit) for (const i of [0, 1, 2, 4, 5, 6]) a[i * 4] *= i > 3 && i < 6 ? 0.0 : 0; this.gauges.update(dt, f, this, night);
  }
  shadow(c, fr, cam) { const s = this.sh[c.i]; if (!s) return; s.position.subVectors(this.pos, cam); s.quaternion.copy(this.quat); s.visible = !!this.f; }
}
const t3 = new THREE.Quaternion();
