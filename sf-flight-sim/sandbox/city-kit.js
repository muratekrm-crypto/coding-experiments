// Shared helpers for the city + landmarks sandboxes (sandbox-only code).
//  - fallback lights/fog when the env system is still a placeholder
//  - fallback terrain (decodes public/data/terrain.bin) when the terrain system is a placeholder
//  - orbit camera, stats overlay, time-of-day / night factor from the URL
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { latLonToLocal } from '../src/core/geo.js';

export const params = new URLSearchParams(location.search);

export function timeFromParams(ctx) {
  const t = params.get('time');
  let hours = 13;
  if (t === 'night') hours = 22;
  else if (t === 'dusk') hours = 19.6;
  else if (t === 'day') hours = 13;
  else if (t != null && !Number.isNaN(Number(t))) hours = Number(t);
  ctx.settings.set('timeOfDay', hours);
  return hours;
}

/** Try the real env system; otherwise add simple sun/hemisphere lights + fog. */
export async function setupEnv(ctx, hours) {
  try {
    const env = await import('../src/env/index.js');
    const sys = await env.init(ctx);
    if (ctx.env?.sun) return sys;
  } catch (e) {
    console.warn('env init failed', e);
  }
  const night = hours < 6 || hours > 20 ? 1 : hours > 19 || hours < 7 ? 0.5 : 0;
  const sun = new THREE.DirectionalLight(0xfff1e0, night ? 0.05 : 2.6);
  const elev = night ? -0.3 : hours > 18 ? 0.12 : 0.75;
  const dir = new THREE.Vector3(-0.45, elev, 0.55).normalize();
  sun.position.copy(dir).multiplyScalar(5000);
  ctx.scene.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight(night ? 0x223355 : 0xbfd8f0, night ? 0x0a0c10 : 0x6b665c, night ? 0.25 : 1.1);
  ctx.scene.add(hemi);
  const sky = night ? 0x0a1224 : hours > 19 ? 0xe8a878 : 0x9ec5e8;
  ctx.scene.background = new THREE.Color(sky);
  ctx.scene.fog = new THREE.FogExp2(sky, night ? 0.000025 : 0.000035);
  ctx.env = { sun, sunDirection: dir, nightFactor: night };
  return { update() {} };
}

// --- fallback terrain -------------------------------------------------------------------------
async function loadTerrainFallback(ctx) {
  const meta = await (await fetch(ctx.dataUrl('terrain.json'))).json();
  const res = await fetch(ctx.dataUrl('terrain.bin'));
  const ds = new DecompressionStream('gzip');
  const buf = await new Response(res.body.pipeThrough(ds)).arrayBuffer();
  const levels = meta.levels.map((L) => {
    const raw = new Int16Array(buf, L.byteOffset, L.width * L.height);
    const h = new Float32Array(L.width * L.height);
    for (let j = 0; j < L.height; j++) {
      let acc = 0;
      for (let i = 0; i < L.width; i++) {
        const v = raw[j * L.width + i];
        acc = i === 0 ? v : acc + v;
        h[j * L.width + i] = acc * meta.scale + meta.offset;
      }
    }
    return { ...L, h };
  });
  const sample = (L, x, z) => {
    const fx = (x - L.minX) / L.dx;
    const fz = (z - L.minZ) / L.dz;
    const i = Math.floor(fx);
    const j = Math.floor(fz);
    if (i < 0 || j < 0 || i >= L.width - 1 || j >= L.height - 1) return null;
    const tx = fx - i;
    const tz = fz - j;
    const o = j * L.width + i;
    const a = L.h[o] * (1 - tx) + L.h[o + 1] * tx;
    const b = L.h[o + L.width] * (1 - tx) + L.h[o + L.width + 1] * tx;
    return a * (1 - tz) + b * tz;
  };
  const [far, base, hi] = levels;
  const getHeight = (x, z) => sample(hi, x, z) ?? sample(base, x, z) ?? sample(far, x, z) ?? -50;
  return { getHeight, isWater: (x, z) => getHeight(x, z) <= 0.5, bounds: meta.bounds };
}

function terrainMesh(terrain, cx, cz, size, step) {
  const n = Math.floor(size / step) + 1;
  const geo = new THREE.PlaneGeometry(size, size, n - 1, n - 1);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const col = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  for (let k = 0; k < pos.count; k++) {
    const x = pos.getX(k) + cx;
    const z = pos.getZ(k) + cz;
    const h = terrain.getHeight(x, z);
    pos.setY(k, h);
    if (h < 0.3) c.setRGB(0.25, 0.27, 0.22);
    else c.setRGB(0.36 + Math.min(h, 300) / 1200, 0.38 + Math.min(h, 300) / 1500, 0.28);
    col[k * 3] = c.r;
    col[k * 3 + 1] = c.g;
    col[k * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
  m.position.set(cx, 0, cz);
  m.receiveShadow = true;
  return m;
}

export async function setupTerrain(ctx, { center, size = 26000, step = 50 } = {}) {
  if (params.get('terrain') === '0') return null;
  try {
    const mod = await import('../src/world/terrain/index.js');
    const sys = await mod.init(ctx);
    if (ctx.world.terrain) return sys;
  } catch (e) {
    console.warn('terrain system init failed', e);
  }
  try {
    const t = await loadTerrainFallback(ctx);
    ctx.world.terrain = t;
    const c = center ?? latLonToLocal(37.78, -122.43);
    ctx.scene.add(terrainMesh(t, c.x, c.z, size, step));
  } catch (e) {
    console.warn('fallback terrain failed', e);
  }
  return null;
}

export function addWater(ctx) {
  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(200000, 200000),
    new THREE.MeshStandardMaterial({ color: 0x2f5570, roughness: 0.35, metalness: 0.1 }),
  );
  water.rotation.x = -Math.PI / 2;
  water.position.y = 0;
  water.receiveShadow = true;
  ctx.scene.add(water);
  return water;
}

export function setupOrbit(ctx, { from, to }) {
  const controls = new OrbitControls(ctx.camera, ctx.renderer.domElement);
  ctx.camera.position.set(from.x, from.y, from.z);
  controls.target.set(to.x, to.y, to.z);
  controls.maxDistance = 60000;
  controls.update();
  return controls;
}

export function statsOverlay(ctx, extra) {
  const el = document.createElement('div');
  el.style.cssText = 'position:fixed;left:8px;top:8px;color:#fff;font:12px/1.4 monospace;background:#0008;padding:6px 8px;border-radius:4px;white-space:pre;pointer-events:none';
  document.body.appendChild(el);
  ctx.renderer.info.autoReset = true;
  window.__stats = () => {
    const i = ctx.renderer.info;
    return { calls: i.render.calls, triangles: i.render.triangles, geometries: i.memory.geometries, ...(extra?.() ?? {}) };
  };
  let t = 0;
  return {
    update(dt) {
      t += dt;
      if (t < 0.5) return;
      t = 0;
      el.textContent = JSON.stringify(window.__stats(), null, 1).replace(/[{}"]/g, '');
    },
  };
}

/** Local position helper: lat/lon + altitude -> Vector3 */
export function ll(lat, lon, y = 0) {
  const p = latLonToLocal(lat, lon);
  return new THREE.Vector3(p.x, y, p.z);
}
