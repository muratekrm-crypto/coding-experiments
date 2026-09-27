// Atmosphere sandbox: sky, sun/moon/stars, Karl the Fog, clouds and water over either a mock
// "Golden Gate" coast (default) or the real DEM + Sentinel imagery (?terrain=real).
// Manual mode for screenshots:  node tools/shot.mjs "http://127.0.0.1:5103/sandbox/env.html?manual=1&t=18.6&view=gg" shots/env.png
import * as THREE from 'three';
import { createContext, startLoop } from '../src/core/context.js';
import * as envSystem from '../src/env/index.js';
import { createMockTerrain } from '../src/env/mockTerrain.js';

const params = new URLSearchParams(location.search);
const num = (k, d) => (params.has(k) && params.get(k) !== '' ? Number(params.get(k)) : d);
const REAL = params.get('terrain') === 'real';

const ctx = createContext();
window.__ctx = ctx;
const S = ctx.settings;
S.set('timeOfDay', num('t', 16.5));
S.set('fog', num('fog', 0.45));
S.set('clouds', num('clouds', 0.35));
S.set('quality', params.get('quality') || 'high');
S.set('wind', { speedKt: num('wind', 10), fromDeg: num('dir', 280) });

const info = document.getElementById('info');
if (params.get('hud') === '0') info.classList.add('hidden');

// ---------------------------------------------------------------------------------------------
// terrain providers

function bilinearGrid(g, x, z) {
  const fx = (x - g.x0) / g.dx;
  const fz = (z - g.z0) / g.dx;
  if (fx < 0 || fz < 0 || fx > g.nx - 1 || fz > g.nz - 1) return null;
  const i = Math.min(Math.floor(fx), g.nx - 2);
  const j = Math.min(Math.floor(fz), g.nz - 2);
  const tx = fx - i;
  const tz = fz - j;
  const h = g.h;
  const a = h[j * g.nx + i] + (h[j * g.nx + i + 1] - h[j * g.nx + i]) * tx;
  const b = h[(j + 1) * g.nx + i] + (h[(j + 1) * g.nx + i + 1] - h[(j + 1) * g.nx + i]) * tx;
  return a + (b - a) * tz;
}

async function inflate(bytes) {
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** Decodes public/data/terrain.bin (format documented in terrain.json) — sandbox-only reader. */
async function loadRealTerrain() {
  const meta = await (await fetch('/data/terrain.json')).json();
  const bin = new Uint8Array(await (await fetch('/data/terrain.bin')).arrayBuffer());
  const grids = {};
  for (const g of meta.grids) {
    if (g.name === 'hi') continue; // 30 m is plenty for the sky/fog/water sandbox
    const raw = await inflate(bin.subarray(g.byteOffset, g.byteOffset + g.byteLength));
    const n = g.nx * g.nz;
    const q = new Int32Array(n);
    for (let j = 0; j < g.nz; j++) {
      for (let i = 0; i < g.nx; i++) {
        const idx = j * g.nx + i;
        const u = raw[idx] | (raw[n + idx] << 8);
        const r = (u >>> 1) ^ -(u & 1);
        let pred = 0;
        if (j === 0) pred = i > 0 ? q[idx - 1] : 0;
        else if (i === 0) pred = q[idx - g.nx];
        else pred = q[idx - 1] + q[idx - g.nx] - q[idx - g.nx - 1];
        q[idx] = r + pred;
      }
    }
    const h = new Float32Array(n);
    for (let k = 0; k < n; k++) h[k] = q[k] * meta.encoding.scale;
    grids[g.name] = { ...g, h };
  }
  const getHeight = (x, z) => bilinearGrid(grids.base, x, z) ?? bilinearGrid(grids.far, x, z) ?? (x < 0 ? -60 : 20);
  const wb = meta.worldBounds;
  // height textures for the water shader (same layout as the terrain system's): R16F, texel-edge bounds
  const gridTexture = (g) => {
    const half = new Uint16Array(g.nx * g.nz);
    for (let k = 0; k < half.length; k++) half[k] = THREE.DataUtils.toHalfFloat(g.h[k]);
    const t = new THREE.DataTexture(half, g.nx, g.nz, THREE.RedFormat, THREE.HalfFloatType);
    t.minFilter = THREE.LinearFilter;
    t.magFilter = THREE.LinearFilter;
    t.needsUpdate = true;
    t.userData.bounds = { minX: g.x0 - g.dx / 2, minZ: g.z0 - g.dx / 2, maxX: g.x0 + (g.nx - 0.5) * g.dx, maxZ: g.z0 + (g.nz - 0.5) * g.dx };
    return t;
  };
  const b = grids.base;
  const heightTexture = gridTexture(b);
  const farTexture = gridTexture(grids.far);
  const bounds = { ...heightTexture.userData.bounds };
  return {
    getHeight,
    isWater: (x, z) => getHeight(x, z) < 0.3,
    getNormal(x, z, out = { x: 0, y: 1, z: 0 }) {
      const e = 30;
      const dx = getHeight(x + e, z) - getHeight(x - e, z);
      const dz = getHeight(x, z + e) - getHeight(x, z - e);
      const l = Math.hypot(dx, 2 * e, dz);
      out.x = -dx / l;
      out.y = (2 * e) / l;
      out.z = -dz / l;
      return out;
    },
    bounds,
    heightTexture,
    heightTextures: { base: heightTexture, far: farTexture },
    worldBounds: wb,
  };
}

function mockHeightTexture(t) {
  const b = t.bounds;
  const W = 512;
  const H = 560;
  const half = new Uint16Array(W * H);
  for (let j = 0; j < H; j++) {
    for (let i = 0; i < W; i++) {
      const x = b.minX + ((i + 0.5) / W) * (b.maxX - b.minX);
      const z = b.minZ + ((j + 0.5) / H) * (b.maxZ - b.minZ);
      half[j * W + i] = THREE.DataUtils.toHalfFloat(t.getHeight(x, z));
    }
  }
  const tex = new THREE.DataTexture(half, W, H, THREE.RedFormat, THREE.HalfFloatType);
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

// ---------------------------------------------------------------------------------------------
// meshes

function terrainMesh(t, bounds, cell, { map = null, sink = 0, colors = true } = {}) {
  const w = bounds.maxX - bounds.minX;
  const d = bounds.maxZ - bounds.minZ;
  const nx = Math.round(w / cell);
  const nz = Math.round(d / cell);
  const geo = new THREE.PlaneGeometry(w, d, nx, nz);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.getAttribute('position');
  const uv = geo.getAttribute('uv');
  const col = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  for (let k = 0; k < pos.count; k++) {
    const x = pos.getX(k) + bounds.minX + w / 2;
    const z = pos.getZ(k) + bounds.minZ + d / 2;
    const h = t.getHeight(x, z);
    pos.setXYZ(k, x, h - sink, z);
    uv.setXY(k, (x - bounds.minX) / w, 1 - (z - bounds.minZ) / d);
    if (colors) {
      const e = 40;
      const slope = Math.hypot(t.getHeight(x + e, z) - t.getHeight(x - e, z), t.getHeight(x, z + e) - t.getHeight(x, z - e)) / (2 * e);
      const urban = !REAL && x > -11200 && x < -4200 && z > -20800 && z < 12000 && h < 160 && h > 2;
      if (h < 0.5) c.setRGB(0.16, 0.15, 0.12);
      else if (h < 3) c.setRGB(0.42, 0.38, 0.3);
      else if (urban) c.setRGB(0.22, 0.21, 0.2).lerp(new THREE.Color(0.3, 0.27, 0.24), Math.random() * 0.5);
      else if (slope > 0.45) c.setRGB(0.25, 0.22, 0.18);
      else c.setRGB(0.19, 0.2, 0.1).lerp(new THREE.Color(0.1, 0.14, 0.07), Math.min(1, h / 500));
      col[k * 3] = c.r;
      col[k * 3 + 1] = c.g;
      col[k * 3 + 2] = c.b;
    }
  }
  if (colors) geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.computeVertexNormals();
  const mat = new THREE.MeshLambertMaterial({ vertexColors: colors, map });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.castShadow = true;
  return mesh;
}

function buildings(t, cx, cz, count, seed = 3) {
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const geo = new THREE.BoxGeometry(1, 1, 1);
  geo.translate(0, 0.5, 0);
  const mat = new THREE.MeshStandardMaterial({ color: 0x8a939c, roughness: 0.45, metalness: 0.35, emissive: 0xffc47a, emissiveIntensity: 0 });
  const mesh = new THREE.InstancedMesh(geo, mat, count);
  const m = new THREE.Matrix4();
  for (let i = 0; i < count; i++) {
    const x = cx + (rnd() - 0.5) * 1800;
    const z = cz + (rnd() - 0.5) * 1400;
    const h = 20 + Math.pow(rnd(), 2.5) * 240;
    const w = 25 + rnd() * 35;
    m.compose(new THREE.Vector3(x, t.getHeight(x, z) - 2, z), new THREE.Quaternion(), new THREE.Vector3(w, h, w * (0.7 + rnd() * 0.6)));
    mesh.setMatrixAt(i, m);
  }
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function standInAircraft() {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0xe8ecf0, roughness: 0.35, metalness: 0.4 });
  const fus = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.6, 36, 16), mat);
  fus.rotation.x = Math.PI / 2;
  const wing = new THREE.Mesh(new THREE.BoxGeometry(34, 0.5, 5), mat);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(12, 0.4, 3), mat);
  tail.position.set(0, 1, 16);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.4, 6, 4), mat);
  fin.position.set(0, 3.5, 16);
  for (const p of [fus, wing, tail, fin]) {
    p.castShadow = true;
    p.receiveShadow = true;
    g.add(p);
  }
  return g;
}

// ---------------------------------------------------------------------------------------------
// views

const VIEWS_MOCK = {
  gg: { cam: [-4500, 160, -21300], look: [-20000, 60, -22600] },
  low: { cam: [-2500, 9, -14500], look: [-20000, 20, -20500] },
  high: { cam: [7000, 3300, 3000], look: [-12000, 0, -21000] },
  inside: { cam: [-21000, 45, -14000], look: [-6000, 40, -15000] },
  above: { cam: [-20000, 720, -8000], look: [-9000, 120, -21000] },
  cloud: { cam: [0, 1650, 0], look: [0, 1550, -10000] },
  cumulus: { cam: [2000, 2100, 6000], look: [2000, 1700, -6000] },
  below: { cam: [2000, 250, 6000], look: [2000, 3000, -2000] },
  beach: { cam: [-10500, 60, -14000], look: [-25000, 20, -16500] },
  east: { cam: [-12000, 400, -20000], look: [5000, 50, -12000] },
};
const VIEWS_REAL = {
  gg: { cam: [-6400, 170, -21400], look: [-20000, 40, -23500] },
  low: { cam: [3500, 8, -17500], look: [-9000, 40, -22500] },
  sunrise: { cam: [2500, 30, -14000], look: [20000, 80, -13000] },
  high: { cam: [4000, 3200, 1500], look: [-9000, 0, -20500] },
  inside: { cam: [-16000, 45, -14000], look: [-6000, 40, -16000] },
  above: { cam: [-17000, 800, -9000], look: [-8000, 150, -20000] },
  city: { cam: [-2500, 450, -13500], look: [-1600, 120, -18700] },
  cloud: { cam: [-3000, 1650, -10000], look: [-3000, 1550, -20000] },
  east: { cam: [-12000, 400, -20000], look: [3000, 50, -18000] },
};
const VIEWS = REAL ? VIEWS_REAL : VIEWS_MOCK;
let viewName = params.get('view') || 'gg';

function applyView(name) {
  let v = VIEWS[name] ?? VIEWS.gg;
  if (params.has('cam')) {
    const c = params.get('cam').split(',').map(Number);
    const l = (params.get('look') || '0,0,0').split(',').map(Number);
    v = { cam: c, look: l };
  }
  viewName = name;
  ctx.camera.position.set(...v.cam);
  ctx.camera.lookAt(...v.look);
  ctx.camera.near = 0.5;
  ctx.camera.updateProjectionMatrix();
  // stand-in aircraft 90 m ahead of the camera, slightly below
  const fwd = new THREE.Vector3(...v.look).sub(new THREE.Vector3(...v.cam)).normalize();
  aircraft.position.copy(ctx.camera.position).addScaledVector(fwd, 95).add(new THREE.Vector3(0, -12, 0));
  aircraft.lookAt(aircraft.position.clone().add(fwd));
  aircraft.rotateY(Math.PI);
  aircraft.visible = params.get('aircraft') !== '0' && name !== 'high' && name !== 'cloud';
}

// ---------------------------------------------------------------------------------------------

const aircraft = standInAircraft();
ctx.scene.add(aircraft);
ctx.aircraftVisual = { holder: aircraft, info: { radius: 20 } };

const env = await envSystem.init(ctx);

let terrain;
if (REAL) {
  terrain = await loadRealTerrain();
  const wb = terrain.worldBounds;
  const tex = await new THREE.TextureLoader().loadAsync('/data/imagery-base.jpg');
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  ctx.scene.add(terrainMesh(terrain, wb, 110, { map: tex, colors: false }));
  const far = terrainMesh(terrain, { minX: -70000, maxX: 60000, minZ: -85000, maxZ: 60000 }, 600, { sink: 6 });
  ctx.scene.add(far);
  ctx.scene.add(buildings(terrain, -1400, -18600, 90));
} else {
  terrain = createMockTerrain();
  terrain.heightTexture = mockHeightTexture(terrain);
  ctx.scene.add(terrainMesh(terrain, { minX: -40000, maxX: 30000, minZ: -50000, maxZ: 20000 }, 130));
  ctx.scene.add(buildings(terrain, -6500, -18500, 70));
}
ctx.world.terrain = terrain; // env polls for it (Karl map + water depth)
const bmesh = ctx.scene.children.find((o) => o.isInstancedMesh);

applyView(viewName);
if (viewName === 'incloud') {
  // park the camera inside the nearest well-formed cloud (after the cloud field exists)
  env.update(1 / 60);
  const cl = ctx.env.debug.clouds;
  let best = null;
  for (const sl of cl.slots) {
    if (!sl.puffs || sl.presence < 0.9 || sl.puffs.length < 12) continue;
    const d = Math.hypot(sl.x, sl.z);
    if (!best || d < best.d) best = { sl, d };
  }
  if (best) {
    const px = best.sl.puffs.proxy;
    const x = best.sl.x + cl.drift.x + px.x;
    const z = best.sl.z + cl.drift.z + px.z;
    ctx.camera.position.set(x, px.y, z + px.r * 0.2);
    ctx.camera.lookAt(x + 4000, px.y - 100, z - 3000);
  }
}

const TIMES = [7.1, 9, 12, 16.5, 18.3, 18.6, 18.95, 19.4, 21, 2];
window.addEventListener('keydown', (e) => {
  if (e.code === 'KeyN') {
    const i = TIMES.findIndex((t) => t > ctx.env.timeOfDay + 0.01);
    ctx.env.setTimeOfDay(TIMES[(i < 0 ? 0 : i) % TIMES.length]);
  } else if (e.code === 'KeyF') S.set('fog', Math.max(0, S.fog - 0.1));
  else if (e.code === 'KeyG') S.set('fog', Math.min(1, S.fog + 0.1));
  else if (e.code === 'KeyC') S.set('clouds', Math.max(0, S.clouds - 0.1));
  else if (e.code === 'KeyV') S.set('clouds', Math.min(1, S.clouds + 0.1));
  else if (e.code === 'KeyH') info.classList.toggle('hidden');
  else if (/^Digit[1-8]$/.test(e.code)) applyView(Object.keys(VIEWS)[Number(e.code.slice(5)) - 1]);
});
let drag = null;
window.addEventListener('pointerdown', (e) => (drag = { x: e.clientX, y: e.clientY }));
window.addEventListener('pointerup', () => (drag = null));
window.addEventListener('pointermove', (e) => {
  if (!drag) return;
  const dx = e.clientX - drag.x;
  const dy = e.clientY - drag.y;
  drag = { x: e.clientX, y: e.clientY };
  const eu = new THREE.Euler().setFromQuaternion(ctx.camera.quaternion, 'YXZ');
  eu.y -= dx * 0.004;
  eu.x = Math.max(-1.5, Math.min(1.5, eu.x - dy * 0.004));
  ctx.camera.quaternion.setFromEuler(eu);
});

const hud = {
  update() {
    const e = ctx.env;
    if (bmesh) bmesh.material.emissiveIntensity = e.nightFactor * 0.9;
    if (info.classList.contains('hidden')) return;
    const r = ctx.renderer.info.render;
    const h = Math.floor(e.timeOfDay);
    const m = Math.round((e.timeOfDay - h) * 60);
    const p = ctx.camera.position;
    info.textContent =
      `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')} PDT  sun ${e.sunElevation.toFixed(1)}°  night ${e.nightFactor.toFixed(2)}\n` +
      `fog ${S.fog.toFixed(2)}  clouds ${S.clouds.toFixed(2)}  quality ${S.quality}  view ${viewName}\n` +
      `vis here ${(e.visibilityAt(p.x, p.y, p.z) / 1000).toFixed(2)} km  karl ${e.debug.karlReady ? 'ready' : '…'}\n` +
      `calls ${r.calls}  tris ${r.triangles}`;
  },
};

startLoop(ctx, [env, hud]);
