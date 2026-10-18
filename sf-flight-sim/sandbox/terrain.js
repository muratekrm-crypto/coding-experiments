// Terrain sandbox: the real terrain system (+ the real env system when it is ready, a simple stand-in
// otherwise) with camera presets.
//   /sandbox/terrain.html?preset=gg&manual=1
//   presets: gg, sfo, downtown, marin, tam, headlands, baybridge, top, low, hills, presidio, beach,
//            horizon, diablo, night, sunset, sutro, millvalley, oakland
//   extra: &time=19.5 &quality=low|medium|high &debug=1..4 (LOD, normals, land cover, imagery only)
//          &water=0 (no stand-in water) &env=0 &fov=60 &cam=x,y,z&look=x,y,z (local metres)
//          &agl=1 (cam y above ground) &fly=1 (non-manual: slow fly-forward to watch LOD morphing)
//          &drop=imagery-hi.jpg:1 (first n loads of a data file fail: late-data polling)
//          &maxtex=12 (pretend the GPU has that many fragment texture units: reduced shader variants)
//          &urban=0 (built-up micro-structure off: A/B) &straw=0 (dry-grass hue floor off: A/B)
//          &bc1=0 / &rgtc=0 (RGBA8 imagery / shading atlas instead of BC1 / RGTC2 compression: A/B)
//   window.__terrainInfo() stats · window.__terrainGroundXZ(step) world x,z under each pixel (colour
//   calibration against the imagery) · window.__terrainSamplers() active samplers of the terrain
//   program per stage (relinked with a stub for the other stage) and in all
import * as THREE from 'three';
import { createContext, startLoop } from '../src/core/context.js';
import { latLonToLocal } from '../src/core/geo.js';

const params = new URLSearchParams(location.search);
const hud = document.getElementById('hud');
const log = (s) => (hud.textContent = s);

// [lat, lon, alt m MSL (or AGL with agl: true)]
const PRESETS = {
  gg: { cam: [37.8015, -122.5065, 260], look: [37.8199, -122.4783, 60], time: 15.5 },
  sfo: { cam: [37.6035, -122.3405, 420], look: [37.6213, -122.383, 0], time: 14 },
  downtown: { cam: [37.7705, -122.3605, 520], look: [37.7925, -122.405, 40], time: 11 },
  marin: { cam: [37.832, -122.432, 950], look: [37.905, -122.545, 150], time: 16 },
  tam: { cam: [37.893, -122.525, 720], look: [37.9293, -122.5776, 650], time: 17 },
  headlands: { cam: [37.8155, -122.5115, 110], look: [37.8285, -122.4895, 70], time: 16.5 },
  baybridge: { cam: [37.8135, -122.335, 330], look: [37.799, -122.392, 40], time: 13 },
  top: { cam: [37.66, -122.40, 15000], look: [37.75, -122.42, 0], time: 13 },
  low: { local: true, cam: [1340, 12, 700], look: [634, 2, 325], time: 15, agl: true },
  hills: { cam: [37.8405, -122.5265, 110], look: [37.8525, -122.5035, 40], time: 15.5, agl: true },
  presidio: { cam: [37.7885, -122.4745, 260], look: [37.7975, -122.4575, 40], time: 14 },
  horizon: { cam: [37.80, -122.44, 3000], look: [37.42, -122.26, 0], time: 14 },
  diablo: { cam: [37.79, -122.30, 1500], look: [37.8817, -121.9142, 900], time: 10 },
  night: { cam: [37.7705, -122.3605, 900], look: [37.775, -122.43, 0], time: 21.5 },
  beach: { cam: [37.7785, -122.5185, 140], look: [37.752, -122.5085, 0], time: 15 },
  sunset: { cam: [37.77, -122.40, 1400], look: [37.78, -122.52, 0], time: 18.6 },
  // built-up ground seen from low altitude (magnified 10-20 m imagery + urban micro-structure)
  sutro: { cam: [37.7585, -122.4505, 250], look: [37.762, -122.47, 0], time: 13.5, agl: true },
  millvalley: { cam: [37.895, -122.515, 300], look: [37.906, -122.545, 0], time: 14.5, agl: true },
  oakland: { cam: [37.812, -122.305, 250], look: [37.8, -122.325, 0], time: 12.5, agl: true },
};
const presetName = params.get('preset') ?? 'gg';
const cloudsParam = Number(params.get('clouds') ?? 0);
const preset = PRESETS[presetName] ?? PRESETS.gg;
const time = params.has('time') ? Number(params.get('time')) : preset.time;

const ctx = createContext();
window.__ctx = ctx;
ctx.manual = params.has('manual');
// &drop=imagery-hi.jpg:1,landcover.json:2 — the first n loads of a data file fail (as if another
// agent's pipeline had not written it yet): exercises the terrain's late-data polling
if (params.has('drop')) {
  const left = new Map(params.get('drop').split(',').map((s) => [s.split(':')[0], Number(s.split(':')[1] ?? 1e9)]));
  window.__dropped = [];
  for (const k of ['json', 'binary', 'bitmap']) {
    const fn = ctx.data[k];
    ctx.data[k] = async (name, ...rest) => {
      if ((left.get(name) ?? 0) > 0) {
        left.set(name, left.get(name) - 1);
        window.__dropped.push(`${name}@${Math.round(performance.now())}`);
        throw new Error(`Failed to load ${name}: HTTP 404 (sandbox drop)`);
      }
      return fn(name, ...rest);
    };
  }
}
if (params.has('quality')) ctx.settings.quality = params.get('quality');
// &maxtex=N: what a D3D11 / Metal GPU reports is 16 — lower it to exercise the reduced variants (three
// then also warns for units >= N, like a real 16-unit GPU does)
if (params.has('maxtex')) ctx.renderer.capabilities.maxTextures = Number(params.get('maxtex'));
ctx.settings.timeOfDay = time;
ctx.settings.fog = Number(params.get('fog') ?? 0);
ctx.settings.clouds = cloudsParam;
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

/** Crude sun / sky / fog stand-in while the env system is not ready. */
function fallbackEnv() {
  const night = time < 6.6 || time > 19.7 ? 1 : time < 7.3 ? (7.3 - time) / 0.7 : time > 19 ? (time - 19) / 0.7 : 0;
  const dayF = 1 - night;
  const sun = new THREE.DirectionalLight(0xfff0dc, 3.2 * dayF + 0.06);
  const elev = THREE.MathUtils.degToRad(night > 0.5 ? 30 : Math.max(2, 8 + 50 * Math.sin(((time - 6.8) / 12.6) * Math.PI)));
  const az = THREE.MathUtils.degToRad(95 + ((time - 6.8) / 12.6) * 175);
  sun.position.set(Math.sin(az) * Math.cos(elev), Math.sin(elev), -Math.cos(az) * Math.cos(elev)).multiplyScalar(1000);
  if (time > 17.5 && time < 19.7) sun.color.setHSL(0.08, 0.8, 0.62);
  const hemi = new THREE.HemisphereLight(night > 0.5 ? 0x1a2a4a : 0xbcd4ee, night > 0.5 ? 0x0a0c10 : 0x4a4436, night > 0.5 ? 0.15 : 0.9);
  ctx.scene.add(sun, sun.target, hemi);
  const top = new THREE.Color(night > 0.5 ? 0x02050f : 0x4f86cc);
  const hor = new THREE.Color(night > 0.5 ? 0x0c1424 : 0xc9dbea);
  ctx.scene.background = hor.clone();
  const skyScene = new THREE.Scene();
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: { top: { value: top }, hor: { value: hor }, gnd: { value: new THREE.Color(night > 0.5 ? 0x040506 : 0x5a5850) } },
    vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader:
      'uniform vec3 top; uniform vec3 hor; uniform vec3 gnd; varying vec3 vP; void main(){ float y = normalize(vP).y; vec3 c = y > 0.0 ? mix(hor, top, pow(y, 0.6)) : mix(hor, gnd, pow(-y, 0.4)); gl_FragColor = vec4(c, 1.0); }',
  });
  skyScene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), skyMat));
  const sky = new THREE.Mesh(new THREE.SphereGeometry(140000, 32, 16), skyMat.clone());
  sky.material.fog = false;
  sky.material.depthWrite = false;
  sky.renderOrder = -100;
  ctx.scene.add(sky);
  ctx.sky = sky;
  const pm = new THREE.PMREMGenerator(ctx.renderer);
  ctx.scene.environment = pm.fromScene(skyScene, 0.02).texture;
  ctx.scene.environmentIntensity = night > 0.5 ? 0.15 : 0.6;
  ctx.scene.fog = new THREE.FogExp2(hor, night > 0.5 ? 1 / 60000 : 1 / 52000);
  ctx.renderer.toneMappingExposure = night > 0.5 ? 1.3 : 1.0;
  ctx.env = { nightFactor: night, sun, hemi, fallback: true };
}

/** Stand-in water surface (sandbox only — the env system owns the real water). */
function fallbackWater() {
  const night = ctx.env?.nightFactor ?? 0;
  const mat = new THREE.MeshStandardMaterial({
    color: new THREE.Color().setRGB(0.03, 0.075, 0.075).multiplyScalar(1 - 0.7 * night),
    roughness: 0.18,
    metalness: 0,
    transparent: true,
    opacity: 0.86,
    depthWrite: false,
  });
  const water = new THREE.Mesh(new THREE.PlaneGeometry(300000, 300000).rotateX(-Math.PI / 2), mat);
  water.name = 'sandbox-water';
  water.renderOrder = 5;
  ctx.scene.add(water);
}

function placeCamera() {
  const terr = ctx.world.terrain;
  const P = (ll, agl) => {
    const q = preset.local ? { x: ll[0], z: ll[2] } : latLonToLocal(ll[0], ll[1]);
    const alt = preset.local ? ll[1] : ll[2];
    const y = alt + (agl ? Math.max(terr.getHeight(q.x, q.z), 0) : 0);
    return new THREE.Vector3(q.x, y, q.z);
  };
  const cam = ctx.camera;
  cam.position.copy(P(preset.cam, preset.agl));
  if (params.has('cam')) {
    cam.position.fromArray(params.get('cam').split(',').map(Number));
    if (params.get('agl') === '1') cam.position.y += Math.max(terr.getHeight(cam.position.x, cam.position.z), 0);
  }
  const look = params.has('look') ? new THREE.Vector3(...params.get('look').split(',').map(Number)) : P(preset.look, preset.agl);
  cam.lookAt(look);
  cam.fov = Number(params.get('fov') ?? 60);
  cam.near = 0.5;
  cam.far = 150000;
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();
}

async function main() {
  log('env…');
  await tryInit('env', '../src/env/index.js');
  ctx.env?.setTimeOfDay?.(time, { immediate: true });
  if (!ctx.env) fallbackEnv();
  log('terrain…');
  const t0 = performance.now();
  const terrain = await tryInit('terrain', '../src/world/terrain/index.js');
  await ctx.world.terrain?.ready;
  const initMs = Math.round(performance.now() - t0);
  const T = ctx.world.terrain;
  if (!terrain || !T) {
    log('terrain failed — see console');
    return;
  }
  if (params.has('debug')) T.debug.mode(Number(params.get('debug')));
  if (params.has('urban') && T.uniforms?.uUrban) T.uniforms.uUrban.value = Number(params.get('urban'));
  // &straw=0: dry-grass hue floor off (A/B; the terrain sets it every frame, so override after update)
  if (params.has('straw')) {
    const k = Number(params.get('straw'));
    const up = terrain.update.bind(terrain);
    terrain.update = (dt, c) => {
      up(dt, c);
      if (T.uniforms?.uStraw) T.uniforms.uStraw.value *= k;
    };
  }
  // the env system's sea is 'env-water': the stand-in is only for runs without env (&env=0)
  const hasWater = ['env-water', 'sea', 'water', 'ocean'].some((n) => ctx.scene.getObjectByName(n));
  if (!hasWater && params.get('water') !== '0' && !params.has('debug')) fallbackWater();
  placeCamera();

  const info = () => {
    const r = ctx.renderer.info.render;
    const s = T.stats();
    return {
      preset: presetName,
      initMs,
      timings: T.timings,
      calls: r.calls,
      triangles: r.triangles,
      terrain: s && { nodes: s.nodes, full: s.full, half: s.half, triangles: s.triangles, selectMs: +s.selectMs.toFixed(2) },
      cam: ctx.camera.position.toArray().map((v) => Math.round(v)),
      ground: +T.getHeight(ctx.camera.position.x, ctx.camera.position.z).toFixed(1),
    };
  };
  window.__terrainInfo = info;
  /**
   * Calibration helper: world (x, z) of the terrain seen at every `step`-th pixel (row-major, NaN =
   * sky), by marching each camera ray onto getHeight(). Used to compare the render with the imagery.
   */
  window.__terrainGroundXZ = (step = 4) => {
    const cam = ctx.camera;
    const w = ctx.renderer.domElement.clientWidth;
    const h = ctx.renderer.domElement.clientHeight;
    const out = [];
    const v = new THREE.Vector3();
    const o = cam.position;
    for (let py = step / 2; py < h; py += step) {
      for (let px = step / 2; px < w; px += step) {
        v.set((px / w) * 2 - 1, -(py / h) * 2 + 1, 0.5).unproject(cam).sub(o).normalize();
        if (v.y > -1e-4) {
          out.push(NaN, NaN);
          continue;
        }
        let t = (o.y - Math.max(T.getHeight(o.x, o.z), 0)) / -v.y;
        for (let it = 0; it < 6; it++) {
          const x = o.x + v.x * t;
          const z = o.z + v.z * t;
          t = (o.y - Math.max(T.getHeight(x, z), 0)) / -v.y;
        }
        out.push(o.x + v.x * t, o.z + v.z * t);
      }
    }
    return { step, w, h, xz: out };
  };
  /**
   * Texture units of the terrain program(s): `all` = active samplers of the linked program (what three
   * binds: one unit each), `fragment` / `vertex` = the samplers each stage uses on its own (the program
   * relinked with a stub main() in the other stage). D3D11 / Metal allow 16 per stage.
   */
  window.__terrainSamplers = () => {
    const gl = ctx.renderer.getContext();
    const types = new Set([gl.SAMPLER_2D, gl.SAMPLER_3D, gl.SAMPLER_CUBE, gl.SAMPLER_2D_SHADOW, gl.SAMPLER_2D_ARRAY, gl.SAMPLER_2D_ARRAY_SHADOW, gl.SAMPLER_CUBE_SHADOW, gl.INT_SAMPLER_2D, gl.UNSIGNED_INT_SAMPLER_2D]);
    const active = (prog) => {
      const out = [];
      const n = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < n; i++) {
        const u = gl.getActiveUniform(prog, i);
        if (types.has(u.type)) out.push(u.size > 1 ? `${u.name}x${u.size}` : u.name);
      }
      return out;
    };
    const link = (vs, fs) => {
      const v = gl.createShader(gl.VERTEX_SHADER);
      gl.shaderSource(v, vs);
      gl.compileShader(v);
      const f = gl.createShader(gl.FRAGMENT_SHADER);
      gl.shaderSource(f, fs);
      gl.compileShader(f);
      const p = gl.createProgram();
      gl.attachShader(p, v);
      gl.attachShader(p, f);
      gl.linkProgram(p);
      const ok = gl.getProgramParameter(p, gl.LINK_STATUS);
      const res = ok ? active(p) : { error: (gl.getProgramInfoLog(p) + gl.getShaderInfoLog(v) + gl.getShaderInfoLog(f)).slice(0, 300) };
      gl.deleteProgram(p);
      gl.deleteShader(v);
      gl.deleteShader(f);
      return res;
    };
    const out = { MAX_TEXTURE_IMAGE_UNITS: gl.getParameter(gl.MAX_TEXTURE_IMAGE_UNITS), maxTexturesUsedByThree: ctx.renderer.capabilities.maxTextures, programs: [] };
    for (const p of ctx.renderer.info.programs) {
      if (!/terrain/.test(p.name)) continue;
      const sh = gl.getAttachedShaders(p.program);
      const src = (t) => gl.getShaderSource(sh.find((x) => gl.getShaderParameter(x, gl.SHADER_TYPE) === t));
      const vs = src(gl.VERTEX_SHADER);
      const fs = src(gl.FRAGMENT_SHADER);
      const stub = (s, body) => s.slice(0, s.lastIndexOf('void main()')) + `void main() { ${body} }\n`;
      const all = active(p.program);
      const fragment = link(stub(vs, 'gl_Position = vec4(0.0);'), fs);
      const vertex = link(vs, stub(fs, 'gl_FragColor = vec4(1.0);'));
      out.programs.push({ name: p.name, key: p.cacheKey?.slice(-60), all: all.length, fragmentN: fragment.length, vertexN: vertex.length, allNames: all, fragment, vertex });
    }
    out.plan = T.object?.children?.[0]?.material?.userData?.samplerPlan ?? null;
    return out;
  };
  const fly = params.get('fly') === '1';
  const dir = new THREE.Vector3();
  startLoop(ctx, systems, {
    before: (dt) => {
      if (fly) {
        ctx.camera.getWorldDirection(dir);
        ctx.camera.position.addScaledVector(dir.setY(0).normalize(), 120 * dt);
      }
    },
    after: () => {
      if (ctx.time.frame % 15 === 1) {
        const i = info();
        log(`${presetName}  t=${time}h  init ${initMs} ms\ncalls ${i.calls}  tris ${(i.triangles / 1000).toFixed(0)}k  nodes ${i.terrain?.nodes} (${i.terrain?.half} half)  select ${i.terrain?.selectMs} ms\ncam ${i.cam.join(', ')}  ground ${i.ground} m`);
      }
    },
  });
  console.log('[sandbox] ready', JSON.stringify(info()));
}

main().catch((err) => {
  console.error(err);
  log(`error: ${err.message}`);
});
