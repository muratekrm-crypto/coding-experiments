// Ambient sandbox: real env/terrain/airports/landmarks systems when available (stand-ins otherwise)
// plus the ambient system.
//   /sandbox/ambient.html?preset=final&manual=1
// presets: final (follow an SFO arrival on short final), ferry (follow a ferry), ship (container
// ship under the Bay Bridge), bridge-night (Bay Bridge / freeway lights), overview (the Bay from
// 1500 m), departures (SFO 01L/01R line-up), rollout (a heavy rolling through the 01R/01L
// intersections after landing on 28L/28R), sail (sailboats off Crissy Field), gulls, models (lineup).
// ship / departures / rollout seek their moment from the preset clock (see seekClock).
// extra: &time=21 &clock=4200 (ambient clock, s) &city=1 &landmarks=0 &env=0 &traffic=0 &quality=low
// &probe=1: allocation probes — window.__ambientStep(n, dt) runs n ambient updates WITHOUT rendering
// while a scripted player (C172) flies the bay-tour line with a chase camera (see setupProbe)
import * as THREE from 'three';
import { createContext, startLoop } from '../src/core/context.js';
import { latLonToLocal } from '../src/core/geo.js';

const params = new URLSearchParams(location.search);
const hud = document.getElementById('hud');
const log = (s) => (hud.textContent = s);

const ll = (lat, lon, y = 0) => ({ ...latLonToLocal(lat, lon), y });
const PRESETS = {
  final: { follow: 'arrival', offset: [-45, 10, 75], look: [0, -4, 160], time: 14.2, clock: 4380, center: ll(37.62, -122.36) },
  ferry: { follow: 'ferry', offset: [45, 14, 55], look: [0, 2, 25], time: 17.4, clock: 4300, center: ll(37.81, -122.42) },
  ship: { follow: 'ship', seek: 'ship', near: ll(37.7985, -122.3779), offset: [-240, 55, -200], look: [0, 10, 40], time: 15.5, clock: 4000, center: ll(37.80, -122.37) },
  'bridge-night': { cam: ll(37.7905, -122.3712, 95), look: ll(37.7990, -122.3800, 52), time: 21.3, clock: 5200, center: ll(37.795, -122.385) },
  overview: { cam: ll(37.7800, -122.3780, 750), look: ll(37.8120, -122.4050, 0), time: 15.2, clock: 4800, center: ll(37.79, -122.40) },
  gulls: { follow: 'gull', offset: [6, 3, 14], look: [0, 0, 6], time: 12, clock: 4000, center: ll(37.81, -122.41) },
  departures: { follow: 'departure', seek: 'departure', offset: [70, 14, -40], look: [0, 3, 30], time: 11, clock: 3900, center: ll(37.615, -122.375) },
  rollout: { follow: 'heavy', seek: 'heavy', offset: [-75, 22, 70], look: [0, 2, 170], time: 13.2, clock: 3900, center: ll(37.615, -122.375) },
  sail: { follow: 'sail', offset: [22, 6, 30], look: [0, 4, 10], time: 13.5, clock: 4000, center: ll(37.81, -122.45) },
  models: { models: true, time: 14, center: ll(37.625, -122.335) },
};
const presetName = params.get('preset') ?? 'final';
const preset = { ...(PRESETS[presetName] ?? PRESETS.final) };
// explicit camera override: &cam=x,y,z&look=x,y,z (local metres)
if (params.has('cam')) {
  const [x, y, z] = params.get('cam').split(',').map(Number);
  const [lx, ly, lz] = (params.get('look') ?? `${x},0,${z - 1}`).split(',').map(Number);
  preset.cam = { x, y, z };
  preset.look = { x: lx, y: ly, z: lz };
  delete preset.follow;
}
const time = params.has('time') ? Number(params.get('time')) : preset.time;

const ctx = createContext();
window.__ctx = ctx;
ctx.manual = params.has('manual');
if (params.has('quality')) ctx.settings.quality = params.get('quality');
ctx.settings.timeOfDay = time;
ctx.settings.fog = Number(params.get('fog') ?? 0.1);
ctx.settings.traffic = params.get('traffic') !== '0';

const systems = [];
async function tryInit(name, path, def = true) {
  const p = params.get(name);
  if (p === '0' || (!def && p !== '1')) return null;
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
  const night = time < 6.7 || time > 19.6 ? 1 : time < 7.4 ? (7.4 - time) / 0.7 : time > 18.9 ? (time - 18.9) / 0.7 : 0;
  const sun = new THREE.DirectionalLight(0xfff1dd, 3.0 * (1 - night) + 0.04);
  const elev = THREE.MathUtils.degToRad(night > 0.5 ? 30 : Math.max(4, 50 * Math.sin(((time - 6.9) / 12.3) * Math.PI)));
  const az = THREE.MathUtils.degToRad(90 + ((time - 6.9) / 12.3) * 180);
  sun.position.set(Math.sin(az) * Math.cos(elev), Math.sin(elev), -Math.cos(az) * Math.cos(elev)).multiplyScalar(1000);
  const hemi = new THREE.HemisphereLight(night > 0.5 ? 0x1a2a4a : 0xbcd4ee, night > 0.5 ? 0x0a0c10 : 0x4a4436, night > 0.5 ? 0.25 : 1.0);
  ctx.scene.add(sun, sun.target, hemi);
  const top = new THREE.Color(night > 0.5 ? 0x030817 : 0x5d8fd0);
  const hor = new THREE.Color(night > 0.5 ? 0x0e1830 : 0xc8dcef);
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
  ctx.scene.fog = new THREE.Fog(ctx.scene.background, night > 0.5 ? 9000 : 8000, 70000);
  ctx.renderer.toneMappingExposure = night > 0.5 ? 1.2 : 1.0;
  ctx.env = { nightFactor: night, sun, hemi, fallback: true };
}

/** Real terrain heights (terrain agent's public loader) + imagery-draped stand-in meshes + sea. */
async function fallbackTerrain(center) {
  const { loadTerrainData } = await import('../src/world/terrain/index.js'); // the terrain module's public entry
  const { loadLandcover } = await import('../src/data/landcover.js');
  const [buf, meta, lc] = await Promise.all([
    ctx.data.binary('terrain.bin'),
    ctx.data.json('terrain.json'),
    Promise.all([loadLandcover('landcover-hi.png'), loadLandcover('landcover.png')]).catch(() => null),
  ]);
  const hf = loadTerrainData(buf, meta, lc ? { landcover: lc } : {});
  ctx.world.terrain = hf;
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
  mat.customProgramCacheKey = () => 'ambient-sandbox-terrain';
  const grid = (cx, cz, size, step, yOff) => {
    const n = Math.round(size / step);
    const g = new THREE.PlaneGeometry(size, size, n, n);
    g.rotateX(-Math.PI / 2);
    g.translate(cx, 0, cz);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, Math.max(hf.getHeight(p.getX(i), p.getZ(i)), -30) + yOff);
    g.computeVertexNormals();
    return new THREE.Mesh(g, mat);
  };
  ctx.scene.add(grid(center.x, center.z, 16000, 25, 0));
  ctx.scene.add(grid(center.x, center.z, 80000, 200, -3));
  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(200000, 200000).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x1d3442, roughness: 0.18, metalness: 0.0 }),
  );
  water.position.set(center.x, 0, center.z);
  ctx.scene.add(water);
}

/** Lineup of every model on a grey apron for close inspection. */
function modelLineup() {
  return ctx.ambient;
}

const follow = { target: null };
function pickTarget(kind) {
  const amb = ctx.ambient;
  if (!amb) return null;
  if (kind === 'arrival') {
    const s = amb.traffic.slots.filter((s) => s.active && s.kind === 'arr' && s.runway.startsWith('SFO'));
    s.sort((a, b) => a.tpl.marks.threshold - a.local - (b.tpl.marks.threshold - b.local));
    return s.find((x) => x.tpl.marks.threshold - x.local > 25) ?? s[0] ?? null;
  }
  if (kind === 'heavy') {
    // a heavy rolling out on 28L/28R (it rolls through 01R/01L to the connector beyond)
    const s = amb.traffic.slots.filter((s) => s.active && s.kind === 'arr' && s.type === 'heavy' && s.runway.startsWith('SFO'));
    s.sort((a, b) => Math.abs(a.local - a.tpl.marks.threshold - 16) - Math.abs(b.local - b.tpl.marks.threshold - 16));
    return s[0] ?? null;
  }
  if (kind === 'departure') {
    // a departure lined up or rolling (fall back to any SFO departure)
    const s = amb.traffic.slots.filter((s) => s.active && s.kind !== 'arr');
    return s.find((x) => x.kind === 'dep' && x.local > x.tpl.marks.lineup - 5 && x.local < x.tpl.marks.liftoff + 10) ?? s.find((x) => x.local > x.tpl.marks.lineup - 5 && x.local < x.tpl.marks.liftoff + 10) ?? s[0] ?? null;
  }
  const list = amb.boatsSystem?.traffic.boats ?? [];
  const o = {};
  const minV = kind === 'sail' ? 1 : 3;
  // (with the real night factor: at dusk/dawn each sailboat is either out or already in port)
  const env = { night: ctx.env?.nightFactor ?? 0, windFromDeg: 280 };
  const ok = list.filter((b) => b.kind === kind && (amb.boatsSystem.traffic.sample(b, amb.clock, o, env), o.alpha > 0.9 && Math.abs(o.speed) > minV));
  if (preset.near) {
    // the one closest to the preset's point of interest
    const d = (b) => (amb.boatsSystem.traffic.sample(b, amb.clock, o), Math.hypot(o.x - preset.near.x, o.z - preset.near.z));
    ok.sort((a, b) => d(a) - d(b));
  }
  return ok[0] ?? null;
}

/**
 * First ambient clock ≥ `from` showing the preset's subject:
 *   'departure' — an SFO departure lined up on its runway, a few seconds before its roll;
 *   'ship'      — a container ship just past the Bay Bridge west span.
 */
async function seekClock(kind, from) {
  const amb = ctx.ambient;
  if (kind === 'heavy') {
    // a heavy SFO arrival 14 s past the threshold (touched down, approaching the 01R intersection)
    const { createAirTraffic } = await import('../src/ambient/airTraffic.js');
    const { SEED, activityAt } = await import('../src/ambient/index.js');
    const tr = createAirTraffic({ runways: amb.traffic.runways, seed: SEED });
    tr.setActivity(activityAt(time));
    for (let T = from; T < from + 14400; T += 1) {
      tr.update(T);
      const s = tr.slots.find((x) => x.active && x.kind === 'arr' && x.type === 'heavy' && x.runway.startsWith('SFO') && x.goAround < 0 && x.local - x.tpl.marks.threshold >= 14);
      if (s) return T - (s.local - s.tpl.marks.threshold - 14);
    }
  } else if (kind === 'departure') {
    const { createAirTraffic } = await import('../src/ambient/airTraffic.js');
    const { SEED, activityAt } = await import('../src/ambient/index.js');
    const tr = createAirTraffic({ runways: amb.traffic.runways, seed: SEED });
    tr.setActivity(activityAt(time));
    for (let T = from; T < from + 7200; T += 1) {
      tr.update(T);
      const s = tr.slots.find((x) => x.active && x.kind === 'dep' && x.local > x.tpl.marks.lineup + 3 && x.local < x.tpl.marks.roll - 6);
      if (s) return T;
    }
  } else if (kind === 'ship') {
    const tr = amb.boatsSystem?.traffic;
    // the west span's deck polyline (a point at mid-span when the landmarks are missing)
    const lane = ctx.landmarks?.bridgePaths?.bayBridgeWest?.lanes?.[0];
    const deck = lane?.length > 1 ? lane : [latLonToLocal(37.7985, -122.3779)];
    const toDeck = (x, z) => {
      let best = Infinity;
      for (let i = 0; i < deck.length; i++) {
        const a = deck[i];
        const b = deck[Math.min(i + 1, deck.length - 1)];
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1)));
        best = Math.min(best, Math.hypot(a.x + dx * t - x, a.z + dz * t - z));
      }
      return best;
    };
    const o = {};
    for (const b of tr?.boats ?? []) {
      if (b.kind !== 'ship') continue;
      // first passage of this ship under the deck, under way (pickTarget wants > 3 m/s)
      for (let T = from; T < from + 14400; T += 5) {
        tr.sample(b, T, o);
        if (o.alpha < 0.99 || Math.abs(o.speed) < 3) continue;
        // ~70 s past the span: the camera (ahead of the bow, looking back) has the bridge behind the hull
        if (toDeck(o.x, o.z) < 40) return T + 70;
      }
    }
  }
  return from;
}

const _v = new THREE.Vector3();
function placeCamera() {
  if (preset.cam) {
    ctx.camera.position.set(preset.cam.x, preset.cam.y, preset.cam.z);
    ctx.camera.lookAt(preset.look.x, preset.look.y, preset.look.z);
    return;
  }
  if (!preset.follow) return;
  const amb = ctx.ambient;
  if (preset.follow === 'gull') {
    // follow gull #20 (the Crissy Field flock, birds 14–25): position + heading from its instance matrix
    const m = amb.birds?.group.children[0];
    if (!m) return;
    const M = new THREE.Matrix4();
    m.getMatrixAt(20, M);
    const pos = new THREE.Vector3().setFromMatrixPosition(M);
    const fwd = new THREE.Vector3(0, 0, -1).transformDirection(M);
    const right = new THREE.Vector3(1, 0, 0).transformDirection(M);
    const [ox, oy, oz] = preset.offset;
    ctx.camera.position.copy(pos).addScaledVector(right, ox).addScaledVector(fwd, -oz).add(new THREE.Vector3(0, oy, 0));
    ctx.camera.lookAt(pos.clone().addScaledVector(fwd, preset.look[2]));
    return;
  }
  if (!follow.target || (follow.target.active === false)) follow.target = pickTarget(preset.follow);
  const t = follow.target;
  if (!t) return;
  const p = {};
  if (preset.follow === 'arrival' || preset.follow === 'departure' || preset.follow === 'heavy') {
    amb.traffic.sample(t, p);
  } else {
    amb.boatsSystem.traffic.sample(t, amb.clock, p);
  }
  const h = (p.hdg * Math.PI) / 180;
  const fx = Math.sin(h);
  const fz = -Math.cos(h);
  // offset = [right, up, behind]; look = [right, up, ahead] (target frame: right = (−fz, fx))
  const [ox, oy, oz] = preset.offset;
  ctx.camera.position.set(p.x - fz * ox - fx * oz, p.y + oy, p.z + fx * ox - fz * oz);
  const [lx, ly, lz] = preset.look;
  _v.set(p.x - fz * lx + fx * lz, p.y + ly, p.z + fx * lx + fz * lz);
  ctx.camera.lookAt(_v);
}

async function main() {
  log('env / terrain / airports…');
  await tryInit('env', '../src/env/index.js');
  ctx.env?.setTimeOfDay?.(time, { immediate: true });
  if (!ctx.env) fallbackEnv();
  await tryInit('terrain', '../src/world/terrain/index.js');
  if (!ctx.world.terrain) await fallbackTerrain(preset.center);
  await tryInit('airports', '../src/world/airports/index.js');
  await tryInit('city', '../src/world/city/index.js', false);
  await tryInit('landmarks', '../src/world/landmarks/index.js');
  log('ambient…');
  const amb = await tryInit('ambient', '../src/ambient/index.js');
  if (params.has('clock') || preset.clock) {
    let clock = Number(params.get('clock') ?? preset.clock);
    // presets whose subject is a specific moment seek it from their nominal clock (robust to
    // schedule / route re-planning); an explicit &clock= is used as is
    if (!params.has('clock') && preset.seek && ctx.ambient) clock = await seekClock(preset.seek, clock);
    ctx.ambient?.setClock(clock);
  }
  // time-sliced builders (landmark visuals, road network, city tiles): finish them now so
  // manual-mode captures are complete
  log('warming up builders…');
  const placeNow = () => placeCamera();
  for (let i = 0; i < 6000; i++) {
    placeNow();
    const lmReady = !ctx.landmarks || ctx.landmarks.ready !== false;
    const roadsReady = !ctx.ambient?.roads || ctx.ambient.roads.state.built;
    const cityReady = !ctx.city || ctx.city.ready !== false;
    if (lmReady && roadsReady && (cityReady || i > 1500)) break;
    for (const sys of systems) sys?.update?.(0, ctx);
    if (i % 50 === 49) await new Promise((r) => setTimeout(r, 0));
  }
  ctx.camera.near = 0.5;
  ctx.camera.updateProjectionMatrix();
  if (preset.models) await setupModels();
  placeCamera();
  if (params.has('probe') && amb) setupProbe(amb);
  const stop = startLoop(ctx, systems, {
    after: () => {
      if (!preset.models) placeCamera();
      const s = ctx.ambient?.stats();
      if (s && ctx.time.frame % 10 === 1) {
        log(
          `${presetName}  t=${time}h  clock=${s.clock.toFixed(0)}\naircraft ${s.aircraft}  boats ${s.boats}  cars ${s.cars}  birds ${s.birds}  lights ${s.lights}\nambient draw calls ${s.drawCalls}  update ${s.updateMs.toFixed(2)} ms\nrenderer calls ${ctx.renderer.info.render.calls}  tris ${(ctx.renderer.info.render.triangles / 1000).toFixed(0)}k`,
        );
      }
    },
  });
  window.__stop = stop;
  if (!amb) log('ambient failed — see console');
}

/**
 * Allocation-probe mode (&probe=1): a scripted player — a C172 flying the bay-tour spawn's line at
 * 51 m/s, as the real app does with no input — and window.__ambientStep(n, dt), which runs n ambient
 * updates without rendering (CDP heap-profile them from a test script).
 */
function setupProbe(amb) {
  const hdg = THREE.MathUtils.degToRad(304.9);
  const dir = new THREE.Vector3(Math.sin(hdg), 0, -Math.cos(hdg));
  const pos = new THREE.Vector3(4326, 457, -17059);
  const state = { position: pos, velocity: dir.clone().multiplyScalar(51.4), altitudeAGL: 457, heading: 304.9 };
  ctx.aircraft = { id: 'c172', config: { wingspan: 11, gearHeight: 1 }, state };
  ctx.bus.emit('aircraft:changed', ctx.aircraft);
  window.__ambientStep = (n, dt = 1 / 60) => {
    for (let i = 0; i < n; i++) {
      pos.addScaledVector(state.velocity, dt);
      ctx.camera.position.set(pos.x - dir.x * 30, pos.y + 8, pos.z - dir.z * 30);
      ctx.time.dt = dt;
      ctx.time.elapsed += dt;
      ctx.time.frame++;
      amb.update(dt, ctx);
    }
    return ctx.time.frame;
  };
}

/** Places one instance of every model in a row (static), hiding the live traffic. */
async function setupModels() {
  const amb = ctx.ambient;
  modelLineup();
  amb.root.visible = false;
  const { buildAircraftModels } = await import('../src/ambient/aircraftModels.js');
  const { buildBoatModels } = await import('../src/ambient/boatModels.js');
  const { createBodyMaterial } = await import('../src/ambient/materials.js');
  const { writePose } = await import('../src/ambient/aircraftView.js');
  const { toLinear } = await import('../src/ambient/meshBuilder.js');
  const mat = createBodyMaterial();
  mat.userData.uniforms.uNight.value = ctx.env?.nightFactor ?? 0;
  const air = buildAircraftModels();
  const boats = buildBoatModels();
  // lineup over the Bay east of SFO (boats float at y = 0, aircraft hover at y = 40)
  const O = latLonToLocal(37.625, -122.335);
  const spots = {};
  const place = (name, geo, dx, y, dz, hdg, s, prim, sec, style, extra = [1, 0, 0, 0], roll = 0, size = 40) => {
    const g = geo.clone();
    const mk = (v) => new THREE.InstancedBufferAttribute(new Float32Array(v), 4);
    const P = toLinear(prim);
    const S = toLinear(sec);
    g.setAttribute('iLivA', mk([...P, style]));
    g.setAttribute('iLivB', mk([...S, 1]));
    g.setAttribute('iState', mk(extra));
    const m = new THREE.InstancedMesh(g, mat, 1);
    m.frustumCulled = false;
    writePose(m.instanceMatrix.array, 0, O.x + dx, y, O.z + dz, hdg, 0, roll, s, null);
    ctx.scene.add(m);
    spots[name] = { x: O.x + dx, y, z: O.z + dz, size };
  };
  place('airliner', air.airliner.geometry, 0, 40, 0, 240, 1, 0xc0392b, 0xf0a830, 0, [1, 0, 0, 0], 0, 40);
  place('heavy', air.airliner.geometry, 150, 40, 0, 240, 1.45, 0x173f73, 0x2ab3c4, 1, [1, 0, 0, 0], 0, 60);
  place('regional', air.regional.geometry, 300, 40, 0, 240, 1, 0x0e6fa8, 0x9bd3f2, 2, [1, 0, 0, 0], 0, 38);
  place('ga', air.ga.geometry, 420, 40, 0, 220, 1, 0x1d4e89, 0xc0392b, 2, [1, 0, 0, 0], 0, 12);
  place('heli', air.heli.geometry, 500, 40, 0, 220, 1, 0xd6372e, 0x1d2a3a, 3, [1, 0, 0, 0], 0, 13);
  place('ferry', boats.ferry.geometry, 0, 0, 400, 250, 1, 0xeeeeea, 0xa8322d, 2, [1, 0.5, 0, 0], 0, 45);
  place('tour', boats.tour.geometry, 150, 0, 400, 250, 1, 0xf0f0ec, 0x1d3a6b, 2, [1, 0, 0, 0], 0, 38);
  place('tug', boats.tug.geometry, 300, 0, 400, 250, 1, 0xb3261e, 0xf0f0ea, 2, [1, 0, 0, 0], 0, 30);
  place('sail', boats.sail.geometry, 420, 0, 400, 250, 1, 0xf4f4f0, 0x1d3557, 2, [1, 0, 0.5, 0], 12, 16);
  place('ship', boats.ship.geometry, 0, 0, 1200, 250, 1, 0x1b2a3a, 0xd8b03a, 2, [1, 0, 0, 0], 0, 320);
  place('bulker', boats.bulker.geometry, 700, 0, 1200, 250, 1, 0x6b2a20, 0xd8d8d0, 2, [1, 0, 0, 0], 0, 250);
  spots.smallboats = { x: O.x + 230, y: 0, z: O.z + 400, size: 110 };
  spots.aircraft = { x: O.x + 250, y: 40, z: O.z, size: 260 };
  const f = spots[params.get('focus') ?? 'ferry'] ?? spots.ferry;
  const az = Number(params.get('az') ?? 35) * (Math.PI / 180);
  const el = Number(params.get('el') ?? 14) * (Math.PI / 180);
  const d = f.size * Number(params.get('dist') ?? 1.6);
  ctx.camera.position.set(f.x + Math.sin(az) * Math.cos(el) * d, f.y + Math.sin(el) * d + f.size * 0.08, f.z + Math.cos(az) * Math.cos(el) * d);
  ctx.camera.lookAt(f.x, f.y + f.size * 0.08, f.z);
}

main().catch((err) => {
  console.error(err);
  log(`error: ${err.message}`);
});
