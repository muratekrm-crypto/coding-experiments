// Landmarks sandbox: real env/terrain/city systems when available (fallbacks otherwise) + landmarks.
//   /sandbox/landmarks.html?preset=gg&manual=1
//   presets: gg, gg-under, gg-low, gg-sidewalk, gg-walkway, gg-tower, gg-night, gg-deck, gg-fortpoint, baybridge, baylights, sas, downtown,
//            downtown-night, alcatraz, sutro, cranes, cityhall, ferry, palace, oracle, richmond, sanmateo,
//            dumbarton, overview
//   extra: &time=21 &quality=low|medium|high &city=1 &env=0 &terrain=0 &hud=0 &fov=60
//          &cam=x,y,z &look=x,y,z (local metres; overrides the preset)
import * as THREE from 'three';
import { createContext, startLoop } from '../src/core/context.js';

const params = new URLSearchParams(location.search);
const hud = document.getElementById('hud');
if (params.get('hud') === '0') hud.classList.add('off');
const log = (s) => (hud.textContent = s);

// camera presets in local metres: cam [x, y, z], look [x, y, z], time (h)
const PRESETS = {
  gg: { cam: [-9120, 115, -22930], look: [-8700, 95, -21300], time: 16.5 },
  'gg-night': { cam: [-9120, 115, -22930], look: [-8700, 95, -21300], time: 21 },
  'gg-dusk': { cam: [-9120, 115, -22930], look: [-8700, 95, -21300], time: 19.2 },
  // beneath the main span, looking up at the underside of the stiffening truss and the deck
  'gg-under': { cam: [-8729.8, 30, -22032], look: [-8789.5, 62, -22026.7], time: 16 },
  'gg-low': { cam: [-9210, 28, -21950], look: [-8400, 52, -22080], time: 16 },
  // on the east sidewalk, walking north around the south tower's east leg
  'gg-sidewalk': { cam: [-8714.7, 72.0, -21350.5], look: [-8714.4, 73.6, -21390.7], time: 15 },
  'gg-walkway': { cam: [-8697.7, 78.3, -21362.1], look: [-8712.4, 70.6, -21391.1], time: 15 },
  'gg-tower': { cam: [-8610, 175, -21330], look: [-8731, 170, -21391], time: 15, fov: 55 },
  'gg-portal': { cam: [-8707, 80, -21140], look: [-8731, 160, -21391], time: 15.5, fov: 60 },
  'gg-deck': { cam: [-8755, 78, -21620], look: [-8795, 95, -22020], time: 17.5 },
  'gg-fortpoint': { cam: [-8520, 22, -20900], look: [-8740, 50, -21300], time: 16 },
  'gg-side': { cam: [-6900, 260, -21600], look: [-8790, 110, -22030], time: 14 },
  baybridge: { cam: [-1150, 120, -19300], look: [-145, 95, -19344], time: 15 },
  'bb-far': { cam: [-1700, 140, -19800], look: [250, 70, -19600], time: 15 },
  'bb-tower': { cam: [-520, 125, -18960], look: [-602, 120, -18807], time: 15 },
  'bb-deck': { cam: [-480, 86, -18950], look: [-145, 100, -19344], time: 15 },
  ybi: { cam: [700, 95, -20950], look: [1150, 60, -20860], time: 15 },
  baylights: { cam: [-1650, 90, -19750], look: [250, 70, -19600], time: 21 },
  sas: { cam: [2700, 140, -21250], look: [1809, 95, -21528], time: 15.5 },
  downtown: { cam: [-300, 330, -18200], look: [-1850, 170, -19000], time: 16 },
  'downtown-night': { cam: [-300, 330, -18200], look: [-1850, 170, -19000], time: 21 },
  alcatraz: { cam: [-3420, 120, -22420], look: [-3900, 30, -22850], time: 15 },
  sutro: { cam: [-5650, 520, -14350], look: [-6520, 420, -14866], time: 14 },
  cranes: { cam: [3900, 140, -19000], look: [5200, 40, -19700], time: 15 },
  salesforce: { cam: [-1290, 260, -18480], look: [-1583, 210, -18699], time: 15.5 },
  transamerica: { cam: [-1860, 190, -19120], look: [-2100, 140, -19297], time: 15.5 },
  coit: { cam: [-2230, 150, -19960], look: [-2369, 125, -20097], time: 15.5 },
  'sutro-close': { cam: [-6230, 430, -14620], look: [-6520, 400, -14866], time: 14 },
  chase: { cam: [-450, 120, -16050], look: [-741, 15, -16268], time: 15 },
  'alcatraz-close': { cam: [-3610, 95, -22620], look: [-3890, 40, -22820], time: 15 },
  'cranes-close': { cam: [4300, 95, -19250], look: [5150, 45, -19560], time: 15 },
  cityhall: { cam: [-3250, 130, -17250], look: [-3552, 45, -17534], time: 15 },
  ferry: { cam: [-950, 90, -19150], look: [-1280, 30, -19330], time: 16 },
  palace: { cam: [-5980, 70, -20380], look: [-6130, 25, -20160], time: 15 },
  oracle: { cam: [-780, 120, -17300], look: [-930, 5, -17450], time: 15 },
  'oracle-plaza': { cam: [-1130, 70, -17330], look: [-950, 20, -17440], time: 17 },
  'oracle-night': { cam: [-780, 120, -17300], look: [-930, 5, -17450], time: 21 },
  richmond: { cam: [-4300, 260, -33600], look: [-5200, 40, -35200], time: 15 },
  sanmateo: { cam: [10600, 220, 3600], look: [12300, 30, 4800], time: 15 },
  dumbarton: { cam: [21900, 160, 11000], look: [23000, 20, 12000], time: 15 },
  overview: { cam: [-4200, 2600, -14500], look: [-3000, 0, -20500], time: 15 },
};
const presetName = params.get('preset') ?? 'gg';
const preset = PRESETS[presetName] ?? PRESETS.gg;
const time = params.has('time') ? Number(params.get('time')) : preset.time;

const ctx = createContext();
window.__ctx = ctx;
ctx.manual = params.has('manual');
if (params.has('quality')) ctx.settings.quality = params.get('quality');
ctx.settings.timeOfDay = time;
ctx.settings.fog = Number(params.get('fog') ?? 0.15);

const systems = [];
async function tryInit(name, path) {
  if (params.get(name) === '0') return null;
  try {
    const mod = await import(/* @vite-ignore */ path);
    const t = performance.now();
    const sys = await mod.init(ctx);
    console.log(`[sandbox] ${name} init ${Math.round(performance.now() - t)} ms`);
    if (sys) systems.push(sys);
    return sys;
  } catch (err) {
    console.warn(`[sandbox] ${name} unavailable`, err);
    return null;
  }
}

/** Simple sun/sky/fog stand-in for when the env system is not available. */
function fallbackEnv() {
  // late-September SF: sunrise ≈ 7:00, sunset ≈ 19:05 PDT
  const night = Math.min(1, Math.max(0, (Math.abs(time - 13.05) - 5.6) / 1.2));
  const dayT = (time - 7.0) / 12.1;
  const elev = THREE.MathUtils.degToRad(Math.max(-8, 50 * Math.sin(Math.PI * Math.min(1, Math.max(0, dayT))) - 2));
  const az = THREE.MathUtils.degToRad(95 + dayT * 170); // east -> south -> west
  const dir = new THREE.Vector3(Math.sin(az) * Math.cos(elev), Math.sin(elev), -Math.cos(az) * Math.cos(elev));
  const low = Math.max(0, 1 - elev / THREE.MathUtils.degToRad(20));
  const sunCol = new THREE.Color(1, 0.95 - 0.25 * low, 0.88 - 0.45 * low);
  const sun = new THREE.DirectionalLight(night > 0.5 ? 0x8899cc : sunCol, night > 0.5 ? 0.25 : 3.0 * (1 - night) + 0.15);
  sun.position.copy(night > 0.5 ? new THREE.Vector3(0.3, 0.8, 0.4) : dir).multiplyScalar(1000);
  const hemi = new THREE.HemisphereLight(night > 0.5 ? 0x1b2a4a : 0xb9d2ee, night > 0.5 ? 0x0b0c10 : 0x4f4a3e, night > 0.5 ? 0.35 : 0.9);
  ctx.scene.add(sun, sun.target, hemi);
  const top = new THREE.Color(night > 0.5 ? 0x030814 : 0x4f86cf);
  const hor = new THREE.Color(night > 0.5 ? 0x0f1a30 : low > 0.6 ? 0xe8c9a4 : 0xc6dbef);
  const skyScene = new THREE.Scene();
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: { top: { value: top }, hor: { value: hor }, gnd: { value: new THREE.Color(night > 0.5 ? 0x05070a : 0x4c4a44) } },
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader:
      'uniform vec3 top; uniform vec3 hor; uniform vec3 gnd; varying vec3 vP; void main(){ float y = normalize(vP).y; vec3 c = y > 0.0 ? mix(hor, top, pow(y, 0.55)) : mix(hor, gnd, pow(-y, 0.4)); gl_FragColor = vec4(c, 1.0); }',
  });
  skyScene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), skyMat));
  const pm = new THREE.PMREMGenerator(ctx.renderer);
  ctx.scene.environment = pm.fromScene(skyScene, 0.02).texture;
  // visible sky dome (follows the camera)
  const dome = new THREE.Mesh(new THREE.SphereGeometry(120000, 32, 16), skyMat.clone());
  dome.material.depthWrite = false;
  dome.material.fog = false;
  dome.renderOrder = -10;
  dome.onBeforeRender = (r, s, cam) => dome.position.copy(cam.position);
  ctx.scene.add(dome);
  ctx.scene.background = hor.clone();
  ctx.scene.fog = new THREE.Fog(hor.clone().lerp(new THREE.Color(0x9aa7b4), 0.3), night > 0.5 ? 12000 : 9000, 80000);
  ctx.renderer.toneMappingExposure = night > 0.5 ? 1.2 : 1.0;
  ctx.env = { nightFactor: night, sun, hemi, sunDirection: dir, fallback: true };
}

/** Real terrain heights (terrain agent's loader) + an imagery-draped stand-in mesh. */
async function fallbackTerrain(center) {
  const { loadTerrainData } = await import('../src/world/terrain/heightfield.js');
  const [buf, meta] = await Promise.all([ctx.data.binary('terrain.bin'), ctx.data.json('terrain.json')]);
  let landcover = null;
  try {
    const { loadLandcover } = await import('../src/data/landcover.js');
    landcover = await Promise.all([loadLandcover('landcover-hi.png'), loadLandcover('landcover.png')]);
  } catch (err) {
    console.warn('[sandbox] landcover unavailable', err);
  }
  const hf = loadTerrainData(buf, meta, landcover ? { landcover } : {});
  ctx.world.terrain = hf;
  if (params.get('terrain') === '0') return;
  const im = await ctx.data.json('imagery.json');
  const loader = new THREE.TextureLoader();
  const tex = (f) => {
    const t = loader.load(ctx.data.url(f));
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  };
  const hiTex = tex(im.hi.file);
  const baseTex = tex(im.base.file);
  const b4 = (b) => new THREE.Vector4(b.minX, b.minZ, b.maxX - b.minX, b.maxZ - b.minZ);
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.97, metalness: 0 });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { tHi: { value: hiTex }, tBase: { value: baseTex }, bHi: { value: b4(im.hi.bounds) }, bBase: { value: b4(im.base.bounds) } });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vW; uniform sampler2D tHi; uniform sampler2D tBase; uniform vec4 bHi; uniform vec4 bBase;')
      .replace(
        '#include <map_fragment>',
        `vec2 uh = (vW.xz - bHi.xy) / bHi.zw; vec2 ub = (vW.xz - bBase.xy) / bBase.zw;
         vec3 ci = (uh.x > 0.0 && uh.y > 0.0 && uh.x < 1.0 && uh.y < 1.0) ? texture2D(tHi, uh).rgb : texture2D(tBase, clamp(ub, 0.0, 1.0)).rgb;
         diffuseColor.rgb *= ci * 1.05;
         if (vW.y < 0.3) discard;`,
      );
  };
  mat.customProgramCacheKey = () => 'lm-sandbox-terrain';
  const grid = (cx, cz, size, step, yOff) => {
    const n = Math.round(size / step);
    const g = new THREE.PlaneGeometry(size, size, n, n);
    g.rotateX(-Math.PI / 2);
    g.translate(cx, 0, cz);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, hf.getHeight(p.getX(i), p.getZ(i)) + yOff);
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat);
    m.receiveShadow = true;
    return m;
  };
  ctx.scene.add(grid(center.x, center.z, 12000, 15, 0));
  ctx.scene.add(grid(center.x, center.z, 80000, 160, -3));
  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(300000, 300000).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x223a4a, roughness: 0.18, metalness: 0.1 }),
  );
  water.position.set(center.x, 0, center.z);
  water.receiveShadow = true;
  ctx.scene.add(water);
}

async function main() {
  log('env / terrain…');
  const cam = ctx.camera;
  const camPos = new THREE.Vector3(...(params.has('cam') ? params.get('cam').split(',').map(Number) : preset.cam));
  const look = new THREE.Vector3(...(params.has('look') ? params.get('look').split(',').map(Number) : preset.look));
  cam.position.copy(camPos);
  cam.lookAt(look);
  cam.fov = Number(params.get('fov') ?? preset.fov ?? 60);
  cam.near = 0.5;
  cam.far = 150000;
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();

  await tryInit('env', '../src/env/index.js');
  if (ctx.env?.setTimeOfDay) ctx.env.setTimeOfDay(time, { immediate: true });
  else {
    ctx.env = null;
    fallbackEnv();
  }
  await tryInit('terrain', '../src/world/terrain/index.js');
  if (!ctx.world.terrain) {
    try {
      await fallbackTerrain(look);
    } catch (err) {
      console.warn('[sandbox] real terrain unavailable, flat ground', err);
      ctx.world.terrain = { getHeight: () => 0, isWater: () => true, bounds: null };
    }
  }
  if (params.get('city') === '1') await tryInit('city', '../src/world/city/index.js');

  log('landmarks…');
  const t0 = performance.now();
  await tryInit('landmarks', '../src/world/landmarks/index.js');
  const initMs = Math.round(performance.now() - t0);
  // let the progressive builder finish (sandbox only; the game builds over frames)
  const tb = performance.now();
  ctx.landmarks?.finishBuild?.();
  const buildMs = Math.round(performance.now() - tb);
  window.__lmInfo = { initMs, buildMs };

  let n = 0;
  startLoop(ctx, systems, {
    after: () => {
      if (++n % 30 === 1 || ctx.manual) {
        const r = ctx.renderer.info.render;
        const s = ctx.landmarks?.stats?.() ?? {};
        log(
          `${presetName}  t=${time}h  q=${ctx.settings.quality}  night=${(ctx.env?.nightFactor ?? 0).toFixed(2)}\n` +
            `landmarks: ${s.built}/${s.total} built  ${s.visibleMeshes} visible meshes  ${((s.visibleTriangles ?? 0) / 1e3).toFixed(0)}k visible tris (${((s.triangles ?? 0) / 1e3).toFixed(0)}k built)  ${s.lights} lights ${s.leds} leds\n` +
            `renderer: ${r.calls} calls ${(r.triangles / 1e3).toFixed(0)}k tris\n` +
            `init ${initMs} ms  build ${buildMs} ms`,
        );
      }
    },
  });
}

main().catch((err) => {
  console.error(err);
  log(`error: ${err.message}`);
});
