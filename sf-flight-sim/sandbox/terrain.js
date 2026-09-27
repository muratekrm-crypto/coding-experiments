// Terrain sandbox: terrain + a simple sky/sun (or the real env system with ?env=1) + camera presets.
//   /sandbox/terrain.html?view=gg|sfo|downtown|marin|tam|headlands|baybridge|top|low|diablo|farallon&manual=1
//   options: &time=16.5 (sun), &env=1 (real env system) &fog=0..1 &clouds=0..1, &water=0 (no stand-in sea),
//            &debug=1 (LOD levels) | 2 (normals), &imagery=0, &quality=low|medium|high,
//            &cam=x,y,z,tx,ty,tz (explicit camera), &fov=deg, &hud=1
import * as THREE from 'three';
import { createContext, startLoop } from '../src/core/context.js';
import { latLonToLocal } from '../src/core/geo.js';

const params = new URLSearchParams(location.search);
// main-thread long tasks during init (reported by window.__terrainInfo())
const longTasks = [];
try {
  new PerformanceObserver((list) => {
    for (const e of list.getEntries()) longTasks.push(Math.round(e.duration));
  }).observe({ type: 'longtask', buffered: true });
} catch {
  /* not supported */
}
const ctx = createContext();
window.__ctx = ctx;
ctx.manual = params.has('manual');
if (params.has('quality')) ctx.settings.quality = params.get('quality');
if (params.has('fog')) ctx.settings.fog = Number(params.get('fog'));
if (params.has('clouds')) ctx.settings.clouds = Number(params.get('clouds'));

const ll = (lat, lon, y) => {
  const p = latLonToLocal(lat, lon);
  return [p.x, y, p.z];
};
// [camera position, look-at target]
const VIEWS = {
  gg: [ll(37.8060, -122.5160, 330), ll(37.8150, -122.4700, 20)], // Golden Gate from the Pacific side
  sfo: [ll(37.5905, -122.3385, 260), ll(37.6213, -122.379, 0)], // SFO from the south-east approach
  downtown: [ll(37.7985, -122.3685, 520), ll(37.7880, -122.4100, 60)], // over the Bay, looking at downtown
  marin: [ll(37.8495, -122.4930, 480), ll(37.8050, -122.4650, 0)], // Marin Headlands -> Golden Gate + city
  tam: [ll(37.9010, -122.5350, 620), ll(37.9291, -122.5780, 700)], // Mt Tamalpais
  headlands: [ll(37.8240, -122.5150, 130), ll(37.8290, -122.4900, 60)], // along the Headlands cliffs
  baybridge: [ll(37.8140, -122.3500, 420), ll(37.7900, -122.4050, 20)], // Treasure Island -> SF
  top: [ll(37.6600, -122.3600, 14000), ll(37.6800, -122.3700, 0)], // map view
  low: [ll(37.7700, -122.5080, 95), ll(37.7690, -122.4700, 40)], // 100 m over Golden Gate Park
  diablo: [ll(37.7700, -122.3200, 2600), ll(37.8816, -121.9142, 900)], // horizon: Mt Diablo
  farallon: [ll(37.7800, -122.5300, 1800), ll(37.6989, -123.0034, 0)], // horizon: Pacific + Farallones
  twinpeaks: [ll(37.7400, -122.4250, 330), ll(37.7530, -122.4478, 260)],
  tpshadow: [ll(37.7535, -122.4405, 120), ll(37.7520, -122.4478, 230)], // just east of Twin Peaks (low sun test)
  sunset: [ll(37.7900, -122.4950, 1500), ll(37.7300, -122.4300, 0)], // golden hour over SF, looking SE
  hiedge: [ll(37.6150, -122.4550, 450), ll(37.5600, -122.4200, 150)], // across the HI grid's south border (seam check)
  runway: [[1930 + 60, 5, 862 + 32], [1930 - 883, 4, 862 - 469]], // on SFO 28R, eye height, looking down the runway
  final: [ll(37.5793, -122.2757, 400), ll(37.6100, -122.3500, 0)], // 4 nm final 28R
  eastbay: [ll(37.7900, -122.3300, 1800), ll(37.8200, -122.1500, 200)], // Oakland hills + ring beyond the map edge
  south: [ll(37.5500, -122.3300, 2500), ll(37.3500, -122.1500, 0)], // down the Peninsula (map edge -> far ring)
  sfotop: [ll(37.6120, -122.3640, 700), ll(37.6150, -122.3630, 0)], // SFO 28L/28R east end from above
  sfoinfield: [ll(37.6100, -122.3600, 110), ll(37.6150, -122.3780, 0)], // SFO infield from 110 m
};

// --- lighting: env system if requested and available, else a simple late-afternoon sun ---------
let env = null;
const hour = params.has('time') ? Number(params.get('time')) : 16.5;
if (params.get('env') === '1') {
  try {
    ctx.settings.timeOfDay = hour;
    const mod = await import('../src/env/index.js');
    env = await mod.init(ctx);
  } catch (err) {
    console.warn('env system unavailable', err);
    env = null;
  }
}
if (!env || !ctx.env) {
  // sun position for late September in SF: rough but plausible
  const t = (hour - 13.1) / 12; // solar noon ~13:05 PDT
  const elev = Math.max(-0.2, Math.cos(t * Math.PI) * 0.92 - 0.12);
  const az = Math.PI + t * Math.PI * 1.25; // south at noon, west in the evening
  const sunDir = new THREE.Vector3(Math.sin(az) * Math.cos(elev), Math.sin(elev), -Math.cos(az) * Math.cos(elev)).normalize();
  const night = THREE.MathUtils.clamp(1 - (elev + 0.1) / 0.25, 0, 1);
  const sky = new THREE.Color(0x9ec5e8).lerp(new THREE.Color(0x0b1424), night);
  ctx.scene.background = sky.clone();
  ctx.scene.fog = new THREE.FogExp2(new THREE.Color(0xb8cde0).lerp(new THREE.Color(0x0d1522), night), 1 / 42000);
  const sun = new THREE.DirectionalLight(new THREE.Color(1.0, 0.94, 0.86), 3.2 * (1 - night) + 0.15 * night);
  sun.position.copy(sunDir).multiplyScalar(10000);
  ctx.scene.add(sun, sun.target);
  const hemi = new THREE.HemisphereLight(new THREE.Color(0xbfd8f2).lerp(new THREE.Color(0x1a2640), night), new THREE.Color(0x5d5242), 1.1 * (1 - night) + 0.12 * night);
  ctx.scene.add(hemi);
  ctx.env = { nightFactor: night, sunDirection: sunDir, sun, hemi };
}

// --- terrain ---------------------------------------------------------------------------------
ctx.terrainConfig = { imagery: params.get('imagery') !== '0' };
const t0 = performance.now();
const terrainMod = await import('../src/world/terrain/index.js');
const terrain = await terrainMod.init(ctx);
const initMs = performance.now() - t0;
const T = ctx.world.terrain;
if (params.has('debug')) T.setDebug(Number(params.get('debug')));
if (params.get('cast') === '0') T.mesh.castShadow = false;
if (params.get('sunvis') === '0') T.setSunShadows(false);

// optional: the airport system on top (integration check of flatten zones / pavement vs imagery)
let airports = null;
if (params.get('airports') === '1') {
  try {
    airports = await (await import('../src/world/airports/index.js')).init(ctx);
  } catch (err) {
    console.warn('airports system unavailable', err);
  }
}

// wait for the imagery so captures are deterministic
if (ctx.terrainConfig.imagery) {
  await new Promise((resolve) => {
    const off = ctx.bus.on('terrain:imagery', () => {
      off();
      resolve();
    });
    setTimeout(resolve, 60000);
  });
}

// --- a stand-in sea (the atmosphere agent owns the real one): depth from world.terrain.heightTexture
if (params.get('water') !== '0') {
  const ht = T.heightTexture;
  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(600000, 600000).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x1c4152, roughness: 0.08, metalness: 0, transparent: true }),
  );
  water.material.onBeforeCompile = (sh) => {
    sh.uniforms.tH = { value: ht };
    sh.uniforms.uUv = { value: new THREE.Vector4(...ht.userData.uvScale, ...ht.userData.uvOffset) };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWP;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWP; uniform sampler2D tH; uniform vec4 uUv;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec2 uv = vWP.xz * uUv.xy + uUv.zw;
        float depth = (uv.x > 0.0 && uv.y > 0.0 && uv.x < 1.0 && uv.y < 1.0) ? -texture2D(tH, uv).r : 60.0;
        diffuseColor.rgb = mix(vec3(0.16, 0.34, 0.36), vec3(0.04, 0.12, 0.17), smoothstep(0.0, 12.0, depth));
        diffuseColor.a = mix(0.25, 0.94, smoothstep(0.0, 6.0, depth));`);
  };
  water.renderOrder = 5;
  ctx.scene.add(water);
}

// --- camera ----------------------------------------------------------------------------------
const cam = ctx.camera;
if (params.has('fov')) cam.fov = Number(params.get('fov'));
let pos;
let tgt;
if (params.has('cam')) {
  const v = params.get('cam').split(',').map(Number);
  pos = v.slice(0, 3);
  tgt = v.slice(3, 6);
} else {
  [pos, tgt] = VIEWS[params.get('view')] ?? VIEWS.gg;
}
// heights in presets are metres above the terrain for the camera and absolute for targets
cam.position.set(pos[0], Math.max(pos[1], T.getHeight(pos[0], pos[2]) + 2), pos[2]);
if (!params.has('cam')) cam.position.y = T.getHeight(pos[0], pos[2]) + pos[1];
if (!params.has('cam') && params.get('view') === 'top') cam.position.y = pos[1];
cam.lookAt(tgt[0], tgt[1], tgt[2]);
cam.updateProjectionMatrix();
cam.updateMatrixWorld();

const hud = document.getElementById('hud');
const systems = [env, terrain, airports].filter(Boolean);
startLoop(ctx, systems, {
  after() {
    if (!params.has('hud')) return;
    const s = T.stats;
    hud.textContent = `calls ${ctx.renderer.info.render.calls}  tris ${ctx.renderer.info.render.triangles}\nterrain: ${s.instances} inst, ${s.triangles} tris, select ${s.selectMs.toFixed(2)} ms\ninit ${initMs.toFixed(0)} ms ${JSON.stringify(T.timings)}`;
  },
});
window.__terrainInfo = () => ({ initMs: Math.round(initMs), timings: T.timings, longTasks, stats: { ...T.stats }, info: { ...ctx.renderer.info.render } });
