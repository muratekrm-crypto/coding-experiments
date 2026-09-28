// F — airport objects: SFO 2016 control tower, jet bridges, approach-light piers over the Bay, ILS localizer /
// glideslope, blast fence, windsocks (animated by env.wind), apron floodlight masts + light pools, ground
// vehicles, static airliners at the gates (FlightGear AI models converted by tools/F/convert_aircraft.sh).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { fetchArrayBuffer } from '../../core/net.js';
import { COL, LightSet, createLightField } from './lights.js';
import { runwayFrame, endFrame } from './layout.js';

const _o = new THREE.Object3D(), _c = new THREE.Color();

class InstBuilder {
  constructor() { this.items = []; }
  /** center [x,y,z], size [sx,sy,sz], yaw (rad, about +Y), color hex, pitch (rad about local X) */
  add(c, s, yaw = 0, color = 0xb0b0b0, pitch = 0) { this.items.push({ c, s, yaw, color, pitch }); }
  build(geo, mat, name) {
    if (!this.items.length) return null;
    const m = new THREE.InstancedMesh(geo, mat, this.items.length);
    this.items.forEach((it, i) => {
      _o.position.set(it.c[0], it.c[1], it.c[2]); _o.rotation.set(0, 0, 0); _o.rotation.order = 'YXZ';
      _o.rotation.y = it.yaw; _o.rotation.x = it.pitch; _o.scale.set(it.s[0], it.s[1], it.s[2]); _o.updateMatrix();
      m.setMatrixAt(i, _o.matrix); m.setColorAt(i, _c.set(it.color));
    });
    m.name = name; m.castShadow = true; m.receiveShadow = true; m.computeBoundingSphere();
    return m;
  }
}
const yawOf = (fx, fz) => Math.atan2(-fx, -fz);   // yaw that maps local -Z to (fx, fz)

export async function buildObjects(engine, { airport, fdata, ground, isWater, group, piers, lights }) {
  const boxes = new InstBuilder(), cyls = new InstBuilder();
  const extraLights = new LightSet();
  const updaters = [];
  const out = { meshes: [], occupied: new Set() };

  // ---------------------------------------------------------------- approach light piers / stanchions
  const byLine = new Map();
  for (const p of piers) { const k = `${p.fx.toFixed(3)},${p.fz.toFixed(3)},${Math.round((p.x + p.fx * p.s) / 5)},${Math.round((p.z + p.fz * p.s) / 5)}`; if (!byLine.has(k)) byLine.set(k, []); byLine.get(k).push(p); }
  for (const list of byLine.values()) {
    list.sort((a, b) => a.s - b.s);
    for (let i = 0; i < list.length; i++) {
      const p = list[i], yaw = yawOf(p.fx, p.fz);
      if (p.water) {
        const top = p.y + 0.05, bot = -4;
        for (const t of [-0.9, 0.9]) cyls.add([p.x + p.rx * t, (top + bot) / 2 - 0.6, p.z + p.rz * t], [0.22, top - bot - 1.2, 0.22], 0, 0x6d6a64);
        boxes.add([p.x, top - 0.75, p.z], [p.halfW * 2 + 0.8, 0.22, 0.3], yaw, 0x5c5a55);                 // light bar
        boxes.add([p.x, top - 1.35, p.z], [2.6, 0.35, 1.4], yaw, 0x77736b);                              // catwalk head
        const q = list[i + 1];
        if (q && q.water) {
          const mx = (p.x + q.x) / 2, mz = (p.z + q.z) / 2, len = Math.hypot(q.x - p.x, q.z - p.z);
          boxes.add([mx, top - 1.45, mz], [1.1, 0.25, len], yaw, 0x6f6b64);                                 // walkway
          boxes.add([mx - p.rx * 0.55, top - 0.95, mz - p.rz * 0.55], [0.05, 0.05, len], yaw, 0xc9b23a);    // hand rails
          boxes.add([mx + p.rx * 0.55, top - 0.95, mz + p.rz * 0.55], [0.05, 0.05, len], yaw, 0xc9b23a);
        }
      } else {
        const g = ground(p.x, p.z);
        cyls.add([p.x, (p.y + g) / 2 - 0.3, p.z], [0.07, Math.max(0.3, p.y - g - 0.6), 0.07], 0, 0x9a9690);
        boxes.add([p.x, p.y - 0.62, p.z], [p.halfW * 2 + 0.6, 0.12, 0.15], yaw, 0x5c5a55);
      }
    }
  }

  // ---------------------------------------------------------------- control tower (2016 SFO ATCT, ~67 m)
  // The 2016 SFO ATCT stands between T1 and T2 (LiDAR: 71 m antenna peak at -327, 12109; the apt.dat tower
  // viewpoint is the old T2 tower). Move the viewpoint (read by H's tower camera) into the new cab.
  const TOWER = { x: -335.1, z: 12109.6 };
  const tw = airport.tower;
  if (tw) { const g = ground(TOWER.x, TOWER.z); Object.assign(tw, { x: TOWER.x, z: TOWER.z, ground: g, y: g + 61 }); }
  if (tw) {
    const g0 = tw.ground ?? ground(tw.x, tw.z), eye = tw.y ?? g0 + 61;
    const cab0 = eye - 4.0, cab1 = eye + 3.5, H = 71;
    // shaft: lathe profile (radius, height above ground) — slim waist, flaring "torch" under the cab
    const prof = [[5.6, 0], [4.9, 6], [4.2, 14], [3.9, 24], [4.0, 34], [4.9, cab0 - g0 - 14], [6.6, cab0 - g0 - 7], [8.6, cab0 - g0 - 2.2], [9.3, cab0 - g0 - 0.6], [9.6, cab0 - g0]];
    const shaftGeo = new THREE.LatheGeometry(prof.map(([r, h]) => new THREE.Vector2(r, h)), 24);
    const shaftMat = new THREE.MeshStandardMaterial({ color: 0xdedbd3, roughness: 0.55, metalness: 0.05 });
    const shaft = new THREE.Mesh(shaftGeo, shaftMat); shaft.position.set(tw.x, g0, tw.z); shaft.castShadow = shaft.receiveShadow = true; shaft.name = 'tower-shaft';
    // fins that twist up the shaft (the tower's vertical "torch" ribs)
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2;
      boxes.add([tw.x + Math.sin(a) * 4.6, g0 + 22, tw.z + Math.cos(a) * 4.6], [0.5, 40, 1.6], a, 0xc8c4bb);
    }
    const cabGeo = new THREE.CylinderGeometry(10.3, 9.6, cab1 - cab0, 16, 1, true);
    const cabMat = new THREE.MeshStandardMaterial({ color: 0x223038, roughness: 0.06, metalness: 0.6, emissive: 0x2a3d44, emissiveIntensity: 0, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.FrontSide });
    const cab = new THREE.Mesh(cabGeo, cabMat); cab.position.set(tw.x, (cab0 + cab1) / 2, tw.z); cab.name = 'tower-cab'; cab.renderOrder = 20;
    const roofGeo = new THREE.CylinderGeometry(11.6, 10.4, 1.6, 16);
    const roof = new THREE.Mesh(roofGeo, shaftMat); roof.position.set(tw.x, cab1 + 0.8, tw.z); roof.castShadow = true; roof.name = 'tower-roof';
    const floor = new THREE.Mesh(new THREE.CylinderGeometry(9.7, 9.7, 0.6, 16), shaftMat); floor.position.set(tw.x, cab0 - 0.3, tw.z);
    // mullions
    for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2 + Math.PI / 16; boxes.add([tw.x + Math.sin(a) * 9.9, (cab0 + cab1) / 2, tw.z + Math.cos(a) * 9.9], [0.18, cab1 - cab0, 0.25], a, 0x2b2d30); }
    cyls.add([tw.x, (cab1 + 1.6 + g0 + H) / 2, tw.z], [0.25, g0 + H - cab1 - 1.6, 0.25], 0, 0xd0d0d0);                  // antenna mast
    boxes.add([tw.x, cab1 + 2.2, tw.z], [4, 1.2, 4], 0, 0x9a9a9a);                           // roof equipment
    lights.add([tw.x, g0 + H + 0.2, tw.z], null, COL.red, 110, undefined, 0, { size: 0.5, mode: 5, a: 0, b: 0.5, day: 1.0 });
    for (const m of [shaft, cab, roof, floor]) { group.add(m); out.meshes.push(m); }
    updaters.push(() => { cabMat.emissiveIntensity = 0.6 * engine.env.nightFactor; });
    engine.world.addBuildingExclusion({ x: tw.x, z: tw.z, radius: 16 });
    engine.world.addCollider({ name: 'SFO tower', type: 'capsule', a: new THREE.Vector3(tw.x, g0, tw.z), b: new THREE.Vector3(tw.x, g0 + H, tw.z), radius: 9 });
  }

  // ---------------------------------------------------------------- jet bridges
  const stands = fdata?.stands || [];
  for (const s of stands) {
    if (!s.jetway || s.nx === undefined) continue;
    const h = (s.hdg * Math.PI) / 180, fx = Math.sin(h), fz = -Math.cos(h), rx = Math.cos(h), rz = Math.sin(h);
    const heavy = s.size === 'heavy';
    const gy = ground(s.nx, s.nz);
    const doorAft = heavy ? 11 : 6.2, halfFus = heavy ? 3.1 : 1.95, sill = heavy ? 5.0 : 2.75;
    const D = [s.nx - fx * doorAft - rx * (halfFus + 0.2), s.nz - fz * doorAft - rz * (halfFus + 0.2)];
    const C = [D[0] - rx * 1.9, D[1] - rz * 1.9];                    // cab centre
    const R = [s.gx - fx * 3 - rx * 12, s.gz - fz * 3 - rz * 12];    // rotunda near the facade, left of the nose
    const ry = gy + 4.6;
    cyls.add([R[0], gy + 2.3, R[1]], [0.45, 4.6, 0.45], 0, 0x8d8b86);
    cyls.add([R[0], ry + 1.5, R[1]], [2.1, 3.2, 2.1], 0, 0xbfbdb7);
    const tx = C[0] - R[0], tz = C[1] - R[1], L = Math.hypot(tx, tz), yaw = yawOf(tx / L, tz / L);
    const cy = gy + sill + 1.45, dy = cy - (ry + 1.5), pitch = Math.atan2(dy, L);
    const mid = [(R[0] + C[0]) / 2, (ry + 1.5 + cy) / 2, (R[1] + C[1]) / 2];
    boxes.add(mid, [2.6, 2.9, L - 2.2], yaw, 0xc3c1bb, pitch);
    boxes.add([mid[0], mid[1] - 0.2, mid[2]], [2.66, 0.55, L - 2.4], yaw, 0x3a4048, pitch);          // window band
    boxes.add([C[0], cy, C[1]], [3.6, 3.1, 3.4], yaw, 0xb9b7b1);
    boxes.add([C[0] + rx * 1.7, cy - 0.3, C[1] + rz * 1.7], [2.4, 2.4, 1.2], h + Math.PI / 2, 0x2c2f33); // canopy
    const lx = R[0] + tx * 0.7, lz = R[1] + tz * 0.7, ly = ry + 1.5 + dy * 0.7;
    for (const t of [-0.8, 0.8]) cyls.add([lx + (tz / L) * t, (gy + ly - 1.4) / 2, lz - (tx / L) * t], [0.22, Math.max(0.5, ly - 1.4 - gy), 0.22], 0, 0x77756f);
    boxes.add([lx, gy + 0.55, lz], [3.2, 1.1, 1.6], yaw, 0x3b3b3b);                                    // drive bogie
  }

  // ---------------------------------------------------------------- windsocks
  const socks = fdata?.windsocks || [];
  let sockMesh = null;
  if (socks.length) {
    for (const w of socks) cyls.add([w.x, ground(w.x, w.z) + 3.5, w.z], [0.09, 7, 0.09], 0, 0xd8d8d8);
    const cv = document.createElement('canvas'); cv.width = 64; cv.height = 8;
    const c2 = cv.getContext('2d'); for (let i = 0; i < 5; i++) { c2.fillStyle = i % 2 ? '#f2f2f2' : '#ff5a12'; c2.fillRect((i * 64) / 5, 0, 64 / 5 + 1, 8); }
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const geo = new THREE.CylinderGeometry(0.22, 0.45, 3.6, 12, 4, true); geo.rotateX(-Math.PI / 2); geo.translate(0, 0, -1.8);
    // UV: along the sock = u
    const uvs = geo.attributes.uv, p = geo.attributes.position; for (let i = 0; i < uvs.count; i++) uvs.setXY(i, -p.getZ(i) / 3.6, uvs.getY(i));
    const mat = new THREE.MeshStandardMaterial({ map: tex, side: THREE.DoubleSide, roughness: 0.8, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0 });
    sockMesh = new THREE.InstancedMesh(geo, mat, socks.length); sockMesh.castShadow = true; sockMesh.name = 'windsocks';
    sockMesh.frustumCulled = false;
    group.add(sockMesh); out.meshes.push(sockMesh);
    for (const w of socks) lights.add([w.x, ground(w.x, w.z) + 7.3, w.z], null, COL.red, 40, undefined, 0, { size: 0.3, day: 0 });
    const ys = socks.map((w) => ground(w.x, w.z) + 6.6);
    updaters.push((dt, t) => {
      const wv = engine.env.wind, sp = Math.hypot(wv.x, wv.z);
      const yaw = sp > 0.05 ? yawOf(wv.x / sp, wv.z / sp) : 0;
      const droop = Math.max(0, 1 - sp / 7.7) * 1.35;       // full extension at 15 kt
      socks.forEach((w, i) => {
        _o.position.set(w.x, ys[i], w.z); _o.rotation.order = 'YXZ';
        _o.rotation.set(-droop + 0.05 * Math.sin(t * 3.1 + i), yaw + 0.06 * Math.sin(t * 1.7 + i * 2), 0);
        _o.scale.set(1, 1, 1); _o.updateMatrix(); sockMesh.setMatrixAt(i, _o.matrix);
      });
      sockMesh.instanceMatrix.needsUpdate = true;
      mat.emissiveIntensity = 0.15 * engine.env.nightFactor;
    });
  }

  // ---------------------------------------------------------------- ILS localizers + glideslopes, blast fence
  for (const rw of airport.runways) {
    const fr = runwayFrame(rw);
    for (const which of [0, 1]) {
      const ef = endFrame(fr, which);
      if (!(ef.e.approachLights > 0)) continue;
      // localizer beyond the far end (the reciprocal's physical end)
      const far = endFrame(fr, 1 - which), ov = far.e.overrun || 0;
      const lx = far.x - far.fx * (ov + 90), lz = far.z - far.fz * (ov + 90);
      if (!isWater(lx, lz)) {
        const gy = ground(lx, lz), yaw = yawOf(ef.fx, ef.fz);
        boxes.add([lx, gy + 1.0, lz], [34, 0.25, 0.4], yaw, 0x8a8a8a);
        for (let k = 0; k < 14; k++) { const t = -16 + (32 * k) / 13; boxes.add([lx + ef.rx * t, gy + 1.6, lz + ef.rz * t], [0.5, 2.2, 0.35], yaw, k % 2 ? 0xe8e8e8 : 0xd23a2a); }
        boxes.add([lx - ef.fx * 12 + ef.rx * 22, gy + 1.3, lz - ef.fz * 12 + ef.rz * 22], [3.2, 2.6, 2.4], yaw, 0xd9d6cf);
        for (let k = -2; k <= 2; k++) extraLights.add([lx + ef.rx * k * 8, gy + 2.9, lz + ef.rz * k * 8], null, COL.red, 30, undefined, 0, { size: 0.3, day: 0 });
      }
      // glideslope: ~300 m past the threshold, 120 m to the side opposite the PAPI (right)
      const gx = ef.x + ef.fx * (ef.D + 300) + ef.rx * 125, gz = ef.z + ef.fz * (ef.D + 300) + ef.rz * 125;
      if (!isWater(gx, gz)) {
        const gy = ground(gx, gz);
        boxes.add([gx, gy + 7.5, gz], [0.45, 15, 0.45], 0, 0xd23a2a);
        for (let k = 0; k < 3; k++) boxes.add([gx - ef.rx * 0.5, gy + 5 + k * 3.5, gz - ef.rz * 0.5], [0.8, 1.2, 0.8], yawOf(ef.fx, ef.fz), 0xeeeeee);
        boxes.add([gx + ef.rx * 3, gy + 1.3, gz + ef.rz * 3], [3.0, 2.6, 2.4], yawOf(ef.fx, ef.fz), 0xd9d6cf);
        extraLights.add([gx, gy + 15.3, gz], null, COL.red, 60, undefined, 0, { size: 0.35, day: 0.2 });
      }
    }
    // blast fences behind the west (10L/10R) ends
    for (const which of [0, 1]) {
      const ef = endFrame(fr, which);
      if (!/^10/.test(ef.e.ident)) continue;
      const d = (ef.e.overrun || 0) + 45, cx = ef.x - ef.fx * d, cz = ef.z - ef.fz * d;
      if (isWater(cx, cz)) continue;
      const gy = ground(cx, cz), yaw = yawOf(ef.fx, ef.fz);
      for (let k = -6; k <= 6; k++) boxes.add([cx + ef.rx * k * 6, gy + 2.2, cz + ef.rz * k * 6], [5.9, 4.4, 0.25], yaw, 0x8c8f93, -0.5);
    }
  }

  // ---------------------------------------------------------------- floodlight masts + light pools, vehicles
  const pools = [];
  const heavyStands = stands.filter((s) => s.jetway);
  heavyStands.forEach((s, i) => {
    if (i % 2) return;
    const h = (s.hdg * Math.PI) / 180, fx = Math.sin(h), fz = -Math.cos(h), rx = Math.cos(h), rz = Math.sin(h);
    const len = s.size === 'heavy' ? 64 : 38;
    const x = s.nx - fx * (len + 22) + rx * (s.size === 'heavy' ? 40 : 24), z = s.nz - fz * (len + 22) + rz * (s.size === 'heavy' ? 40 : 24);
    const gy = ground(x, z);
    cyls.add([x, gy + 12.5, z], [0.35, 25, 0.35], 0, 0x9c9c9c);
    boxes.add([x, gy + 25.2, z], [3.2, 0.7, 1.2], h, 0x5a5a5a);
    extraLights.add([x, gy + 24.7, z], [0, -1, 0], [1.0, 0.86, 0.66], 70, undefined, 0, { size: 1.2, beam: 0.6, day: 0 });
    extraLights.add([x, gy + 25.7, z], null, COL.red, 40, undefined, 0, { size: 0.3, day: 0 });
    pools.push([x, gy, z]);
  });
  // a few ground vehicles near the stands (tugs, belt loaders, fuel trucks)
  stands.forEach((s, i) => {
    if (!s.jetway || i % 3 === 1) return;
    const h = (s.hdg * Math.PI) / 180, fx = Math.sin(h), fz = -Math.cos(h), rx = Math.cos(h), rz = Math.sin(h);
    const heavy = s.size === 'heavy';
    const bx = s.nx - fx * (heavy ? 30 : 16) + rx * (heavy ? 7 : 5), bz = s.nz - fz * (heavy ? 30 : 16) + rz * (heavy ? 7 : 5);
    const gy = ground(bx, bz), yaw = yawOf(fx, fz);
    if (i % 3 === 0) { boxes.add([bx, gy + 1.3, bz], [2.5, 2.4, 7.5], yaw, 0xe8e6e0); boxes.add([bx, gy + 1.5, bz - 0.0 + 0], [2.4, 2.0, 2.0], yaw, 0xd0d0d0); }
    else { boxes.add([bx, gy + 0.7, bz], [1.9, 1.1, 3.4], yaw, 0xf0c419); boxes.add([bx + fx * 3, gy + 0.95, bz + fz * 3], [1.2, 0.2, 5.5], yaw, 0x505050, -0.35); }
  });
  if (pools.length) {
    const geo = new THREE.PlaneGeometry(1, 1); geo.rotateX(-Math.PI / 2);
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uNight: { value: 0 } },
      vertexShader: `varying vec2 vUv;\n#include <common>\n#include <logdepthbuf_pars_vertex>\nvoid main(){ vUv = uv * 2.0 - 1.0; vec4 mv = modelViewMatrix * instanceMatrix * vec4(position, 1.0); mv.xyz *= 0.9975; gl_Position = projectionMatrix * mv;\n#include <logdepthbuf_vertex>\n}`,
      fragmentShader: `uniform float uNight; varying vec2 vUv;\n#include <common>\n#include <logdepthbuf_pars_fragment>\nvoid main(){\n#include <logdepthbuf_fragment>\n float r2 = dot(vUv, vUv); if (r2 > 1.0) discard; float f = exp(-r2 * 3.0) * (1.0 - r2); gl_FragColor = vec4(vec3(1.0, 0.8, 0.58) * f * 0.09 * uNight, 1.0); }`,
    });
    const pm = new THREE.InstancedMesh(geo, mat, pools.length);
    pools.forEach(([x, y, z], i) => { _o.position.set(x, y + 0.15, z); _o.rotation.set(0, 0, 0); _o.scale.set(70, 1, 70); _o.updateMatrix(); pm.setMatrixAt(i, _o.matrix); });
    pm.name = 'apron-light-pools'; pm.renderOrder = 14; pm.computeBoundingSphere();
    group.add(pm); out.meshes.push(pm);
    updaters.push(() => { mat.uniforms.uNight.value = engine.env.nightFactor; });
  }

  // ---------------------------------------------------------------- build instanced primitives
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.62, metalness: 0.15 });
  const bm = boxes.build(new THREE.BoxGeometry(1, 1, 1), mat, 'airport-boxes');
  const cm = cyls.build(new THREE.CylinderGeometry(1, 1, 1, 10), mat, 'airport-cylinders');
  for (const m of [bm, cm]) if (m) { group.add(m); out.meshes.push(m); }
  const lf = createLightField(engine, extraLights, { name: 'airport-object-lights' });
  if (lf) { group.add(lf.mesh); updaters.push(() => { const u = lf.material.uniforms; u.uNight.value = engine.env.nightFactor; u.uPixelAngle.value = (2 * Math.tan(THREE.MathUtils.degToRad(engine.camera.fov) / 2)) / Math.max(1, engine.height || 540); }); }

  // ---------------------------------------------------------------- static airliners
  try { await placeAircraft(engine, stands, ground, group, out); } catch (err) { console.warn('[airport] static aircraft failed', err); }

  out.update = (dt, t) => { for (const f of updaters) f(dt, t); };
  return out;
}

// liveries per terminal (SFO: T1 = B/C gates, T2 = D, T3 = E/F United, International A/G)
const FLEET = {
  medium: { B: ['a320-b6', 'b738-dl', 'a321-dl', 'a320-b6'], C: ['b738-dl', 'a321-dl', 'a320-b6'], D: ['b738-as', 'b738-aa', 'a321-aa', 'b738-as'], E: ['b738-ua', 'a320-ua', 'b738-ua'], F: ['b738-ua', 'a320-ua', 'b738-ua', 'b738-ua'], G: ['b738-ua'], A: ['a321-aa', 'b738-as'], GA: [] },
  heavy: { A: ['b77w-ek', 'b77w-cx', 'b789-ba', 'b788-nh', 'b77w-kl'], G: ['b77w-ua', 'b789-ua', 'b77w-ua', 'b789-ua'] },
};
async function placeAircraft(engine, stands, ground, group, out) {
  const plan = new Map();
  stands.forEach((s, i) => {
    if (!s.jetway || i % 5 === 3) return;   // leave some gates empty
    const list = (FLEET[s.size] || FLEET.medium)[s.terminal] || FLEET.medium[s.terminal] || [];
    if (!list.length) return;
    const id = list[i % list.length];
    if (!plan.has(id)) plan.set(id, []);
    plan.get(id).push(s);
  });
  const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
  await Promise.all([...plan.entries()].map(async ([id, list]) => {
    let gltf;
    try { const buf = await fetchArrayBuffer(`models/airport/ac/${id}/model.glb`); gltf = await new Promise((res, rej) => loader.parse(buf, '', res, rej)); }
    catch (err) { console.warn(`[airport] aircraft ${id} missing`, err?.message || err); return; }
    gltf.scene.updateMatrixWorld(true);
    const parts = [];
    gltf.scene.traverse((o) => {
      if (!o.isMesh) return;
      const g = o.geometry.clone(); g.applyMatrix4(o.matrixWorld);
      for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
      const mats = (Array.isArray(o.material) ? o.material : [o.material]).map((m) => {
        const n = new THREE.MeshStandardMaterial({ map: m.map || null, color: m.color || 0xffffff, roughness: 0.45, metalness: 0.1, transparent: false, alphaTest: m.transparent ? 0.5 : 0 });
        if (n.map) { n.map.anisotropy = 4; }
        return n;
      });
      parts.push({ g, mats: Array.isArray(o.material) ? mats : mats[0] });
    });
    if (!parts.length) return;
    const box = new THREE.Box3(); for (const p of parts) { p.g.computeBoundingBox(); box.union(p.g.boundingBox); }
    const noseZ = box.min.z, lowY = box.min.y;
    for (const p of parts) {
      const im = new THREE.InstancedMesh(p.g, p.mats, list.length);
      list.forEach((s, i) => {
        const h = (s.hdg * Math.PI) / 180, fx = Math.sin(h), fz = -Math.cos(h);
        const x = s.nx - fx * -noseZ - fx * 1.0, z = s.nz - fz * -noseZ - fz * 1.0;
        _o.position.set(x, ground(x, z) - lowY + 0.02, z); _o.rotation.set(0, yawOf(fx, fz), 0); _o.scale.set(1, 1, 1); _o.updateMatrix();
        im.setMatrixAt(i, _o.matrix);
        out.occupied.add(s.ref);
      });
      im.castShadow = true; im.receiveShadow = true; im.name = `parked ${id}`; im.computeBoundingSphere();
      group.add(im); out.meshes.push(im);
    }
  }));
}
