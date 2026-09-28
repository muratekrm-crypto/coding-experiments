// I — boats on the Bay: ferries on real routes (Ferry Building ↔ Sausalito / Larkspur / Oakland–Alameda, Pier 33 ↔
// Alcatraz), container ships from the Golden Gate to the Port of Oakland with tug escorts, a Sunday crowd of
// sailboats (Cityfront / Crissy Field, central Bay, Richardson Bay, Berkeley Circle) and motorboats.
// Everything is a closed-form function of sim time (no off-screen simulation). Bobbing from T's getWaveHeight,
// white V wakes (one instanced transparent mesh), night navigation lights (DynamicLights).
import * as THREE from 'three';
import { lonLatToLocal } from '../../core/geo.js';
import { containerShipGeometry, tugGeometry, ferryGeometry, sailboatGeometry, motorboatGeometry } from './vehicles.js';

const D2R = Math.PI / 180;
const TUG_OFF = [0.62, 0, -0.2, 1, -0.2, -1];   // escort positions (fraction of ship length ahead, side)
const LL = (lat, lon) => { const p = lonLatToLocal(lon, lat); return [p.x, p.z]; };

// waypoints (lat, lon) through open water
const FB = [37.7962, -122.3917];
const ROUTES = {
  sausalito: [FB, [37.8035, -122.3935], [37.8175, -122.4155], [37.8330, -122.4450], [37.8470, -122.4700], [37.8558, -122.4768]],
  larkspur: [FB, [37.8060, -122.3900], [37.8330, -122.3950], [37.8650, -122.4050], [37.8950, -122.4250], [37.9180, -122.4600], [37.9380, -122.4930], [37.9452, -122.5075]],
  oakland: [FB, [37.8000, -122.3780], [37.8010, -122.3440], [37.7985, -122.3200], [37.7955, -122.3050], [37.7935, -122.2830]],
  alameda: [FB, [37.8000, -122.3780], [37.8010, -122.3440], [37.7980, -122.3200], [37.7935, -122.2990]],
  alcatraz: [[37.8078, -122.4040], [37.8150, -122.4100], [37.8230, -122.4190], [37.8262, -122.4222]],
  ship: [[37.7880, -122.6200], [37.8040, -122.5400], [37.8120, -122.5050], [37.8190, -122.4780], [37.8170, -122.4500], [37.8135, -122.4150], [37.8110, -122.3930],
    [37.8050, -122.3790], [37.8040, -122.3560], [37.8085, -122.3380], [37.8105, -122.3230]],
};
const FERRIES = [   // route, speed m/s, dwell s, phase 0..1, scale
  ['sausalito', 12.5, 240, 0.1, 1.0], ['sausalito', 12.5, 240, 0.6, 0.95], ['larkspur', 14, 300, 0.3, 1.05], ['larkspur', 14, 300, 0.8, 1.05],
  ['oakland', 12, 240, 0.2, 1.0], ['alameda', 12, 240, 0.7, 0.95], ['alcatraz', 6, 420, 0.15, 0.8], ['alcatraz', 6, 420, 0.65, 0.8],
];
// sailboat areas: lat, lon, rx (m, east), rz (m, south), count weight
const SAIL_AREAS = [[37.8115, -122.4520, 1400, 650, 3], [37.8405, -122.4260, 1300, 900, 3], [37.8165, -122.4260, 700, 350, 1.2], [37.8540, -122.4700, 700, 500, 1.2],
  [37.8500, -122.3400, 1500, 1200, 2], [37.8700, -122.4400, 600, 400, 0.8], [37.8320, -122.4700, 700, 400, 1]];

function mulberry(seed) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

class Polyline {
  constructor(pts) {
    this.x = pts.map((p) => p[0]); this.z = pts.map((p) => p[1]); this.s = [0];
    for (let i = 1; i < pts.length; i++) this.s.push(this.s[i - 1] + Math.hypot(this.x[i] - this.x[i - 1], this.z[i] - this.z[i - 1]));
    this.length = this.s[this.s.length - 1];
  }
  at(s, out) {
    s = Math.max(0, Math.min(this.length, s));
    let i = 0; while (i < this.s.length - 2 && this.s[i + 1] < s) i++;
    const ds = this.s[i + 1] - this.s[i] || 1, f = (s - this.s[i]) / ds;
    out.x = this.x[i] + (this.x[i + 1] - this.x[i]) * f; out.z = this.z[i] + (this.z[i + 1] - this.z[i]) * f;
    // heading: blend toward the next segment near the vertex (smooth turns)
    let hx = (this.x[i + 1] - this.x[i]) / ds, hz = (this.z[i + 1] - this.z[i]) / ds;
    const rem = this.s[i + 1] - s;
    if (rem < 150 && i < this.s.length - 2) {
      const d2 = this.s[i + 2] - this.s[i + 1] || 1, k = 0.5 * (1 - rem / 150);
      hx += ((this.x[i + 2] - this.x[i + 1]) / d2 - hx) * k; hz += ((this.z[i + 2] - this.z[i + 1]) / d2 - hz) * k;
    }
    const into = s - this.s[i];
    if (into < 150 && i > 0) {
      const d0 = this.s[i] - this.s[i - 1] || 1, k = 0.5 * (1 - into / 150);
      hx += ((this.x[i] - this.x[i - 1]) / d0 - hx) * k; hz += ((this.z[i] - this.z[i - 1]) / d0 - hz) * k;
    }
    out.hdg = Math.atan2(hx, -hz) / D2R;
    return out;
  }
}

/** Trapezoid shuttle A→B→A with dwell; returns {s, dir (+1 A→B, −1), speed} at time t. */
function shuttle(L, v, dwell, phase, t, out) {
  const r = 35, a = v / r, T = L / v + r, cyc = 2 * (T + dwell);
  let u = ((t / cyc + phase) % 1) * cyc;
  const leg = u < T + dwell ? 0 : 1; if (leg) u -= T + dwell;
  let s = 0, sp = 0;
  out.docked = u < dwell; out.df = out.docked ? u / dwell : 1;
  if (!out.docked) {
    u -= dwell;
    if (u < r) { s = 0.5 * a * u * u; sp = a * u; } else if (u > T - r) { const w = Math.max(0, T - u); s = L - 0.5 * a * w * w; sp = a * w; } else { s = 0.5 * a * r * r + v * (u - r); sp = v; }
  }
  s = Math.min(L, s);
  out.s = leg ? L - s : s; out.dir = leg ? -1 : 1; out.speed = sp;
  return out;
}
/** Heading along a shuttle: travel direction, or at the dock a slow 180° turn at the end of the dwell. */
function shuttleHeading(path, st, pt) {
  if (!st.docked) return st.dir > 0 ? pt.hdg : pt.hdg + 180;
  const dep = st.dir > 0 ? path.at(0, pt).hdg : path.at(path.length, pt).hdg + 180;
  path.at(st.s, pt);
  const k = Math.min(1, Math.max(0, (st.df - 0.7) / 0.3)), e = k * k * (3 - 2 * k);
  return dep + 180 * (1 - e);
}

export class BoatTraffic {
  constructor(engine, dyn, { sailboats = 90, motorboats = 14 } = {}) {
    this.engine = engine; this.dyn = dyn;
    this.group = new THREE.Group(); this.group.name = 'I:boats';
    this.stats = { boats: 0, sailboats: 0, ferries: 0, ships: 0, ms: 0 };
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.05, name: 'I:boats' });
    const sailMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0, side: THREE.DoubleSide, name: 'I:sailboats' });
    const mk = (geo, n, name, m = mat) => { const im = new THREE.InstancedMesh(geo, m, n); im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.count = 0; im.frustumCulled = false; im.castShadow = true; im.receiveShadow = true; im.name = name; this.group.add(im); return im; };
    this.rand = mulberry(99);
    const R = this.rand;
    // ---- ferries
    this.ferries = FERRIES.map(([route, v, dwell, ph, sc]) => ({ path: new Polyline(ROUTES[route].map((p) => LL(...p))), v, dwell, ph, sc, route }));
    // ---- container ships (+ tugs escorting ship 0 in the last 4 km)
    const shipPath = new Polyline(ROUTES.ship.map((p) => LL(...p)));
    this.ships = [{ path: shipPath, v: 6.5, dwell: 1500, ph: 0.12, sc: 1.0 }, { path: shipPath, v: 6.0, dwell: 1500, ph: 0.62, sc: 0.8 }];
    // ---- sailboats / motorboats on closed loops that stay on water
    const isWater = (x, z) => engine.world.isWater(x, z);
    const loops = (n, speedMin, speedMax, sizeMin, sizeMax) => {
      const out = [], wsum = SAIL_AREAS.reduce((a, s) => a + s[4], 0);
      for (let tries = 0; out.length < n && tries < n * 12; tries++) {
        let r = R() * wsum, A = SAIL_AREAS[0]; for (const s of SAIL_AREAS) { r -= s[4]; if (r <= 0) { A = s; break; } }
        const [cx, cz] = LL(A[0], A[1]);
        const x = cx + (R() * 2 - 1) * A[2], z = cz + (R() * 2 - 1) * A[3];
        const a = sizeMin + R() * (sizeMax - sizeMin), b = a * (0.25 + R() * 0.5), rot = R() * Math.PI;
        let ok = true;
        for (let k = 0; k < 16 && ok; k++) { const t = (k / 16) * Math.PI * 2, ex = Math.cos(t) * (a + 60), ez = Math.sin(t) * (b + 60); if (!isWater(x + ex * Math.cos(rot) - ez * Math.sin(rot), z + ex * Math.sin(rot) + ez * Math.cos(rot))) ok = false; }
        if (!ok) continue;
        const v = speedMin + R() * (speedMax - speedMin), per = (Math.PI * (3 * (a + b) - Math.sqrt((3 * a + b) * (a + 3 * b)))) / v;
        out.push({ x, z, a, b, rot, w: ((R() < 0.5 ? -1 : 1) * 2 * Math.PI) / per, ph: R() * Math.PI * 2, heel: 8 + R() * 12, bob: R() * 10, sc: 0.8 + R() * 0.55 });
      }
      return out;
    };
    this.sail = loops(sailboats, 2.6, 4.2, 180, 900);
    this.motor = loops(motorboats, 7, 12, 300, 1400);
    // meshes
    this.mFerry = mk(ferryGeometry(), this.ferries.length, 'I:ferries');
    this.mShip = mk(containerShipGeometry(3), 2, 'I:ships');
    this.mTug = mk(tugGeometry(), 3, 'I:tugs');
    this.mSail = mk(sailboatGeometry(), Math.max(1, this.sail.length), 'I:sailboats', sailMat);
    this.mMotor = mk(motorboatGeometry(), Math.max(1, this.motor.length), 'I:motorboats');
    this.mSail.castShadow = false; this.mMotor.castShadow = false;   // small: not worth a pass per shadow cascade
    // wakes
    const nW = this.ferries.length + 2 + 3 + this.sail.length + this.motor.length;
    this.wakeCap = nW;
    const tex = makeWakeTexture();
    if (tex) {
      const g = new THREE.PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2); g.translate(0, 0, 0.5);
      const wm = new THREE.MeshStandardMaterial({ map: tex, transparent: true, depthWrite: false, roughness: 0.9, metalness: 0, color: 0xffffff, name: 'I:wakes' });
      this.mWake = new THREE.InstancedMesh(g, wm, nW); this.mWake.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.mWake.count = 0; this.mWake.frustumCulled = false; this.mWake.castShadow = false; this.mWake.receiveShadow = false; this.mWake.name = 'I:wakes';
      this.mWake.renderOrder = 6;   // after T's transparent water (renderOrder 5), which would otherwise cover it
      this.group.add(this.mWake);
    }
    this.stats.sailboats = this.sail.length; this.stats.ferries = this.ferries.length; this.stats.ships = this.ships.length;
    this.stats.boats = this.sail.length + this.motor.length + this.ferries.length + this.ships.length + 3;
    this._meshes = [this.mFerry, this.mShip, this.mTug, this.mSail, this.mMotor];
    this._o = new THREE.Object3D(); this._w = new THREE.Object3D(); this._st = { s: 0, dir: 1, speed: 0 }; this._pt = { x: 0, z: 0, hdg: 0 };
  }

  /** Wave height (T) — only sampled within 2.5 km of the camera (bobbing is invisible further out). */
  _wave(x, z, t) { const w = this.engine.water, c = this._cam; if (!w?.getWaveHeight || !c || (x - c.x) ** 2 + (z - c.z) ** 2 > 6.25e6) return 0; return w.getWaveHeight(x, z, t); }

  _put(mesh, i, x, y, z, hdg, pitch, roll, sc) {
    const o = this._o;
    o.position.set(x, y, z); o.rotation.set(pitch * D2R, -hdg * D2R, -roll * D2R, 'YXZ'); o.scale.setScalar(sc); o.updateMatrix();
    mesh.setMatrixAt(i, o.matrix);
  }
  _wake(x, z, y, hdg, len, beam, speed) {
    if (!this.mWake || speed < 0.8 || this._nW >= this.wakeCap) return;
    const w = this._w, h = hdg * D2R, fx = Math.sin(h), fz = -Math.cos(h);
    const L = len * (1.6 + speed * 0.35), W = beam * (2.2 + speed * 0.3);
    w.position.set(x + fx * len * 0.45, y + (len > 40 ? 0.5 : 0.3), z + fz * len * 0.45);   // above the local wave crests
    w.rotation.set(0, -h, 0, 'YXZ'); w.scale.set(W, 1, L); w.updateMatrix();
    this.mWake.setMatrixAt(this._nW++, w.matrix);
  }
  /** Navigation lights (night): port red, starboard green, stern white, masthead white; `extra` rows of lit windows. */
  _nav(x, y, z, hdg, halfBeam, len, mast, extra) {
    if (!this._lightsOn) return;
    const dyn = this.dyn, h = hdg * D2R, fx = Math.sin(h), fz = -Math.cos(h), rx = -fz, rz = fx;
    const bx = x + fx * len * 0.3, bz = z + fz * len * 0.3;
    dyn.add(bx - rx * halfBeam, y + 2, bz - rz * halfBeam, 30, 1.2, 0.8, 0.3, 1.3, -rx, 0, -rz, 0.15, 1, 0);
    dyn.add(bx + rx * halfBeam, y + 2, bz + rz * halfBeam, 0.8, 30, 7, 0.3, 1.3, rx, 0, rz, 0.15, 1, 0);
    dyn.add(x - fx * len * 0.5, y + 2, z - fz * len * 0.5, 16, 16, 14, 0.3, 1.2, -fx, 0, -fz, 0.2, 1, 0);
    dyn.add(x + fx * len * 0.1, y + mast, z + fz * len * 0.1, 20, 20, 18, 0.3, 1.3, 0, 0, 0, 1, 1, 0);
    for (let k = -extra; k <= extra && extra > 0; k++) {
      const u = (k / extra) * len * 0.3;
      for (let sd = -1; sd <= 1; sd += 2) dyn.add(x + fx * u + rx * sd * halfBeam * 0.95, y + 4.2, z + fz * u + rz * sd * halfBeam * 0.95, 2.2, 1.7, 1.0, 0.8, 1.1, rx * sd, 0, rz * sd, 0.3, 1, 0);
    }
  }
  _loops(list, mesh, len, beam, isSail, t, cam, far2) {
    let n = 0;
    for (let q = 0; q < list.length; q++) {
      const b = list[q];
      if ((b.x - cam.x) ** 2 + (b.z - cam.z) ** 2 > far2) continue;
      const ang = b.ph + b.w * t, c = Math.cos(ang), s = Math.sin(ang), sg = Math.sign(b.w), cr = Math.cos(b.rot), sr = Math.sin(b.rot);
      const ex = b.a * c, ez = b.b * s;
      const x = b.x + ex * cr - ez * sr, z = b.z + ex * sr + ez * cr;
      const dx0 = -b.a * s * sg, dz0 = b.b * c * sg;
      const dx = dx0 * cr - dz0 * sr, dz = dx0 * sr + dz0 * cr;
      const hdg = Math.atan2(dx, -dz) / D2R;
      const y = this._wave(x, z, t);
      const speed = Math.abs(b.w) * Math.sqrt(dx0 * dx0 + dz0 * dz0);
      // heel away from the wind (wind from ~290° true on the Bay)
      const rel = Math.sin((hdg - 290) * D2R);
      const roll = isSail ? b.heel * (rel >= 0 ? -1 : 1) + 3 * Math.sin(t * 0.9 + b.bob) : 2 * Math.sin(t * 1.3 + b.bob);
      const pitch = (isSail ? 2 : 3) * Math.sin(t * 0.8 + b.bob * 1.7) + (isSail ? 0 : 2.5);
      this._put(mesh, n++, x, y, z, hdg, pitch, roll, b.sc);
      this._wake(x, z, y, hdg, len * b.sc, beam * b.sc, speed);
      if (this._lightsOn) {
        if (isSail) this.dyn.add(x, y + 15.6 * b.sc, z, 14, 14, 12, 0.25, 1.1, 0, 0, 0, 1, 1, 0);
        else this._nav(x, y, z, hdg, 2, len * b.sc, 3.5, 0);
      }
    }
    mesh.count = n; mesh.visible = n > 0;
    return n;
  }

  update(t, cam, night, maxDist) {
    const t0 = performance.now();
    const st = this._st, pt = this._pt, dyn = this.dyn;
    this._lightsOn = night > 0.05; this._cam = cam;
    this._nW = 0;
    const far2 = maxDist * maxDist, small2 = Math.min(far2, 1e8);   // small boats: ≤ 10 km
    // ---- ferries
    for (let i = 0; i < this.ferries.length; i++) {
      const f = this.ferries[i];
      shuttle(f.path.length, f.v, f.dwell, f.ph, t, st);
      f.path.at(st.s, pt);
      const hdg = shuttleHeading(f.path, st, pt);
      const y = this._wave(pt.x, pt.z, t) * 0.5;
      this._put(this.mFerry, i, pt.x, y, pt.z, hdg, 0.3 * Math.sin(t * 0.7 + i), 0.6 * Math.sin(t * 0.5 + i * 2), f.sc);
      if ((pt.x - cam.x) ** 2 + (pt.z - cam.z) ** 2 < far2) { this._wake(pt.x, pt.z, y, hdg, 42 * f.sc, 12 * f.sc, st.speed); this._nav(pt.x, y, pt.z, hdg, 5.5 * f.sc, 42 * f.sc, 11, 3); }
    }
    this.mFerry.count = this.ferries.length;
    // ---- container ships + tugs (escort ship 0 over its last 4.5 km)
    let tugN = 0;
    for (let i = 0; i < this.ships.length; i++) {
      const s = this.ships[i];
      shuttle(s.path.length, s.v, s.dwell, s.ph, t, st);
      s.path.at(st.s, pt);
      const hdg = shuttleHeading(s.path, st, pt);
      const px = pt.x, pz = pt.z, L = 300 * s.sc, h = hdg * D2R, fx = Math.sin(h), fz = -Math.cos(h), rx = -fz, rz = fx;
      this._put(this.mShip, i, px, 0, pz, hdg, 0, 0, s.sc);
      if ((px - cam.x) ** 2 + (pz - cam.z) ** 2 < far2 * 4) {
        this._wake(px, pz, 0, hdg, L, 42 * s.sc, st.speed);
        if (this._lightsOn) {
          this._nav(px, 0, pz, hdg, 21 * s.sc, L, 45 * s.sc, 0);
          dyn.add(px + fx * L * 0.4, 30 * s.sc, pz + fz * L * 0.4, 20, 20, 18, 0.4, 1.4, 0, 0, 0, 1, 1, 0);
          for (let k = 0; k < 5; k++) dyn.add(px - fx * L * (0.2 + k * 0.08), 18 * s.sc, pz - fz * L * (0.2 + k * 0.08), 3, 2.4, 1.6, 1.2, 1.2, 0, 0, 0, 1, 1, 0);
        }
      }
      const remain = st.dir > 0 ? s.path.length - st.s : st.s;
      if (i === 0 && remain < 4500) {
        for (let k = 0; k < 3; k++) {
          const u = TUG_OFF[2 * k], v = TUG_OFF[2 * k + 1];
          const x = px + fx * L * u + rx * v * 38, z = pz + fz * L * u + rz * v * 38;
          this._put(this.mTug, tugN++, x, this._wave(x, z, t) * 0.6, z, hdg, 0, 0, 1);
          this._wake(x, z, 0, hdg, 30, 11, st.speed * 1.3);
          this._nav(x, 0, z, hdg, 5, 30, 12, 0);
        }
      }
    }
    this.mShip.count = this.ships.length;
    // idle tugs at the Oakland turning basin otherwise
    if (!this._oak) this._oak = LL(37.8045, -122.3190);
    const ox = this._oak[0], oz = this._oak[1];
    while (tugN < 3) { const x = ox + tugN * 60, z = oz + tugN * 25; this._put(this.mTug, tugN, x, this._wave(x, z, t) * 0.6, z, 250 + tugN * 30, 0, 0, 1); this._nav(x, 0, z, 250, 5, 30, 12, 0); tugN++; }
    this.mTug.count = 3;
    // ---- sailboats / motorboats (skipped beyond maxDist)
    const ns = this._loops(this.sail, this.mSail, 11, 3.6, true, t, cam, small2);
    const nm = this._loops(this.motor, this.mMotor, 14, 4.2, false, t, cam, small2);
    for (let k = 0; k < this._meshes.length; k++) { const m = this._meshes[k]; m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, Math.max(1, m.count) * 16); m.instanceMatrix.needsUpdate = true; }
    if (this.mWake) {
      this.mWake.count = this._nW; this.mWake.visible = this._nW > 0;
      this.mWake.instanceMatrix.clearUpdateRanges(); this.mWake.instanceMatrix.addUpdateRange(0, Math.max(1, this._nW) * 16); this.mWake.instanceMatrix.needsUpdate = true;
      this.mWake.material.opacity = 1 - 0.85 * night;
    }
    this.stats.visibleSail = ns; this.stats.visibleMotor = nm; this.stats.wakes = this._nW;
    this.stats.ms = this.stats.ms * 0.9 + (performance.now() - t0) * 0.1; this.timer?.push(performance.now() - t0);
  }

  /** Test helper: next sim time (>= now) at which ship/ferry i is at arc length s (dir +1 outbound leg, −1 return). */
  timeAt(kind, i, s, dir = 1) {
    const b = (kind === 'ship' ? this.ships : this.ferries)[i], L = b.path.length, v = b.v, r = 35, a = v / r, T = L / v + r, cyc = 2 * (T + b.dwell);
    const sl = dir > 0 ? s : L - s;
    let u = b.dwell + r + (sl - 0.5 * a * r * r) / v; if (dir < 0) u += T + b.dwell;
    let t = (((u / cyc - b.ph) % 1) + 1) % 1 * cyc;
    const now = this.engine.time.simTime; if (t < now) t += Math.ceil((now - t) / cyc) * cyc;
    return t;
  }
  /** Test helper: world position of a named boat now. */
  where(kind = 'ship', i = 0) { const t = this.engine.time.simTime, list = kind === 'ship' ? this.ships : this.ferries, b = list[i]; shuttle(b.path.length, b.v, b.dwell, b.ph, t, this._st); const p = b.path.at(this._st.s, { x: 0, z: 0, hdg: 0 }); return { x: Math.round(p.x), z: Math.round(p.z), s: Math.round(this._st.s), dir: this._st.dir }; }
  dispose() { this.group.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.map?.dispose(); o.material.dispose(); } }); }
}

/** V-shaped foam wake (alpha), bow at v = 0, fading aft. */
function makeWakeTexture() {
  if (typeof document === 'undefined') return null;
  const W = 128, H = 256, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d'), img = g.createImageData(W, H), d = img.data;
  let s = 7; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const noise = new Float32Array(W * H); for (let i = 0; i < noise.length; i++) noise[i] = rnd();
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const v = y / (H - 1), u = (x / (W - 1)) * 2 - 1;           // v: 0 bow → 1 far aft; u: −1..1 across
    const arm = 0.12 + 0.88 * v;                                   // Kelvin V arms (widening)
    const dArm = Math.abs(Math.abs(u) - arm);
    let a = Math.exp(-(dArm * dArm) / (0.004 + 0.02 * v)) * (1 - v) * 0.9;
    const centre = Math.exp(-(u * u) / (0.01 + 0.06 * v)) * Math.max(0, 1 - v * 1.25) * (v > 0.12 ? 1 : v / 0.12);  // prop wash
    a = Math.max(a, centre * 0.95);
    const n = noise[y * W + x] * 0.5 + noise[((y >> 1) * W + (x >> 1)) % noise.length] * 0.5;
    a *= 0.55 + 0.6 * n;
    const i = (y * W + x) * 4; d[i] = d[i + 1] = d[i + 2] = 255; d[i + 3] = Math.max(0, Math.min(255, a * 255));
  }
  g.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  return tex;
}
