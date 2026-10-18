// Env sandbox: the real env system over a mock coastline (default) or the real terrain data.
//   /sandbox/env.html?preset=noon&manual=1
//   presets: sunrise, noon, golden, sunset, dusk, night, moon, moon-rise, karl-above, karl-gate,
//            karl-inside, karl-sunset, coast, backlit (cumulus toward the sun), clouds-above,
//            clouds-below, clouds-inside, clouds-under, clouds-far, clouds-golden, clouds-near-below,
//            clouds-horizon, clouds-cruise, water
//   window.__preset(name, overrides) applies a preset at runtime (batch captures in ONE page load)
//   (fog presets are meant for &terrain=real; the mock coastline is for sky/light/cloud/water checks)
//   extra: &terrain=real (real DEM + land cover), &time=19, &fog=0.6, &clouds=0.5, &quality=low,
//          &cam=x,y,z&look=x,y,z, &fov=60, &hud=0, &plane=0 (hide the shadow-test aircraft),
//          &tone=aces|agx|neutral (tone-mapping comparison)
import * as THREE from 'three';
import { createContext, startLoop } from '../src/core/context.js';

const params = new URLSearchParams(location.search);
const hud = document.getElementById('hud');
if (params.get('hud') === '0') hud.classList.add('hidden');
const log = (s) => (hud.textContent = s);

const PRESETS = {
  noon: { time: 13, fog: 0.35, clouds: 0.35, cam: [-1500, 700, -11000], look: [-9000, 0, -21000] },
  sunrise: { time: 7.25, fog: 0.35, clouds: 0.3, cam: [-9000, 400, -19000], look: [6000, 200, -17000] },
  golden: { time: 18.3, fog: 0.35, clouds: 0.3, cam: [-3000, 500, -17000], look: [-16000, 50, -19000] },
  sunset: { time: 18.95, fog: 0.35, clouds: 0.3, cam: [-6000, 300, -19500], look: [-18000, 0, -21500] },
  dusk: { time: 19.4, fog: 0.35, clouds: 0.3, cam: [2000, 600, -12000], look: [-6000, 0, -19000] },
  night: { time: 22.5, fog: 0.35, clouds: 0.25, cam: [2500, 500, -12500], look: [-5000, 0, -19000] },
  'karl-above': { time: 15, fog: 0.9, clouds: 0.25, cam: [-2500, 900, -13000], look: [-9500, 0, -21500] },
  'karl-gate': { time: 17, fog: 0.6, clouds: 0.2, cam: [-4500, 230, -20800], look: [-11000, 60, -22200] },
  'karl-inside': { time: 15, fog: 0.9, clouds: 0.2, cam: [-9500, 25, -19500], look: [-11500, 20, -21500] },
  'karl-sunset': { time: 18.7, fog: 0.85, clouds: 0.25, cam: [-3500, 800, -15000], look: [-12000, 0, -21000] },
  coast: { time: 16.5, fog: 0.35, clouds: 0.3, cam: [-2000, 2400, -9000], look: [-12500, 0, -19000] },
  backlit: { time: 16.5, fog: 0.35, clouds: 0.45, cam: [-4000, 300, -16000], look: [-14000, 1300, -12000] },
  'clouds-above': { time: 14, fog: 0.35, clouds: 0.6, cam: [-4000, 3300, -14000], look: [-9000, 1500, -22000] },
  'clouds-below': { time: 16, fog: 0.2, clouds: 0.6, cam: [-4000, 250, -15000], look: [-7000, 1500, -20000] },
  'clouds-inside': { time: 14, fog: 0.2, clouds: 0.7, incloud: true, cam: [-4000, 1700, -15000], look: [-7000, 1700, -20000] },
  // just below the bases of a big nearby cumulus, looking ~30 deg up at it (flat base, no hanging puffs)
  'clouds-under': { time: 15, fog: 0.2, clouds: 0.45, underCloud: true, plane: false, cam: [-4000, 1100, -15000], look: [-7000, 1600, -20000] },
  // distant fair-weather cumulus on the horizon (flat bases, no cotton balls)
  'clouds-far': { time: 15.5, fog: 0.2, clouds: 0.35, plane: false, fov: 50, cam: [-2000, 450, -12000], look: [-9000, 900, -26000] },
  'clouds-golden': { time: 18.3, fog: 0.2, clouds: 0.45, plane: false, cam: [-2000, 600, -14000], look: [-14000, 1300, -22000] },
  // nearby cumulus 1.5-3 km away seen from below at ~12-40 deg (one connected mass each, no stacked balls)
  'clouds-near-below': { time: 15, fog: 0.2, clouds: 0.6, plane: false, cam: [-3000, 500, -15000], look: [3000, 1800, -15000] },
  // high coverage: the field continues to the horizon (far LOD + far sheet), no clear strip above it
  'clouds-horizon': { time: 15, fog: 0.2, clouds: 0.85, plane: false, fov: 50, cam: [-2000, 600, -12000], look: [-9000, 1100, -40000] },
  // cruise altitude over a 0.85 layer: clouds out to the horizon, not a disc under the aircraft
  'clouds-cruise': { time: 14, fog: 0.2, clouds: 0.85, plane: false, cam: [-4000, 8500, -6000], look: [-9000, 1500, -30000] },
  // (cameras over mock WATER: in the strait between the mock SF and Marin / over the mock Bay)
  water: { time: 17.6, fog: 0.2, clouds: 0.3, cam: [-6500, 40, -22000], look: [-15000, 0, -22300] },
  moon: { time: 21.2, fog: 0.35, clouds: 0.15, lookMoon: true, cam: [2000, 60, -19000], look: [0, 0, 0] },
  'moon-rise': { time: 19.75, fog: 0.35, clouds: 0.15, lookMoon: true, cam: [2000, 40, -19000], look: [0, 0, 0] },
};
const presetName = params.get('preset') ?? 'noon';
const preset = { ...PRESETS.noon, ...(PRESETS[presetName] ?? {}) };
const num = (k, d) => (params.has(k) ? Number(params.get(k)) : d);
const vec = (k, d) => (params.has(k) ? params.get(k).split(',').map(Number) : d);

const ctx = createContext();
window.__ctx = ctx;
ctx.manual = params.has('manual');
if (params.has('quality')) ctx.settings.quality = params.get('quality');
ctx.settings.timeOfDay = num('time', preset.time);
ctx.settings.fog = num('fog', preset.fog);
ctx.settings.clouds = num('clouds', preset.clouds);
const tone = params.get('tone');
if (tone === 'agx') ctx.renderer.toneMapping = THREE.AgXToneMapping;
if (tone === 'neutral') ctx.renderer.toneMapping = THREE.NeutralToneMapping;

// ------------------------------------------------------------------ mock coastline (SF-like layout)
const smooth = (e0, e1, x) => {
  const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0)));
  return t * t * (3 - 2 * t);
};
function mockLand(x, z) {
  // signed "landness" in metres (> 0 land): SF peninsula, Marin headlands, East Bay
  const coast = -11600 + 500 * Math.sin(z / 2600) + 300 * Math.sin(z / 900);
  const bayShore = (z < -9000 ? -1600 : -1600 + (z + 9000) * 0.45) + 350 * Math.sin(z / 1700);
  const north = -21300 + 250 * Math.sin(x / 1300);
  const pen = Math.min(x - coast, bayShore - x, z - north);
  const marinS = -23050 + 300 * Math.sin(x / 1100);
  const marin = Math.min(marinS - z, x + 17000, -3800 - x + 900 * Math.sin(z / 1500));
  const northShore = Math.min(-31000 - z, x + 17000); // the bay is closed to the north (San Pablo)
  const east = x - (13000 + 1500 * Math.sin(z / 5000));
  const alcatraz = 260 - Math.hypot(x + 3900, z + 22850);
  return Math.max(pen, marin, east, alcatraz, northShore);
}
function mockHeight(x, z) {
  const l = mockLand(x, z);
  if (l < 0) {
    const ocean = smooth(-6000, -14000, x) * smooth(-21000, -23500, z) + smooth(-9000, -13500, x);
    return Math.max(-8 + l * 0.02, -(14 + 60 * Math.min(1, ocean)));
  }
  const ridge = 260 * Math.exp(-(((x + 6900) / 1500) ** 2) - (((z + 17300) / 2200) ** 2));
  const bruno = 300 * Math.exp(-(((x + 4500) / 2200) ** 2) - (((z + 8500) / 1500) ** 2));
  const marinH = z < -22500 ? 520 * smooth(-23000, -26000, z) * smooth(-17000, -12000, x) : 0;
  const eastH = x > 14000 ? 420 * smooth(16000, 22000, x) : 0;
  // west-side dunes/hills (like the Sunset/Richmond rising from Ocean Beach)
  const coastX = -11600 + 500 * Math.sin(z / 2600);
  const rise = 85 * smooth(0, 3500, x - coastX);
  const rolling = 25 + rise + 18 * Math.sin(x / 700) * Math.sin(z / 900) + 12 * Math.sin((x + z) / 330);
  const alc = l > 0 && Math.hypot(x + 3900, z + 22850) < 300 ? 40 : 0;
  const base = Math.max(rolling + ridge + bruno + marinH + eastH, alc);
  return Math.min(l * 0.06, 1) * base + 1;
}
const mockTerrain = {
  getHeight: mockHeight,
  isWater: (x, z) => mockLand(x, z) < 0,
  bounds: { minX: -30000, minZ: -40000, maxX: 30000, maxZ: 20000 },
};

// ------------------------------------------------------------------ terrain mesh
function buildTerrainMesh(t, { minX, minZ, maxX, maxZ, step }, colorAt) {
  const nx = Math.round((maxX - minX) / step) + 1;
  const nz = Math.round((maxZ - minZ) / step) + 1;
  const pos = new Float32Array(nx * nz * 3);
  const col = new Float32Array(nx * nz * 3);
  const c = new THREE.Color();
  for (let j = 0; j < nz; j++) {
    for (let i = 0; i < nx; i++) {
      const x = minX + i * step;
      const z = minZ + j * step;
      const h = t.getHeight(x, z);
      const k = j * nx + i;
      pos.set([x, h, z], k * 3);
      colorAt(x, z, h, c);
      col.set([c.r, c.g, c.b], k * 3);
    }
  }
  const idx = new Uint32Array((nx - 1) * (nz - 1) * 6);
  let o = 0;
  for (let j = 0; j < nz - 1; j++) {
    for (let i = 0; i < nx - 1; i++) {
      const a = j * nx + i;
      idx.set([a, a + nx, a + 1, a + 1, a + nx, a + nx + 1], o);
      o += 6;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 }));
  m.receiveShadow = true;
  m.name = 'sandbox-terrain';
  return m;
}

function mockColor(x, z, h, c) {
  if (h < 0.5) return c.setRGB(0.32, 0.3, 0.24);
  if (h < 3) return c.setRGB(0.55, 0.5, 0.38);
  const n = 0.5 + 0.25 * Math.sin(x / 210 + Math.sin(z / 330) * 2) + 0.25 * Math.sin(z / 170 + Math.sin(x / 260) * 2);
  const city = x > -11000 && x < -1500 && z > -21000 && z < -9000 && h < 160;
  if (city) return c.setRGB(0.11 + 0.08 * n, 0.11 + 0.075 * n, 0.115 + 0.07 * n);
  const t = Math.min(1, h / 500);
  return c.setRGB(0.12 + 0.2 * t + 0.08 * n, 0.15 + 0.1 * t + 0.05 * n, 0.07 + 0.07 * t);
}

async function realTerrain() {
  const { loadTerrainData } = await import('../src/world/terrain/heightfield.js');
  const { loadLandcover } = await import('../src/data/landcover.js');
  const [buf, meta, lc] = await Promise.all([ctx.data.binary('terrain.bin'), ctx.data.json('terrain.json'), loadLandcover('landcover.png')]);
  const t = loadTerrainData(buf, meta, { landcover: lc });
  const s = { water: 0, tree: 0, built: 0, grass: 0 };
  const colorAt = (x, z, h, c) => {
    lc.sample(x, z, s);
    if (s.water > 0.5 && h < 1) return c.setRGB(0.3, 0.28, 0.22);
    const bare = Math.max(0, 1 - s.tree - s.built - s.grass);
    c.setRGB(
      0.07 * s.tree + 0.3 * s.built + 0.32 * s.grass + 0.42 * bare,
      0.11 * s.tree + 0.3 * s.built + 0.33 * s.grass + 0.37 * bare,
      0.05 * s.tree + 0.31 * s.built + 0.16 * s.grass + 0.27 * bare,
    );
    return c;
  };
  return { t, colorAt };
}

// ------------------------------------------------------------------ props (towers, bridge, lights)
function addProps(t) {
  const group = new THREE.Group();
  group.name = 'sandbox-props';
  const glass = new THREE.MeshStandardMaterial({ color: 0x8a96a3, roughness: 0.35, metalness: 0.4 });
  const concrete = new THREE.MeshStandardMaterial({ color: 0xb8b2a6, roughness: 0.85 });
  const red = new THREE.MeshStandardMaterial({ color: 0xb8402f, roughness: 0.6 });
  const box = new THREE.BoxGeometry(1, 1, 1);
  const towers = [
    [-1583, -18699, 326, 52, glass],
    [-1350, -18300, 260, 40, concrete],
    [-1800, -18200, 200, 45, glass],
    [-1250, -19000, 180, 38, concrete],
    [-2000, -18900, 150, 36, glass],
  ];
  for (const [x, z, h, w, m] of towers) {
    const g = t.getHeight(x, z);
    const b = new THREE.Mesh(box, m);
    b.scale.set(w, h, w);
    b.position.set(x, g + h / 2, z);
    b.castShadow = b.receiveShadow = true;
    group.add(b);
  }
  // Sutro-like mast
  {
    const x = -7300;
    const z = -17320;
    const g = t.getHeight(x, z);
    const b = new THREE.Mesh(box, red);
    b.scale.set(10, 298, 10);
    b.position.set(x, g + 149, z);
    group.add(b);
  }
  // Golden-Gate-like bridge: two towers + deck
  const ggA = new THREE.Vector3(-8610, 0, -20732);
  const ggB = new THREE.Vector3(-8986, 0, -23421);
  for (const p of [ggA, ggB]) {
    const b = new THREE.Mesh(box, red);
    b.scale.set(30, 227, 15);
    b.position.set(p.x, 113.5, p.z);
    b.castShadow = true;
    group.add(b);
  }
  {
    const d = new THREE.Mesh(box, red);
    const len = ggA.distanceTo(ggB) + 1200;
    d.scale.set(27, 8, len);
    d.position.set((ggA.x + ggB.x) / 2, 67, (ggA.z + ggB.z) / 2);
    d.rotation.y = Math.atan2(ggB.x - ggA.x, ggB.z - ggA.z);
    d.castShadow = d.receiveShadow = true;
    group.add(d);
  }
  ctx.scene.add(group);

  // street-light sprites (additive, env fog attenuates them)
  const pts = [];
  for (let i = 0; i < 2400; i++) {
    const x = -11000 + Math.random() * 9500;
    const z = -21000 + Math.random() * 12000;
    const h = t.getHeight(x, z);
    if (h < 1 || h > 180) continue;
    pts.push(x, h + 8, z);
  }
  for (let k = 0; k <= 20; k++) {
    const p = ggA.clone().lerp(ggB, k / 20);
    pts.push(p.x, 72, p.z);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...(ctx.env?.fogUniforms ?? {}), uNight: { value: 0 } },
    fog: true,
    defines: { ENV_FOG_ADDITIVE: '' },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `
      #include <common>
      #include <fog_pars_vertex>
      #include <logdepthbuf_pars_vertex>
      uniform float uNight;
      varying float vI;
      void main() {
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        float d = max(-mvPosition.z, 1.0);
        float px = 6.0 * 500.0 / d;
        gl_PointSize = clamp(px, 1.6, 6.0);
        vI = uNight * clamp(px / 1.6, 0.5, 1.0);
        #include <logdepthbuf_vertex>
        #include <fog_vertex>
      }`,
    fragmentShader: `
      #include <common>
      #include <fog_pars_fragment>
      #include <logdepthbuf_pars_fragment>
      varying float vI;
      void main() {
        #include <logdepthbuf_fragment>
        vec2 p = gl_PointCoord * 2.0 - 1.0;
        float r2 = dot(p, p);
        if (r2 > 1.0) discard;
        gl_FragColor = vec4(vec3(1.0, 0.62, 0.3) * vI * (exp(-r2 * 8.0) * 1.8 + 0.2 * exp(-r2 * 2.0)), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #ifdef ENV_FOG_PARS
        #include <fog_fragment>
        #endif
      }`,
  });
  const lights = new THREE.Points(geo, mat);
  lights.frustumCulled = false;
  ctx.scene.add(lights);

  // little aircraft proxy (shadow test): fuselage + wing, the shadow frustum follows it
  const plane = new THREE.Group();
  const white = new THREE.MeshStandardMaterial({ color: 0xe8e8e8, roughness: 0.5 });
  const fus = new THREE.Mesh(new THREE.CylinderGeometry(2, 2, 36, 12), white);
  fus.rotation.x = Math.PI / 2;
  const wing = new THREE.Mesh(new THREE.BoxGeometry(34, 0.6, 5), white);
  const tail = new THREE.Mesh(new THREE.BoxGeometry(12, 0.5, 3), white);
  tail.position.z = 16;
  for (const m of [fus, wing, tail]) {
    m.castShadow = m.receiveShadow = true;
    plane.add(m);
  }
  ctx.scene.add(plane);
  ctx.aircraftVisual = { holder: plane, info: { radius: 18 } };
  return { lights: mat, plane };
}

// ------------------------------------------------------------------ boot
async function boot() {
  const t0 = performance.now();
  let terrain = mockTerrain;
  let colorAt = mockColor;
  let region = { minX: -30000, minZ: -40000, maxX: 30000, maxZ: 20000, step: 100 };
  if (params.get('terrain') === 'real') {
    const r = await realTerrain();
    terrain = r.t;
    colorAt = r.colorAt;
    region = { minX: -26000, minZ: -40000, maxX: 24000, maxZ: 12000, step: 80 };
  }
  const env = await import('../src/env/index.js');
  const envSys = await env.init(ctx);
  ctx.world.terrain = terrain;
  ctx.scene.add(buildTerrainMesh(terrain, region, colorAt));
  const props = addProps(terrain);

  /**
   * Applies a preset (settings + camera + the shadow-test aircraft) — at boot, and at runtime via
   * `window.__preset(name, overrides)` so batch captures need ONE page load:
   *   await __preset('golden', { time: 18.5 }); await __frame(3);
   */
  const terrainLabel = params.get('terrain') === 'real' ? 'real' : 'mock';
  function applyPreset(name, over = {}, boot = false) {
    const p = { ...PRESETS.noon, ...(PRESETS[name] ?? {}), ...over };
    if (!boot) {
      ctx.settings.set('timeOfDay', p.time);
      ctx.settings.set('fog', p.fog);
      ctx.settings.set('clouds', p.clouds);
    }
    const cam = p.cam.slice();
    // never render a preset from inside the ground (a camera below the terrain shows the sea's surf
    // band and terrain triangles from below): warn and lift it 20 m above the ground / sea
    const ground = Math.max(terrain.getHeight(cam[0], cam[2]), 0);
    if (cam[1] < ground + 2) {
      console.warn(`[env sandbox] preset "${name}": camera ${cam.join(',')} is below the ${terrainLabel} terrain (${ground.toFixed(0)} m) — lifted to ${(ground + 20).toFixed(0)} m`);
      cam[1] = ground + 20;
    }
    let look = p.look;
    if (p.lookMoon && ctx.env) {
      // aim a bit below the moon so the moon glitter on the water is in view too
      const m = ctx.env.moonDirection;
      const below = p.moonBelow ?? 0.12;
      look = [cam[0] + m.x * 1000, cam[1] + (m.y - below) * 1000, cam[2] + m.z * 1000];
    }
    ctx.camera.position.set(...cam);
    ctx.camera.lookAt(...look);
    ctx.camera.fov = p.fov ?? 60;
    ctx.camera.updateProjectionMatrix();
    ctx.camera.updateMatrixWorld(true);
    // aircraft proxy ~220 m in front of the camera, a bit below
    const fwd = new THREE.Vector3(...look).sub(new THREE.Vector3(...cam)).normalize();
    props.plane.position.copy(ctx.camera.position).addScaledVector(fwd, 220).add(new THREE.Vector3(0, -40, 0));
    props.plane.lookAt(props.plane.position.clone().add(fwd));
    props.plane.rotateY(Math.PI);
    const pg = Math.max(terrain.getHeight(props.plane.position.x, props.plane.position.z), 0);
    if (props.plane.position.y < pg + 30) props.plane.position.y = pg + 30;
    props.plane.visible = params.get('plane') !== '0' && p.plane !== false;
    current = { name, p, cam, movedIntoCloud: false };
    return { name, cam, look };
  }
  let current = null;
  applyPreset(presetName, { cam: vec('cam', preset.cam), look: vec('look', preset.look), ...(params.has('fov') ? { fov: num('fov', 60) } : {}) }, true);
  window.__preset = (name, over) => applyPreset(name, over);
  window.__presets = Object.keys(PRESETS);

  const sys = {
    update(dt) {
      props.lights.uniforms.uNight.value = ctx.env?.nightFactor ?? 0;
    },
  };
  const after = () => {
    if (current.p.underCloud && !current.movedIntoCloud) {
      // find a big visible cumulus within ~9 km and look up at it from just below its base
      const c = ctx.scene.getObjectByName('env-clouds');
      const g = c?.geometry;
      if (g && g.instanceCount > 0) {
        const P = g.getAttribute('iPos').array;
        const D = g.getAttribute('iData').array;
        const C = g.getAttribute('iCloud').array;
        const S = g.getAttribute('iShape').array;
        const w = c.material.uniforms.uWind.value;
        let best = -1;
        let bestScore = -Infinity;
        for (let i = 0; i < g.instanceCount; i++) {
          if (D[4 * i + 3] > ctx.settings.clouds - 0.06) continue; // fully grown clouds only
          const d = Math.hypot(C[4 * i] + w.x - current.cam[0], C[4 * i + 2] + w.z - current.cam[2]);
          if (d > 9000) continue;
          const score = S[2 * i] + 2 * S[2 * i + 1] - d * 0.05; // (tall = a cumulus, not a flat stratocumulus)
          if (score > bestScore) {
            bestScore = score;
            best = i;
          }
        }
        if (best >= 0) {
          // below every cloud base (>= 1200 m), under the edge of this cloud, looking ~35 deg up
          // into its base (the QA view of the hanging-puff defect)
          const cx = C[4 * best] + w.x;
          const cz = C[4 * best + 2] + w.z;
          const base = C[4 * best + 3];
          const y = 1080;
          const off = (base + 200 - y) / Math.tan((35 * Math.PI) / 180);
          ctx.camera.position.set(cx + off * 0.7071, y, cz + off * 0.7071);
          ctx.camera.lookAt(cx, base + 200, cz);
          ctx.camera.updateMatrixWorld(true);
          current.movedIntoCloud = true;
        }
      }
    }
    if (current.p.incloud && !current.movedIntoCloud) {
      // jump into the biggest nearby puff
      const c = ctx.scene.getObjectByName('env-clouds');
      const g = c?.geometry;
      if (g && g.instanceCount > 0) {
        const p = g.getAttribute('iPos').array;
        const d = g.getAttribute('iData').array;
        let best = -1;
        let bestScore = -Infinity;
        for (let i = 0; i < g.instanceCount; i++) {
          const dist = Math.hypot(p[3 * i] - current.cam[0], p[3 * i + 2] - current.cam[2]);
          const score = d[4 * i] - dist * 0.05 - (d[4 * i + 3] > ctx.settings.clouds ? 1e9 : 0);
          if (score > bestScore) {
            bestScore = score;
            best = i;
          }
        }
        if (best >= 0) {
          const w = c.material.uniforms.uWind.value;
          ctx.camera.position.set(p[3 * best] + w.x, p[3 * best + 1], p[3 * best + 2] + w.z);
          ctx.camera.lookAt(ctx.camera.position.x - 3000, ctx.camera.position.y + 50, ctx.camera.position.z - 3000);
          current.movedIntoCloud = true;
        }
      }
    }
    const s = ctx.env?.stats?.() ?? {};
    const info = ctx.renderer.info.render;
    log(
      `env sandbox — ${current.name} (${terrainLabel} terrain)\n` +
        Object.entries(s)
          .map(([k, v]) => `${k}: ${v}`)
          .join('\n') +
        `\ncalls ${info.calls}  tris ${info.triangles}`,
    );
  };
  startLoop(ctx, [envSys, sys], { after });
  window.__envReady = true;
  console.log(`[env sandbox] ready in ${Math.round(performance.now() - t0)} ms`);
}

boot().catch((e) => {
  console.error(e);
  log(`error: ${e.message}`);
});
