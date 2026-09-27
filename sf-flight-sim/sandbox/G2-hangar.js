// G2 hangar: isolated viewer for the aircraft models + cockpits.
// URL: /sandbox/G2-hangar.html?ac=c172&cam=front34&night=0&anim=1&t=2.5
//   ac=c172|a320|f18   cam=front34|side|rear34|top|low|gear|engine|nose|tail|cockpit|orbit
//   night=1  anim=0 (freeze fake state at t)  flaps=0..1 gear=0..1 rpm=...  ab=1
// window.__sim.shot(opts) re-poses everything (used by tools/shot.mjs --steps).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { createAircraftModel } from '../src/aircraft/models/index.js';
import { AIRCRAFT_DEFS } from '../src/aircraft/defs/index.js';

const q = new URLSearchParams(location.search);
const P = {
  ac: q.get('ac') || 'c172', cam: q.get('cam') || 'front34', night: q.get('night') === '1', anim: q.get('anim') !== '0',
  t: Number(q.get('t') || 2.0), flaps: q.has('flaps') ? Number(q.get('flaps')) : null, gear: q.has('gear') ? Number(q.get('gear')) : null,
  rpm: q.has('rpm') ? Number(q.get('rpm')) : null, ab: q.get('ab') === '1', dist: Number(q.get('dist') || 1), az: q.has('az') ? Number(q.get('az')) : null,
  el: q.has('el') ? Number(q.get('el')) : null, fov: Number(q.get('fov') || 50),
};

const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, logarithmicDepthBuffer: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(innerWidth, innerHeight, false);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.info.autoReset = false;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(P.fov, innerWidth / innerHeight, 0.05, 20000);
scene.add(camera);

// --- procedural outdoor sky (background + PMREM environment)
function skyScene(night) {
  const s = new THREE.Scene();
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { night: { value: night ? 1 : 0 } },
    vertexShader: 'varying vec3 vd; void main(){ vd = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader: `varying vec3 vd; uniform float night;
      void main(){ float y = vd.y;
        vec3 zen = mix(vec3(0.09,0.2,0.52), vec3(0.002,0.004,0.012), night);
        vec3 hor = mix(vec3(0.42,0.5,0.6), vec3(0.02,0.025,0.04), night);
        vec3 gnd = mix(vec3(0.16,0.15,0.14), vec3(0.004,0.004,0.005), night);
        vec3 c = y > 0.0 ? mix(hor, zen, pow(y, 0.55)) : mix(hor*0.8, gnd, pow(-y, 0.4));
        vec3 sd = normalize(vec3(0.5, 0.55, 0.35));
        float sd2 = max(dot(vd, sd), 0.0);
        c += (1.0-night) * (vec3(1.0,0.9,0.75) * pow(sd2, 900.0) * 60.0 + vec3(1.0,0.85,0.6) * pow(sd2, 12.0) * 0.35);
        gl_FragColor = vec4(c, 1.0); }`,
  });
  s.add(new THREE.Mesh(new THREE.SphereGeometry(100, 48, 24), m));
  return s;
}
const pmrem = new THREE.PMREMGenerator(renderer);
let envRT = pmrem.fromScene(skyScene(P.night), 0.02);
scene.environment = envRT.texture;
const bgRT = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType });
const cubeCam = new THREE.CubeCamera(1, 1000, bgRT);
cubeCam.update(renderer, skyScene(P.night));
scene.background = bgRT.texture;

const sunDir = new THREE.Vector3(0.5, 0.55, 0.35).normalize();
const sun = new THREE.DirectionalLight(0xfff3e6, P.night ? 0.0 : Math.PI);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.bias = -0.0002;
sun.shadow.normalBias = 0.02;
scene.add(sun, sun.target);
const moon = new THREE.DirectionalLight(0x8899cc, P.night ? 0.05 : 0);
moon.position.set(-30, 40, 20);
scene.add(moon);

// --- ground: concrete apron with seams + a painted line
function groundTex() {
  const c = document.createElement('canvas'); c.width = c.height = 1024;
  const g = c.getContext('2d');
  g.fillStyle = '#8a8883'; g.fillRect(0, 0, 1024, 1024);
  let s = 7;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 26000; i++) { const v = 110 + r() * 50; g.fillStyle = `rgba(${v},${v - 2},${v - 6},0.25)`; g.fillRect(r() * 1024, r() * 1024, 2 + r() * 3, 2 + r() * 3); }
  for (let i = 0; i < 60; i++) { g.fillStyle = 'rgba(40,40,40,0.025)'; g.beginPath(); g.arc(r() * 1024, r() * 1024, 20 + r() * 80, 0, 7); g.fill(); }
  g.strokeStyle = 'rgba(40,40,38,0.55)'; g.lineWidth = 3; g.strokeRect(0, 0, 1024, 1024);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(80, 80); t.anisotropy = 8;
  return t;
}
const ground = new THREE.Mesh(new THREE.PlaneGeometry(2000, 2000).rotateX(-Math.PI / 2),
  new THREE.MeshStandardMaterial({ map: groundTex(), roughness: 0.92, metalness: 0 }));
ground.receiveShadow = true;
scene.add(ground);
const line = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 400).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xd9b52a, roughness: 0.7 }));
line.position.set(0, 0.01, 0);
line.receiveShadow = true;
scene.add(line);

// --- fake engine
const res = { value: new THREE.Vector2(innerWidth, innerHeight) };
const engine = {
  renderer, scene, camera, params: {}, errors: [], systems: [], stats: { fps: 0 },
  env: { nightFactor: P.night ? 1 : 0, sunDir },
  sharedUniforms: { uResolution: res, uTime: { value: 0 }, uNight: { value: P.night ? 1 : 0 } },
  settings: { get: (k) => ({ quality: 'high' })[k] },
  events: { on() {}, off() {}, emit() {} },
  time: { t: 0, dt: 0 },
};

// --- aircraft
const def = AIRCRAFT_DEFS[P.ac];
const model = createAircraftModel(P.ac, engine);
scene.add(model.object3d);
const G = def.geometry.gear;
const yMain = (G.mainL.contact[1] + G.mainR.contact[1]) / 2, zMain = (G.mainL.contact[2] + G.mainR.contact[2]) / 2;
const pitch = Math.atan2(G.nose.contact[1] - yMain, -(G.nose.contact[2] - zMain));
const pose = { position: new THREE.Vector3(0, 0, 0), quaternion: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -pitch) };
{
  const c = new THREE.Vector3(...G.mainL.contact).applyQuaternion(pose.quaternion);
  pose.position.y = -c.y;
}

function fakeState(t) {
  const s = Math.sin, a = P.anim ? 1 : 0;
  const cyc = (t * 0.25) % 2;
  const gearPos = P.gear ?? (def.geometry.gear.retractable ? Math.min(1, Math.max(0, cyc < 1 ? 1 - (cyc - 0.2) * 1.6 : (cyc - 1.2) * 1.6)) : 1);
  const flaps = P.flaps ?? (0.5 + 0.5 * s(t * 0.4));
  const rpm = P.rpm ?? (def.category === 'piston' ? 2300 : 3000);
  return {
    surfaces: { aileron: 0.3 * s(t * 1.3) * a, elevator: 0.25 * s(t * 0.9 + 1) * a, rudder: 0.35 * s(t * 0.7 + 2) * a, flaps, spoilers: P.ac === 'a320' ? Math.max(0, s(t * 0.5)) * a : 0, steer: 0.4 * s(t * 0.6) * a },
    controls: { pitch: 0.4 * s(t * 0.9 + 1) * a, roll: 0.5 * s(t * 1.3) * a, yaw: 0, throttle: 0.7, flaps, flapsPos: flaps, gear: gearPos > 0.5 ? 1 : 0, gearPos, brakes: 0, parkingBrake: 0, spoilers: 0, trim: 0 },
    engine: { running: true, rpm, n1: def.category === 'piston' ? rpm / 27 : 62, thrust: 1, power: 0.7, afterburner: P.ab ? 1 : 0 },
    lights: { nav: true, beacon: true, strobe: true, landing: P.night, taxi: P.night },
    wheels: [
      { name: 'nose', compression: 0.35 + 0.15 * s(t * 2) * a, onGround: true, spin: 6 * a },
      { name: 'mainL', compression: 0.3 + 0.1 * s(t * 2.2) * a, onGround: true, spin: 6 * a },
      { name: 'mainR', compression: 0.3 + 0.1 * s(t * 2.4) * a, onGround: true, spin: 6 * a },
    ],
    ias: 55, tas: 56, gs: 55, vs: 1.5 * s(t * 0.3), altitude: 850 + 30 * s(t * 0.2), agl: 800, mach: 0.16,
    heading: (t * 6) % 360, pitch: 4 + 3 * s(t * 0.5), roll: 18 * s(t * 0.35), aoa: 3, beta: 0, gLoad: 1.05,
    onGround: false, crashed: false, stall: false, overspeed: false, fuel: 0.7, warnings: {},
    angularVelocity: new THREE.Vector3(0, 0.05 * s(t), 0), turnRate: 3 * s(t * 0.35),
  };
}

// --- camera presets (spherical around the aircraft CG, distances scale with size)
const L = def.geometry.length, span = def.geometry.span;
const size = Math.max(L, span);
const PRESETS = {
  front34: { az: -35, el: 12, d: 1.05 }, side: { az: -90, el: 4, d: 1.1 }, rear34: { az: -150, el: 14, d: 1.05 },
  top: { az: -90, el: 72, d: 1.2 }, low: { az: -20, el: -4, d: 0.75 }, front: { az: 0, el: 6, d: 0.95 },
  gear: { az: -60, el: 2, d: 0.42, target: [0, -0.8, 0] }, engine: { az: -40, el: 5, d: 0.35, target: 'engine' },
  nose: { az: -40, el: 10, d: 0.4, target: [0, 0, -L * 0.35] }, tail: { az: -130, el: 18, d: 0.45, target: [0, 0.2 * L / 8, L * 0.4] },
  orbit: { az: 0, el: 15, d: 1.0 },
};
function setCamera(name, o = {}) {
  if (name === 'cockpit') {
    model.setView('cockpit');
    const e = new THREE.Vector3(...def.geometry.eye).applyQuaternion(pose.quaternion).add(pose.position);
    camera.position.copy(e);
    const look = new THREE.Vector3(o.lx ?? 0, o.ly ?? -0.12, -1).applyQuaternion(pose.quaternion);
    camera.lookAt(e.clone().add(look));
    camera.fov = o.fov ?? 62; camera.near = 0.05; camera.updateProjectionMatrix();
    return;
  }
  model.setView('external');
  const p = { ...(PRESETS[name] || PRESETS.front34), ...o };
  let tgt = new THREE.Vector3(0, 0, 0);
  if (p.target === 'engine') { const e = def.geometry.engines[0]; tgt.set(...(e ? e.position : [0, 0, -L * 0.3])); }
  else if (Array.isArray(p.target)) tgt.set(...p.target);
  tgt.applyQuaternion(pose.quaternion).add(pose.position);
  const az = (P.az ?? p.az) * Math.PI / 180, el = (P.el ?? p.el) * Math.PI / 180, d = p.d * size * P.dist;
  camera.position.set(tgt.x + Math.sin(az) * Math.cos(el) * d, tgt.y + Math.sin(el) * d, tgt.z - Math.cos(az) * Math.cos(el) * d);
  camera.position.y = Math.max(0.3, camera.position.y);
  camera.lookAt(tgt);
  camera.fov = o.fov ?? P.fov; camera.near = 0.1; camera.updateProjectionMatrix();
  sun.position.copy(tgt).addScaledVector(sunDir, 60); sun.target.position.copy(tgt);
  const sc = sun.shadow.camera; sc.left = sc.bottom = -size * 0.8; sc.right = sc.top = size * 0.8; sc.near = 1; sc.far = 200; sc.updateProjectionMatrix();
}

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.35, 0.4, 1.6);
composer.addPass(bloom);
composer.addPass(new OutputPass());
renderer.toneMappingExposure = P.night ? 4.0 : 1.0;

let simT = P.t, last = performance.now();
let gridList = null;
function renderGrid() {
  const W = innerWidth, H = innerHeight, n = gridList.length, cols = n > 2 ? 2 : n, rows = Math.ceil(n / cols);
  const cw = Math.floor(W / cols), ch = Math.floor(H / rows);
  renderer.setScissorTest(true);
  gridList.forEach((o, i) => {
    const x = (i % cols) * cw, y = H - (Math.floor(i / cols) + 1) * ch;
    setCamera(o.cam, o);
    camera.aspect = cw / ch; camera.updateProjectionMatrix();
    model.update(fakeState(simT), pose, 0);
    renderer.setViewport(x, y, cw, ch); renderer.setScissor(x, y, cw, ch);
    renderer.render(scene, camera);
  });
  renderer.setScissorTest(false); renderer.setViewport(0, 0, W, H);
  camera.aspect = W / H; camera.updateProjectionMatrix();
}
let current = { cam: P.cam };
function frame(now) {
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  if (P.anim) simT += dt;
  const st = fakeState(simT);
  model.update(st, pose, P.anim ? dt : 0.016);
  if (current.cam === 'orbit') { PRESETS.orbit.az = (simT * 12) % 360; setCamera('orbit'); }
  renderer.info.reset();
  if (gridList) renderGrid(); else composer.render();
  requestAnimationFrame(frame);
}
setCamera(P.cam);
requestAnimationFrame(frame);

document.getElementById('info').textContent = `${def.name} — cam ${P.cam}${P.night ? ' — night' : ''}`;
const wait = (n) => new Promise((r) => { let i = 0; const f = () => (++i >= n ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); });
(async () => {
  for (let i = 0; i < 200 && !model.ready; i++) await wait(1);
  await wait(3);
  window.__sim = {
    ready: true, engine, THREE, model, def, P,
    /** Re-pose: {cam, az, el, d, target, fov, t, night} */
    grid(list) { gridList = list; document.getElementById('info').textContent = ''; },
    shot(o = {}) { gridList = null; if (o.t !== undefined) simT = o.t; Object.assign(P, o.P || {}); current.cam = o.cam || current.cam; setCamera(current.cam, o); document.getElementById('info').textContent = `${def.name} — ${current.cam}`; },
  };
})();
