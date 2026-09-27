// Env sandbox: sky, sun/moon, clouds, haze, Karl the Fog and water over the real Bay Area terrain
// (decoded here from public/data/terrain.bin — a sandbox-only loader, the real one is the terrain
// agent's). Camera from URL params or presets; simple free-fly controls for manual testing.
import * as THREE from 'three';
import { createContext, startLoop } from '../src/core/context.js';
import { init as initEnv } from '../src/env/index.js';

const params = new URLSearchParams(location.search);
const num = (k, d) => (params.has(k) ? Number(params.get(k)) : d);
const vec = (k) => (params.has(k) ? params.get(k).split(',').map(Number) : null);

const ctx = createContext({ container: document.body });
window.__ctx = ctx;
window.__frames = 0;
const { scene, camera, settings } = ctx;

// settings from the URL (sandbox defaults: golden-hour-ish afternoon)
settings.set('timeOfDay', num('t', 17.8));
settings.set('fog', num('fog', 0.35));
settings.set('clouds', num('clouds', 0.35));
if (params.has('quality')) settings.set('quality', params.get('quality'));
if (params.has('wind')) {
  const [s, f] = vec('wind');
  settings.set('wind', { speedKt: s, fromDeg: f ?? 280 });
}
if (params.has('fov')) {
  camera.fov = num('fov', 65);
  camera.updateProjectionMatrix();
}

// ------------------------------------------------------------------------------------ camera presets
const VIEWS = {
  gg: { cam: [-6300, 240, -19700], look: [-10800, 60, -22700] }, // Presidio → out through the Golden Gate
  ggeast: { cam: [-3600, 160, -21900], look: [-9400, 70, -22100] }, // Bay near Alcatraz → the Gate
  sfo: { cam: [1400, 30, 900], look: [-3000, 160, -4200] }, // SFO looking NW at the peninsula
  karl: { cam: [-2600, 1500, -13800], look: [-10800, 60, -19200] }, // above the city, fog over the Sunset
  inside: { cam: [-10400, 110, -15000], look: [-7800, 90, -15600] }, // in the marine layer over the Sunset
  water: { cam: [-2400, 9, -23600], look: [-7400, 0, -23200] }, // just above the Bay waves
  high: { cam: [-2000, 3200, -6000], look: [-9500, 0, -21000] }, // 3 km up, looking NW
  city: { cam: [900, 420, -16200], look: [-2600, 40, -19300] }, // downtown, building shadows
  east: { cam: [-9200, 320, -17600], look: [2000, 900, -19800] }, // looking east over the city (moonrise)
  shadow: { cam: [28, 9, 26], look: [0, 3, 0], plane: [0, 2.2, 0] }, // mock aircraft on the ground
  above: { cam: [-9000, 2600, -12000], look: [-9800, 0, -19500] }, // top of the fog bank
};
const viewName = params.get('view') ?? 'gg';
const preset = VIEWS[viewName] ?? VIEWS.gg;
const camStart = vec('cam') ?? preset.cam;
const lookAt = vec('look') ?? preset.look;
camera.position.set(...camStart);
camera.lookAt(...lookAt);
camera.updateMatrixWorld();

// ------------------------------------------------------------------------------------ env
const env = await initEnv(ctx);

// ------------------------------------------------------------------------------------ mock aircraft
const plane = new THREE.Group();
{
  const m = new THREE.MeshStandardMaterial({ color: 0xe8e8ea, roughness: 0.45, metalness: 0.1 });
  const red = new THREE.MeshStandardMaterial({ color: 0xb02a22, roughness: 0.5 });
  const fus = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.45, 8, 16), m);
  fus.rotation.x = Math.PI / 2;
  const wing = new THREE.Mesh(new THREE.BoxGeometry(11, 0.18, 1.6), m);
  wing.position.set(0, 0.5, -0.4);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.12, 1), red);
  tail.position.set(0, 0.2, 3.6);
  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.6, 1.1), red);
  fin.position.set(0, 1.0, 3.6);
  for (const o of [fus, wing, tail, fin]) {
    o.castShadow = true;
    o.receiveShadow = true;
    plane.add(o);
  }
  const p = vec('plane') ?? preset.plane;
  if (p) plane.position.set(...p);
  else {
    const d = new THREE.Vector3();
    camera.getWorldDirection(d);
    plane.position.copy(camera.position).addScaledVector(d, 40).add(new THREE.Vector3(0, -6, 0));
    plane.lookAt(plane.position.clone().add(d));
    plane.rotateY(Math.PI);
  }
  scene.add(plane);
  ctx.aircraft = { id: 'mock', state: { position: plane.position } };
}

// ------------------------------------------------------------------------------------ terrain (real data)
function sampleLevel(L, x, z) {
  const fx = (x - L.minX) / L.dx;
  const fz = (z - L.minZ) / L.dz;
  if (fx < 0 || fz < 0 || fx > L.width - 1 || fz > L.height - 1) return null;
  const i = Math.min(Math.floor(fx), L.width - 2);
  const j = Math.min(Math.floor(fz), L.height - 2);
  const u = fx - i;
  const v = fz - j;
  const w = L.width;
  const h = L.h;
  const a = h[j * w + i];
  const b = h[j * w + i + 1];
  const c = h[(j + 1) * w + i];
  const d = h[(j + 1) * w + i + 1];
  return (a + (b - a) * u) * (1 - v) + (c + (d - c) * u) * v;
}

async function loadTerrain() {
  const meta = await (await fetch(ctx.dataUrl('terrain.json'))).json();
  const res = await fetch(ctx.dataUrl('terrain.bin'));
  const buf = await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const levels = {};
  for (const L of meta.levels) {
    const raw = new Int16Array(buf, L.byteOffset, L.width * L.height);
    const h = new Float32Array(L.width * L.height);
    for (let j = 0; j < L.height; j++) {
      let acc = 0;
      for (let i = 0; i < L.width; i++) {
        const k = j * L.width + i;
        acc = i === 0 ? raw[k] : acc + raw[k];
        h[k] = acc * meta.scale + meta.offset;
      }
    }
    levels[L.name] = { ...L, h };
  }
  return { meta, levels };
}

async function loadLandcover() {
  const img = new Image();
  img.src = ctx.dataUrl('landcover.png');
  await img.decode();
  const cv = document.createElement('canvas');
  cv.width = img.width;
  cv.height = img.height;
  const g = cv.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0);
  return { w: img.width, h: img.height, data: g.getImageData(0, 0, img.width, img.height).data };
}

function buildTerrainMesh(L, step, lc, bounds, skipInside) {
  const nx = Math.floor((L.width - 1) / step) + 1;
  const nz = Math.floor((L.height - 1) / step) + 1;
  const pos = new Float32Array(nx * nz * 3);
  const col = new Float32Array(nx * nz * 3);
  const c = new THREE.Color();
  const grass = new THREE.Color().setRGB(0.55, 0.47, 0.29, THREE.SRGBColorSpace);
  const green = new THREE.Color().setRGB(0.24, 0.33, 0.17, THREE.SRGBColorSpace);
  const urban = new THREE.Color().setRGB(0.55, 0.53, 0.5, THREE.SRGBColorSpace);
  const sand = new THREE.Color().setRGB(0.72, 0.66, 0.52, THREE.SRGBColorSpace);
  const seabed = new THREE.Color().setRGB(0.3, 0.3, 0.25, THREE.SRGBColorSpace);
  for (let jj = 0; jj < nz; jj++) {
    for (let ii = 0; ii < nx; ii++) {
      const i = Math.min(ii * step, L.width - 1);
      const j = Math.min(jj * step, L.height - 1);
      const x = L.minX + i * L.dx;
      const z = L.minZ + j * L.dz;
      const h = L.h[j * L.width + i];
      const k = jj * nx + ii;
      pos[k * 3] = x;
      pos[k * 3 + 1] = h;
      pos[k * 3 + 2] = z;
      let veg = 0.3;
      let urb = 0.2;
      if (lc && x >= bounds.minX && x <= bounds.maxX && z >= bounds.minZ && z <= bounds.maxZ) {
        const px = Math.min(lc.w - 1, Math.floor(((x - bounds.minX) / (bounds.maxX - bounds.minX)) * lc.w));
        const pz = Math.min(lc.h - 1, Math.floor(((z - bounds.minZ) / (bounds.maxZ - bounds.minZ)) * lc.h));
        const o = (pz * lc.w + px) * 4;
        veg = lc.data[o + 1] / 255;
        urb = lc.data[o + 2] / 255;
      }
      c.copy(grass).lerp(green, veg * 0.9).lerp(urban, Math.min(1, urb * 1.2));
      if (h < 4 && urb < 0.3) c.lerp(sand, 0.6);
      if (h < 0) c.copy(seabed);
      col[k * 3] = c.r;
      col[k * 3 + 1] = c.g;
      col[k * 3 + 2] = c.b;
    }
  }
  const idx = [];
  for (let jj = 0; jj < nz - 1; jj++) {
    for (let ii = 0; ii < nx - 1; ii++) {
      const a = jj * nx + ii;
      const b = a + 1;
      const d = a + nx;
      const e = d + 1;
      const hs = [pos[a * 3 + 1], pos[b * 3 + 1], pos[d * 3 + 1], pos[e * 3 + 1]];
      if (Math.max(...hs) < -2) continue; // deep water: the sea surface covers it
      if (skipInside) {
        const x = pos[a * 3];
        const z = pos[a * 3 + 2];
        const x2 = pos[e * 3];
        const z2 = pos[e * 3 + 2];
        if (x >= skipInside.minX && x2 <= skipInside.maxX && z >= skipInside.minZ && z2 <= skipInside.maxZ) continue;
      }
      idx.push(a, d, b, b, d, e);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

let terrainInfo = 'none';
if (params.get('noterrain') !== '1') {
  try {
    const [{ levels }, lc] = await Promise.all([loadTerrain(), loadLandcover().catch(() => null)]);
    const base = levels.base;
    const far = levels.far;
    const bounds = { minX: base.minX, maxX: base.maxX, minZ: base.minZ, maxZ: base.maxZ };
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });
    const gBase = buildTerrainMesh(base, num('tstep', 5), lc, bounds, null);
    const mBase = new THREE.Mesh(gBase, mat);
    mBase.receiveShadow = true;
    mBase.castShadow = true;
    scene.add(mBase);
    const gFar = buildTerrainMesh(far, 1, null, bounds, bounds);
    const mFar = new THREE.Mesh(gFar, mat);
    mFar.receiveShadow = true;
    scene.add(mFar);
    const getHeight = (x, z) => sampleLevel(base, x, z) ?? sampleLevel(far, x, z) ?? -200;
    // height texture (half res of the base level), row 0 = north (minZ)
    const s = 2;
    const tw = Math.floor(base.width / s);
    const th = Math.floor(base.height / s);
    const hd = new Float32Array(tw * th);
    for (let j = 0; j < th; j++) for (let i = 0; i < tw; i++) hd[j * tw + i] = base.h[j * s * base.width + i * s];
    const heightTexture = new THREE.DataTexture(hd, tw, th, THREE.RedFormat, THREE.FloatType);
    heightTexture.magFilter = heightTexture.minFilter = THREE.LinearFilter;
    heightTexture.needsUpdate = true;
    // Arrives *after* env init, like in the real app.
    ctx.world.terrain = {
      getHeight,
      isWater: (x, z) => getHeight(x, z) < 0.5,
      bounds: { minX: base.minX, maxX: base.minX + (tw - 1) * s * base.dx, minZ: base.minZ, maxZ: base.minZ + (th - 1) * s * base.dz },
      heightTexture,
    };
    terrainInfo = `real (${gBase.index.count / 3 + gFar.index.count / 3} tris)`;
    // mock buildings: downtown towers + Sunset houses (shadow + fog tests)
    const box = new THREE.BoxGeometry(1, 1, 1);
    box.translate(0, 0.5, 0);
    const bmat = new THREE.MeshStandardMaterial({ color: 0xc9c4ba, roughness: 0.8 });
    const N = 900;
    const inst = new THREE.InstancedMesh(box, bmat, N);
    const m4 = new THREE.Matrix4();
    let k = 0;
    const rand = (() => {
      let s0 = 7;
      return () => ((s0 = (s0 * 16807) % 2147483647) / 2147483647);
    })();
    for (let n = 0; n < N; n++) {
      const downtown = n < 380;
      const x = downtown ? -2900 + rand() * 2500 : -11200 + rand() * 3600;
      const z = downtown ? -19900 + rand() * 2600 : -16200 + rand() * 3300;
      const gh = getHeight(x, z);
      if (gh < 1) continue;
      const w = downtown ? 25 + rand() * 40 : 12 + rand() * 10;
      const hh = downtown ? 20 + Math.pow(rand(), 2.5) * 220 : 8 + rand() * 5;
      m4.makeScale(w, hh, w * (0.7 + rand() * 0.6)).setPosition(x, gh - 1, z);
      inst.setMatrixAt(k++, m4);
    }
    inst.count = k;
    inst.castShadow = true;
    inst.receiveShadow = true;
    scene.add(inst);
    // keep the mock plane on the ground in the 'shadow' view
    if (viewName === 'shadow') plane.position.y = getHeight(plane.position.x, plane.position.z) + 2.2;
  } catch (err) {
    console.error('terrain load failed', err);
    terrainInfo = 'failed: ' + err.message;
  }
}

// ------------------------------------------------------------------------------------ controls
const keys = new Set();
addEventListener('keydown', (e) => {
  keys.add(e.code);
  if (e.code === 'BracketRight') settings.set('timeOfDay', (settings.timeOfDay + 0.5) % 24);
  if (e.code === 'BracketLeft') settings.set('timeOfDay', (settings.timeOfDay + 23.5) % 24);
  if (e.code === 'KeyF') settings.set('fog', settings.fog > 0.7 ? 0 : Math.round((settings.fog + 0.25) * 100) / 100);
  if (e.code === 'KeyC') settings.set('clouds', settings.clouds > 0.8 ? 0 : Math.round((settings.clouds + 0.25) * 100) / 100);
  const vn = Object.keys(VIEWS)[Number(e.key) - 1];
  if (vn && /Digit/.test(e.code)) {
    camera.position.set(...VIEWS[vn].cam);
    camera.lookAt(...VIEWS[vn].look);
  }
});
addEventListener('keyup', (e) => keys.delete(e.code));
let drag = null;
addEventListener('pointerdown', (e) => (drag = { x: e.clientX, y: e.clientY }));
addEventListener('pointerup', () => (drag = null));
addEventListener('pointermove', (e) => {
  if (!drag) return;
  const dx = e.clientX - drag.x;
  const dy = e.clientY - drag.y;
  drag = { x: e.clientX, y: e.clientY };
  const eul = new THREE.Euler().setFromQuaternion(camera.quaternion, 'YXZ');
  eul.y -= dx * 0.004;
  eul.x = Math.max(-1.5, Math.min(1.5, eul.x - dy * 0.004));
  camera.quaternion.setFromEuler(eul);
});

const info = document.getElementById('info');
if (params.get('hud') === '0') {
  info.style.display = 'none';
  document.getElementById('help').style.display = 'none';
}
const fwd = new THREE.Vector3();
const right = new THREE.Vector3();
startLoop(ctx, [env], {
  before(dt) {
    const sp = (keys.has('ShiftLeft') ? 800 : 120) * dt;
    camera.getWorldDirection(fwd);
    right.crossVectors(fwd, camera.up).normalize();
    if (keys.has('KeyW')) camera.position.addScaledVector(fwd, sp);
    if (keys.has('KeyS')) camera.position.addScaledVector(fwd, -sp);
    if (keys.has('KeyD')) camera.position.addScaledVector(right, sp);
    if (keys.has('KeyA')) camera.position.addScaledVector(right, -sp);
    if (keys.has('KeyE')) camera.position.y += sp;
    if (keys.has('KeyQ')) camera.position.y -= sp;
    camera.updateMatrixWorld();
  },
  after() {
    window.__frames++;
    const r = ctx.renderer.info.render;
    const e = ctx.env;
    info.textContent =
      `t ${e.timeOfDay.toFixed(2)}h  sun ${e.sunElevation.toFixed(1)}°  night ${e.nightFactor.toFixed(2)}  fog ${settings.fog}  clouds ${settings.clouds}  q ${settings.quality}\n` +
      `calls ${r.calls}  tris ${r.triangles}  lut ${e.debug.lutMs.toFixed(1)}ms  marine ${e.debug.marineSource} ${e.debug.marineMs.toFixed(0)}ms  terrain ${terrainInfo}\n` +
      `cam ${camera.position.toArray().map((v) => v.toFixed(0)).join(',')}  karl@cam ${e.marineDensityAt(camera.position.x, camera.position.y, camera.position.z).toFixed(2)}  vis ${(e.visibilityAt(camera.position.x, camera.position.y, camera.position.z) / 1000).toFixed(1)}km  fps ${ctx.fps ?? ''}`;
  },
});
