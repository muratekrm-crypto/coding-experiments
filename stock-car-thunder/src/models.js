import * as THREE from 'three';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
import { clamp } from './util.js';
import { CAR_LEN, TIRE_R, contactShadowTex } from './car.js';

// Real 3D car models (glTF/GLB, e.g. Sketchfab downloads) dropped into
// models/ and listed in models/manifest.json. Each model is auto-fitted to
// the game's Cup-car footprint, oriented nose → +X, put on the ground, and
// its wheels are found (by node name, or by shape and position) and rigged
// so they spin and steer like the procedural cars.

export const MANIFEST_DEFAULTS = {
  forward: '+z',     // which model axis points out the nose
  up: '+y',
  length: CAR_LEN,   // fitted bumper-to-bumper length in meters
  wheelNames: 'wheel|tire|tyre|rim|wiel|rueda',
  clearcoat: true,
};

let _loader = null;
function loader() {
  if (!_loader) _loader = new GLTFLoader();
  return _loader;
}

const AXES = {
  '+x': [1, 0, 0], '-x': [-1, 0, 0], '+y': [0, 1, 0],
  '-y': [0, -1, 0], '+z': [0, 0, 1], '-z': [0, 0, -1],
};

export function decodeBase64(b64) {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out.buffer;
}

export function loadCarModel(entry, source) {
  const cfg = { ...MANIFEST_DEFAULTS, ...entry };
  return new Promise((resolve, reject) => {
    const done = gltf => {
      try { resolve(rigCar(gltf.scene, cfg)); } catch (e) { reject(e); }
    };
    if (source instanceof ArrayBuffer) loader().parse(source, '', done, reject);
    else loader().load(source, done, undefined, reject);
  });
}

function rigCar(root, cfg) {
  const group = new THREE.Group();
  const car = new THREE.Group();
  group.add(car);
  car.add(root);

  // orientation: model forward/up → game +X / +Y
  const f = new THREE.Vector3(...AXES[cfg.forward]);
  const u = new THREE.Vector3(...AXES[cfg.up]);
  const r = new THREE.Vector3().crossVectors(f, u);
  const m = new THREE.Matrix4().makeBasis(f, u, r).transpose();
  root.quaternion.setFromRotationMatrix(m);
  root.updateMatrixWorld(true);

  // uniform scale to the target length, then ground and center
  let box = new THREE.Box3().setFromObject(root);
  let size = box.getSize(new THREE.Vector3());
  const scale = cfg.length / Math.max(size.x, 1e-3);
  root.scale.multiplyScalar(scale);
  root.updateMatrixWorld(true);
  box = new THREE.Box3().setFromObject(root);
  size = box.getSize(new THREE.Vector3());
  const center = box.getCenter(new THREE.Vector3());
  root.position.set(-center.x, -box.min.y, -center.z);
  root.updateMatrixWorld(true);

  // materials + shadows
  const meshes = [];
  root.traverse(o => {
    if (!o.isMesh) return;
    meshes.push(o);
    o.castShadow = true;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    mats.forEach((mat, i) => {
      if (!mat) return;
      mat.envMapIntensity = 1.1;
      if (mat.map) mat.map.anisotropy = 8;
      const name = ((mat.name || '') + ' ' + (o.name || '')).toLowerCase();
      const paintLike = /body|paint|car|chassis|hood|door|fender|shell|livery/.test(name);
      if (cfg.clearcoat && paintLike && mat.isMeshStandardMaterial && !mat.isMeshPhysicalMaterial && !mat.transparent) {
        const phys = new THREE.MeshPhysicalMaterial();
        phys.copy(mat);
        phys.clearcoat = 1.0;
        phys.clearcoatRoughness = 0.12;
        phys.envMapIntensity = 1.15;
        if (Array.isArray(o.material)) o.material[i] = phys; else o.material = phys;
      }
    });
  });

  const wheels = findWheels(meshes, cfg, size, car);

  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(size.x * 1.08, size.z * 1.3),
    new THREE.MeshBasicMaterial({ map: contactShadowTex(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }));
  shadow.rotation.x = -Math.PI / 2;
  shadow.rotation.z = Math.PI / 2;
  shadow.position.y = 0.012;
  shadow.renderOrder = 2;
  group.add(shadow);

  return { group, wheels, body: root, size, isModel: true };
}

// Wheel candidates: named like a wheel, or roughly wheel-sized and sitting
// near a corner. Clustered into four corners, each reparented under a
// steer pivot → spin pivot at the cluster's center.
function findWheels(meshes, cfg, size, holder) {
  const nameRe = new RegExp(cfg.wheelNames, 'i');
  const cands = [];
  const tmp = new THREE.Box3();
  for (const mesh of meshes) {
    tmp.setFromObject(mesh);
    const s = tmp.getSize(new THREE.Vector3());
    const c = tmp.getCenter(new THREE.Vector3());
    const named = nameRe.test(mesh.name) || nameRe.test(mesh.parent?.name || '');
    const roundish = Math.abs(s.x - s.y) < Math.max(s.x, s.y) * 0.35;
    const wheelSized = s.x > 0.45 && s.x < 0.95 && s.z < 0.5 && roundish;
    const corner = Math.abs(c.x) > size.x * 0.18 && Math.abs(c.z) > size.z * 0.22 && c.y < 0.6;
    if ((named && s.x < 1.2) || (wheelSized && corner)) cands.push({ mesh, c, s });
  }
  if (cands.length < 2) return [];
  // cluster by corner (sign x, sign z)
  const clusters = new Map();
  for (const w of cands) {
    const key = (w.c.x > 0 ? 'F' : 'R') + (w.c.z > 0 ? 'R' : 'L');
    if (!clusters.has(key)) clusters.set(key, []);
    clusters.get(key).push(w);
  }
  if (clusters.size < 4) return [];
  const order = ['FR', 'FL', 'RR', 'RL'];
  const wheels = [];
  for (const key of order) {
    const list = clusters.get(key);
    const center = new THREE.Vector3();
    list.forEach(w => center.add(w.c));
    center.divideScalar(list.length);
    const steer = new THREE.Group();
    steer.position.copy(center);
    const spin = new THREE.Group();
    steer.add(spin);
    holder.add(steer);
    steer.updateMatrixWorld(true);
    for (const w of list) spin.attach(w.mesh);
    wheels.push({ steer, spin });
  }
  return wheels;
}

// Manifest sources: embedded by build.js (single-file), else fetched.
export async function loadManifest() {
  if (window.THUNDER_MODELS) return window.THUNDER_MODELS;
  try {
    const res = await fetch('./models/manifest.json', { cache: 'no-cache' });
    if (!res.ok) return null;
    const manifest = await res.json();
    return { manifest, files: null };
  } catch (e) {
    return null;
  }
}

// Embedded (single-file build) → ArrayBuffer; otherwise a URL so .gltf files
// can resolve their external .bin and texture files.
export async function loadModelSource(pack, file) {
  if (pack.files && pack.files[file]) return decodeBase64(pack.files[file]);
  return './models/' + file;
}
