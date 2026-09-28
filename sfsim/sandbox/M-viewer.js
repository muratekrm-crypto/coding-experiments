// Agent M sandbox: aircraft model viewer (turntable, prop sliders, cockpit camera, day/night).
// URL: sandbox/M-viewer.html?id=c172p|a320|f16 &view=front34|rear|side|top|cockpit|orbit|free
//      &time=13.5 &lights=1 &flaps=0.5 &gear=1 &rpm=2300 &thr=0.8 &ail=0.3 &elev=-0.2 &rud=0 &sb=0 &ab=0
//      &az=deg &el=deg &dist=m &fov=deg &spin=1 &ui=0 &look=yawdeg,pitchdeg (cockpit)
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { loadAircraftModel } from '../src/aircraft/models/index.js';

const Q = new URLSearchParams(location.search);
const num = (k, d) => (Q.has(k) && Q.get(k) !== '' && Number.isFinite(+Q.get(k)) ? +Q.get(k) : d);
const id = Q.get('id') || 'c172p';
const sim = { ready: false, phase: 'loading', loadErrors: [], engine: null, THREE };
window.__sim = sim;

const canvas = document.getElementById('gl');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, logarithmicDepthBuffer: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.info.autoReset = false;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(num('fov', 45), window.innerWidth / window.innerHeight, 0.05, 20000);
scene.add(camera);

const env = { nightFactor: 0, timeOfDay: num('time', 14), sunDir: new THREE.Vector3(), envMap: null };
const engine = { renderer, scene, camera, env, errors: [], systems: [{ name: 'M-viewer' }], width: 0, height: window.innerHeight, time: { t: 0 } };
sim.engine = engine;

// ---------------------------------------------------------------- sky, sun, ground
const sun = new THREE.DirectionalLight(0xffffff, 3);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
scene.add(sun, sun.target);
const hemi = new THREE.HemisphereLight(0xbfd6ff, 0x5a5448, 0.0);
scene.add(hemi);

function skyColors(elev) {
  const day = THREE.MathUtils.smoothstep(elev, -8, 12);
  const dusk = Math.exp(-Math.pow((elev - 2) / 7, 2));
  const zen = new THREE.Color(0.02, 0.03, 0.07).lerp(new THREE.Color(0.18, 0.38, 0.85), day);
  const hor = new THREE.Color(0.05, 0.06, 0.1).lerp(new THREE.Color(0.72, 0.82, 0.95), day).lerp(new THREE.Color(1.0, 0.55, 0.3), dusk * 0.6);
  const gnd = new THREE.Color(0.02, 0.02, 0.025).lerp(new THREE.Color(0.32, 0.3, 0.27), day);
  return { zen, hor, gnd, day };
}
const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false,
  uniforms: { zen: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, gnd: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3() }, sunCol: { value: new THREE.Color() } },
  vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); gl_Position.z = gl_Position.w; }',
  fragmentShader: `varying vec3 vD; uniform vec3 zen, hor, gnd, sunDir, sunCol;
    void main(){ vec3 d = normalize(vD); float h = d.y;
      vec3 c = h > 0.0 ? mix(hor, zen, pow(clamp(h,0.0,1.0), 0.45)) : mix(hor, gnd, clamp(-h*6.0,0.0,1.0));
      float s = max(dot(d, sunDir), 0.0); c += sunCol * (pow(s, 900.0) * 40.0 + pow(s, 12.0) * 0.25);
      gl_FragColor = vec4(c, 1.0); }`,
});
const sky = new THREE.Mesh(new THREE.SphereGeometry(5000, 32, 16), skyMat);
sky.frustumCulled = false;
scene.add(sky);

function groundTexture() {
  const s = 512, c = document.createElement('canvas'); c.width = c.height = s;
  const g = c.getContext('2d'), img = g.createImageData(s, s);
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < s * s; i++) { const v = 105 + rnd() * 30 + (rnd() < 0.02 ? -40 : 0); img.data[i * 4] = v; img.data[i * 4 + 1] = v * 0.99; img.data[i * 4 + 2] = v * 0.96; img.data[i * 4 + 3] = 255; }
  g.putImageData(img, 0, 0);
  g.strokeStyle = 'rgba(40,40,40,0.5)'; g.lineWidth = 2;
  for (let k = 0; k <= 4; k++) { g.beginPath(); g.moveTo(k * s / 4, 0); g.lineTo(k * s / 4, s); g.stroke(); g.beginPath(); g.moveTo(0, k * s / 4); g.lineTo(s, k * s / 4); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(60, 60); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
const ground = new THREE.Mesh(new THREE.PlaneGeometry(1200, 1200), new THREE.MeshStandardMaterial({ map: groundTexture(), roughness: 0.92, metalness: 0 }));
ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true;
scene.add(ground);

const pmrem = new THREE.PMREMGenerator(renderer);
function setTime(hours) {
  env.timeOfDay = hours;
  const elev = 62 * Math.sin(((hours - 6.5) / 13) * Math.PI);        // crude day arc
  const az = THREE.MathUtils.degToRad(90 + (hours - 6.5) / 13 * 180 + 25);
  const e = THREE.MathUtils.degToRad(elev);
  env.sunDir.set(Math.cos(e) * Math.sin(az), Math.sin(e), -Math.cos(e) * Math.cos(az)).normalize();
  env.nightFactor = 1 - THREE.MathUtils.smoothstep(elev, -6, 6);
  const { zen, hor, gnd, day } = skyColors(elev);
  skyMat.uniforms.zen.value.copy(zen); skyMat.uniforms.hor.value.copy(hor); skyMat.uniforms.gnd.value.copy(gnd);
  skyMat.uniforms.sunDir.value.copy(env.sunDir);
  const sunCol = new THREE.Color(1, 0.96, 0.9).lerp(new THREE.Color(1, 0.55, 0.25), Math.exp(-Math.pow(Math.max(0, elev) / 12, 2)));
  skyMat.uniforms.sunCol.value.copy(sunCol).multiplyScalar(day);
  sun.color.copy(sunCol); sun.intensity = 3.2 * THREE.MathUtils.smoothstep(elev, -2, 8);
  const moonUp = env.nightFactor > 0.5;
  if (moonUp) { sun.color.set(0.55, 0.65, 1.0); sun.intensity = 0.12; env.sunDir.set(-0.3, 0.7, 0.4).normalize(); }
  sun.position.copy(env.sunDir).multiplyScalar(80); sun.target.position.set(0, 0, 0);
  // environment map from the sky (+ ground)
  const envScene = new THREE.Scene();
  envScene.add(new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), skyMat));
  const gp = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.MeshBasicMaterial({ color: gnd }));
  gp.rotation.x = -Math.PI / 2; gp.position.y = -2; envScene.add(gp);
  const rt = pmrem.fromScene(envScene, 0.02);
  if (scene.environment) scene.environment.dispose();
  scene.environment = rt.texture; env.envMap = rt.texture;
  scene.environmentIntensity = 0.35 + 0.65 * day;
  renderer.toneMappingExposure = 1.0 + env.nightFactor * 1.6;
}
setTime(env.timeOfDay);

// ---------------------------------------------------------------- post (HDR bloom)
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }));
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(512, 512), 0.35, 0.45, 1.0);
composer.addPass(bloom);
composer.addPass(new OutputPass());
function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false); composer.setSize(w, h);
  camera.aspect = w / h; camera.updateProjectionMatrix();
  engine.width = w; engine.height = h;
}
window.addEventListener('resize', resize);
resize();

// ---------------------------------------------------------------- fake player (sliders drive it)
const st = {
  ias: 0, tas: 0, gs: 0, mach: 0, altitudeMSL: 3, altitudeAGL: 0, verticalSpeed: 0, heading: 280, pitch: 0, roll: 0, alpha: 0, beta: 0,
  gLoad: 1, onGround: true, throttle: [num('thr', 0.3), num('thr', 0.3)], rpm: [num('rpm', id === 'c172p' ? 2100 : 0), num('rpm', 0)],
  n1: [num('n1', 22), num('n1', 22)], n2: [num('n2', 60), num('n2', 60)], thrustN: [0, 0], fuelKg: 100, engineRunning: [true, true],
  afterburner: !!num('ab', 0), flapsCmd: num('flaps', 0), flapsPos: num('flaps', 0), gearDown: num('gear', 1) > 0.5, gearPos: num('gear', 1),
  speedbrake: num('sb', 0), parkingBrake: 1, brakes: 0, elevator: num('elev', 0), aileron: num('ail', 0), rudder: num('rud', 0), elevatorTrim: 0,
};
const lightsOn = num('lights', 0) > 0;
const player = {
  state: st, controls: { pitch: st.elevator, roll: st.aileron, yaw: st.rudder, throttle: st.throttle[0] },
  lights: { nav: lightsOn, beacon: lightsOn, strobe: lightsOn, landing: lightsOn, taxi: lightsOn, logo: lightsOn },
  fdm: { get: () => undefined, set() {} },
};

// ---------------------------------------------------------------- load + UI
let model = null;
const aircraft = new THREE.Group();
scene.add(aircraft);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
let view = Q.get('view') || 'front34';

function placeCamera() {
  const r = model?.meta?.extra?.viewDist || { c172p: 9.5, a320: 42, f16: 17 }[curId] || 20;
  const dist = num('dist', r);
  const presets = { front34: [35, 12], rear: [160, 10], side: [90, 4], top: [30, 60], front: [0, 6], rear34: [215, 14], orbit: [35, 15] };
  const [az0, el0] = presets[view] || presets.front34;
  const az = THREE.MathUtils.degToRad(num('az', az0)), el = THREE.MathUtils.degToRad(num('el', el0));
  const tgt = new THREE.Vector3(0, num('ty', (model?.meta?.extra?.targetY ?? 1.2)), num('tz', 0));
  // az measured from the nose (-Z) towards the right wing (+X)
  camera.position.set(tgt.x + dist * Math.cos(el) * Math.sin(az), tgt.y + dist * Math.sin(el), tgt.z - dist * Math.cos(el) * Math.cos(az));
  controls.target.copy(tgt);
  camera.lookAt(tgt);
}

function cockpitCamera() {
  const e = model.eye, look = (Q.get('look') || '').split(',').map(Number);
  const yaw = THREE.MathUtils.degToRad(Number.isFinite(look[0]) ? look[0] : 0);
  const pitch = THREE.MathUtils.degToRad(Number.isFinite(look[1]) ? look[1] : (model.meta.eyePitchDeg || -10));
  camera.position.copy(model.object3d.localToWorld(e.clone()));
  const dir = new THREE.Vector3(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
  camera.lookAt(camera.position.clone().add(dir));
  camera.fov = num('fov', model.meta.fovDeg || 60); camera.near = 0.02; camera.updateProjectionMatrix();
}

function buildUI() {
  const panel = document.getElementById('panel');
  if (Q.get('ui') === '0') { panel.classList.add('hidden'); document.getElementById('stats').classList.add('hidden'); return; }
  const add = (html) => { const d = document.createElement('div'); d.innerHTML = html; panel.appendChild(d.firstElementChild || d); return d; };
  add(`<h3>${model.meta.name || id}</h3>`);
  const row = document.createElement('div'); row.className = 'row'; panel.appendChild(row);
  for (const a of ['c172p', 'a320', 'f16']) { const b = document.createElement('button'); b.textContent = a; if (a === id) b.className = 'on'; b.onclick = () => { Q.set('id', a); location.search = Q.toString(); }; row.appendChild(b); }
  const row2 = document.createElement('div'); row2.className = 'row'; panel.appendChild(row2);
  for (const v of ['front34', 'rear', 'side', 'top', 'cockpit', 'orbit']) { const b = document.createElement('button'); b.textContent = v; b.onclick = () => setView(v); row2.appendChild(b); }
  const slider = (label, min, max, step, get, set) => {
    const l = document.createElement('label');
    l.innerHTML = `<span>${label}</span><input type=range min=${min} max=${max} step=${step} value=${get()}><span>${(+get()).toFixed(2)}</span>`;
    const inp = l.querySelector('input'), out = l.lastElementChild;
    inp.oninput = () => { set(+inp.value); out.textContent = (+inp.value).toFixed(2); };
    panel.appendChild(l);
  };
  slider('aileron', -1, 1, 0.01, () => st.aileron, (v) => { st.aileron = v; player.controls.roll = v; });
  slider('elevator', -1, 1, 0.01, () => st.elevator, (v) => { st.elevator = v; player.controls.pitch = v; });
  slider('rudder', -1, 1, 0.01, () => st.rudder, (v) => { st.rudder = v; player.controls.yaw = v; });
  slider('flaps', 0, 1, 0.01, () => st.flapsPos, (v) => { st.flapsPos = st.flapsCmd = v; });
  slider('gear', 0, 1, 0.01, () => st.gearPos, (v) => { st.gearPos = v; st.gearDown = v > 0.5; });
  slider('speedbrake', 0, 1, 0.01, () => st.speedbrake, (v) => { st.speedbrake = v; });
  slider('throttle', 0, 1, 0.01, () => st.throttle[0], (v) => { st.throttle[0] = st.throttle[1] = v; });
  slider('rpm', 0, 2700, 10, () => st.rpm[0], (v) => { st.rpm[0] = st.rpm[1] = v; });
  slider('N1 %', 0, 105, 0.5, () => st.n1[0], (v) => { st.n1[0] = st.n1[1] = v; st.n2[0] = st.n2[1] = 55 + v * 0.45; });
  slider('IAS kt', 0, 400, 1, () => st.ias * 1.9438, (v) => { st.ias = v / 1.9438; st.tas = st.ias; st.gs = st.ias; });
  slider('alt ft', 0, 20000, 10, () => st.altitudeMSL * 3.2808, (v) => { st.altitudeMSL = v / 3.2808; });
  slider('pitch°', -30, 30, 0.5, () => st.pitch, (v) => { st.pitch = v; });
  slider('roll°', -60, 60, 0.5, () => st.roll, (v) => { st.roll = v; });
  slider('heading°', 0, 359, 1, () => st.heading, (v) => { st.heading = v; });
  slider('VS fpm', -2000, 2000, 10, () => st.verticalSpeed * 196.85, (v) => { st.verticalSpeed = v / 196.85; });
  slider('time h', 0, 24, 0.25, () => env.timeOfDay, (v) => setTime(v));
  const row3 = document.createElement('div'); row3.className = 'row'; panel.appendChild(row3);
  for (const k of ['nav', 'beacon', 'strobe', 'landing', 'taxi', 'logo']) {
    const b = document.createElement('button'); b.textContent = k; if (player.lights[k]) b.className = 'on';
    b.onclick = () => { player.lights[k] = !player.lights[k]; b.className = player.lights[k] ? 'on' : ''; }; row3.appendChild(b);
  }
  const b = document.createElement('button'); b.textContent = 'afterburner'; b.onclick = () => { st.afterburner = !st.afterburner; b.className = st.afterburner ? 'on' : ''; }; row3.appendChild(b);
  const sp = document.createElement('button'); sp.textContent = 'turntable'; sp.onclick = () => { spin = !spin; sp.className = spin ? 'on' : ''; }; row3.appendChild(sp);
}

function setView(v) {
  view = v;
  model.setView(v === 'cockpit' ? 'cockpit' : 'external');
  controls.enabled = v !== 'cockpit';
  if (v === 'cockpit') cockpitCamera(); else { camera.fov = num('fov', 45); camera.near = 0.05; camera.updateProjectionMatrix(); placeCamera(); }
  spin = v === 'orbit' || num('spin', 0) > 0;
}

let spin = false;
let curId = id;
async function loadModel(newId) {
  if (model) { model.dispose(); model = null; }
  curId = newId;
  model = await loadAircraftModel(newId, engine);
  aircraft.position.set(0, 0, 0);
  aircraft.add(model.object3d);
  const R = model.meta.extra?.shadowRadius || (newId === 'a320' ? 30 : 14);
  Object.assign(sun.shadow.camera, { left: -R, right: R, top: R, bottom: -R, near: 1, far: 200 });
  sun.shadow.camera.updateProjectionMatrix();
  const box = new THREE.Box3();
  model.groups.exterior.traverse((o) => { if (o.isMesh) { o.geometry.computeBoundingBox(); box.union(o.geometry.boundingBox); } });
  aircraft.position.y = -box.min.y;
  model.object3d.updateMatrixWorld(true);
  sim.model = model;
}
async function main() {
  try {
    await loadModel(id);
    buildUI();
    setView(view);
    sim.setView = setView; sim.player = player; sim.setTime = setTime;
    sim.look = (yaw, pitch) => { Q.set('look', `${yaw},${pitch}`); if (view === 'cockpit') cockpitCamera(); };
    sim.switchAircraft = async (nid, v = 'front34') => { Q.delete('look'); await loadModel(nid); setView(v); };
  } catch (e) {
    console.error('[M-viewer] load failed', e);
    sim.loadErrors.push({ module: 'M', message: String(e?.message || e), stack: e?.stack });
    sim.phase = 'error';
    return;
  }
  let last = performance.now(), frames = 0;
  const statsEl = document.getElementById('stats');
  const loop = (now) => {
    requestAnimationFrame(loop);
    const dt = Math.min(0.1, (now - last) / 1000); last = now; engine.time.t += dt;
    try {
      if (spin && view !== 'cockpit') { const a = dt * 0.25; const p = camera.position.clone().sub(controls.target); p.applyAxisAngle(new THREE.Vector3(0, 1, 0), a); camera.position.copy(controls.target).add(p); camera.lookAt(controls.target); }
      if (view !== 'cockpit') controls.update();
      if (model) model.update(player, dt);
    } catch (e) { if (engine.errors.length < 5) { console.error(e); engine.errors.push({ where: 'model.update', message: String(e?.message || e), stack: e?.stack }); } }
    renderer.info.reset();
    composer.render(dt);
    if (++frames % 20 === 0 && !statsEl.classList.contains('hidden')) {
      const i = renderer.info;
      statsEl.textContent = `${id}  calls ${i.render.calls}  tris ${(i.render.triangles / 1000).toFixed(0)}k  bones ${model?.stats.bones}  meshes ${model?.stats.meshes}  view ${view}`;
    }
  };
  requestAnimationFrame(loop);
  for (let i = 0; i < 3; i++) await new Promise((r) => requestAnimationFrame(r));
  sim.ready = true; sim.phase = 'ready';
}
main();
