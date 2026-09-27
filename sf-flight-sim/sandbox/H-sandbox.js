// Isolated dev/test harness for UI + camera + audio (agent H), independent of the real world/
// aircraft modules. Builds a minimal flat-ground scene with a few boxes for visual reference,
// a fake animated aircraft (H-fake.js), and the real ui/camera/audio systems.
//
// URL params: aircraft=c172|a320|f18  camera=cockpit|chase|orbit|flyby|free|cinematic
//   menu=1 | pause=1 | help=1 | map=1 | crash=1   lang=tr|en   quality=low|medium|high|ultra
//   touch=1 (simulate the on-screen-touch-controls-active HUD layout)
import * as THREE from 'three';
import { Engine } from '../src/core/engine.js';
import { createFakeAircraft } from './H-fake.js';

function parseParams(search) {
  const q = new URLSearchParams(search);
  const p = {};
  for (const [k, v] of q) p[k] = v;
  return p;
}
const params = parseParams(location.search);
const canvas = document.getElementById('gl');
const uiRoot = document.getElementById('ui-root');
const engine = new Engine({ canvas, uiRoot, params: {} });
const sim = { engine, THREE, ready: false, phase: 'boot', loadErrors: [] };
window.__sim = sim;

if (params.lang) engine.settings.set('language', params.lang);
if (params.quality) engine.settings.set('quality', params.quality);

// ---------------------------------------------------------------- minimal visual world
engine.scene.background = new THREE.Color(0x8fb8e8);
engine.scene.fog = new THREE.Fog(0x9fc3ea, 5000, 42000);
const sun = new THREE.DirectionalLight(0xfff2df, 2.4);
sun.position.set(-3000, 2600, 1800);
engine.scene.add(sun, new THREE.AmbientLight(0x6a7c95, 1.15));

const ground = new THREE.Mesh(new THREE.PlaneGeometry(60000, 60000), new THREE.MeshStandardMaterial({ color: 0x3c5a3a, roughness: 1 }));
ground.rotation.x = -Math.PI / 2; ground.position.y = 3;
engine.scene.add(ground);

const boxMat = new THREE.MeshStandardMaterial({ color: 0xb9c3cc, roughness: 0.85 });
for (let i = 0; i < 46; i++) {
  const h = 20 + Math.random() * 150;
  const box = new THREE.Mesh(new THREE.BoxGeometry(30 + Math.random() * 40, h, 30 + Math.random() * 40), boxMat);
  const a = Math.random() * Math.PI * 2, r = 250 + Math.random() * 2600;
  box.position.set(Math.cos(a) * r, h / 2 + 3, Math.sin(a) * r);
  engine.scene.add(box);
}
engine.world.setTerrain({ getHeight: () => 3, getNormal: (x, z, out) => out.set(0, 1, 0), isWater: () => false });

// ---------------------------------------------------------------- systems
const [uiMod, cameraMod, audioMod] = await Promise.all([
  import('../src/ui/index.js'), import('../src/camera/index.js'), import('../src/audio/index.js'),
]);

const initialType = ['c172', 'a320', 'f18'].includes(params.aircraft) ? params.aircraft : 'c172';
const fake = createFakeAircraft(engine, initialType);
engine.aircraft = fake; engine.addSystem(fake);

engine.ui = await uiMod.create(engine, {}); engine.addSystem(engine.ui);
engine.cameraRig = await cameraMod.create(engine, {}); engine.addSystem(engine.cameraRig);
engine.audio = await audioMod.create(engine, {}); engine.addSystem(engine.audio);

engine.startFlight = async (opts = {}) => {
  if (opts.aircraft) fake.spawn(opts.aircraft, { position: fake.player.state.position.clone() });
  if (opts.camera && engine.cameraRig) engine.cameraRig.setMode(opts.camera, { instant: true });
  engine.currentFlight = { ...opts, spawn: { id: 'sandbox' } };
  engine.events.emit('spawn', { ...opts, spawn: { id: 'sandbox' }, silent: false });
  engine.setPaused(false);
};
engine.currentFlight = { aircraft: initialType, spawn: { id: 'sandbox' }, time: 17, weather: 'fewClouds', camera: 'chase' };
sim.fake = fake;

if (params.touch === '1') engine.input.virtual = { active: true, pitch: 0, roll: 0, yaw: 0, throttle: null, brakes: 0 };

const camMode = ['cockpit', 'chase', 'orbit', 'flyby', 'free', 'cinematic'].includes(params.camera) ? params.camera : 'chase';
engine.cameraRig.setMode(camMode, { instant: true });
fake.spawn(initialType, { position: new THREE.Vector3(0, 300, -900) });

engine.start();
const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r()));
for (let i = 0; i < 3; i++) await nextFrame();

const dispatchKey = (code) => window.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true }));
if (params.menu === '1') {
  engine.setPaused(true);
  sim.phase = 'menu';
  engine.ui.showMainMenu(engine.currentFlight).then((choice) => engine.startFlight(choice));
} else if (params.pause === '1') dispatchKey('Escape');
else if (params.help === '1') dispatchKey('KeyH');
else if (params.map === '1') dispatchKey('KeyM');
else if (params.crash === '1') engine.events.emit('crash', { reason: 'terrain', position: fake.player.state.position, speed: 42 });

for (let i = 0; i < 3; i++) await nextFrame();
sim.ready = true;
if (sim.phase === 'boot') sim.phase = 'flying';
engine.ready = true;
engine.events.emit('ready', {});
