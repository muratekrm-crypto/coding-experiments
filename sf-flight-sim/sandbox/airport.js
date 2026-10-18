// Airport sandbox: real env / terrain systems when available (stand-in sky + imagery ground
// otherwise) + the airports system.
//   /sandbox/airport.html?preset=28r-threshold&time=14&manual=1
//   presets: 28r-threshold, overhead, approach-3nm, papi, gates, gate-spawn, stand, hold-q, hold-q-back, tower, oak, oak-overview,
//            cockpit-28l, itb, als, markings, designator, tdz
//   extra: &tod=day|dusk|night or &time=h  &env=0  &terrain=0 (Sentinel-2 stand-in ground; &ground=0 none)  &cam=x,y,z&look=x,y,z
//          &fov=deg  &glide=deg (papi preset)  &wind=kt,fromDeg  &city=1 (also run the city system)
import * as THREE from 'three';
import { createContext, startLoop } from '../src/core/context.js';
import { HI_BOUNDS, WORLD_BOUNDS, NM } from '../src/core/geo.js';
import { getRunway, glidePathHeight } from '../src/world/airports/runways.js';
import { getSpawn } from '../src/world/airports/spawns.js';
import { FLATTEN_ZONES } from '../src/world/airports/flatten.js';

const params = new URLSearchParams(location.search);
const hud = document.getElementById('hud');
const log = (s) => (hud.textContent = s);

const r28R = getRunway('28R');
const r28L = getRunway('28L');
const rw = (r, along, cross = 0, y = 0) => new THREE.Vector3(r.threshold.x + r.dir.x * along - r.dir.z * cross, r.elevation + y, r.threshold.z + r.dir.z * along + r.dir.x * cross);
const onPath = (r, distM, cross = 0) => {
  const p = rw(r, -distM, cross);
  p.y = glidePathHeight(r, distM);
  return p;
};
const glide = Number(params.get('glide') ?? 3.0);

const PRESETS = {
  // lined up at the start of 28R, 737 cockpit eye height
  '28r-threshold': { cam: () => rw(r28R, -r28R.displacedM + 30, 0, 4.6), look: () => rw(r28R, 1500, 0, 0), time: 15, fov: 60 },
  'cockpit-28l': { cam: () => rw(r28L, -r28L.displacedM + 30, -1.5, 3.0), look: () => rw(r28L, 900, -1.5, 0), time: 15, fov: 62 },
  overhead: { cam: () => new THREE.Vector3(1800, 3300, 3600), look: () => new THREE.Vector3(150, 0, 150), time: 13, fov: 55 },
  'approach-3nm': { cam: () => onPath(r28R, 3 * NM), look: () => rw(r28R, 400, 0, 0), time: 15, fov: 50 },
  papi: {
    cam: () => {
      const d = 1200;
      const p = rw(r28R, -d, 0, 0);
      p.y = r28R.elevation + 0.9 + Math.tan((glide * Math.PI) / 180) * (d + 303);
      return p;
    },
    look: () => rw(r28R, 300, -60, 0),
    time: 15,
    fov: 12,
  },
  gates: { cam: () => new THREE.Vector3(-640, 75, 1010), look: () => new THREE.Vector3(-900, 0, 820), time: 16, fov: 55 },
  stand: { cam: () => new THREE.Vector3(-783.8, 18, 874.3), look: () => new THREE.Vector3(-805, 5, 829), time: 16, fov: 55 },
  // the sfo-gate spawn as the 737 chase camera sees it (58 m behind, 11 m up)
  'gate-spawn': {
    cam: () => {
      const g = getSpawn('sfo-gate');
      const h = (g.heading * Math.PI) / 180;
      return new THREE.Vector3(g.x - Math.sin(h) * 58, g.alt + 11, g.z + Math.cos(h) * 58);
    },
    look: () => {
      const g = getSpawn('sfo-gate');
      const h = (g.heading * Math.PI) / 180;
      return new THREE.Vector3(g.x + Math.sin(h) * 40, g.alt + 2, g.z - Math.cos(h) * 40);
    },
    time: 16,
    fov: 60,
  },
  // taxiing up to the hold-short line of 10L/28R on taxiway Q (signs on both sides)
  'hold-q': { cam: () => new THREE.Vector3(-668.2 - 0.9995 * 70, 4.5 + 4, -411.9 + 0.0318 * 70), look: () => new THREE.Vector3(-668.2 + 0.9995 * 60, 4, -411.9 - 0.0318 * 60), time: 14, fov: 55 },
  // the same signs from behind, as seen when vacating 10L/28R via Q (designators read the other way round)
  'hold-q-back': { cam: () => new THREE.Vector3(-610.2, 5.5, -413.8), look: () => new THREE.Vector3(-671.2, 4.6, -411.9), time: 14, fov: 45 },
  itb: { cam: () => new THREE.Vector3(-1180, 120, 860), look: () => new THREE.Vector3(-880, 15, 660), time: 16, fov: 55 },
  tower: { cam: () => new THREE.Vector3(-230, 55, 760), look: () => new THREE.Vector3(-424, 45, 599), time: 16.5, fov: 50 },
  als: { cam: () => rw(r28R, -1100, 60, 70), look: () => rw(r28R, -150, 0, 0), time: 20.6, fov: 55 },
  markings: { cam: () => rw(r28R, -160, 0, 16), look: () => rw(r28R, 120, 0, 0), time: 14, fov: 55 },
  designator: { cam: () => rw(r28R, 15, 0, 28), look: () => rw(r28R, 100, 0, 0), time: 14, fov: 55 },
  tdz: { cam: () => rw(r28R, 120, -40, 30), look: () => rw(r28R, 420, 0, 0), time: 14, fov: 55 },
  'oak-overview': { cam: () => new THREE.Vector3(16600, 1500, -7200), look: () => new THREE.Vector3(14000, 0, -10800), time: 14, fov: 55 },
  oak: {
    cam: () => {
      const r = getRunway('30', 'OAK');
      return rw(r, -r.displacedM + 40, 0, 3.4);
    },
    look: () => {
      const r = getRunway('30', 'OAK');
      return rw(r, 1500, 0, 0);
    },
    time: 17.5,
    fov: 60,
  },
};
const presetName = params.get('preset') ?? '28r-threshold';
const preset = PRESETS[presetName] ?? PRESETS['28r-threshold'];
const TOD = { day: 14, dusk: 19.4, night: 21.5 };
const time = params.has('time') ? Number(params.get('time')) : (TOD[params.get('tod')] ?? preset.time);

const ctx = createContext();
window.__ctx = ctx;
ctx.manual = params.has('manual');
ctx.settings.timeOfDay = time;
ctx.settings.fog = Number(params.get('fog') ?? 0.2);
if (params.has('wind')) {
  const [speedKt, fromDeg] = params.get('wind').split(',').map(Number);
  ctx.settings.wind = { speedKt, fromDeg };
}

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
  const night = time < 6.4 || time > 19.9 ? 1 : time < 7.6 ? (7.6 - time) / 1.2 : time > 18.7 ? (time - 18.7) / 1.2 : 0;
  const dusk = Math.max(0, 1 - Math.abs(time - 19.2) / 1.2);
  const sun = new THREE.DirectionalLight(new THREE.Color(0xfff1dd).lerp(new THREE.Color(0xff9a50), dusk), 3.0 * (1 - night) + 0.06);
  const elev = THREE.MathUtils.degToRad(Math.max(4, 50 * Math.sin(((time - 7.0) / 12.2) * Math.PI)));
  const az = THREE.MathUtils.degToRad(95 + ((time - 7.0) / 12.2) * 170);
  sun.position.set(Math.sin(az) * Math.cos(elev), Math.sin(elev), -Math.cos(az) * Math.cos(elev)).multiplyScalar(3000);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera;
  sc.left = -400;
  sc.right = 400;
  sc.top = 400;
  sc.bottom = -400;
  sc.near = 100;
  sc.far = 7000;
  sun.shadow.bias = -0.0005;
  const hemi = new THREE.HemisphereLight(night > 0.5 ? 0x1a2a4a : 0xbcd4ee, 0x4a4436, night > 0.5 ? 0.18 : 1.0);
  ctx.scene.add(sun, sun.target, hemi);
  const top = new THREE.Color(0x5d8fd0).lerp(new THREE.Color(0x040814), night);
  const hor = new THREE.Color(0xc8dcef).lerp(new THREE.Color(0xf0a070), dusk * 0.6).lerp(new THREE.Color(0x101828), night);
  ctx.scene.background = hor.clone().lerp(top, 0.35);
  const skyScene = new THREE.Scene();
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: { top: { value: top }, hor: { value: hor }, gnd: { value: new THREE.Color(night > 0.5 ? 0x080a0c : 0x5a5850) } },
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform vec3 top; uniform vec3 hor; uniform vec3 gnd; varying vec3 vP; void main(){ float y = normalize(vP).y; vec3 c = y > 0.0 ? mix(hor, top, pow(y, 0.6)) : mix(hor, gnd, pow(-y, 0.4)); gl_FragColor = vec4(c, 1.0); }',
  });
  skyScene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), skyMat));
  const pm = new THREE.PMREMGenerator(ctx.renderer);
  ctx.scene.environment = pm.fromScene(skyScene, 0.02).texture;
  ctx.scene.environmentIntensity = night > 0.5 ? 0.15 : 1;
  ctx.scene.fog = new THREE.Fog(ctx.scene.background, 9000, 60000);
  ctx.renderer.toneMappingExposure = night > 0.5 ? 1.6 : 1.0;
  ctx.env = { nightFactor: night, sun, hemi, fallback: true };
  return sun;
}

async function fallbackGround() {
  // Sentinel-2 imagery at sea level + the airfield flatten zones raised to their height
  const loader = new THREE.TextureLoader();
  const meta = await ctx.data.json('imagery.json');
  const load = (name) =>
    new Promise((res) =>
      loader.load(ctx.data.url(name), (t) => {
        t.colorSpace = THREE.SRGBColorSpace;
        t.anisotropy = 8;
        res(t);
      }),
    );
  const [base, hi] = await Promise.all([load('imagery-base.jpg'), load('imagery-hi.jpg')]);
  const plane = (b, tex, y) => {
    const g = new THREE.PlaneGeometry(b.maxX - b.minX, b.maxZ - b.minZ);
    g.rotateX(-Math.PI / 2);
    g.translate((b.minX + b.maxX) / 2, y, (b.minZ + b.maxZ) / 2);
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: tex }));
    m.receiveShadow = true;
    ctx.scene.add(m);
  };
  plane(meta.base.bounds ?? WORLD_BOUNDS, base, -0.3);
  plane(meta.hi.bounds ?? HI_BOUNDS, hi, -0.05);
  // flatten zones as raised land, imagery mapped in world space
  for (const z of FLATTEN_ZONES) {
    const shape = new THREE.Shape(z.polygon.map(([x, zz]) => new THREE.Vector2(x, zz)));
    const g = new THREE.ShapeGeometry(shape);
    g.rotateX(Math.PI / 2);
    g.translate(0, z.height, 0);
    const useHi = z.airport === 'SFO';
    const b = useHi ? meta.hi.bounds : meta.base.bounds;
    const p = g.attributes.position;
    const uv = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) {
      uv[2 * i] = (p.getX(i) - b.minX) / (b.maxX - b.minX);
      uv[2 * i + 1] = 1 - (p.getZ(i) - b.minZ) / (b.maxZ - b.minZ);
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ map: useHi ? hi : base, side: THREE.DoubleSide }));
    m.receiveShadow = true;
    ctx.scene.add(m);
  }
  ctx.world.terrain = {
    getHeight: (x, z) => {
      for (const zone of FLATTEN_ZONES) if (pip(zone.polygon, x, z)) return zone.height;
      return -5;
    },
    isWater: () => true,
    bounds: WORLD_BOUNDS,
    fallback: true,
  };
}

function pip(poly, x, z) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i];
    const [xj, zj] = poly[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

async function main() {
  log('env / terrain…');
  await tryInit('env', '../src/env/index.js');
  ctx.env?.setTimeOfDay?.(time, { immediate: true });
  let sun = null;
  if (!ctx.env || ctx.env.fallback || !ctx.env.sun) sun = fallbackEnv();
  await tryInit('terrain', '../src/world/terrain/index.js');
  if (!ctx.world.terrain && params.get('ground') !== '0') await fallbackGround();
  log('airports…');
  const t0 = performance.now();
  const airports = await tryInit('airports', '../src/world/airports/index.js');
  const initMs = Math.round(performance.now() - t0);
  if (params.get('city') === '1') {
    await tryInit('city', '../src/world/city/index.js');
    await ctx.city?.settle?.(6000);
  }
  window.__airportInit = { initMs, stats: ctx.airports?.stats?.() };

  const cam = ctx.camera;
  cam.position.copy(preset.cam());
  if (params.has('cam')) cam.position.fromArray(params.get('cam').split(',').map(Number));
  const look = params.has('look') ? new THREE.Vector3(...params.get('look').split(',').map(Number)) : preset.look();
  cam.lookAt(look);
  cam.fov = Number(params.get('fov') ?? preset.fov ?? 60);
  cam.near = 0.3;
  cam.far = 150000;
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();
  if (sun) {
    sun.target.position.copy(look);
    sun.position.add(look);
    sun.target.updateMatrixWorld();
  }
  window.__look = look;

  let n = 0;
  startLoop(ctx, systems, {
    after: () => {
      if (++n % 30 === 1 || ctx.manual) {
        const s = ctx.airports?.stats?.() ?? {};
        const r = ctx.renderer.info.render;
        log(
          `${presetName} t=${time}h night=${(ctx.env?.nightFactor ?? 0).toFixed(2)}\n` +
            `airports: ${s.drawCalls} meshes ${(s.triangles / 1e3).toFixed(0)}k tris ${s.lights} lights, init ${initMs} ms (model ${s.modelMs} ms)\n` +
            `renderer: ${r.calls} calls ${(r.triangles / 1e3).toFixed(0)}k tris`,
        );
      }
    },
  });
  void airports;
}

main().catch((err) => {
  console.error(err);
  log(`error: ${err.message}`);
});
