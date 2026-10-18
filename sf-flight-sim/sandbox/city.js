// City sandbox: real env/terrain/airports systems when available (stand-ins otherwise) + the city.
//   /sandbox/city.html?preset=downtown&manual=1          presets: downtown, downtown-night, ggpark,
//   street, overview-night, sfo, mission, golden-gate, piers, piers-low, sfo-low, i280, i280-night,
//   mission-creek, lefty-odoul, islais-creek, bb-approach, gg-approach, stack, stack-night …   extra: &mock=1 (synthetic data), &time=21,
//   &quality=low|medium|high, &landmarks=1, &env=0, &terrain=0, &airports=0, &trees=0, &cam=x,y,z&look=x,y,z,
//   &roadDecks=elevated (raise viaduct decks by the data's z-order level)
//
// When the terrain system is not ready (placeholder) the sandbox decodes the REAL terrain.bin with
// the terrain agent's public loadTerrainData() and drapes the Sentinel imagery on simple grid meshes,
// so the city is judged on the real SF hills.
import * as THREE from 'three';
import { createContext, startLoop } from '../src/core/context.js';
import { latLonToLocal } from '../src/core/geo.js';

const params = new URLSearchParams(location.search);
const hud = document.getElementById('hud');
const log = (s) => (hud.textContent = s);

const PRESETS = {
  downtown: { cam: [37.7795, -122.3835, 330], look: [37.7925, -122.4005, 90], time: 11 },
  'downtown-night': { cam: [37.7795, -122.3835, 330], look: [37.7925, -122.4005, 90], time: 21 },
  ggpark: { cam: [37.7665, -122.4440, 480], look: [37.7700, -122.4880, 0], time: 11 },
  street: { cam: [37.7545, -122.4209, 22], look: [37.7640, -122.4213, 12], time: 16, agl: true },
  'overview-night': { cam: [37.705, -122.428, 1500], look: [37.785, -122.425, 0], time: 21.5 },
  sfo: { cam: [37.6050, -122.3560, 380], look: [37.6165, -122.3880, 0], time: 14 },
  mission: { cam: [37.7552, -122.4196, 240], look: [37.7605, -122.4268, 25], time: 17 },
  'golden-gate': { cam: [37.8105, -122.535, 305], look: [37.8000, -122.4500, 0], time: 15 },
  presidio: { cam: [37.7880, -122.4400, 650], look: [37.7990, -122.4660, 0], time: 10 },
  embarcadero: { cam: [37.7990, -122.3950, 55], look: [37.7930, -122.3920, 5], time: 15 },
  'sunset-low': { cam: [37.7600, -122.5000, 120], look: [37.7560, -122.4700, 40], time: 13 },
  fidi: { cam: [37.7905, -122.4050, 140], look: [37.7915, -122.3985, 90], time: 12 },
  'bay-high-night': { cam: [37.700, -122.320, 3000], look: [37.775, -122.430, 0], time: 22, fov: 70 },
  suburb: { cam: [37.7000, -122.4650, 260], look: [37.6890, -122.4790, 40], time: 15 },
  'mission-night': { cam: [37.7552, -122.4196, 240], look: [37.7605, -122.4268, 25], time: 22 },
  // Embarcadero piers from the Bay (pier sheds stand on their decks, not on the seabed)
  piers: { cam: [37.7975, -122.3870, 110], look: [37.8050, -122.4010, 0], time: 15 },
  'piers-low': { cam: [37.8000, -122.3925, 18], look: [37.8040, -122.3995, 8], time: 15 },
  // SFO runway clearance (no trees along the runways)
  'sfo-low': { cam: [37.6040, -122.3700, 160], look: [37.6150, -122.3830, 0], time: 14 },
  // I-280 viaducts over Mission Creek / the Mission Bay channel (QA view: creek bridges drawn + lit)
  i280: { cam: [37.7605, -122.39049, 300], look: [37.7745, -122.39718, 0], time: 11 },
  'i280-night': { cam: [37.7605, -122.39049, 300], look: [37.7745, -122.39718, 0], time: 21.5 },
  // I-280 over the head of Mission Creek, low (the deck crosses the water)
  'mission-creek': { cam: [37.7688, -122.3952, 38], look: [37.77074, -122.39792, 4], time: 15 },
  // 3rd St (Lefty O'Doul) bridge over Mission Creek, low
  'lefty-odoul': { cam: [37.7750, -122.3884, 28], look: [37.77668, -122.39031, 3], time: 15 },
  // I-280 + 3rd St over Islais Creek
  'islais-creek': { cam: [37.7435, -122.3860, 120], look: [37.7480, -122.3910, 0], time: 15 },
  // Bay Bridge west approach over Rincon Hill (use &landmarks=1: no map road under the model)
  'bb-approach': { cam: [37.7800, -122.4010, 170], look: [37.7860, -122.3920, 25], time: 15 },
  // Golden Gate south approach / toll plaza (use &landmarks=1: the map's approach viaduct is not drawn)
  'gg-approach': { cam: [37.8000, -122.4700, 140], look: [37.8085, -122.4760, 40], time: 15 },
  // Potrero Power Plant smokestack (solid masonry, no windows) — day / night
  stack: { cam: [37.7530, -122.3880, 110], look: [37.75602, -122.38186, 55], time: 15 },
  'stack-night': { cam: [37.7530, -122.3880, 110], look: [37.75602, -122.38186, 55], time: 21.5 },
};
const presetName = params.get('preset') ?? 'downtown';
const preset = PRESETS[presetName] ?? PRESETS.downtown;
const time = params.has('time') ? Number(params.get('time')) : preset.time;

const ctx = createContext();
window.__ctx = ctx;
window.__sim = undefined;
ctx.manual = params.has('manual');
if (params.has('quality')) ctx.settings.quality = params.get('quality');
ctx.settings.timeOfDay = time;
ctx.settings.fog = Number(params.get('fog') ?? 0.2);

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

function fallbackEnv() {
  // crude sun/hemisphere + gradient sky env map (the env system is not ready yet)
  const night = time < 6.6 || time > 19.7 ? 1 : time < 7.3 ? (7.3 - time) / 0.7 : time > 19 ? (time - 19) / 0.7 : 0;
  const sun = new THREE.DirectionalLight(0xfff1dd, 3.0 * (1 - night) + 0.05);
  const elev = THREE.MathUtils.degToRad(night > 0.5 ? 25 : 18 + 40 * Math.sin(((time - 6.8) / 12.6) * Math.PI));
  const az = THREE.MathUtils.degToRad(90 + ((time - 6.8) / 12.6) * 180);
  sun.position.set(Math.sin(az) * Math.cos(elev), Math.sin(elev), -Math.cos(az) * Math.cos(elev)).multiplyScalar(1000);
  const hemi = new THREE.HemisphereLight(night > 0.5 ? 0x1a2a4a : 0xbcd4ee, night > 0.5 ? 0x0a0c10 : 0x4a4436, night > 0.5 ? 0.18 : 1.0);
  ctx.scene.add(sun, sun.target, hemi);
  const top = new THREE.Color(night > 0.5 ? 0x02050f : 0x5d8fd0);
  const hor = new THREE.Color(night > 0.5 ? 0x0c1424 : 0xc8dcef);
  ctx.scene.background = hor.clone().lerp(top, 0.3);
  const skyScene = new THREE.Scene();
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: { top: { value: top }, hor: { value: hor }, gnd: { value: new THREE.Color(night > 0.5 ? 0x040506 : 0x5a5850) } },
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader:
      'uniform vec3 top; uniform vec3 hor; uniform vec3 gnd; varying vec3 vP; void main(){ float y = normalize(vP).y; vec3 c = y > 0.0 ? mix(hor, top, pow(y, 0.6)) : mix(hor, gnd, pow(-y, 0.4)); gl_FragColor = vec4(c, 1.0); }',
  });
  skyScene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), skyMat));
  const pm = new THREE.PMREMGenerator(ctx.renderer);
  ctx.scene.environment = pm.fromScene(skyScene, 0.02).texture;
  ctx.scene.fog = new THREE.Fog(ctx.scene.background, night > 0.5 ? 9000 : 7000, 60000);
  ctx.renderer.toneMappingExposure = night > 0.5 ? 1.15 : 1.0;
  ctx.env = { nightFactor: night, sun, hemi, fallback: true };
}

/** Real terrain heights (terrain agent's loader) + imagery-draped stand-in meshes. */
async function fallbackTerrain(center) {
  const { loadTerrainData } = await import('../src/world/terrain/heightfield.js');
  const [buf, meta] = await Promise.all([ctx.data.binary('terrain.bin'), ctx.data.json('terrain.json')]);
  let landcover = null;
  try {
    const { loadLandcover } = await import('../src/data/landcover.js');
    landcover = await Promise.all([loadLandcover('landcover-hi.png'), loadLandcover('landcover.png')]);
  } catch (err) {
    console.warn('[sandbox] landcover for the water mask unavailable', err);
  }
  const hf = loadTerrainData(buf, meta, landcover ? { landcover } : {});
  ctx.world.terrain = hf;
  if (params.get('terrain') === '0') return;
  const im = await ctx.data.json('imagery.json');
  const loader = new THREE.TextureLoader();
  const tex = (f) => {
    const t = loader.load(ctx.data.url(f));
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  };
  const hiTex = tex(im.hi.file);
  const baseTex = tex(im.base.file);
  const b4 = (b) => new THREE.Vector4(b.minX, b.minZ, b.maxX - b.minX, b.maxZ - b.minZ);
  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.97, metalness: 0 });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { tHi: { value: hiTex }, tBase: { value: baseTex }, bHi: { value: b4(im.hi.bounds) }, bBase: { value: b4(im.base.bounds) } });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vWxz;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWxz = (modelMatrix * vec4(transformed, 1.0)).xz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vWxz; uniform sampler2D tHi; uniform sampler2D tBase; uniform vec4 bHi; uniform vec4 bBase;')
      .replace(
        '#include <map_fragment>',
        `vec2 uh = (vWxz - bHi.xy) / bHi.zw; vec2 ub = (vWxz - bBase.xy) / bBase.zw;
         vec3 ci = (uh.x > 0.0 && uh.y > 0.0 && uh.x < 1.0 && uh.y < 1.0) ? texture2D(tHi, uh).rgb : texture2D(tBase, clamp(ub, 0.0, 1.0)).rgb;
         diffuseColor.rgb *= ci * 1.1;`,
      );
  };
  mat.customProgramCacheKey = () => 'sandbox-terrain';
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
  ctx.scene.add(grid(center.x, center.z, 14000, 20, 0));
  ctx.scene.add(grid(center.x, center.z, 70000, 160, -4));
  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(200000, 200000).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x1a2c38, roughness: 0.12, metalness: 0.0 }),
  );
  water.position.set(center.x, 0.05, center.z);
  ctx.scene.add(water);
}

async function main() {
  log('env / terrain / airports…');
  await tryInit('env', '../src/env/index.js');
  ctx.env?.setTimeOfDay?.(time, { immediate: true });
  if (!ctx.env) fallbackEnv();
  await tryInit('terrain', '../src/world/terrain/index.js');
  const mock = params.has('mock');
  const P0 = (ll) => latLonToLocal(ll[0], ll[1]);
  if (!ctx.world.terrain) {
    if (mock) {
      const { mockHeight } = await import('../src/world/city/mock.js');
      ctx.world.terrain = { getHeight: mockHeight, isWater: () => false, bounds: null, mock: true };
      const g = new THREE.PlaneGeometry(60000, 60000, 300, 300);
      g.rotateX(-Math.PI / 2);
      const c = latLonToLocal(37.77, -122.43);
      g.translate(c.x, 0, c.z);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) p.setY(i, mockHeight(p.getX(i), p.getZ(i)) - 0.3);
      g.computeVertexNormals();
      ctx.scene.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x6d7a5a, roughness: 1 })));
    } else {
      try {
        await fallbackTerrain(P0(preset.look));
      } catch (err) {
        console.warn('[sandbox] real terrain unavailable, flat ground', err);
        ctx.world.terrain = { getHeight: () => 0, isWater: () => false, bounds: null };
      }
    }
  }
  await tryInit('airports', '../src/world/airports/index.js');
  let sources;
  if (mock) {
    const m = await import('../src/world/city/mock.js');
    const { prepareBuildings } = await import('../src/world/city/data.js');
    const b = prepareBuildings(m.mockBuildings());
    const r = m.mockRoads();
    sources = { buildings: b, roads: r, roadsRaw: r, landcover: m.mockLandcover(), landcoverHi: null };
  }
  log('city…');
  const city = await import('../src/world/city/index.js');
  const t0 = performance.now();
  const cs = await city.init(ctx, sources ? { sources } : {});
  const initMs = Math.round(performance.now() - t0);
  if (params.get('landmarks') === '1') await tryInit('landmarks', '../src/world/landmarks/index.js');
  if (params.get('trees') === '0') ctx.scene.getObjectByName('city-trees')?.removeFromParent();
  systems.push(cs);

  // camera
  const terr = ctx.world.terrain;
  const P = (ll, agl) => {
    const q = latLonToLocal(ll[0], ll[1]);
    const y = ll[2] + (agl ? terr.getHeight(q.x, q.z) : 0);
    return new THREE.Vector3(q.x, y, q.z);
  };
  const cam = ctx.camera;
  cam.position.copy(P(preset.cam, preset.agl));
  if (params.has('cam')) cam.position.fromArray(params.get('cam').split(',').map(Number));
  const look = params.has('look') ? new THREE.Vector3(...params.get('look').split(',').map(Number)) : P(preset.look, preset.agl);
  cam.lookAt(look);
  cam.fov = Number(params.get('fov') ?? preset.fov ?? 60);
  cam.near = 0.5;
  cam.far = 150000;
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();

  log('streaming…');
  // test hook: update every system (no rendering) until the city and the landmarks are built
  window.__systems = systems;
  window.__settleAll = async (max = 3000) => {
    for (let i = 0; i < max; i++) {
      for (const s of systems) s?.update?.(1 / 60, ctx);
      if (ctx.city.ready && (!ctx.landmarks || ctx.landmarks.ready)) return i;
      if ((i & 7) === 7) await new Promise((r) => setTimeout(r, 2));
    }
    return -1;
  };
  const ts = performance.now();
  const frames = await ctx.city.settle(4000);
  const settleMs = Math.round(performance.now() - ts);
  console.log(`[sandbox] city init ${initMs} ms (${JSON.stringify(ctx.city.timings)}), settled in ${settleMs} ms / ${frames} iterations`);
  window.__cityInfo = { initMs, settleMs, timings: ctx.city.timings };

  let n = 0;
  startLoop(ctx, systems, {
    after: () => {
      if (++n % 30 === 1 || ctx.manual) {
        const s = ctx.city.stats();
        const r = ctx.renderer.info.render;
        log(
          `${presetName} t=${time}h  q=${ctx.settings.quality}\n` +
            `city: ${s.calls} calls  ${(s.triangles / 1e3).toFixed(0)}k tris  ${(s.points / 1e3).toFixed(0)}k pts\n` +
            Object.entries(s.byGroup)
              .map(([k, v]) => `  ${k}: ${v.calls} calls ${(v.triangles / 1e3).toFixed(0)}k tris`)
              .join('\n') +
            `\nrenderer: ${r.calls} calls ${(r.triangles / 1e3).toFixed(0)}k tris\ninit ${initMs} ms  settle ${settleMs} ms`,
        );
      }
    },
  });
}

main().catch((err) => {
  console.error(err);
  log(`error: ${err.message}`);
});
